// Server-only check for requests from the Google Sheet's "Hack the Coast" menu.

import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export function hasValidSheetSecret(request: NextRequest): boolean {
  const secret = process.env.SHEETS_RELEASE_SECRET;
  const header = request.headers.get("authorization");

  if (!secret || !header?.startsWith("Bearer ")) return false;

  // Hash both so they're the same length for a constant-time comparison.
  const expected = createHash("sha256").update(secret).digest();
  const received = createHash("sha256").update(header.slice(7)).digest();

  return timingSafeEqual(expected, received);
}
