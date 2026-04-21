import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { attendanceSessions } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/api-auth";
import { assertExecutiveSite } from "@/lib/scope";
import { writeAuditLog } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  latitude: z.coerce.number().optional().nullable(),
  longitude: z.coerce.number().optional().nullable(),
  accuracyM: z.coerce.number().optional().nullable(),
});

export async function PATCH(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const { id } = await ctx.params;
  let json: unknown = {};
  try {
    const text = await request.text();
    json = text ? JSON.parse(text) : {};
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const db = getDb();
  const [existing] = await db
    .select()
    .from(attendanceSessions)
    .where(eq(attendanceSessions.id, id))
    .limit(1);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (session.role === "executive" && existing.userId !== session.sub) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (session.role === "hod" || session.role === "manager" || session.role === "super_admin") {
    try {
      await assertExecutiveSite(session, existing.siteId);
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (session.role !== "executive") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (existing.status === "closed") {
    return NextResponse.json({ error: "Already checked out" }, { status: 409 });
  }
  const [row] = await db
    .update(attendanceSessions)
    .set({
      checkOutAt: new Date(),
      checkOutLatitude: parsed.data.latitude ?? null,
      checkOutLongitude: parsed.data.longitude ?? null,
      checkOutAccuracyM: parsed.data.accuracyM ?? null,
      status: "closed",
    })
    .where(and(eq(attendanceSessions.id, id), eq(attendanceSessions.status, "open")))
    .returning();
  if (!row) {
    return NextResponse.json({ error: "Already closed" }, { status: 409 });
  }
  await writeAuditLog({
    actorUserId: session.sub,
    action: "attendance.check_out",
    entityType: "attendance_session",
    entityId: id,
  });
  return NextResponse.json({ session: row });
}
