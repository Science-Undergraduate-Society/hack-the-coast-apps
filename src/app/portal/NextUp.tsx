"use client";

import Link from "next/link";
import type { ScheduleItem } from "@/lib/portal/placeholderData";
import { currentOrNext, formatCountdown, formatTime } from "@/lib/portal/time";
import { useNow } from "@/lib/portal/useNow";

// "Happening now" or a countdown to the next schedule item.
export default function NextUp({ schedule }: { schedule: ScheduleItem[] }) {
  const now = useNow();

  if (now === null) {
    return <section className="rounded border p-5 opacity-60">Loading schedule…</section>;
  }

  const next = currentOrNext(schedule, now);

  if (!next) {
    return (
      <section className="rounded border p-5">
        <p className="text-2xl font-semibold">That&apos;s a wrap!</p>
        <p className="mt-2">Thanks for coming to Hack the Coast.</p>
      </section>
    );
  }

  const { item, happeningNow } = next;

  return (
    <section className="rounded border-l-4 border-blue-500 p-5" aria-live="polite">
      <p className="text-sm uppercase tracking-wide opacity-70">
        {happeningNow ? "Happening now" : "Up next"}
      </p>
      <p className="mt-1 text-2xl font-semibold">{item.title}</p>
      <p className="mt-1 text-sm opacity-80">
        {formatTime(item.startsAt)} · {item.location}
      </p>
      <p className="mt-4 font-mono text-3xl tabular-nums">
        {happeningNow
          ? `ends in ${formatCountdown(Date.parse(item.endsAt) - now)}`
          : formatCountdown(Date.parse(item.startsAt) - now)}
      </p>
      <Link href="/portal/schedule" className="mt-4 inline-block text-sm underline">
        Full schedule
      </Link>
    </section>
  );
}
