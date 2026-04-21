import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { clients, sites, tasks, userSites } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession, requireRole } from "@/lib/api-auth";
import { getManagerClientIds } from "@/lib/scope";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const db = getDb();
  async function enrich(rows: (typeof clients.$inferSelect)[]) {
    const enriched = await Promise.all(
      rows.map(async (c) => {
        const siteRows = await db
          .select({ id: sites.id })
          .from(sites)
          .where(eq(sites.clientId, c.id));
        const siteIds = siteRows.map((s) => s.id);
        const siteCount = siteIds.length;
        const executiveCount =
          siteIds.length === 0
            ? 0
            : (
                await db
                  .select({ userId: userSites.userId })
                  .from(userSites)
                  .where(inArray(userSites.siteId, siteIds))
              ).reduce((set, row) => set.add(row.userId), new Set<string>()).size;
        const openTaskCount =
          siteIds.length === 0
            ? 0
            : (
                await db
                  .select({ id: tasks.id })
                  .from(tasks)
                  .where(
                    and(inArray(tasks.siteId, siteIds), inArray(tasks.status, ["open", "in_progress"])),
                  )
              ).length;
        return {
          ...c,
          siteCount,
          executiveCount,
          openTaskCount,
        };
      }),
    );
    return enriched;
  }
  if (session.role === "super_admin") {
    const rows = await db.select().from(clients);
    return NextResponse.json({ clients: await enrich(rows) });
  }
  if (session.role === "manager" || session.role === "hod") {
    const ids = await getManagerClientIds(session.sub);
    if (ids.length === 0) return NextResponse.json({ clients: [] });
    const rows = await db.select().from(clients).where(inArray(clients.id, ids));
    return NextResponse.json({ clients: await enrich(rows) });
  }
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

const postSchema = z.object({ name: z.string().min(1) });

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const denied = requireRole(session, ["super_admin"]);
  if (denied) return denied;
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
  const db = getDb();
  const [row] = await db.insert(clients).values({ name: parsed.data.name }).returning();
  await writeAuditLog({
    actorUserId: session.sub,
    action: "client.create",
    entityType: "client",
    entityId: row.id,
  });
  return NextResponse.json({ client: row });
}
