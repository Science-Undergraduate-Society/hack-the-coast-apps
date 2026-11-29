import Link from "next/link";
import { getSchedule } from "@/lib/portal/placeholderData";
import NextUp from "./NextUp";

export default function PortalHome() {
  return (
    <>
      <h1 className="text-3xl font-bold">Welcome, hacker</h1>

      <NextUp schedule={getSchedule()} />

      <section className="grid gap-3 sm:grid-cols-2">
        <Link href="/portal/qr" className="rounded bg-blue-600 p-4 text-center text-white">
          Show my QR code
        </Link>
        <Link href="/portal/sponsors" className="rounded border p-4 text-center">
          Sponsors &amp; booths
        </Link>
      </section>
    </>
  );
}
