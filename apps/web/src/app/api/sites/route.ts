import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, inArray } from "drizzle-orm";
import { sites } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/api-auth";
import {
  getManagerClientIds,
  assertManagerClient,
  getExecutiveSiteIds,
} from "@/lib/scope";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId");
  const db = getDb();

  if (session.role === "super_admin") {
    if (clientId) {
      const rows = await db.select().from(sites).where(eq(sites.clientId, clientId));
      return NextResponse.json({ sites: rows });
    }
    const rows = await db.select().from(sites);
    return NextResponse.json({ sites: rows });
  }

  if (session.role === "manager" || session.role === "hod") {
    const allowed = await getManagerClientIds(session.sub);
    if (allowed.length === 0) return NextResponse.json({ sites: [] });
    if (clientId) {
      if (!allowed.includes(clientId)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const rows = await db.select().from(sites).where(eq(sites.clientId, clientId));
      return NextResponse.json({ sites: rows });
    }
    const rows = await db.select().from(sites).where(inArray(sites.clientId, allowed));
    return NextResponse.json({ sites: rows });
  }

  if (session.role === "executive") {
    const siteIds = await getExecutiveSiteIds(session.sub);
    if (siteIds.length === 0) return NextResponse.json({ sites: [] });
    if (clientId) {
      const rows = await db
        .select()
        .from(sites)
        .where(eq(sites.clientId, clientId));
      const filtered = rows.filter((s) => siteIds.includes(s.id));
      return NextResponse.json({ sites: filtered });
    }
    const rows = await db.select().from(sites).where(inArray(sites.id, siteIds));
    return NextResponse.json({ sites: rows });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

const postSchema = z.object({
  clientId: z.string().uuid(),
  name: z.string().min(1),
  address: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = postSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  if (session.role === "super_admin") {
    // ok
  } else if (session.role === "manager" || session.role === "hod") {
    try {
      await assertManagerClient(session, parsed.data.clientId);
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = getDb();
  const [row] = await db
    .insert(sites)
    .values({
      clientId: parsed.data.clientId,
      name: parsed.data.name,
      address: parsed.data.address ?? null,
      latitude: parsed.data.latitude ?? null,
      longitude: parsed.data.longitude ?? null,
    })
    .returning();
  await writeAuditLog({
    actorUserId: session.sub,
    action: "site.create",
    entityType: "site",
    entityId: row.id,
  });
  return NextResponse.json({ site: row });
}
