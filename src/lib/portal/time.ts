import { EVENT_TIME_ZONE, type ScheduleItem } from "./placeholderData";

// The item happening now, or else the next one to start.
export function currentOrNext(
  items: ScheduleItem[],
  at: number
): { item: ScheduleItem; happeningNow: boolean } | null {
  for (const item of items) {
    const start = Date.parse(item.startsAt);
    const end = Date.parse(item.endsAt);
    if (at >= start && at < end) return { item, happeningNow: true };
    if (at < start) return { item, happeningNow: false };
  }
  return null;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return days > 0
    ? `${days}d ${pad(hours)}h ${pad(minutes)}m`
    : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-CA", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: EVENT_TIME_ZONE,
  });
}

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: EVENT_TIME_ZONE,
  });
}
