import { getSchedule, type ScheduleItem, type ScheduleItemKind } from "@/lib/portal/placeholderData";
import { formatDay, formatTime } from "@/lib/portal/time";
import NowBadge from "./NowBadge";

const KIND_LABEL: Record<ScheduleItemKind, string> = {
  ceremony: "Ceremony",
  meal: "Meal",
  workshop: "Workshop",
  activity: "Activity",
  deadline: "Deadline",
};

function groupByDay(items: ScheduleItem[]) {
  const days = new Map<string, ScheduleItem[]>();
  for (const item of items) {
    const day = formatDay(item.startsAt);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return [...days.entries()];
}

export default function SchedulePage() {
  const days = groupByDay(getSchedule());

  return (
    <>
      <h1 className="text-3xl font-bold">Schedule</h1>
      <p className="text-sm opacity-70">All times are Pacific time.</p>

      {days.map(([day, items]) => (
        <section key={day} className="space-y-3">
          <h2 className="text-xl font-semibold">{day}</h2>
          <ol className="space-y-2">
            {items.map((item) => (
              <li key={item.id} id={item.id} className="rounded border p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">{item.title}</p>
                  <NowBadge startsAt={item.startsAt} endsAt={item.endsAt} />
                </div>
                <p className="mt-1 text-sm opacity-80">
                  {formatTime(item.startsAt)}
                  {item.endsAt !== item.startsAt && ` – ${formatTime(item.endsAt)}`} ·{" "}
                  {item.location} · {KIND_LABEL[item.kind]}
                </p>
                {item.host && <p className="mt-1 text-sm">Hosted by {item.host}</p>}
                {item.description && <p className="mt-2 text-sm">{item.description}</p>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}
