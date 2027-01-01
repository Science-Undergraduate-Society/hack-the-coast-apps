// Submits the signed-in applicant's application.
//
// Reads their draft from Firestore (never from the request body), validates
// it, and moves it to "submitted" in one transaction, so two submits at the
// same time result in exactly one. Then writes their row to the Sheet.

import { NextRequest, NextResponse } from "next/server";
import {
  isApplicationOpen,
  resumePath,
  validateApplication,
  type Application,
  type ApplicationErrors,
} from "@/lib/applicationSchema";
import { getAdminAuth, getAdminBucket, getAdminDb } from "@/lib/firebaseAdmin";
import { upsertApplicationRow } from "@/lib/sheets";

export const runtime = "nodejs";

// The link to the applicant's resume, or "" if they didn't upload one. It only
// opens for Google accounts that have been given access to the files.
async function getResumeUrl(uid: string): Promise<string> {
  const file = getAdminBucket().file(resumePath(uid));
  const [exists] = await file.exists();

  return exists
    ? `https://storage.cloud.google.com/${file.bucket.name}/${file.name}`
    : "";
}

type Outcome =
  | { kind: "missing" }
  | { kind: "alreadySubmitted" }
  | { kind: "invalid"; errors: ApplicationErrors }
  | { kind: "submitted"; application: Application };

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let uid: string;
  let email: string;

  try {
    const user = await getAdminAuth().verifyIdToken(authHeader.slice(7));
    uid = user.uid;
    email = user.email ?? "";
  } catch {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  if (!isApplicationOpen()) {
    return NextResponse.json(
      { error: "Applications are closed" },
      { status: 403 }
    );
  }

  let outcome: Outcome;

  try {
    const resumeUrl = await getResumeUrl(uid);
    const db = getAdminDb();
    const ref = db.collection("applications").doc(uid);

    // This callback can run more than once if the transaction retries, so it
    // must not have side effects outside the transaction (like the Sheet).
    outcome = await db.runTransaction(async (transaction): Promise<Outcome> => {
      const snapshot = await transaction.get(ref);

      if (!snapshot.exists) return { kind: "missing" };
      if (snapshot.get("status") !== "draft") {
        return { kind: "alreadySubmitted" };
      }

      const result = validateApplication(snapshot.data());
      if (!result.ok) return { kind: "invalid", errors: result.errors };

      const application: Application = {
        ...result.application,
        resumeUrl,
        status: "submitted",
        submittedAt: new Date().toISOString(),
        email,
      };

      // set (not update) replaces the whole doc, dropping any stray fields.
      transaction.set(ref, application);
      return { kind: "submitted", application };
    });
  } catch (error) {
    console.error(`Submitting application failed for ${uid}:`, error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }

  switch (outcome.kind) {
    case "missing":
      return NextResponse.json(
        { error: "No application found" },
        { status: 404 }
      );
    case "alreadySubmitted":
      return NextResponse.json(
        { error: "Already submitted" },
        { status: 409 }
      );
    case "invalid":
      return NextResponse.json(
        { error: "Some fields need fixing", errors: outcome.errors },
        { status: 400 }
      );
  }

  // The transaction has committed, so the application counts as submitted
  // even if the Sheet write below fails. Firestore is the source of truth.
  try {
    await upsertApplicationRow({ uid, ...outcome.application });
  } catch (error) {
    // Organizers can add the missing row with "Hack the Coast → Sync
    // applications" in the Sheet (see api/sheets/sync-applications).
    console.error(`Sheet sync failed after submit for ${uid}:`, error);
    return NextResponse.json({ submitted: true, sheetSynced: false });
  }

  return NextResponse.json({ submitted: true, sheetSynced: true });
}
