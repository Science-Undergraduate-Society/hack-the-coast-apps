import type { Metadata } from "next";
import PortalNav from "./PortalNav";

export const metadata: Metadata = {
  title: "Hacker Portal | Hack the Coast",
};

// Shared shell for every hacker portal page. Styling is deliberately plain
// until San and Yogya's designs are ready.
export default function PortalLayout({ children }: LayoutProps<"/portal">) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
      <header className="flex items-center justify-between gap-4 border-b p-4">
        <p className="font-bold">Hack the Coast</p>
        <PortalNav />
      </header>
      <main className="flex-1 space-y-6 p-4 sm:p-6">{children}</main>
    </div>
  );
}
