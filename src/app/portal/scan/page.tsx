import Link from "next/link";
import { getActivities } from "@/lib/portal/fakeScanServer";

// Organizer page: pick what's being scanned. Each activity has its own page,
// so a volunteer at a meal station can stay on (or bookmark) that one.
// TODO: only staff should reach this once real logins are hooked up.
export default function ScanIndexPage() {
  const activities = getActivities();

  return (
    <>
      <h1 className="text-3xl font-bold">Scan hackers</h1>
      <p>Pick what you&apos;re scanning for.</p>

      <ul className="grid gap-3">
        {activities.map((activity) => (
          <li key={activity.slug}>
            {activity.isActive ? (
              <Link
                href={`/portal/scan/${activity.slug}`}
                className="block rounded bg-blue-600 p-4 text-lg font-semibold text-white"
              >
                {activity.name}
              </Link>
            ) : (
              <p className="rounded border border-dashed p-4 text-lg opacity-50">
                {activity.name} <span className="text-sm">(switched off)</span>
              </p>
            )}
          </li>
        ))}
      </ul>

      <p className="text-sm opacity-70">
        Testing? Open the{" "}
        <Link href="/portal/scan/test-codes" className="underline">
          test QR codes
        </Link>{" "}
        on another screen and scan them.
      </p>
    </>
  );
}
