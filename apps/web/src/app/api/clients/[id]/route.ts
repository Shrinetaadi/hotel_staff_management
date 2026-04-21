import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { clients } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession, requireRole } from "@/lib/api-auth";
import { assertManagerClient } from "@/lib/scope";
import { writeAuditLog } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  name: z.string().min(1).optional(),
});

export async function PATCH(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const { id } = await ctx.params;
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  if (session.role === "manager" || session.role === "hod") {
    try {
      await assertManagerClient(session, id);
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (session.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = getDb();
  const [row] = await db
    .update(clients)
    .set({
      ...(parsed.data.name ? { name: parsed.data.name } : {}),
    })
    .where(eq(clients.id, id))
    .returning();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await writeAuditLog({
    actorUserId: session.sub,
    action: "client.update",
    entityType: "client",
    entityId: id,
  });
  return NextResponse.json({ client: row });
}

export async function DELETE(request: Request, ctx: Ctx) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const denied = requireRole(session, ["super_admin"]);
  if (denied) return denied;
  const { id } = await ctx.params;
  const db = getDb();
  await db.delete(clients).where(eq(clients.id, id));
  await writeAuditLog({
    actorUserId: session.sub,
    action: "client.delete",
    entityType: "client",
    entityId: id,
  });
  return NextResponse.json({ ok: true });
}
