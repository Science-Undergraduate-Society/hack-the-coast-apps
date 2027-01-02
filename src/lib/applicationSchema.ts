// The shape of applicant data, shared by Firestore and the Google Sheet.
//
// Firestore (applications/{uid}) holds the real data. The Sheet is where
// organizers review applicants and make decisions:
//
// - App columns (applicant answers, Status) are written only by the server.
//   It adds a row when someone submits and updates that row whenever their
//   data or status changes. Organizers can't edit these columns (they're
//   protected in the Sheet).
// - Organizer columns (Decision, Organizer Notes) are edited only by
//   organizers. The server never writes them.
// - Decisions reach Firestore in batches: when organizers click
//   "Hack the Coast → Release decisions" in the Sheet, the server copies each
//   unreleased Decision into Firestore and updates Status to match.
//
// Questions are based on the Feb 2026 application until the hackathon team
// confirms this year's.

// ---------------------------------------------------------------------------
// Statuses
// ---------------------------------------------------------------------------
//
//   draft → submitted → accepted   → confirmed / declined
//                     → waitlisted → accepted (if a spot opens) / rejected
//                     → rejected
//
// draft       Started, not submitted. The only status the applicant can edit.
// submitted   Applicant hit submit. Set by the server.
// accepted    Offered a spot. Set when organizers release decisions.
// waitlisted  May get a spot later. Set when organizers release decisions.
// rejected    Not offered a spot. Set when organizers release decisions.
// confirmed   Accepted and RSVP'd yes. Set by the server on RSVP.
// declined    Accepted but RSVP'd no. Set by the server on RSVP.

export const APPLICATION_STATUSES = [
  "draft",
  "submitted",
  "accepted",
  "waitlisted",
  "rejected",
  "confirmed",
  "declined",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

// What organizers can pick in the Sheet's Decision column.
export const DECISIONS = ["accepted", "waitlisted", "rejected"] as const;

export type Decision = (typeof DECISIONS)[number];

export function isDecision(value: unknown): value is Decision {
  return DECISIONS.includes(value as Decision);
}

// Whether releasing a decision may move an applicant out of their current
// status. Decisions apply to submitted or waitlisted applicants only, so a
// release can never undo an acceptance someone has already seen or RSVP'd to.
export function canApplyDecision(
  current: ApplicationStatus,
  decision: Decision
): boolean {
  if (current === "submitted") return true;
  if (current === "waitlisted") return decision !== "waitlisted";
  return false;
}

// ---------------------------------------------------------------------------
// RSVP
// ---------------------------------------------------------------------------

// The last moment accepted applicants can confirm or decline, as an ISO
// timestamp with its time zone, e.g. "2027-01-15T23:59:00-08:00". null means
// no deadline has been set yet, so RSVPs stay open.
export const RSVP_DEADLINE: string | null = null;

export function isRsvpOpen(now: Date = new Date()): boolean {
  return RSVP_DEADLINE === null || now.getTime() <= Date.parse(RSVP_DEADLINE);
}

// What an accepted applicant can answer.
export const RSVP_CHOICES = ["confirmed", "declined"] as const;

export type RsvpChoice = (typeof RSVP_CHOICES)[number];

export const RSVP_TEXT_MAX_LENGTH = 100;

// The AMS waiver, which has a signature line for a parent or guardian.
export const WAIVER_URL =
  "https://docs.google.com/document/d/1oCZjCkPWIiH0sSzyLJ-i1R8dmtWS7udX/edit";

// ---------------------------------------------------------------------------
// Fields
// ---------------------------------------------------------------------------

export const AGE_RANGES = ["<18", "18–25", ">25"] as const;
export const YEAR_LEVELS = ["1", "2", "3", "4", "5", "6+", "N/A"] as const;
// MLH's standard "level of study" list.
export const LEVELS_OF_STUDY = [
  "Less than Secondary / High School",
  "Secondary / High School",
  "Undergraduate University (2 year - community college or similar)",
  "Undergraduate University (3+ year)",
  "Graduate University (Masters, Professional, Doctoral, etc)",
  "Code School / Bootcamp",
  "Other Vocational / Trade Program or Apprenticeship",
  "Post Doctorate",
  "Other",
  "I'm not currently a student",
  "Prefer not to answer",
] as const;
export const REFERRAL_SOURCES = [
  "Instagram",
  "LinkedIn",
  "Word of mouth",
  "Newsletter",
  "Club",
  "Discord",
  "Devpost",
  "Previous event",
  "Website",
  "Other",
] as const;

// Default limit for single-line answers (name, school, etc.). Sheets rejects
// cells over 50,000 characters, so every text field needs some limit.
export const TEXT_MAX_LENGTH = 200;
export const SHORT_ANSWER_MAX_LENGTH = 300;
export const PLAYLIST_SONG_MAX_LENGTH = 150;

// Everything stored for one applicant. The applicant's UID is the Firestore
// document ID, so it isn't a field here.
export type Application = {
  status: ApplicationStatus;
  email: string; // From Firebase Auth, set by the server on submit.
  submittedAt: string | null; // ISO timestamp, set by the server on submit.

  // Personal info (all required)
  firstName: string;
  lastName: string;
  ageRange: (typeof AGE_RANGES)[number] | "";
  pronouns: string; // she/her, he/him, they/them, or free text
  country: string;
  phone: string;

  // Profile (all required)
  school: string;
  levelOfStudy: (typeof LEVELS_OF_STUDY)[number] | ""; // MLH standard list
  major: string;
  yearLevel: (typeof YEAR_LEVELS)[number] | "";

  // Additional info
  hackathonsAttended: number | null; // required
  dietaryRestrictions: string; // required
  referralSource: (typeof REFERRAL_SOURCES)[number] | ""; // optional
  resumeUrl: string; // optional, link to the file in Firebase Storage

  // Short answers (SHORT_ANSWER_MAX_LENGTH chars, all required except the song)
  whyJoin: string;
  hopeToLearn: string;
  recentChallenge: string;
  teamRole: string;
  favouriteBodyOfWater: string;
  playlistSong: string; // optional, PLAYLIST_SONG_MAX_LENGTH chars

  // Consent
  consentUbcCoc: boolean; // required
  consentMlhCoc: boolean; // required
  consentMlhDataSharing: boolean; // required: MLH data sharing, Contest Terms, Privacy Policy
  consentSusEmails: boolean; // optional
  consentPhotos: boolean; // optional
  consentMlhMarketing: boolean; // optional

  // RSVP: set by the server when an accepted applicant confirms or declines.
  // Absent until then, so they're optional.
  rsvpAt?: string; // ISO timestamp
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  consentRsvpForm?: boolean; // the waiver at WAIVER_URL
  under19?: boolean; // needs a parent's signature on the waiver
};

// An application plus the applicant's UID, which is what a Sheet row holds.
export type ApplicationRecord = Application & { uid: string };

// ---------------------------------------------------------------------------
// Opening date and deadline
// ---------------------------------------------------------------------------

// When applications open and close, as ISO timestamps with a time zone
// offset, e.g. "2027-01-15T23:59:00-07:00". Vancouver is -07:00 all year:
// B.C. stopped changing its clocks in 2026. null means there's no opening date
// or no deadline.
//
// Outside these dates, the submit route refuses submissions and the
// application page is read-only. Drafts are kept. An invalid timestamp counts
// as closed, so a typo can't leave applications open by mistake. "TBD" keeps
// them closed until the opening date is decided.
export const APPLICATION_OPENS: string | null = "TBD";
export const APPLICATION_DEADLINE: string | null = null;

export function isApplicationOpen(now = new Date()): boolean {
  const time = now.getTime();

  return (
    (APPLICATION_OPENS === null ||
      time >= new Date(APPLICATION_OPENS).getTime()) &&
    (APPLICATION_DEADLINE === null ||
      time < new Date(APPLICATION_DEADLINE).getTime())
  );
}

// What to tell applicants while applications aren't open.
export function closedMessage(now = new Date()): string {
  if (APPLICATION_OPENS !== null) {
    const opens = new Date(APPLICATION_OPENS);

    if (isNaN(opens.getTime())) return "Applications aren't open yet.";

    if (now.getTime() < opens.getTime()) {
      // Etc/GMT+7 is UTC-7, Vancouver's time. Older browsers still think
      // America/Vancouver changes to UTC-8 in winter.
      const date = opens.toLocaleString("en-CA", {
        timeZone: "Etc/GMT+7",
        dateStyle: "long",
        timeStyle: "short",
      });
      return `Applications open on ${date} (Vancouver time). Refresh this page then to start.`;
    }
  }

  return "Applications are closed.";
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

// The fields the applicant fills in. The server sets the rest (status, email,
// submittedAt, RSVP fields), and resumeUrl stays "" until resume upload is
// built.
export type ApplicantAnswers = Omit<
  Application,
  | "status"
  | "email"
  | "submittedAt"
  | "resumeUrl"
  | "rsvpAt"
  | "emergencyContactName"
  | "emergencyContactPhone"
  | "emergencyContactRelationship"
  | "consentRsvpForm"
  | "under19"
>;

export type ApplicationErrors = Partial<Record<keyof ApplicantAnswers, string>>;

export type ApplicationValidation =
  | { ok: true; application: ApplicantAnswers }
  | { ok: false; errors: ApplicationErrors };

type TextField = {
  [K in keyof ApplicantAnswers]: ApplicantAnswers[K] extends string ? K : never;
}[keyof ApplicantAnswers];

type ConsentField = {
  [K in keyof ApplicantAnswers]: ApplicantAnswers[K] extends boolean
    ? K
    : never;
}[keyof ApplicantAnswers];

// Checks a submitted application. Shared by the browser (to show errors
// before submitting) and the submit route (the check that counts), so it
// must stay free of Firebase and other server-only imports.
//
// Returns the applicant's answers with strings trimmed. Only known fields are
// copied, so unknown fields and server-set fields (status, email,
// submittedAt, resumeUrl, RSVP fields) in `data` are ignored.
export function validateApplication(data: unknown): ApplicationValidation {
  const input: Record<string, unknown> =
    typeof data === "object" && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};

  const errors: ApplicationErrors = {};
  const tooLong = (max: number) => `Must be ${max} characters or less`;

  const text = (
    field: TextField,
    {
      required = true,
      max = TEXT_MAX_LENGTH,
    }: { required?: boolean; max?: number } = {}
  ): string => {
    const raw = input[field];
    const value = typeof raw === "string" ? raw.trim() : "";

    if (required && value === "") errors[field] = "Required";
    else if (value.length > max) {
      errors[field] = tooLong(max);
    }

    return value;
  };

  const choice = <T extends string>(
    field: TextField,
    options: readonly T[],
    { required = true }: { required?: boolean } = {}
  ): T | "" => {
    const raw = input[field];
    const value = typeof raw === "string" ? raw.trim() : "";

    if (value === "" && !required) return "";
    if (!options.includes(value as T)) {
      errors[field] = "Choose an option";
      return "";
    }

    return value as T;
  };

  const consent = (field: ConsentField, required: boolean): boolean => {
    const value = input[field];

    if (required && value !== true) {
      errors[field] = "You must agree to continue";
    } else if (typeof value !== "boolean") {
      errors[field] = "Required";
    }

    return value === true;
  };

  const hackathonsAttended = (() => {
    const value = input.hackathonsAttended;

    if (value === null || value === undefined) {
      errors.hackathonsAttended = "Required";
      return null;
    }
    if (
      typeof value !== "number" ||
      !Number.isSafeInteger(value) ||
      value < 0
    ) {
      errors.hackathonsAttended = "Must be a whole number, 0 or more";
      return null;
    }

    return value;
  })();

  const short = { max: SHORT_ANSWER_MAX_LENGTH };

  const application: ApplicantAnswers = {
    // Personal info
    firstName: text("firstName"),
    lastName: text("lastName"),
    ageRange: choice("ageRange", AGE_RANGES),
    pronouns: text("pronouns"),
    country: text("country"),
    phone: text("phone"),

    // Profile
    school: text("school"),
    levelOfStudy: choice("levelOfStudy", LEVELS_OF_STUDY),
    major: text("major"),
    yearLevel: choice("yearLevel", YEAR_LEVELS),

    // Additional info
    hackathonsAttended,
    dietaryRestrictions: text("dietaryRestrictions"),
    referralSource: choice("referralSource", REFERRAL_SOURCES, {
      required: false,
    }),

    // Short answers
    whyJoin: text("whyJoin", short),
    hopeToLearn: text("hopeToLearn", short),
    recentChallenge: text("recentChallenge", short),
    teamRole: text("teamRole", short),
    favouriteBodyOfWater: text("favouriteBodyOfWater", short),
    playlistSong: text("playlistSong", {
      required: false,
      max: PLAYLIST_SONG_MAX_LENGTH,
    }),

    // Consent
    consentUbcCoc: consent("consentUbcCoc", true),
    consentMlhCoc: consent("consentMlhCoc", true),
    consentMlhDataSharing: consent("consentMlhDataSharing", true),
    consentSusEmails: consent("consentSusEmails", false),
    consentPhotos: consent("consentPhotos", false),
    consentMlhMarketing: consent("consentMlhMarketing", false),
  };

  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, application };
}

// ---------------------------------------------------------------------------
// Google Sheet layout
// ---------------------------------------------------------------------------

export const SHEET_TAB = "Applications";

type AppColumn = { field: keyof ApplicationRecord; header: string };
type OrganizerColumn = { organizerField: "decision" | "notes"; header: string };

// Column order in the Sheet. Values are written by position, not by header
// name, so row 1 of the Sheet must contain these headers in this exact order.
// To add a column, add it here AND add the header to the Sheet in the same
// position. Add new columns at the end so existing rows stay lined up.
//
// Columns with `field` are written by the server. Columns with
// `organizerField` are edited by organizers and never written by the server.
export const SHEET_COLUMNS = [
  // System
  { field: "uid", header: "UID" },
  { field: "email", header: "Email" },
  { field: "status", header: "Status" },

  // Organizers
  { organizerField: "decision", header: "Decision" },
  { organizerField: "notes", header: "Organizer Notes" },

  { field: "submittedAt", header: "Submitted At" },

  // Personal info
  { field: "firstName", header: "First Name" },
  { field: "lastName", header: "Last Name" },
  { field: "ageRange", header: "Age" },
  { field: "pronouns", header: "Pronouns" },
  { field: "country", header: "Country" },
  { field: "phone", header: "Phone" },

  // Profile
  { field: "school", header: "School" },
  { field: "levelOfStudy", header: "Level of Study" },
  { field: "major", header: "Major" },
  { field: "yearLevel", header: "Year Level" },

  // Additional info
  { field: "hackathonsAttended", header: "Hackathons Attended" },
  { field: "dietaryRestrictions", header: "Dietary Restrictions" },
  { field: "referralSource", header: "Heard About Us" },
  { field: "resumeUrl", header: "Resume" },

  // Short answers
  { field: "hopeToLearn", header: "Hope to Learn" },
  { field: "recentChallenge", header: "Recent Challenge" },
  { field: "teamRole", header: "Team Role" },
  { field: "favouriteBodyOfWater", header: "Favourite Body of Water" },
  { field: "playlistSong", header: "Playlist Song" },

  // Consent
  { field: "consentUbcCoc", header: "UBC Code of Conduct" },
  { field: "consentMlhCoc", header: "MLH Code of Conduct" },
  { field: "consentMlhDataSharing", header: "MLH Data Sharing & Terms" },
  { field: "consentSusEmails", header: "SUS Email Updates" },
  { field: "consentPhotos", header: "Photo Consent" },
  { field: "consentMlhMarketing", header: "MLH Marketing Emails" },

  { field: "whyJoin", header: "Why Join" },

  // RSVP (written by the server when an accepted applicant responds)
  { field: "rsvpAt", header: "RSVP At" },
  { field: "emergencyContactName", header: "Emergency Contact Name" },
  { field: "emergencyContactPhone", header: "Emergency Contact Phone" },
  { field: "emergencyContactRelationship", header: "Emergency Contact Relationship" },
  { field: "consentRsvpForm", header: "RSVP Consent Form" },
  { field: "under19", header: "Under 19" },
] as const satisfies readonly (AppColumn | OrganizerColumn)[];

// Turns a 1-based column number into its letter: 1 → A, 27 → AA.
export function columnLetter(columnNumber: number): string {
  let letters = "";
  let n = columnNumber;

  while (n > 0) {
    const remainder = (n - 1) % 26;
    letters = String.fromCharCode(65 + remainder) + letters;
    n = Math.floor((n - 1) / 26);
  }

  return letters;
}

// Letter of the last column, e.g. "AC".
export const LAST_SHEET_COLUMN = columnLetter(SHEET_COLUMNS.length);

// 0-based position of a column in SHEET_COLUMNS (and in a row read from the
// Sheet).
export function sheetColumnIndex(
  key: AppColumn["field"] | OrganizerColumn["organizerField"]
): number {
  const index = SHEET_COLUMNS.findIndex(
    (column) =>
      ("field" in column && column.field === key) ||
      ("organizerField" in column && column.organizerField === key)
  );

  if (index === -1) throw new Error(`No Sheet column for "${key}"`);
  return index;
}

type CellValue = string | number | boolean;

// A run of side-by-side server-written columns, e.g. A–C or F–AE.
export type AppColumnRun = {
  startLetter: string;
  endLetter: string;
  fields: AppColumn["field"][];
};

// The server-written columns, grouped into runs so the server can update a
// row without touching the organizer columns in between.
export const APP_COLUMN_RUNS: AppColumnRun[] = (() => {
  const runs: AppColumnRun[] = [];
  let current: AppColumnRun | null = null;

  SHEET_COLUMNS.forEach((column, index) => {
    const letter = columnLetter(index + 1);

    if (!("field" in column)) {
      current = null;
      return;
    }

    if (current) {
      current.endLetter = letter;
      current.fields.push(column.field);
    } else {
      current = { startLetter: letter, endLetter: letter, fields: [column.field] };
      runs.push(current);
    }
  });

  return runs;
})();

// The values for a run of server-written columns.
export function toSheetValues(
  record: ApplicationRecord,
  fields: AppColumn["field"][]
): CellValue[] {
  return fields.map((field) => record[field] ?? "");
}
