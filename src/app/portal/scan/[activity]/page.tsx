import Link from "next/link";
import { notFound } from "next/navigation";
import { getActivities } from "@/lib/portal/fakeScanServer";
import Scanner from "./Scanner";

export default async function ScanActivityPage({ params }: PageProps<"/portal/scan/[activity]">) {
  const { activity: slug } = await params;
  const activity = getActivities().find((a) => a.slug === slug);
  if (!activity) notFound();

  return (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">{activity.name}</h1>
        <Link href="/portal/scan" className="text-sm underline">
          Change
        </Link>
      </div>

      {!activity.isActive && (
        <p role="alert" className="rounded border-l-4 border-amber-500 p-3">
          This activity is switched off, so every scan will be refused.
        </p>
      )}

      <Scanner activity={activity.slug} />
    </>
  );
}
