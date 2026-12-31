// Called by the status page when an accepted applicant confirms or declines.
//
// Checks the caller's login token and answers, moves their application from
// "accepted" to "confirmed" or "declined" in Firestore, then writes the change
// to their row in the Sheet. Firestore is the source of truth: if the Sheet
// write fails, the RSVP still counts.

import { NextRequest, NextResponse } from "next/server";
import {
  RSVP_CHOICES,
  RSVP_TEXT_MAX_LENGTH,
  isRsvpOpen,
  type Application,
  type ApplicationRecord,
  type RsvpChoice,
} from "@/lib/applicationSchema";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { upsertApplicationRow } from "@/lib/sheets";

export const runtime = "nodejs";

type RsvpAnswers = Pick<
  Application,
  | "emergencyContactName"
  | "emergencyContactPhone"
  | "emergencyContactRelationship"
  | "consentRsvpForm"
  | "under19"
>;

// An error whose message is safe to show the applicant.
class RsvpError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

function isRsvpChoice(value: unknown): value is RsvpChoice {
  return RSVP_CHOICES.includes(value as RsvpChoice);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

// Checks the request body. Declining needs no answers; confirming needs an
// emergency contact, the waiver, and whether they're under 19.
function parseBody(body: unknown): { choice: RsvpChoice; answers: RsvpAnswers } {
  const data = (body ?? {}) as Record<string, unknown>;

  if (!isRsvpChoice(data.choice)) {
    throw new RsvpError("Choose confirm or decline.", 400);
  }

  if (data.choice === "declined") {
    return { choice: "declined", answers: {} };
  }

  const answers = {
    emergencyContactName: text(data.emergencyContactName),
    emergencyContactPhone: text(data.emergencyContactPhone),
    emergencyContactRelationship: text(data.emergencyContactRelationship),
  };

  for (const value of Object.values(answers)) {
    if (value === "") {
      throw new RsvpError("Fill in every emergency contact field.", 400);
    }

    if (value.length > RSVP_TEXT_MAX_LENGTH) {
      throw new RsvpError(
        `Emergency contact fields can be at most ${RSVP_TEXT_MAX_LENGTH} characters.`,
        400
      );
    }
  }

  if (data.consentRsvpForm !== true) {
    throw new RsvpError("You need to agree to the waiver.", 400);
  }

  if (typeof data.under19 !== "boolean") {
    throw new RsvpError("Tell us whether you'll be under 19.", 400);
  }

  return {
    choice: "confirmed",
    answers: { ...answers, consentRsvpForm: true, under19: data.under19 },
  };
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let uid: string;

  try {
    uid = (await getAdminAuth().verifyIdToken(authHeader.slice(7))).uid;
  } catch {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    if (!isRsvpOpen()) {
      throw new RsvpError("The RSVP deadline has passed.", 403);
    }

    const { choice, answers } = parseBody(
      await request.json().catch(() => null)
    );

    const db = getAdminDb();
    const ref = db.collection("applications").doc(uid);

    // Read and write in one transaction, so two RSVPs at the same moment (or
    // an RSVP during a release) can't both go through.
    const record = await db.runTransaction(
      async (transaction): Promise<ApplicationRecord> => {
        const snapshot = await transaction.get(ref);

        if (!snapshot.exists) {
          throw new RsvpError("No application found.", 404);
        }

        const current = snapshot.get("status");

        if (current !== "accepted") {
          throw new RsvpError(
            `You can only RSVP once you're accepted. Your status is "${current}".`,
            409
          );
        }

        const update = {
          status: choice,
          rsvpAt: new Date().toISOString(),
          ...answers,
        };

        transaction.update(ref, update);

        return { ...(snapshot.data() as Application), ...update, uid };
      }
    );

    try {
      await upsertApplicationRow(record);
    } catch (error) {
      console.error(`RSVP saved, but the Sheet update failed for ${uid}:`, error);
    }

    return NextResponse.json({ status: record.status });
  } catch (error) {
    if (error instanceof RsvpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error("RSVP failed:", error);
    return NextResponse.json({ error: "RSVP failed" }, { status: 500 });
  }
}
