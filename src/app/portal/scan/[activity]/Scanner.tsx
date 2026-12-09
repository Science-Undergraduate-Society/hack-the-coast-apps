"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import type QrScanner from "qr-scanner";
import { recordScan, undoScan } from "@/lib/portal/fakeScanServer";
import { scanFailureMessage, type RecordScanResult } from "@/lib/portal/scanContract";

// While the same code stays in front of the camera, ignore it until it has
// been out of view this long. Stops one QR code from being scanned twice.
const SAME_CODE_COOLDOWN_MS = 4000;

type UndoState = "idle" | "undoing" | "undone" | "failed";

export default function Scanner({ activity }: { activity: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const busyRef = useRef(false);
  const lastCodeRef = useRef<{ code: string; at: number } | null>(null);

  const [cameraError, setCameraError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RecordScanResult | null>(null);
  const [requestError, setRequestError] = useState("");
  const [undo, setUndo] = useState<UndoState>("idle");
  const [typedCode, setTypedCode] = useState("");

  async function check(rawCode: string, fromCamera: boolean) {
    const code = rawCode.trim();
    if (!code || busyRef.current) return;

    if (fromCamera) {
      const now = Date.now();
      const last = lastCodeRef.current;
      lastCodeRef.current = { code, at: now };
      if (last && last.code === code && now - last.at < SAME_CODE_COOLDOWN_MS) return;
    }

    busyRef.current = true;
    setBusy(true);
    setRequestError("");
    setUndo("idle");
    try {
      const res = await recordScan({ qrToken: code, activity });
      setResult(res);
      navigator.vibrate?.(res.ok ? 100 : [200, 100, 200]);
    } catch (err) {
      console.error("Scan failed:", err);
      setResult(null);
      setRequestError("Couldn't reach the server. Scan again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const onCameraCode = useEffectEvent((code: string) => {
    void check(code, true);
  });

  // Start the back camera once, and stop it when leaving the page.
  useEffect(() => {
    let scanner: QrScanner | null = null;
    let cancelled = false;

    (async () => {
      if (!window.isSecureContext) {
        setCameraError("The camera only works over HTTPS (or on localhost). Type the code below instead.");
        return;
      }
      const { default: QrScannerClass } = await import("qr-scanner");
      if (cancelled || !videoRef.current) return;

      scanner = new QrScannerClass(videoRef.current, (scan) => onCameraCode(scan.data), {
        preferredCamera: "environment",
        highlightScanRegion: true,
        highlightCodeOutline: true,
        maxScansPerSecond: 5,
        returnDetailedScanResult: true,
      });
      try {
        await scanner.start();
      } catch (err) {
        console.error("Camera failed to start:", err);
        if (!cancelled) {
          setCameraError(
            "Couldn't start the camera. Allow camera access for this site in your browser settings and reload, or type the code below."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      scanner?.destroy();
    };
  }, []);

  async function handleUndo() {
    if (!result?.ok) return;
    setUndo("undoing");
    try {
      const res = await undoScan({ scanId: result.scanId });
      setUndo(res.ok ? "undone" : "failed");
      // Let the same code be scanned again straight away.
      if (res.ok) lastCodeRef.current = null;
    } catch (err) {
      console.error("Undo failed:", err);
      setUndo("failed");
    }
  }

  function handleTyped(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void check(typedCode, false);
    setTypedCode("");
  }

  return (
    <>
      {/* qr-scanner draws its scan box over the video, so the wrapper needs position: relative. */}
      <div className="relative overflow-hidden rounded bg-black">
        <video ref={videoRef} muted playsInline className="aspect-square w-full object-cover" />
      </div>
      {cameraError && (
        <p role="alert" className="text-red-600">
          {cameraError}
        </p>
      )}

      <section aria-live="polite" className="min-h-40">
        {busy ? (
          <p className="rounded border p-6 text-center text-xl">Checking…</p>
        ) : requestError ? (
          <p className="rounded border-4 border-red-600 p-6 text-center text-xl">{requestError}</p>
        ) : !result ? (
          <p className="rounded border border-dashed p-6 text-center opacity-70">
            Point the camera at a hacker&apos;s QR code.
          </p>
        ) : result.ok ? (
          <div className="space-y-3 rounded bg-green-600 p-6 text-center text-white">
            {undo === "undone" ? (
              <p className="text-2xl font-bold">Scan undone for {result.name}</p>
            ) : (
              <>
                <p className="text-6xl" aria-hidden>
                  ✅
                </p>
                <p className="text-3xl font-bold">{result.name}</p>
                {result.dietaryRestrictions ? (
                  <p className="rounded bg-white p-3 text-xl font-semibold text-green-900">
                    Dietary: {result.dietaryRestrictions}
                  </p>
                ) : (
                  <p className="opacity-90">No dietary needs</p>
                )}
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undo === "undoing"}
                  className="rounded border-2 border-white px-4 py-2 font-semibold disabled:opacity-60"
                >
                  {undo === "undoing" ? "Undoing…" : "Undo this scan"}
                </button>
                {undo === "failed" && <p role="alert">Couldn&apos;t undo. Try again.</p>}
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3 rounded bg-red-600 p-6 text-center text-white">
            <p className="text-6xl" aria-hidden>
              ❌
            </p>
            <p className="text-2xl font-bold">{scanFailureMessage(result)}</p>
          </div>
        )}
      </section>

      <form onSubmit={handleTyped} className="flex gap-2">
        <label htmlFor="typed-code" className="sr-only">
          QR code text
        </label>
        <input
          id="typed-code"
          value={typedCode}
          onChange={(e) => setTypedCode(e.target.value)}
          placeholder="Or type the code"
          autoComplete="off"
          autoCapitalize="off"
          className="min-w-0 flex-1 rounded border px-3 py-2"
        />
        <button type="submit" disabled={busy} className="rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-60">
          Check
        </button>
      </form>
    </>
  );
}
