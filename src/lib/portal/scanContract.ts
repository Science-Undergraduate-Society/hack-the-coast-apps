// The contract between the organizer scanner page and the scan check on the
// server. Both sides import these types, so the scanner page (Mark, Rodman)
// and the server code (Shaunak) can be built at the same time.
//
// This is the draft agreed in Slack. Items marked "(to confirm)" are still
// open and must be settled before the server is built.
//
// Firestore layout (proposed):
//
//   profiles/{uid}           qrToken, firstName, lastName (created on RSVP yes)
//   qrTokens/{qrToken}       uid  (lookup from scanned code → hacker)
//   activities/{slug}        name, kind, isActive, maxScansPerUser
//   scans/{uid}_{slug}_{n}   uid, activity, scannedAt, scannedBy
//
// Access (firestore.rules): a hacker can read only their own profile. The
// other three collections are server only (Admin SDK), so nobody can look up
// whose token is whose.
//
// The status check uses applications/{uid}.status, which already exists.
// recordScan runs in a Firestore transaction so two volunteers scanning the
// same hacker at once can't both get through.

import type { ApplicationStatus } from "@/lib/applicationSchema";

// ---------------------------------------------------------------------------
// Activities: everything that can be scanned
// ---------------------------------------------------------------------------

export const ACTIVITY_KINDS = ["check_in", "meal", "other"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export type Activity = {
  slug: string; // e.g. "sat-lunch". Also the Firestore document ID.
  name: string; // e.g. "Saturday Lunch"
  kind: ActivityKind;
  isActive: boolean; // Organizers switch this on and off. Only active ones can be scanned.
  maxScansPerUser: number; // Usually 1.
};

// ---------------------------------------------------------------------------
// 1. What the scanner page sends
// ---------------------------------------------------------------------------
//
// Who is scanning comes from the organizer's Firebase login (ID token), never
// from the request body. The server rejects anyone who isn't staff.

export type RecordScanRequest = {
  qrToken: string; // The exact text read from the QR code.
  activity: string; // An activity slug picked from the dropdown.
};

// ---------------------------------------------------------------------------
// 2. What it gets back
// ---------------------------------------------------------------------------

export const SCAN_FAILURE_REASONS = [
  "not_staff", // The person scanning isn't an organizer or admin.
  "unknown_activity", // No activity with that slug.
  "activity_inactive", // The activity is switched off.
  "unknown_qr", // The code doesn't match any hacker.
  "not_confirmed", // Hacker isn't "confirmed" (accepted + RSVP'd yes). (to confirm)
  "not_checked_in", // Meal scanned before a check-in scan. (to confirm)
  "already_scanned", // Hacker hit maxScansPerUser for this activity.
] as const;

export type ScanFailureReason = (typeof SCAN_FAILURE_REASONS)[number];

export type RecordScanResult =
  | {
      ok: true;
      scanId: string; // Pass to undoScan to reverse a mistaken scan.
      name: string;
      activity: string;
      dietaryRestrictions: string; // Shown at meal stations.
    }
  | {
      ok: false;
      reason: ScanFailureReason;
      name?: string; // Included once the hacker is known.
      activity?: string;
      scannedAt?: string; // ISO time of the earlier scan, for already_scanned.
    };

// Staff only. Removes one scan so a mistaken scan can be redone.
export type UndoScanRequest = { scanId: string };
export type UndoScanResult = { ok: true } | { ok: false; reason: "not_staff" | "unknown_scan" };

// ---------------------------------------------------------------------------
// 3. What the hacker's QR page needs
// ---------------------------------------------------------------------------
//
// The QR shows only once status is "confirmed". It contains only the random
// qrToken: no link, no personal info. The token is separate from the uid so
// it can be replaced if it leaks without touching the account.

export type HackerQrInfo = {
  qrToken: string | null; // null until the hacker has a profile.
  firstName: string;
  lastName: string;
  status: ApplicationStatus;
};

// What the scanner page shows for each failure. The server only sends the
// reason; wording lives here so both pages say the same thing.
export function scanFailureMessage(
  result: Extract<RecordScanResult, { ok: false }>,
  timeZone = "America/Vancouver"
): string {
  const who = result.name ?? "This hacker";

  switch (result.reason) {
    case "not_staff":
      return "Only organizers can scan.";
    case "unknown_activity":
      return "That activity doesn't exist. Pick another one.";
    case "activity_inactive":
      return "That activity is switched off right now.";
    case "unknown_qr":
      return "Code not recognized. Ask the hacker to refresh their QR page.";
    case "not_confirmed":
      return `${who} hasn't confirmed their spot.`;
    case "not_checked_in":
      return `${who} hasn't checked in yet. Send them to check-in first.`;
    case "already_scanned": {
      if (!result.scannedAt) return `${who} was already scanned.`;
      const time = new Date(result.scannedAt).toLocaleTimeString("en-CA", {
        hour: "numeric",
        minute: "2-digit",
        timeZone,
      });
      // en-CA writes "2:07 p.m.", which already ends the sentence.
      return `${who} was already scanned at ${time}${time.endsWith(".") ? "" : "."}`;
    }
  }
}
