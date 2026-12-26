// A fake version of the scan check, so the organizer scan page can be built
// and tested before the real one exists. It follows scanContract.ts exactly:
// same requests, same results, same failure reasons.
//
// Everything lives in the browser's memory, so a page reload resets it.
//
// To switch to the real check, replace the bodies of getActivities,
// recordScan and undoScan with calls to the server (e.g. POST /api/scan).
// The scan page doesn't need to change.

import type { ApplicationStatus } from "@/lib/applicationSchema";
import type {
  Activity,
  RecordScanRequest,
  RecordScanResult,
  UndoScanRequest,
  UndoScanResult,
} from "./scanContract";

// Same PLACEHOLDER weekend as placeholderData.ts.
const ACTIVITIES: Activity[] = [
  { slug: "check-in", name: "Check-in", kind: "check_in", isActive: true, maxScansPerUser: 1 },
  { slug: "sat-lunch", name: "Saturday Lunch", kind: "meal", isActive: true, maxScansPerUser: 1 },
  { slug: "sat-dinner", name: "Saturday Dinner", kind: "meal", isActive: true, maxScansPerUser: 1 },
  { slug: "sun-breakfast", name: "Sunday Breakfast", kind: "meal", isActive: false, maxScansPerUser: 1 },
  { slug: "sun-lunch", name: "Sunday Lunch", kind: "meal", isActive: true, maxScansPerUser: 1 },
];

type FakeHacker = {
  qrToken: string;
  name: string;
  status: ApplicationStatus;
  dietaryRestrictions: string;
  note: string; // What this hacker is for when testing. Shown on the test codes page.
};

// One hacker for each case worth testing. The first one's token matches the
// placeholder on the My QR page, so you can scan that page from another device.
export const FAKE_HACKERS: FakeHacker[] = [
  {
    qrToken: "3f6c2b7e-placeholder-0000-000000000000",
    name: "Sam Hacker",
    status: "confirmed",
    dietaryRestrictions: "",
    note: "Confirmed, not checked in yet. Check in first, then meals work.",
  },
  {
    qrToken: "a91d4c20-fake-alex-0000-000000000000",
    name: "Alex Rivera",
    status: "confirmed",
    dietaryRestrictions: "Vegetarian, nut allergy",
    note: "Confirmed and already checked in. Has dietary needs.",
  },
  {
    qrToken: "5be27f19-fake-taylor-000-000000000000",
    name: "Taylor Kim",
    status: "confirmed",
    dietaryRestrictions: "Halal",
    note: "Already had Saturday Lunch, so a second lunch scan fails.",
  },
  {
    qrToken: "c3087ad2-fake-jordan-000-000000000000",
    name: "Jordan Lee",
    status: "accepted",
    dietaryRestrictions: "",
    note: "Accepted but never RSVP'd, so every scan fails.",
  },
];

type FakeScan = { id: string; qrToken: string; activity: string; scannedAt: string };

let nextScanId = 1;
function newScanId() {
  return `fake-scan-${nextScanId++}`;
}

const scans: FakeScan[] = [
  { id: newScanId(), qrToken: FAKE_HACKERS[1].qrToken, activity: "check-in", scannedAt: "2027-02-27T08:42:00-08:00" },
  { id: newScanId(), qrToken: FAKE_HACKERS[2].qrToken, activity: "check-in", scannedAt: "2027-02-27T08:51:00-08:00" },
  { id: newScanId(), qrToken: FAKE_HACKERS[2].qrToken, activity: "sat-lunch", scannedAt: "2027-02-27T12:08:00-08:00" },
];

// Pretend network delay, so the page's loading state gets exercised.
function delay() {
  return new Promise((resolve) => setTimeout(resolve, 300));
}

export function getActivities(): Activity[] {
  return ACTIVITIES;
}

export async function recordScan({ qrToken, activity }: RecordScanRequest): Promise<RecordScanResult> {
  await delay();

  // The real check also rejects anyone who isn't staff ("not_staff").
  const act = ACTIVITIES.find((a) => a.slug === activity);
  if (!act) return { ok: false, reason: "unknown_activity" };
  if (!act.isActive) return { ok: false, reason: "activity_inactive", activity: act.name };

  const hacker = FAKE_HACKERS.find((h) => h.qrToken === qrToken.trim());
  if (!hacker) return { ok: false, reason: "unknown_qr", activity: act.name };

  const base = { name: hacker.name, activity: act.name };
  if (hacker.status !== "confirmed") return { ok: false, reason: "not_confirmed", ...base };

  const mine = scans.filter((s) => s.qrToken === hacker.qrToken);
  if (act.kind === "meal" && !mine.some((s) => s.activity === "check-in")) {
    return { ok: false, reason: "not_checked_in", ...base };
  }

  const earlier = mine.filter((s) => s.activity === act.slug);
  if (earlier.length >= act.maxScansPerUser) {
    return { ok: false, reason: "already_scanned", ...base, scannedAt: earlier[earlier.length - 1].scannedAt };
  }

  const scan: FakeScan = {
    id: newScanId(),
    qrToken: hacker.qrToken,
    activity: act.slug,
    scannedAt: new Date().toISOString(),
  };
  scans.push(scan);
  return { ok: true, scanId: scan.id, ...base, dietaryRestrictions: hacker.dietaryRestrictions };
}

export async function undoScan({ scanId }: UndoScanRequest): Promise<UndoScanResult> {
  await delay();
  const index = scans.findIndex((s) => s.id === scanId);
  if (index === -1) return { ok: false, reason: "unknown_scan" };
  scans.splice(index, 1);
  return { ok: true };
}
