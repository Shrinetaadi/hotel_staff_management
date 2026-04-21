import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray, desc } from "drizzle-orm";
import { tasks, sites, users, clients } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/api-auth";
import {
  getManagerClientIds,
  assertExecutiveSite,
} from "@/lib/scope";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const { searchParams } = new URL(request.url);
  const siteId = searchParams.get("siteId");
  const db = getDb();

  if (session.role === "super_admin") {
    const rows = siteId
      ? await db
          .select({
            id: tasks.id,
            siteId: tasks.siteId,
            title: tasks.title,
            description: tasks.description,
            status: tasks.status,
            assignedToUserId: tasks.assignedToUserId,
            createdByUserId: tasks.createdByUserId,
            dueAt: tasks.dueAt,
            createdAt: tasks.createdAt,
            assignedAt: tasks.assignedAt,
            completedAt: tasks.completedAt,
            assigneeName: users.name,
            clientName: clients.name,
          })
          .from(tasks)
          .leftJoin(users, eq(users.id, tasks.assignedToUserId))
          .leftJoin(sites, eq(sites.id, tasks.siteId))
          .leftJoin(clients, eq(clients.id, sites.clientId))
          .where(eq(tasks.siteId, siteId))
          .orderBy(desc(tasks.assignedAt))
      : await db
          .select({
            id: tasks.id,
            siteId: tasks.siteId,
            title: tasks.title,
            description: tasks.description,
            status: tasks.status,
            assignedToUserId: tasks.assignedToUserId,
            createdByUserId: tasks.createdByUserId,
            dueAt: tasks.dueAt,
            createdAt: tasks.createdAt,
            assignedAt: tasks.assignedAt,
            completedAt: tasks.completedAt,
            assigneeName: users.name,
            clientName: clients.name,
          })
          .from(tasks)
          .leftJoin(users, eq(users.id, tasks.assignedToUserId))
          .leftJoin(sites, eq(sites.id, tasks.siteId))
          .leftJoin(clients, eq(clients.id, sites.clientId))
          .orderBy(desc(tasks.assignedAt));
    return NextResponse.json({ tasks: rows });
  }

  if (session.role === "manager" || session.role === "hod") {
    const clientIds = await getManagerClientIds(session.sub);
    if (clientIds.length === 0) return NextResponse.json({ tasks: [] });
    const siteRows = await db
      .select({ id: sites.id })
      .from(sites)
      .where(inArray(sites.clientId, clientIds));
    const allowedSiteIds = siteRows.map((s) => s.id);
    if (allowedSiteIds.length === 0) return NextResponse.json({ tasks: [] });
    if (siteId) {
      if (!allowedSiteIds.includes(siteId)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const rows = await db
        .select({
          id: tasks.id,
          siteId: tasks.siteId,
          title: tasks.title,
          description: tasks.description,
          status: tasks.status,
          assignedToUserId: tasks.assignedToUserId,
          createdByUserId: tasks.createdByUserId,
          dueAt: tasks.dueAt,
          createdAt: tasks.createdAt,
          assignedAt: tasks.assignedAt,
          completedAt: tasks.completedAt,
          assigneeName: users.name,
          clientName: clients.name,
        })
        .from(tasks)
        .leftJoin(users, eq(users.id, tasks.assignedToUserId))
        .leftJoin(sites, eq(sites.id, tasks.siteId))
        .leftJoin(clients, eq(clients.id, sites.clientId))
        .where(eq(tasks.siteId, siteId))
        .orderBy(desc(tasks.assignedAt));
      return NextResponse.json({ tasks: rows });
    }
    const rows = await db
      .select({
        id: tasks.id,
        siteId: tasks.siteId,
        title: tasks.title,
        description: tasks.description,
        status: tasks.status,
        assignedToUserId: tasks.assignedToUserId,
        createdByUserId: tasks.createdByUserId,
        dueAt: tasks.dueAt,
        createdAt: tasks.createdAt,
        assignedAt: tasks.assignedAt,
        completedAt: tasks.completedAt,
        assigneeName: users.name,
        clientName: clients.name,
      })
      .from(tasks)
      .leftJoin(users, eq(users.id, tasks.assignedToUserId))
      .leftJoin(sites, eq(sites.id, tasks.siteId))
      .leftJoin(clients, eq(clients.id, sites.clientId))
      .where(inArray(tasks.siteId, allowedSiteIds));
    return NextResponse.json({ tasks: rows });
  }

  if (session.role === "executive") {
    const whereClause = siteId
      ? and(eq(tasks.assignedToUserId, session.sub), eq(tasks.siteId, siteId))
      : eq(tasks.assignedToUserId, session.sub);
    const rows = await db
      .select({
        id: tasks.id,
        siteId: tasks.siteId,
        title: tasks.title,
        description: tasks.description,
        status: tasks.status,
        assignedToUserId: tasks.assignedToUserId,
        createdByUserId: tasks.createdByUserId,
        dueAt: tasks.dueAt,
        createdAt: tasks.createdAt,
        assignedAt: tasks.assignedAt,
        completedAt: tasks.completedAt,
        assigneeName: users.name,
        clientName: clients.name,
      })
      .from(tasks)
      .leftJoin(users, eq(users.id, tasks.assignedToUserId))
      .leftJoin(sites, eq(sites.id, tasks.siteId))
      .leftJoin(clients, eq(clients.id, sites.clientId))
      .where(whereClause)
      .orderBy(desc(tasks.assignedAt));
    return NextResponse.json({ tasks: rows });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

const postSchema = z.object({
  siteId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  assignedToUserId: z.string().uuid().optional().nullable(),
  dueAt: z.string().datetime().optional().nullable(),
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
  try {
    await assertExecutiveSite(session, parsed.data.siteId);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (session.role === "executive") {
    return NextResponse.json({ error: "Executives cannot assign tasks" }, { status: 403 });
  }
  const db = getDb();
  const [row] = await db
    .insert(tasks)
    .values({
      siteId: parsed.data.siteId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      assignedToUserId: parsed.data.assignedToUserId ?? null,
      createdByUserId: session.sub,
      assignedAt: new Date(),
      dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
    })
    .returning();
  const { writeAuditLog } = await import("@/lib/audit");
  await writeAuditLog({
    actorUserId: session.sub,
    action: "task.create",
    entityType: "task",
    entityId: row.id,
  });
  return NextResponse.json({ task: row });
}
