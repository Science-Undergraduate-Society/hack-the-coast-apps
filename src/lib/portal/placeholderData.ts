// Placeholder content for the hacker portal, used until the real data source
// is hooked up. Every page reads through the functions at the bottom of this
// file, so swapping in Firestore (or anything else) only changes this file.
//
// Dates, rooms, workshops and sponsors below are made up. Replace them once
// the hackathon team confirms the schedule.

import type { HackerQrInfo } from "./scanContract";

export const EVENT_TIME_ZONE = "America/Vancouver";

export type ScheduleItemKind = "ceremony" | "meal" | "workshop" | "activity" | "deadline";

export type ScheduleItem = {
  id: string;
  title: string;
  kind: ScheduleItemKind;
  startsAt: string; // ISO with offset
  endsAt: string;
  location: string;
  description?: string;
  host?: string; // Workshop speaker or sponsor
};

export type Sponsor = {
  name: string;
  tier: "title" | "gold" | "silver" | "community";
  url?: string;
  booth?: string; // Where to find them at the event
  blurb?: string;
};

// PLACEHOLDER weekend: Sat Feb 27 – Sun Feb 28, 2027 (PST, -08:00).
const SCHEDULE: ScheduleItem[] = [
  { id: "check-in", title: "Check-in opens", kind: "activity", startsAt: "2027-02-27T08:00:00-08:00", endsAt: "2027-02-27T09:30:00-08:00", location: "ICCS Atrium", description: "Show your QR code to get your badge and swag." },
  { id: "opening", title: "Opening ceremony", kind: "ceremony", startsAt: "2027-02-27T09:30:00-08:00", endsAt: "2027-02-27T10:15:00-08:00", location: "ICCS X150" },
  { id: "hacking-starts", title: "Hacking starts", kind: "deadline", startsAt: "2027-02-27T10:30:00-08:00", endsAt: "2027-02-27T10:30:00-08:00", location: "Everywhere" },
  { id: "ws-git", title: "Intro to Git & GitHub", kind: "workshop", startsAt: "2027-02-27T11:00:00-08:00", endsAt: "2027-02-27T12:00:00-08:00", location: "ICCS X139", host: "SUS Web Dev" },
  { id: "sat-lunch", title: "Lunch", kind: "meal", startsAt: "2027-02-27T12:00:00-08:00", endsAt: "2027-02-27T13:30:00-08:00", location: "ICCS Atrium" },
  { id: "ws-api", title: "Building with APIs", kind: "workshop", startsAt: "2027-02-27T14:00:00-08:00", endsAt: "2027-02-27T15:00:00-08:00", location: "ICCS X139", host: "Sponsor TBD" },
  { id: "duck-hunt", title: "Duck hunt", kind: "activity", startsAt: "2027-02-27T16:00:00-08:00", endsAt: "2027-02-27T17:00:00-08:00", location: "Around ICCS", description: "Find the hidden ducks. Details in the Games section." },
  { id: "sat-dinner", title: "Dinner", kind: "meal", startsAt: "2027-02-27T18:00:00-08:00", endsAt: "2027-02-27T19:30:00-08:00", location: "ICCS Atrium" },
  { id: "sun-breakfast", title: "Breakfast", kind: "meal", startsAt: "2027-02-28T08:00:00-08:00", endsAt: "2027-02-28T09:30:00-08:00", location: "ICCS Atrium" },
  { id: "submissions-due", title: "Submissions due", kind: "deadline", startsAt: "2027-02-28T10:30:00-08:00", endsAt: "2027-02-28T10:30:00-08:00", location: "Devpost" },
  { id: "sun-lunch", title: "Lunch", kind: "meal", startsAt: "2027-02-28T12:00:00-08:00", endsAt: "2027-02-28T13:00:00-08:00", location: "ICCS Atrium" },
  { id: "judging", title: "Judging & demos", kind: "activity", startsAt: "2027-02-28T11:00:00-08:00", endsAt: "2027-02-28T13:30:00-08:00", location: "ICCS X150" },
  { id: "closing", title: "Closing ceremony", kind: "ceremony", startsAt: "2027-02-28T14:00:00-08:00", endsAt: "2027-02-28T15:00:00-08:00", location: "ICCS X150" },
];

const SPONSORS: Sponsor[] = [
  { name: "Title Sponsor TBD", tier: "title", booth: "Atrium, main table", blurb: "Recruiting interns. Stop by with your resume." },
  { name: "Gold Sponsor TBD", tier: "gold", booth: "Atrium, table 2" },
  { name: "Silver Sponsor TBD", tier: "silver" },
  { name: "UBC Science Undergraduate Society", tier: "community", url: "https://www.sus.ubc.ca" },
];

const HACKER: HackerQrInfo = {
  qrToken: "3f6c2b7e-placeholder-0000-000000000000",
  firstName: "Sam",
  lastName: "Hacker",
  status: "confirmed",
};

// ---------------------------------------------------------------------------
// Data access. Swap these bodies for real reads later.
// ---------------------------------------------------------------------------

export function getSchedule(): ScheduleItem[] {
  return [...SCHEDULE].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function getSponsors(): Sponsor[] {
  return SPONSORS;
}

// TODO: read applications/{uid}.status and profiles/{uid} for the signed-in
// hacker once profiles exist (see scanContract.ts).
export async function getHackerQrInfo(): Promise<HackerQrInfo> {
  return HACKER;
}
