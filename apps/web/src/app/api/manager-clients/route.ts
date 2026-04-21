import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { managerClients, users } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession, requireRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";

const postSchema = z.object({
  managerUserId: z.string().uuid(),
  clientId: z.string().uuid(),
});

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
  const [target] = await db
    .select()
    .from(users)
    .where(eq(users.id, parsed.data.managerUserId))
    .limit(1);
  if (!target || (target.role !== "manager" && target.role !== "hod")) {
    return NextResponse.json({ error: "User must be a manager or HOD" }, { status: 400 });
  }
  await db.insert(managerClients).values({
    managerUserId: parsed.data.managerUserId,
    clientId: parsed.data.clientId,
  });
  await writeAuditLog({
    actorUserId: session.sub,
    action: "manager_client.link",
    entityType: "manager_client",
    entityId: `${parsed.data.managerUserId}:${parsed.data.clientId}`,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const denied = requireRole(session, ["super_admin"]);
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const managerUserId = searchParams.get("managerUserId");
  const clientId = searchParams.get("clientId");
  const parsed = postSchema.safeParse({ managerUserId, clientId });
  if (!parsed.success) {
    return NextResponse.json({ error: "managerUserId and clientId required" }, { status: 400 });
  }
  const db = getDb();
  await db
    .delete(managerClients)
    .where(
      and(
        eq(managerClients.managerUserId, parsed.data.managerUserId),
        eq(managerClients.clientId, parsed.data.clientId),
      ),
    );
  await writeAuditLog({
    actorUserId: session.sub,
    action: "manager_client.unlink",
    entityType: "manager_client",
    entityId: `${parsed.data.managerUserId}:${parsed.data.clientId}`,
  });
  return NextResponse.json({ ok: true });
}
