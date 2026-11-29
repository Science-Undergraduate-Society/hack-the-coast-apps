"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/portal", label: "Home" },
  { href: "/portal/qr", label: "My QR" },
  { href: "/portal/schedule", label: "Schedule" },
  { href: "/portal/sponsors", label: "Sponsors" },
] as const;

export default function PortalNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-3 text-sm">
      {LINKS.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={active ? "font-semibold underline" : "opacity-70 hover:opacity-100"}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
