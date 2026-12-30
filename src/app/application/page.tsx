"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  AGE_RANGES,
  APPLICATION_STATUSES,
  LEVELS_OF_STUDY,
  PLAYLIST_SONG_MAX_LENGTH,
  REFERRAL_SOURCES,
  SHORT_ANSWER_MAX_LENGTH,
  TEXT_MAX_LENGTH,
  YEAR_LEVELS,
  isApplicationOpen,
  validateApplication,
  type ApplicantAnswers,
  type ApplicationErrors,
  type ApplicationStatus,
} from "@/lib/applicationSchema";
import ResumeField from "./ResumeField";

// What the applicant can edit and what autosave writes to applications/{uid}.
// Server-only fields (email, submittedAt, resumeUrl) are left out.
//
// firestore.rules (hasOnlyDraftFields) must list exactly these fields.
//
// status is whatever the loaded doc says. The applicant can only save while
// it's "draft"; after that the form is read-only.
type ApplicationDraft = ApplicantAnswers & { status: ApplicationStatus };

type SaveStatus = "saved" | "unsaved" | "saving" | "error";

const emptyDraft: ApplicationDraft = {
  status: "draft",

  // Personal info
  firstName: "",
  lastName: "",
  ageRange: "",
  pronouns: "",
  country: "",
  phone: "",

  // Profile
  school: "",
  levelOfStudy: "",
  major: "",
  yearLevel: "",

  // Additional info
  hackathonsAttended: null,
  dietaryRestrictions: "",
  referralSource: "",

  // Short answers
  hopeToLearn: "",
  recentChallenge: "",
  teamRole: "",
  favouriteBodyOfWater: "",
  playlistSong: "",

  // Consent
  consentUbcCoc: false,
  consentMlhCoc: false,
  consentMlhDataSharing: false,
  consentSusEmails: false,
  consentPhotos: false,
  consentMlhMarketing: false,
};

const draftFields = Object.keys(emptyDraft) as (keyof ApplicationDraft)[];

// Builds form state from a saved Firestore doc, keeping only known fields.
// Older drafts may contain fields that were removed from the form (e.g.
// whyAttend, currentStep). Dropping them here means the next setDoc removes
// them from Firestore, instead of every save failing the security rules.
function draftFromDoc(data: Record<string, unknown>): ApplicationDraft {
  const draft: Record<string, unknown> = { ...emptyDraft };

  for (const field of draftFields) {
    if (field in data) {
      draft[field] = data[field];
    }
  }

  // An unknown status can't be a draft the rules would let us save.
  if (!APPLICATION_STATUSES.includes(draft.status as ApplicationStatus)) {
    draft.status = "submitted";
  }

  return draft as ApplicationDraft;
}

// How long to wait after the last edit before autosaving. Every save counts
// towards Firestore's free limit of 20,000 writes a day, shared by everyone.
const AUTOSAVE_DELAY_MS = 3000;

const PRONOUN_SUGGESTIONS = ["she/her", "he/him", "they/them"];

const inputClass = "w-full rounded border p-3";
const labelClass = "mb-2 block font-medium";

// Accessibility props that tie an input to its error message.
function errorProps(id: string, error?: string) {
  return error
    ? { "aria-invalid": true, "aria-describedby": `${id}-error` }
    : {};
}

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;

  return (
    <p id={`${id}-error`} className="mt-1 text-sm text-red-600">
      {error}
    </p>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  maxLength = TEXT_MAX_LENGTH,
  list,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "tel";
  placeholder?: string;
  maxLength?: number;
  list?: string;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>

      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        list={list}
        className={inputClass}
        {...errorProps(id, error)}
      />

      <FieldError id={id} error={error} />
    </div>
  );
}

function SelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: T | "";
  options: readonly T[];
  onChange: (value: T | "") => void;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>

      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T | "")}
        className={inputClass}
        {...errorProps(id, error)}
      >
        <option value="">Select…</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>

      <FieldError id={id} error={error} />
    </div>
  );
}

function ShortAnswerField({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>

      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={SHORT_ANSWER_MAX_LENGTH}
        rows={5}
        className={inputClass}
        {...errorProps(id, error)}
      />

      <FieldError id={id} error={error} />

      <p className="mt-1 text-right text-sm opacity-60">
        {value.length}/{SHORT_ANSWER_MAX_LENGTH} characters
      </p>
    </div>
  );
}

function ConsentCheckbox({
  id,
  label,
  checked,
  onChange,
  error,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-1"
          {...errorProps(id, error)}
        />

        <label htmlFor={id}>{label}</label>
      </div>

      <FieldError id={id} error={error} />
    </div>
  );
}

export default function ApplicationPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [draft, setDraft] = useState<ApplicationDraft>(emptyDraft);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [loadError, setLoadError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ApplicationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [submitError, setSubmitError] = useState("");
  // The server said applications are closed, even if our clock disagrees.
  const [serverClosed, setServerClosed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  // Sign-out was stopped because saving failed. Signing out again discards
  // the unsaved changes, so a save that keeps failing can't trap anyone.
  const [signOutBlocked, setSignOutBlocked] = useState(false);

  // Track edits so loading a draft doesn't trigger autosave.
  const versionRef = useRef(0);
  const savedVersionRef = useRef(0);

  // Keep Firestore writes in order.
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  // The autosave that's waiting for its timer, so it can run early if the
  // applicant leaves the page.
  const pendingSaveRef = useRef<(() => void) | null>(null);

  // Set synchronously on submit click so a pending autosave can't start.
  const submittingRef = useRef(false);

  // Scroll to the first error after the next render that shows errors.
  const focusErrorRef = useRef(false);

  const isSubmitted = draft.status !== "draft";
  const isClosed = !isSubmitted && (serverClosed || !isApplicationOpen());
  const isLocked = isSubmitted || isClosed;

  // Load the applicant's saved draft.
  useEffect(() => {
    let active = true;
    let requestId = 0;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      const id = ++requestId;

      setLoading(true);
      setUser(currentUser);
      setDraft({ ...emptyDraft });
      setLoadError("");
      setSaveStatus("saved");
      setFieldErrors({});
      setSubmitError("");
      setServerClosed(false);
      setSignOutBlocked(false);
      versionRef.current = 0;
      savedVersionRef.current = 0;

      if (!currentUser) {
        setLoading(false);
        return;
      }

      try {
        const snapshot = await getDoc(
          doc(db, "applications", currentUser.uid)
        );

        if (
          !active ||
          id !== requestId ||
          auth.currentUser?.uid !== currentUser.uid
        ) {
          return;
        }

        if (snapshot.exists()) {
          setDraft(draftFromDoc(snapshot.data()));
        }
      } catch (error) {
        console.error("Failed to load application:", error);

        if (active && id === requestId) {
          setLoadError(
            "Could not load your application. Please refresh before editing."
          );
        }
      } finally {
        if (active && id === requestId) {
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
      requestId++;
      unsubscribe();
    };
  }, []);

  function updateField<K extends keyof ApplicationDraft>(
    field: K,
    value: ApplicationDraft[K]
  ) {
    versionRef.current += 1;

    setDraft((previous) => ({
      ...previous,
      [field]: value,
    }));

    setFieldErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field as keyof ApplicationErrors];
      return next;
    });

    setSignOutBlocked(false);
    setSaveStatus("unsaved");
  }

  const saveDraft = useCallback(
    async (snapshot: ApplicationDraft, version: number) => {
      if (!user || loadError) return;
      if (snapshot.status !== "draft" || submittingRef.current) return;

      const userId = user.uid;

      if (version <= savedVersionRef.current) return;

      setSaveStatus("saving");

      // Serialize writes to avoid older saves overwriting newer ones.
      const operation = saveQueueRef.current
        .catch(() => {
          // A failed save should not block later attempts.
        })
        .then(async () => {
          if (auth.currentUser?.uid !== userId) return;

          await setDoc(
            doc(db, "applications", userId),
            snapshot
          );

          if (auth.currentUser?.uid !== userId) return;

          savedVersionRef.current = Math.max(
            savedVersionRef.current,
            version
          );

          if (version === versionRef.current) {
            setSaveStatus("saved");
          }
        });

      saveQueueRef.current = operation;

      try {
        await operation;
      } catch (error) {
        console.error("Failed to save application:", error);

        if (
          auth.currentUser?.uid === userId &&
          version === versionRef.current
        ) {
          setSaveStatus("error");
        }
      }
    },
    [user, loadError]
  );

  // Autosave shortly after the applicant stops typing.
  useEffect(() => {
    pendingSaveRef.current = null;

    if (loading || !user || loadError) return;
    if (isLocked || submitting) return;
    if (saveStatus !== "unsaved") return;

    const snapshot = { ...draft };
    const version = versionRef.current;

    const save = () => {
      pendingSaveRef.current = null;
      void saveDraft(snapshot, version);
    };

    pendingSaveRef.current = save;
    const timer = window.setTimeout(save, AUTOSAVE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [
    draft,
    user,
    loading,
    loadError,
    isLocked,
    submitting,
    saveStatus,
    saveDraft,
  ]);

  // Don't wait for the timer if the applicant switches tabs, closes the page
  // or follows a link to another page.
  useEffect(() => {
    const saveNow = () => pendingSaveRef.current?.();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") saveNow();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      saveNow();
    };
  }, []);

  // Scroll to the first field with an error, once the form is enabled again.
  useEffect(() => {
    if (!focusErrorRef.current || submitting) return;
    focusErrorRef.current = false;

    const firstField = draftFields.find((field) => field in fieldErrors);
    const element = firstField && document.getElementById(firstField);

    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      element.focus({ preventScroll: true });
    }
  }, [fieldErrors, submitting]);

  function showFieldErrors(errors: ApplicationErrors) {
    focusErrorRef.current = true;
    setFieldErrors(errors);
  }

  // Waits for queued saves, then writes the current draft. Always writes,
  // even if nothing changed, so the doc the server validates is exactly the
  // draft validated here (older docs may be missing fields that the form
  // fills with defaults). Throws if the save fails.
  async function saveForSubmit(userId: string) {
    const snapshot: ApplicationDraft = { ...draft, status: "draft" };
    const version = versionRef.current;

    const operation = saveQueueRef.current
      .catch(() => {
        // An earlier failed save doesn't matter; this one replaces it.
      })
      .then(async () => {
        if (auth.currentUser?.uid !== userId) {
          throw new Error("Signed-in user changed");
        }

        await setDoc(doc(db, "applications", userId), snapshot);
      });

    saveQueueRef.current = operation;
    await operation;

    savedVersionRef.current = Math.max(savedVersionRef.current, version);
    setSaveStatus("saved");
  }

  async function submitApplication() {
    if (!user || submitting || resumeBusy || isLocked) return;

    setSubmitError("");

    const validation = validateApplication(draft);

    if (!validation.ok) {
      showFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setSubmitting(true);

    try {
      try {
        await saveForSubmit(user.uid);
      } catch (error) {
        console.error("Failed to save before submitting:", error);

        // The rules refuse saves once the doc isn't a draft, e.g. if it was
        // submitted from another tab. Show that instead of a save error.
        const snapshot = await getDoc(doc(db, "applications", user.uid))
          .catch(() => null);
        const status = snapshot?.get("status");

        if (status !== undefined && status !== "draft") {
          setDraft((previous) => ({ ...previous, status: "submitted" }));
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          setSubmitError(
            "Couldn't save your latest changes. Please try again."
          );
        }
        return;
      }

      const token = await user.getIdToken();
      const response = await fetch("/api/applications/submit", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result: { errors?: ApplicationErrors } = await response
        .json()
        .catch(() => ({}));

      if (response.ok || response.status === 409) {
        // 409 means it was already submitted, e.g. from another tab.
        setDraft((previous) => ({ ...previous, status: "submitted" }));
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (response.status === 400 && result.errors) {
        showFieldErrors(result.errors);
      } else if (response.status === 403) {
        setServerClosed(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setSubmitError("Something went wrong. Please try again.");
      }
    } catch (error) {
      console.error("Failed to submit application:", error);
      setSubmitError("Something went wrong. Please try again.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);

    try {
      // Save unsaved edits first; after sign-out they can't be saved.
      if (!isLocked && versionRef.current > savedVersionRef.current) {
        await saveDraft({ ...draft }, versionRef.current);

        // saveDraft reports failures through saveStatus instead of throwing.
        if (
          versionRef.current > savedVersionRef.current &&
          !signOutBlocked
        ) {
          setSignOutBlocked(true);
          setSigningOut(false);
          return;
        }
      }

      await signOut(auth);
      router.push("/login");
    } catch (error) {
      console.error("Failed to sign out:", error);
      setSigningOut(false);
    }
  }

  const nav = (
    <nav className="flex items-center justify-between text-sm">
      <Link href="/status" className="underline">
        Application status
      </Link>

      <button
        type="button"
        onClick={() => void handleSignOut()}
        disabled={signingOut || submitting}
        className="underline disabled:opacity-50"
      >
        {signingOut ? "Signing out…" : "Sign out"}
      </button>
    </nav>
  );

  if (loading) {
    return (
      <main className="p-8">
        Loading your application...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="mb-4 text-3xl font-bold">
          Hack the Coast Application
        </h1>

        <p>Please sign in to continue.</p>

        <Link
          href="/login"
          className="mt-4 inline-block underline"
        >
          Go to Login
        </Link>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto max-w-xl space-y-4 p-8">
        {nav}

        <h1 className="text-2xl font-bold">
          Unable to load application
        </h1>

        <p role="alert" className="text-red-600">
          {loadError}
        </p>
      </main>
    );
  }

  const statusMessages: Record<SaveStatus, string> = {
    saved: "✓ All changes saved",
    unsaved: "Unsaved changes",
    saving: "Saving...",
    error: "Save failed. Please retry.",
  };

  const errorCount = Object.keys(fieldErrors).length;

  return (
    <main className="mx-auto max-w-xl space-y-6 p-8">
      {nav}

      <header>
        <h1 className="text-3xl font-bold">
          Hack the Coast Application
        </h1>

        <p className="mt-2 text-sm opacity-70">
          Signed in as {user.email}
        </p>

        {!isLocked && (
          <p
            role="status"
            aria-live="polite"
            className={`mt-3 text-sm ${
              saveStatus === "error"
                ? "text-red-600"
                : saveStatus === "saved"
                  ? "text-green-600"
                  : "opacity-70"
            }`}
          >
            {statusMessages[saveStatus]}
          </p>
        )}

        {signOutBlocked && saveStatus === "error" && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            Your latest changes couldn&apos;t be saved, so you&apos;re still
            signed in. Retry the save, or sign out again to discard them.
          </p>
        )}
      </header>

      {isSubmitted && (
        <div
          role="status"
          className="rounded border border-green-600 p-4"
        >
          <p className="font-medium">Your application has been submitted.</p>
          <Link href="/status" className="mt-2 inline-block underline">
            Check your application status
          </Link>
        </div>
      )}

      {isClosed && (
        <div role="status" className="rounded border border-gray-400 p-4">
          <p className="font-medium">Applications are closed.</p>
        </div>
      )}

      {errorCount > 0 && (
        <p role="alert" className="rounded border border-red-600 p-4 text-red-600">
          Please fix {errorCount} {errorCount === 1 ? "field" : "fields"}.
        </p>
      )}

      {/* Disabling the fieldset makes every input inside it read-only. */}
      <fieldset disabled={isLocked || submitting} className="space-y-6">
        <section className="space-y-5">
          <h2 className="text-xl font-semibold">Personal info</h2>

          <TextField
            id="firstName"
            error={fieldErrors.firstName}
            label="First Name"
            value={draft.firstName}
            onChange={(value) => updateField("firstName", value)}
            placeholder="Enter your first name"
          />

          <TextField
            id="lastName"
            error={fieldErrors.lastName}
            label="Last Name"
            value={draft.lastName}
            onChange={(value) => updateField("lastName", value)}
            placeholder="Enter your last name"
          />

          <SelectField
            id="ageRange"
            error={fieldErrors.ageRange}
            label="Age"
            value={draft.ageRange}
            options={AGE_RANGES}
            onChange={(value) => updateField("ageRange", value)}
          />

          <TextField
            id="pronouns"
            error={fieldErrors.pronouns}
            label="Pronouns"
            value={draft.pronouns}
            onChange={(value) => updateField("pronouns", value)}
            placeholder="e.g. they/them"
            list="pronoun-suggestions"
          />
          <datalist id="pronoun-suggestions">
            {PRONOUN_SUGGESTIONS.map((pronoun) => (
              <option key={pronoun} value={pronoun} />
            ))}
          </datalist>

          <TextField
            id="country"
            error={fieldErrors.country}
            label="Country of Residence"
            value={draft.country}
            onChange={(value) => updateField("country", value)}
            placeholder="e.g. Canada"
          />

          <TextField
            id="phone"
            error={fieldErrors.phone}
            type="tel"
            label="Phone Number"
            value={draft.phone}
            onChange={(value) => updateField("phone", value)}
            placeholder="e.g. 604-555-0123"
          />
        </section>

        <section className="space-y-5">
          <h2 className="text-xl font-semibold">Profile</h2>

          <TextField
            id="school"
            error={fieldErrors.school}
            label="School"
            value={draft.school}
            onChange={(value) => updateField("school", value)}
            placeholder="e.g. University of British Columbia"
          />

          <SelectField
            id="levelOfStudy"
            error={fieldErrors.levelOfStudy}
            label="Level of Study"
            value={draft.levelOfStudy}
            options={LEVELS_OF_STUDY}
            onChange={(value) => updateField("levelOfStudy", value)}
          />

          <TextField
            id="major"
            error={fieldErrors.major}
            label="Major"
            value={draft.major}
            onChange={(value) => updateField("major", value)}
            placeholder="e.g. Computer Science"
          />

          <SelectField
            id="yearLevel"
            error={fieldErrors.yearLevel}
            label="Year Level"
            value={draft.yearLevel}
            options={YEAR_LEVELS}
            onChange={(value) => updateField("yearLevel", value)}
          />
        </section>

        <section className="space-y-5">
          <h2 className="text-xl font-semibold">Additional info</h2>

          <div>
            <label htmlFor="hackathonsAttended" className={labelClass}>
              How many hackathons have you attended?
            </label>

            <input
              id="hackathonsAttended"
              type="number"
              min={0}
              step={1}
              value={draft.hackathonsAttended ?? ""}
              onChange={(e) => {
                const count = e.target.valueAsNumber;
                updateField(
                  "hackathonsAttended",
                  Number.isFinite(count) ? count : null
                );
              }}
              className={inputClass}
              {...errorProps("hackathonsAttended", fieldErrors.hackathonsAttended)}
            />

            <FieldError
              id="hackathonsAttended"
              error={fieldErrors.hackathonsAttended}
            />
          </div>

          <TextField
            id="dietaryRestrictions"
            error={fieldErrors.dietaryRestrictions}
            label="Dietary Restrictions"
            value={draft.dietaryRestrictions}
            onChange={(value) => updateField("dietaryRestrictions", value)}
            placeholder="e.g. None, vegetarian, nut allergy"
          />

          <SelectField
            id="referralSource"
            error={fieldErrors.referralSource}
            label="How did you hear about Hack the Coast? (optional)"
            value={draft.referralSource}
            options={REFERRAL_SOURCES}
            onChange={(value) => updateField("referralSource", value)}
          />

          <ResumeField
            userId={user.uid}
            busy={resumeBusy}
            onBusyChange={setResumeBusy}
          />
        </section>

        <section className="space-y-5">
          <h2 className="text-xl font-semibold">Short answers</h2>

          {/* TODO: Replace these labels with the exact wording from last
              year's application (or this year's, once the team confirms). */}
          <ShortAnswerField
            id="hopeToLearn"
            error={fieldErrors.hopeToLearn}
            label="What do you hope to learn at Hack the Coast?"
            value={draft.hopeToLearn}
            onChange={(value) => updateField("hopeToLearn", value)}
          />

          <ShortAnswerField
            id="recentChallenge"
            error={fieldErrors.recentChallenge}
            label="Tell us about a recent challenge you faced and how you approached it."
            value={draft.recentChallenge}
            onChange={(value) => updateField("recentChallenge", value)}
          />

          <ShortAnswerField
            id="teamRole"
            error={fieldErrors.teamRole}
            label="What role do you usually take on in a team?"
            value={draft.teamRole}
            onChange={(value) => updateField("teamRole", value)}
          />

          <ShortAnswerField
            id="favouriteBodyOfWater"
            error={fieldErrors.favouriteBodyOfWater}
            label="What's your favourite body of water, and why?"
            value={draft.favouriteBodyOfWater}
            onChange={(value) => updateField("favouriteBodyOfWater", value)}
          />

          <TextField
            id="playlistSong"
            error={fieldErrors.playlistSong}
            label="What song would you add to the hackathon playlist? (optional)"
            value={draft.playlistSong}
            onChange={(value) => updateField("playlistSong", value)}
            maxLength={PLAYLIST_SONG_MAX_LENGTH}
            placeholder="Song – Artist"
          />
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Consent</h2>

          {/* TODO: Replace these labels with the official consent wording and
              link each Code of Conduct, the MLH Contest Terms and the MLH
              Privacy Policy. */}
          <ConsentCheckbox
            id="consentUbcCoc"
            error={fieldErrors.consentUbcCoc}
            label="I agree to the UBC Code of Conduct (required)"
            checked={draft.consentUbcCoc}
            onChange={(checked) => updateField("consentUbcCoc", checked)}
          />

          <ConsentCheckbox
            id="consentMlhCoc"
            error={fieldErrors.consentMlhCoc}
            label="I agree to the MLH Code of Conduct (required)"
            checked={draft.consentMlhCoc}
            onChange={(checked) => updateField("consentMlhCoc", checked)}
          />

          <ConsentCheckbox
            id="consentMlhDataSharing"
            error={fieldErrors.consentMlhDataSharing}
            label="I authorize MLH to receive my application information, and I agree to the MLH Contest Terms and Privacy Policy (required)"
            checked={draft.consentMlhDataSharing}
            onChange={(checked) =>
              updateField("consentMlhDataSharing", checked)
            }
          />

          <ConsentCheckbox
            id="consentSusEmails"
            error={fieldErrors.consentSusEmails}
            label="I'd like to receive emails from the Science Undergraduate Society"
            checked={draft.consentSusEmails}
            onChange={(checked) => updateField("consentSusEmails", checked)}
          />

          <ConsentCheckbox
            id="consentPhotos"
            error={fieldErrors.consentPhotos}
            label="I consent to being photographed and recorded at the event"
            checked={draft.consentPhotos}
            onChange={(checked) => updateField("consentPhotos", checked)}
          />

          <ConsentCheckbox
            id="consentMlhMarketing"
            error={fieldErrors.consentMlhMarketing}
            label="I'd like to receive occasional emails from MLH about events and opportunities"
            checked={draft.consentMlhMarketing}
            onChange={(checked) => updateField("consentMlhMarketing", checked)}
          />
        </section>

      </fieldset>

      {!isLocked && (
        <div className="space-y-3">
          {/* Manual save backup */}
          <button
            type="button"
            onClick={() =>
              void saveDraft({ ...draft }, versionRef.current)
            }
            disabled={saveStatus === "saving" || submitting}
            className="w-full rounded border border-blue-600 px-5 py-3 font-medium text-blue-600 disabled:opacity-50"
          >
            {saveStatus === "error"
              ? "Retry Save"
              : "Save Progress"}
          </button>

          <p className="text-center text-sm opacity-60">
            Your changes are saved automatically after you stop typing.
          </p>

          <button
            type="button"
            onClick={() => void submitApplication()}
            disabled={submitting || resumeBusy}
            className="w-full rounded bg-blue-600 px-5 py-3 font-medium text-white disabled:opacity-50"
          >
            {submitting ? "Submitting…" : "Submit Application"}
          </button>

          {submitError && (
            <p role="alert" className="text-center text-sm text-red-600">
              {submitError}
            </p>
          )}
        </div>
      )}
    </main>
  );
}
