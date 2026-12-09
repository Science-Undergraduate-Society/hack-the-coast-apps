import { getSponsors, type Sponsor } from "@/lib/portal/placeholderData";

const TIERS: { tier: Sponsor["tier"]; label: string }[] = [
  { tier: "title", label: "Title sponsor" },
  { tier: "gold", label: "Gold" },
  { tier: "silver", label: "Silver" },
  { tier: "community", label: "Community partners" },
];

export default function SponsorsPage() {
  const sponsors = getSponsors();

  return (
    <>
      <h1 className="text-3xl font-bold">Sponsors &amp; booths</h1>

      {TIERS.map(({ tier, label }) => {
        const inTier = sponsors.filter((s) => s.tier === tier);
        if (inTier.length === 0) return null;

        return (
          <section key={tier} className="space-y-3">
            <h2 className="text-xl font-semibold">{label}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {inTier.map((sponsor) => (
                <li key={sponsor.name} className="rounded border p-4">
                  <p className="font-semibold">
                    {sponsor.url ? (
                      <a href={sponsor.url} target="_blank" rel="noopener noreferrer" className="underline">
                        {sponsor.name}
                      </a>
                    ) : (
                      sponsor.name
                    )}
                  </p>
                  {sponsor.booth && <p className="mt-1 text-sm opacity-80">Booth: {sponsor.booth}</p>}
                  {sponsor.blurb && <p className="mt-2 text-sm">{sponsor.blurb}</p>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
