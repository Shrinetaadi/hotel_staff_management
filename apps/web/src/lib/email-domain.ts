import { allowedEmailDomains } from "@osm/db";
import type { OsmDb } from "@osm/db";

export async function isEmailDomainAllowed(db: OsmDb, email: string) {
  const domain = email.split("@")[1]?.toLowerCase();
  if (!domain) return false;
  const rows = await db.select().from(allowedEmailDomains);
  if (rows.length === 0) return true;
  return rows.some((r) => r.domain.toLowerCase() === domain);
}

export async function requireEmailDomainAllowed(db: OsmDb, email: string) {
  const ok = await isEmailDomainAllowed(db, email);
  if (!ok) {
    throw new Error("Email domain is not allowed");
  }
}
