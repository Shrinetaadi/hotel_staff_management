import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { tasks } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  status: z.enum(["open", "in_progress", "done", "cancelled"]).optional(),
  assignedToUserId: z.string().uuid().optional().nullable(),
  dueAt: z.string().datetime().optional().nullable(),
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
  const db = getDb();
  const [existing] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (session.role === "hod" || session.role === "manager" || session.role === "super_admin") {
    const { assertExecutiveSite } = await import("@/lib/scope");
    try {
      await assertExecutiveSite(session, existing.siteId);
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }
  if (session.role === "executive") {
    if (existing.assignedToUserId !== session.sub) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (parsed.data.assignedToUserId !== undefined) {
      return NextResponse.json(
        { error: "Only manager can reassign tasks" },
        { status: 403 },
      );
    }
    if (parsed.data.assignedToUserId !== undefined) {
      if (
        parsed.data.assignedToUserId !== null &&
        parsed.data.assignedToUserId !== session.sub
      ) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }
  }
  if (
    existing.status === "done" &&
    parsed.data.assignedToUserId !== undefined &&
    parsed.data.assignedToUserId !== existing.assignedToUserId &&
    session.role !== "hod" &&
    session.role !== "manager" &&
    session.role !== "super_admin"
  ) {
    return NextResponse.json(
      { error: "Completed tasks can only be reassigned by manager" },
      { status: 403 },
    );
  }
  const nextStatus = parsed.data.status ?? existing.status;
  const [row] = await db
    .update(tasks)
    .set({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.assignedToUserId !== undefined
        ? {
            assignedToUserId: parsed.data.assignedToUserId,
            assignedAt: new Date(),
            completedAt:
              parsed.data.assignedToUserId !== existing.assignedToUserId
                ? null
                : existing.completedAt,
            status:
              parsed.data.assignedToUserId !== existing.assignedToUserId &&
              existing.status === "done"
                ? "open"
                : nextStatus,
          }
        : {}),
      ...(parsed.data.status !== undefined
        ? {
            completedAt:
              parsed.data.status === "done"
                ? new Date()
                : parsed.data.status === "open" || parsed.data.status === "in_progress"
                  ? null
                  : existing.completedAt,
          }
        : {}),
      ...(parsed.data.dueAt !== undefined
        ? { dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null }
        : {}),
    })
    .where(eq(tasks.id, id))
    .returning();
  await writeAuditLog({
    actorUserId: session.sub,
    action: "task.update",
    entityType: "task",
    entityId: id,
  });
  return NextResponse.json({ task: row });
}
