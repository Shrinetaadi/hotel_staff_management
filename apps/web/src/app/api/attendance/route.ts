import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray, desc, getTableColumns } from "drizzle-orm";
import { attendanceSessions, sites, users } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/api-auth";
import {
  getManagerClientIds,
  getExecutiveSiteIds,
  assertExecutiveSite,
} from "@/lib/scope";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const { searchParams } = new URL(request.url);
  const siteId = searchParams.get("siteId");
  const userId = searchParams.get("userId");
  const db = getDb();
  const attendanceCols = getTableColumns(attendanceSessions);

  if (session.role === "super_admin") {
    const conditions = [];
    if (siteId) conditions.push(eq(attendanceSessions.siteId, siteId));
    if (userId) conditions.push(eq(attendanceSessions.userId, userId));
    const whereClause =
      conditions.length === 0
        ? undefined
        : conditions.length === 1
          ? conditions[0]
          : and(conditions[0], conditions[1]);
    const rows = whereClause
      ? await db
          .select({
            ...attendanceCols,
            userName: users.name,
            siteName: sites.name,
          })
          .from(attendanceSessions)
          .leftJoin(users, eq(users.id, attendanceSessions.userId))
          .leftJoin(sites, eq(sites.id, attendanceSessions.siteId))
          .where(whereClause)
          .orderBy(desc(attendanceSessions.checkInAt))
      : await db
          .select({
            ...attendanceCols,
            userName: users.name,
            siteName: sites.name,
          })
          .from(attendanceSessions)
          .leftJoin(users, eq(users.id, attendanceSessions.userId))
          .leftJoin(sites, eq(sites.id, attendanceSessions.siteId))
          .orderBy(desc(attendanceSessions.checkInAt));
    return NextResponse.json({ sessions: rows });
  }

  if (session.role === "manager" || session.role === "hod") {
    const clientIds = await getManagerClientIds(session.sub);
    if (clientIds.length === 0) return NextResponse.json({ sessions: [] });
    const siteRows = await db
      .select({ id: sites.id })
      .from(sites)
      .where(inArray(sites.clientId, clientIds));
    const allowed = siteRows.map((s) => s.id);
    if (allowed.length === 0) return NextResponse.json({ sessions: [] });
    if (siteId && !allowed.includes(siteId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const siteFilter = siteId ? [siteId] : allowed;
    const rows = await db
      .select({
        ...attendanceCols,
        userName: users.name,
        siteName: sites.name,
      })
      .from(attendanceSessions)
      .leftJoin(users, eq(users.id, attendanceSessions.userId))
      .leftJoin(sites, eq(sites.id, attendanceSessions.siteId))
      .where(
        userId
          ? and(
              inArray(attendanceSessions.siteId, siteFilter),
              eq(attendanceSessions.userId, userId),
            )
          : inArray(attendanceSessions.siteId, siteFilter),
      )
      .orderBy(desc(attendanceSessions.checkInAt));
    return NextResponse.json({ sessions: rows });
  }

  if (session.role === "executive") {
    const mine = session.sub;
    if (userId && userId !== mine) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const mySites = await getExecutiveSiteIds(mine);
    if (mySites.length === 0) return NextResponse.json({ sessions: [] });
    if (siteId && !mySites.includes(siteId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const siteFilter = siteId ? [siteId] : mySites;
    const rows = await db
      .select({
        ...attendanceCols,
        userName: users.name,
        siteName: sites.name,
      })
      .from(attendanceSessions)
      .leftJoin(users, eq(users.id, attendanceSessions.userId))
      .leftJoin(sites, eq(sites.id, attendanceSessions.siteId))
      .where(
        and(
          eq(attendanceSessions.userId, mine),
          inArray(attendanceSessions.siteId, siteFilter),
        ),
      )
      .orderBy(desc(attendanceSessions.checkInAt));
    return NextResponse.json({ sessions: rows });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

const postSchema = z.object({
  siteId: z.string().uuid(),
  latitude: z.coerce.number().optional().nullable(),
  longitude: z.coerce.number().optional().nullable(),
  accuracyM: z.coerce.number().optional().nullable(),
});

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  if (session.role !== "executive") {
    return NextResponse.json({ error: "Only executives check in" }, { status: 403 });
  }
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
  try {
    await assertExecutiveSite(session, parsed.data.siteId);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = getDb();
  const [open] = await db
    .select()
    .from(attendanceSessions)
    .where(
      and(
        eq(attendanceSessions.userId, session.sub),
        eq(attendanceSessions.siteId, parsed.data.siteId),
        eq(attendanceSessions.status, "open"),
      ),
    )
    .limit(1);
  if (open) {
    return NextResponse.json(
      { error: "Already checked in", session: open },
      { status: 409 },
    );
  }
  const [row] = await db
    .insert(attendanceSessions)
    .values({
      userId: session.sub,
      siteId: parsed.data.siteId,
      checkInAt: new Date(),
      checkInLatitude: parsed.data.latitude ?? null,
      checkInLongitude: parsed.data.longitude ?? null,
      checkInAccuracyM: parsed.data.accuracyM ?? null,
      status: "open",
    })
    .returning();
  await writeAuditLog({
    actorUserId: session.sub,
    action: "attendance.check_in",
    entityType: "attendance_session",
    entityId: row.id,
  });
  return NextResponse.json({ session: row });
}
