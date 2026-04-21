import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray, desc, getTableColumns } from "drizzle-orm";
import { attachments, sites, users, clients } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/api-auth";
import {
  getManagerClientIds,
  getExecutiveSiteIds,
  assertExecutiveSite,
} from "@/lib/scope";
import { putObject, getSignedGetUrl } from "@/lib/s3";
import { writeAuditLog } from "@/lib/audit";
import { randomUUID } from "crypto";

const metaSchema = z.object({
  siteId: z.string().uuid(),
  clientId: z.string().uuid().optional().nullable(),
  description: z.string().max(1000).optional().nullable(),
  taskId: z.string().uuid().optional().nullable(),
  attendanceSessionId: z.string().uuid().optional().nullable(),
  capturedAt: z.string().datetime().optional().nullable(),
  latitude: z.coerce.number().optional().nullable(),
  longitude: z.coerce.number().optional().nullable(),
  accuracyM: z.coerce.number().optional().nullable(),
});

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const { searchParams } = new URL(request.url);
  const siteId = searchParams.get("siteId");
  const db = getDb();
  const attachmentCols = getTableColumns(attachments);

  async function withUrls(rows: Array<Record<string, unknown>>) {
    const out = await Promise.all(
      rows.map(async (a) => {
        const fileKey = String(a.fileKey ?? "");
        return {
          ...a,
          url: fileKey ? await getSignedGetUrl(fileKey).catch(() => null) : null,
        };
      }),
    );
    return out;
  }

  if (session.role === "super_admin") {
    const rows = siteId
      ? await db
          .select({
            ...attachmentCols,
            uploaderName: users.name,
            clientName: clients.name,
          })
          .from(attachments)
          .leftJoin(users, eq(users.id, attachments.userId))
          .leftJoin(clients, eq(clients.id, attachments.clientId))
          .where(eq(attachments.siteId, siteId))
          .orderBy(desc(attachments.createdAt))
      : await db
          .select({
            ...attachmentCols,
            uploaderName: users.name,
            clientName: clients.name,
          })
          .from(attachments)
          .leftJoin(users, eq(users.id, attachments.userId))
          .leftJoin(clients, eq(clients.id, attachments.clientId))
          .orderBy(desc(attachments.createdAt));
    return NextResponse.json({ attachments: await withUrls(rows) });
  }

  if (session.role === "manager" || session.role === "hod") {
    const clientIds = await getManagerClientIds(session.sub);
    if (clientIds.length === 0) return NextResponse.json({ attachments: [] });
    const siteRows = await db
      .select({ id: sites.id })
      .from(sites)
      .where(inArray(sites.clientId, clientIds));
    const allowed = siteRows.map((s) => s.id);
    if (allowed.length === 0) return NextResponse.json({ attachments: [] });
    if (siteId && !allowed.includes(siteId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const filter = siteId ? [siteId] : allowed;
    const rows = await db
      .select({
        ...attachmentCols,
        uploaderName: users.name,
        clientName: clients.name,
      })
      .from(attachments)
      .leftJoin(users, eq(users.id, attachments.userId))
      .leftJoin(clients, eq(clients.id, attachments.clientId))
      .where(inArray(attachments.siteId, filter))
      .orderBy(desc(attachments.createdAt));
    return NextResponse.json({ attachments: await withUrls(rows) });
  }

  if (session.role === "executive") {
    const mySites = await getExecutiveSiteIds(session.sub);
    if (mySites.length === 0) return NextResponse.json({ attachments: [] });
    if (siteId && !mySites.includes(siteId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const filter = siteId ? [siteId] : mySites;
    const rows = await db
      .select({
        ...attachmentCols,
        uploaderName: users.name,
        clientName: clients.name,
      })
      .from(attachments)
      .leftJoin(users, eq(users.id, attachments.userId))
      .leftJoin(clients, eq(clients.id, attachments.clientId))
      .where(
        and(
          inArray(attachments.siteId, filter),
          eq(attachments.userId, session.sub),
        ),
      )
      .orderBy(desc(attachments.createdAt));
    return NextResponse.json({ attachments: await withUrls(rows) });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file required" }, { status: 400 });
  }
  const metaRaw = form.get("metadata");
  if (typeof metaRaw !== "string") {
    return NextResponse.json({ error: "metadata JSON required" }, { status: 400 });
  }
  let metaJson: unknown;
  try {
    metaJson = JSON.parse(metaRaw);
  } catch {
    return NextResponse.json({ error: "metadata must be JSON" }, { status: 400 });
  }
  const parsed = metaSchema.safeParse(metaJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid metadata", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (
    session.role !== "super_admin" &&
    session.role !== "executive" &&
    session.role !== "hod" &&
    session.role !== "manager"
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (session.role !== "super_admin") {
    try {
      await assertExecutiveSite(session, parsed.data.siteId);
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const id = randomUUID();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const key = `attachments/${id}/${safeName}`;
  try {
    const storedKey = await putObject(key, buf, file.type || "application/octet-stream");
    const db = getDb();
    const [row] = await db
      .insert(attachments)
      .values({
        id,
        userId: session.sub,
        siteId: parsed.data.siteId,
        taskId: parsed.data.taskId ?? null,
        clientId: parsed.data.clientId ?? null,
        description: parsed.data.description ?? null,
        attendanceSessionId: parsed.data.attendanceSessionId ?? null,
        fileKey: storedKey,
        mimeType: file.type || "application/octet-stream",
        originalName: file.name,
        capturedAt: parsed.data.capturedAt ? new Date(parsed.data.capturedAt) : new Date(),
        latitude: parsed.data.latitude ?? null,
        longitude: parsed.data.longitude ?? null,
        accuracyM: parsed.data.accuracyM ?? null,
      })
      .returning();

    await writeAuditLog({
      actorUserId: session.sub,
      action: "attachment.upload",
      entityType: "attachment",
      entityId: row.id,
    });

    const url = await getSignedGetUrl(storedKey).catch(() => null);
    return NextResponse.json({ attachment: row, url });
  } catch (error) {
    console.error("Attachment upload failed", error);
    return NextResponse.json(
      { error: "Storage unavailable. Please retry in a moment." },
      { status: 503 },
    );
  }
}
