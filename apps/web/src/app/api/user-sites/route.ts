import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { userSites, users } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/api-auth";
import { assertExecutiveSite } from "@/lib/scope";
import { writeAuditLog } from "@/lib/audit";

const bodySchema = z.object({
  userId: z.string().uuid(),
  siteId: z.string().uuid(),
});

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  if (session.role !== "super_admin" && session.role !== "hod" && session.role !== "manager") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const db = getDb();
  const [target] = await db
    .select()
    .from(users)
    .where(eq(users.id, parsed.data.userId))
    .limit(1);
  if (!target || target.role !== "executive") {
    return NextResponse.json({ error: "User must be an executive" }, { status: 400 });
  }
  try {
    await assertExecutiveSite(session, parsed.data.siteId);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  await db.insert(userSites).values({
    userId: parsed.data.userId,
    siteId: parsed.data.siteId,
  });
  await writeAuditLog({
    actorUserId: session.sub,
    action: "user_site.link",
    entityType: "user_site",
    entityId: `${parsed.data.userId}:${parsed.data.siteId}`,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  if (session.role !== "super_admin" && session.role !== "hod" && session.role !== "manager") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const parsed = bodySchema.safeParse({
    userId: searchParams.get("userId"),
    siteId: searchParams.get("siteId"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "userId and siteId required" }, { status: 400 });
  }
  try {
    await assertExecutiveSite(session, parsed.data.siteId);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = getDb();
  await db
    .delete(userSites)
    .where(
      and(
        eq(userSites.userId, parsed.data.userId),
        eq(userSites.siteId, parsed.data.siteId),
      ),
    );
  await writeAuditLog({
    actorUserId: session.sub,
    action: "user_site.unlink",
    entityType: "user_site",
    entityId: `${parsed.data.userId}:${parsed.data.siteId}`,
  });
  return NextResponse.json({ ok: true });
}
