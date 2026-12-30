"use client";

import { useEffect, useRef, useState } from "react";
import {
  deleteObject,
  getMetadata,
  ref,
  uploadBytes,
  type StorageError,
} from "firebase/storage";
import { RESUME_MAX_BYTES, resumePath } from "@/lib/applicationSchema";
import { storage } from "@/lib/firebase";

// Uploads the applicant's optional resume straight to Firebase Storage. The
// file isn't part of the draft: the submit route looks for it and sets
// resumeUrl itself, so an applicant can't put their own link in the Sheet.
export default function ResumeField({
  userId,
  busy,
  onBusyChange,
}: {
  userId: string;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  // null means no resume is uploaded.
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Show the resume uploaded on an earlier visit.
  useEffect(() => {
    let active = true;

    getMetadata(ref(storage, resumePath(userId)))
      .then((metadata) => {
        if (active) setFileName(metadata.customMetadata?.name ?? "resume.pdf");
      })
      .catch((error: StorageError) => {
        if (error.code === "storage/object-not-found") return;
        console.error("Failed to check for a resume:", error);
        if (active) {
          setError("Couldn't check for an uploaded resume. Please refresh.");
        }
      });

    return () => {
      active = false;
    };
  }, [userId]);

  async function upload(file: File) {
    setError("");

    if (file.type !== "application/pdf") {
      setError("Your resume must be a PDF");
      return;
    }
    if (file.size > RESUME_MAX_BYTES) {
      setError("Your resume must be 5 MB or smaller");
      return;
    }

    onBusyChange(true);

    try {
      await uploadBytes(ref(storage, resumePath(userId)), file, {
        contentType: file.type,
        customMetadata: { name: file.name },
      });
      setFileName(file.name);
    } catch (error) {
      console.error("Failed to upload resume:", error);
      setError("Couldn't upload your resume. Please try again.");
    } finally {
      onBusyChange(false);
    }
  }

  async function remove() {
    setError("");
    onBusyChange(true);

    try {
      await deleteObject(ref(storage, resumePath(userId)));
      setFileName(null);
    } catch (error) {
      console.error("Failed to remove resume:", error);
      setError("Couldn't remove your resume. Please try again.");
    } finally {
      onBusyChange(false);
    }
  }

  return (
    <div>
      <label htmlFor="resume" className="mb-2 block font-medium">
        Resume (optional)
      </label>

      {/* TODO: Replace with the official wording once the team confirms who
          resumes are shared with. */}
      <p id="resume-help" className="mb-2 text-sm opacity-70">
        PDF, up to 5 MB. Uploaded resumes may be shared with recruiters.
      </p>

      <input
        ref={inputRef}
        id="resume"
        type="file"
        accept="application/pdf"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Clear the input so picking the same file again still uploads it.
          e.target.value = "";
          if (file) void upload(file);
        }}
        className="hidden"
      />

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          aria-describedby="resume-help"
          className="rounded border px-4 py-2 disabled:opacity-50"
        >
          {fileName ? "Replace resume" : "Upload resume"}
        </button>

        {fileName && (
          <button
            type="button"
            onClick={() => void remove()}
            disabled={busy}
            className="underline disabled:opacity-50"
          >
            Remove
          </button>
        )}
      </div>

      <p role="status" className="mt-2 break-all text-sm">
        {busy ? "Working…" : fileName && `✓ ${fileName}`}
      </p>

      {error && (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
