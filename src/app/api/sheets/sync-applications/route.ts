// Called by the "Hack the Coast → Sync applications" menu in the Google Sheet
// (see scripts/google-sheets/release-decisions.gs).
//
// Submitting and RSVPing save to Firestore first and then write to the Sheet,
// so if the Sheet write fails, the applicant's row is missing or doesn't have
// their RSVP. This writes every row that's missing or out of date. Running it
// twice is safe: applicants whose row is already complete are skipped.

import { NextRequest, NextResponse } from "next/server";
import type { Application } from "@/lib/applicationSchema";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { readDecisionRows, upsertApplicationRow } from "@/lib/sheets";
import { hasValidSheetSecret } from "@/lib/sheetsAuth";

export const runtime = "nodejs";

// Skip applications submitted this recently. Their submit request may still be
// writing their row, and adding it here too would list them twice.
const RECENT_MS = 60_000;

export async function POST(request: NextRequest) {
  if (!hasValidSheetSecret(request)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }

  let added = 0;

  try {
    const snapshot = await getAdminDb()
      .collection("applications")
      .where("status", "!=", "draft")
      .get();

    const cutoff = new Date(Date.now() - RECENT_MS).toISOString();
    const records = snapshot.docs
      .map((doc) => ({ ...(doc.data() as Application), uid: doc.id }))
      .filter((record) => (record.submittedAt ?? "") < cutoff)
      .sort((a, b) =>
        (a.submittedAt ?? "").localeCompare(b.submittedAt ?? "")
      );

    // A row with a UID but no name was only half written, so write it again.
    // The same goes for a row whose RSVP time doesn't match Firestore: the
    // Sheet write after that RSVP failed.
    const rows = await readDecisionRows();
    const rsvpTimes = new Map(
      rows.filter((row) => row.name !== "").map((row) => [row.uid, row.rsvpAt])
    );
    const missing = records.filter(
      (record) => rsvpTimes.get(record.uid) !== (record.rsvpAt ?? "")
    );

    // The Sheets API allows 60 writes a minute and a new row takes two, so with
    // more than about 30 missing this can fail partway. Running it again a
    // minute later continues where it stopped.
    for (const record of missing) {
      await upsertApplicationRow(record);
      added++;
    }

    return NextResponse.json({ added });
  } catch (error) {
    console.error("Syncing applications failed:", error);
    // The menu uses added to tell organizers a big sync is making progress.
    return NextResponse.json(
      { error: "Syncing applications failed", added },
      { status: 500 }
    );
  }
}
