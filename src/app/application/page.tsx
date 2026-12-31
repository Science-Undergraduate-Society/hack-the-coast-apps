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
  closedMessage,
  isApplicationOpen,
  validateApplication,
  type ApplicantAnswers,
  type ApplicationErrors,
  type ApplicationStatus,
} from "@/lib/applicationSchema";

import DiveShell from "./DiveShell";


// What the applicant can edit and what autosave writes to applications/{uid}.
// Server-only fields (email, submittedAt) are left out, and so is resumeUrl
// until the team decides how resume upload works.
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
  whyJoin: "",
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

          console.log("SAVE", db.app.options.projectId, userId, snapshot.status, Object.keys(snapshot));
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
    if (!user || submitting || isLocked) return;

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
          <p className="font-medium">{closedMessage()}</p>
        </div>
      )}

      {errorCount > 0 && (
        <p role="alert" className="rounded border border-red-600 p-4 text-red-600">
          Please fix {errorCount} {errorCount === 1 ? "field" : "fields"}.
        </p>
      )}

      <DiveShell
        draft={draft}
        errors={fieldErrors}
        locked={isLocked}
        submitted={isSubmitted}
        submitting={submitting}
        submitError={submitError}
        update={updateField}
        showErrors={showFieldErrors}
        onSubmit={() => void submitApplication()}
        onSave={() => void saveDraft({ ...draft }, versionRef.current)}
      />

      </main>
  );
}
