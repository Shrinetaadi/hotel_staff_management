import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { hodManagers, users } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession, requireRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";

const postSchema = z.object({
  hodUserId: z.string().uuid(),
  managerUserId: z.string().uuid(),
});

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const denied = requireRole(session, ["super_admin", "hod"]);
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
  const [hod] = await db
    .select()
    .from(users)
    .where(eq(users.id, parsed.data.hodUserId))
    .limit(1);
  if (!hod || hod.role !== "hod") {
    return NextResponse.json({ error: "Selected user is not HOD" }, { status: 400 });
  }

  const [manager] = await db
    .select()
    .from(users)
    .where(eq(users.id, parsed.data.managerUserId))
    .limit(1);
  if (!manager || manager.role !== "manager") {
    return NextResponse.json({ error: "Selected user is not manager" }, { status: 400 });
  }
  if (session.role === "hod" && parsed.data.hodUserId !== session.sub) {
    return NextResponse.json({ error: "HOD can only link their own managers" }, { status: 403 });
  }

  await db.insert(hodManagers).values({
    hodUserId: parsed.data.hodUserId,
    managerUserId: parsed.data.managerUserId,
  });

  await writeAuditLog({
    actorUserId: session.sub,
    action: "hod_manager.link",
    entityType: "hod_manager",
    entityId: `${parsed.data.hodUserId}:${parsed.data.managerUserId}`,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const denied = requireRole(session, ["super_admin", "hod"]);
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const hodUserId = searchParams.get("hodUserId");
  const managerUserId = searchParams.get("managerUserId");
  const parsed = postSchema.safeParse({ hodUserId, managerUserId });
  if (!parsed.success) {
    return NextResponse.json({ error: "hodUserId and managerUserId required" }, { status: 400 });
  }
  if (session.role === "hod" && parsed.data.hodUserId !== session.sub) {
    return NextResponse.json({ error: "HOD can only unlink their own managers" }, { status: 403 });
  }

  const db = getDb();
  await db
    .delete(hodManagers)
    .where(
      and(
        eq(hodManagers.hodUserId, parsed.data.hodUserId),
        eq(hodManagers.managerUserId, parsed.data.managerUserId),
      ),
    );

  await writeAuditLog({
    actorUserId: session.sub,
    action: "hod_manager.unlink",
    entityType: "hod_manager",
    entityId: `${parsed.data.hodUserId}:${parsed.data.managerUserId}`,
  });
  return NextResponse.json({ ok: true });
}
