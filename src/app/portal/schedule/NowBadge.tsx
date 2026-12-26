"use client";

import { useNow } from "@/lib/portal/useNow";

// Marks a schedule item as live or finished, based on the viewer's clock.
export default function NowBadge({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  const now = useNow();
  if (now === null) return null;

  const start = Date.parse(startsAt);
  const end = Date.parse(endsAt);

  if (now >= start && now < end) {
    return (
      <span className="rounded bg-green-600 px-2 py-0.5 text-xs font-semibold text-white">
        Now
      </span>
    );
  }
  if (now >= Math.max(start, end)) {
    return <span className="text-xs opacity-50">Done</span>;
  }
  return null;
}
