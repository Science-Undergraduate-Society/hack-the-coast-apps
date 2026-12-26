"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { ApplicationStatus } from "@/lib/applicationSchema";
import { getHackerQrInfo } from "@/lib/portal/placeholderData";
import type { HackerQrInfo } from "@/lib/portal/scanContract";

// Why the QR is hidden, for every status except "confirmed".
const hiddenReason: Record<Exclude<ApplicationStatus, "confirmed">, string> = {
  draft: "Submit your application first.",
  submitted: "Your application is still under review.",
  accepted: "You're in! Confirm your spot (RSVP) to get your QR code.",
  waitlisted: "You're on the waitlist. Your QR code appears if a spot opens up and you confirm it.",
  rejected: "QR codes are only for confirmed hackers.",
  declined: "You let us know you can't attend, so there's no QR code for you.",
};

export default function QrPage() {
  const [info, setInfo] = useState<HackerQrInfo | null>(null);
  const [error, setError] = useState("");

  // Client-side on purpose: the real version reads the signed-in hacker's
  // own Firestore docs, like the status page does.
  useEffect(() => {
    let active = true;
    getHackerQrInfo()
      .then((value) => active && setInfo(value))
      .catch((err) => {
        console.error("Failed to load QR info:", err);
        if (active) setError("Could not load your QR code. Please refresh to try again.");
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <p role="alert" className="text-red-600">
        {error}
      </p>
    );
  }

  if (!info) return <p>Loading your QR code…</p>;

  const name = `${info.firstName} ${info.lastName}`.trim();

  if (info.status !== "confirmed" || !info.qrToken) {
    return (
      <>
        <h1 className="text-3xl font-bold">My QR code</h1>
        <section className="rounded border-l-4 border-gray-400 p-5">
          <p className="text-xl font-semibold">Not available yet</p>
          <p className="mt-2">
            {info.status === "confirmed"
              ? "Your QR code is being set up. Check back soon."
              : hiddenReason[info.status]}
          </p>
        </section>
      </>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-bold">My QR code</h1>

      <section className="flex flex-col items-center gap-4 rounded border p-6">
        {/* White box even in dark mode: scanners need dark-on-light contrast. */}
        <div className="rounded bg-white p-4">
          <QRCodeSVG
            value={info.qrToken}
            size={240}
            level="M"
            title={`QR code for ${name}`}
          />
        </div>
        <p className="text-xl font-semibold">{name}</p>
        <p className="text-center text-sm opacity-70">
          Show this at check-in and at every meal. Turn your screen brightness up if it
          won&apos;t scan.
        </p>
      </section>
    </>
  );
}
