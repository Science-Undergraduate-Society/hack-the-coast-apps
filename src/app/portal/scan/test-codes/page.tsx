"use client";

import { QRCodeSVG } from "qrcode.react";
import { FAKE_HACKERS } from "@/lib/portal/fakeScanServer";

// Fake hackers' QR codes, one for each case worth testing. Open this on a
// laptop and point the scan page on your phone at it. Remove this page once
// the real scan check is in.
export default function TestCodesPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Test QR codes</h1>
      <p>
        Fake hackers for testing the scan page. The scan page forgets scans when it reloads, so
        everyone starts over each time.
      </p>

      <ul className="grid gap-4 sm:grid-cols-2">
        {FAKE_HACKERS.map((hacker) => (
          <li key={hacker.qrToken} className="flex flex-col items-center gap-2 rounded border p-4">
            {/* White box even in dark mode: scanners need dark-on-light contrast. */}
            <div className="rounded bg-white p-3">
              <QRCodeSVG value={hacker.qrToken} size={180} level="M" title={`Test QR code for ${hacker.name}`} />
            </div>
            <p className="text-lg font-semibold">{hacker.name}</p>
            <p className="text-center text-sm opacity-70">{hacker.note}</p>
          </li>
        ))}
        <li className="flex flex-col items-center gap-2 rounded border p-4">
          <div className="rounded bg-white p-3">
            <QRCodeSVG value="not-a-real-hacker" size={180} level="M" title="Test QR code that matches nobody" />
          </div>
          <p className="text-lg font-semibold">Unknown code</p>
          <p className="text-center text-sm opacity-70">Matches no hacker.</p>
        </li>
      </ul>
    </>
  );
}
