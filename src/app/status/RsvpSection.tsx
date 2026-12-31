"use client";

import { useState, type FormEvent } from "react";
import { auth } from "@/lib/firebase";
import {
  RSVP_DEADLINE,
  RSVP_TEXT_MAX_LENGTH,
  WAIVER_URL,
  isRsvpOpen,
  type RsvpChoice,
} from "@/lib/applicationSchema";

type Mode = "choose" | "confirm" | "decline";

// Confirm / Decline for accepted applicants. Sends the answer to /api/rsvp,
// then tells the status page the new status.
export default function RsvpSection({
  onRsvp,
}: {
  onRsvp: (status: RsvpChoice) => void;
}) {
  const [mode, setMode] = useState<Mode>("choose");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactRelationship, setContactRelationship] = useState("");
  const [consent, setConsent] = useState(false);
  const [under19, setUnder19] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const open = isRsvpOpen();

  async function sendRsvp(choice: RsvpChoice) {
    if (submitting) return;

    setSubmitting(true);
    setError("");

    try {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error("Please sign in again.");
      }

      const token = await currentUser.getIdToken();

      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          choice === "confirmed"
            ? {
                choice,
                emergencyContactName: contactName,
                emergencyContactPhone: contactPhone,
                emergencyContactRelationship: contactRelationship,
                consentRsvpForm: consent,
                under19: under19 === "yes",
              }
            : { choice }
        ),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "RSVP failed.");
      }

      onRsvp(result.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : "RSVP failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleConfirm(e: FormEvent) {
    e.preventDefault();
    void sendRsvp("confirmed");
  }

  return (
    <section className="space-y-4 rounded border p-5">
      <h2 className="text-lg font-semibold">Confirm your spot</h2>

      <p className="text-sm opacity-70">
        {RSVP_DEADLINE
          ? `Please respond by ${new Date(RSVP_DEADLINE).toLocaleString()}.`
          : "The RSVP deadline hasn't been set yet."}
      </p>

      {!open && (
        <p role="alert" className="text-red-600">
          The RSVP deadline has passed.
        </p>
      )}

      {open && mode === "choose" && (
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setMode("confirm")}
            className="flex-1 rounded bg-blue-600 p-3 text-white"
          >
            Confirm
          </button>

          <button
            type="button"
            onClick={() => setMode("decline")}
            className="flex-1 rounded border p-3"
          >
            Decline
          </button>
        </div>
      )}

      {open && mode === "confirm" && (
        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label htmlFor="contactName" className="mb-2 block font-medium">
              Emergency contact name
            </label>
            <input
              id="contactName"
              required
              maxLength={RSVP_TEXT_MAX_LENGTH}
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="w-full rounded border p-3"
            />
          </div>

          <div>
            <label htmlFor="contactPhone" className="mb-2 block font-medium">
              Emergency contact phone
            </label>
            <input
              id="contactPhone"
              type="tel"
              required
              maxLength={RSVP_TEXT_MAX_LENGTH}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full rounded border p-3"
            />
          </div>

          <div>
            <label
              htmlFor="contactRelationship"
              className="mb-2 block font-medium"
            >
              Relationship to you
            </label>
            <input
              id="contactRelationship"
              required
              maxLength={RSVP_TEXT_MAX_LENGTH}
              value={contactRelationship}
              onChange={(e) => setContactRelationship(e.target.value)}
              placeholder="e.g. Parent, sibling, friend"
              className="w-full rounded border p-3"
            />
          </div>

          <div>
            <label htmlFor="under19" className="mb-2 block font-medium">
              Will you be under 19 on February 27, 2027?
            </label>
            <select
              id="under19"
              required
              value={under19}
              onChange={(e) => setUnder19(e.target.value)}
              className="w-full rounded border p-3"
            >
              <option value="">Select an answer</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>

          {under19 === "yes" && (
            <p className="text-sm">
              Please print the waiver, sign it with a parent or guardian, and
              bring it to check-in.
            </p>
          )}

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1"
            />
            <span>
              I have read and agree to the{" "}
              <a
                href={WAIVER_URL}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Hack the Coast waiver
              </a>
              .
            </span>
          </label>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded bg-blue-600 p-3 text-white disabled:opacity-50"
            >
              {submitting ? "Confirming..." : "Confirm my spot"}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => setMode("choose")}
              className="rounded border p-3 disabled:opacity-50"
            >
              Back
            </button>
          </div>
        </form>
      )}

      {open && mode === "decline" && (
        <div className="space-y-4">
          <p>
            Are you sure? Declining gives up your spot, and you won&apos;t be
            able to change your answer.
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void sendRsvp("declined")}
              className="flex-1 rounded bg-red-600 p-3 text-white disabled:opacity-50"
            >
              {submitting ? "Declining..." : "Yes, decline my spot"}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => setMode("choose")}
              className="rounded border p-3 disabled:opacity-50"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </section>
  );
}
