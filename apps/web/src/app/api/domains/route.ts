import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { allowedEmailDomains } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession, requireRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const denied = requireRole(session, ["super_admin"]);
  if (denied) return denied;
  const db = getDb();
  const rows = await db.select().from(allowedEmailDomains);
  return NextResponse.json({ domains: rows });
}

const postSchema = z.object({
  domain: z.string().min(1).transform((s) => s.toLowerCase().replace(/^@/, "")),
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
  const [row] = await db
    .insert(allowedEmailDomains)
    .values({ domain: parsed.data.domain })
    .returning();
  await writeAuditLog({
    actorUserId: session.sub,
    action: "domain.create",
    entityType: "allowed_email_domain",
    entityId: row.id,
  });
  return NextResponse.json({ domain: row });
}

const delSchema = z.object({ id: z.string().uuid() });

export async function DELETE(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const denied = requireRole(session, ["super_admin"]);
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const parsed = delSchema.safeParse({ id: searchParams.get("id") });
  if (!parsed.success) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  const db = getDb();
  await db
    .delete(allowedEmailDomains)
    .where(eq(allowedEmailDomains.id, parsed.data.id));
  await writeAuditLog({
    actorUserId: session.sub,
    action: "domain.delete",
    entityType: "allowed_email_domain",
    entityId: parsed.data.id,
  });
  return NextResponse.json({ ok: true });
}
