import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { users } from "@osm/db";
import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/auth-password";
import { requireSession, requireRole } from "@/lib/api-auth";
import { isEmailDomainAllowed } from "@/lib/email-domain";
import { writeAuditLog } from "@/lib/audit";

const postSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  role: z.enum(["super_admin", "hod", "manager", "executive"]),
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
  const email = parsed.data.email.toLowerCase().trim();
  const ok = await isEmailDomainAllowed(db, email);
  if (!ok) {
    return NextResponse.json({ error: "Email domain not allowed" }, { status: 403 });
  }
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    return NextResponse.json({ error: "User already exists" }, { status: 409 });
  }
  const passwordHash = await hashPassword(parsed.data.password);
  const [row] = await db
    .insert(users)
    .values({
      email,
      name: parsed.data.name,
      role: parsed.data.role,
      passwordHash,
    })
    .returning();
  await writeAuditLog({
    actorUserId: session.sub,
    action: "user.create",
    entityType: "user",
    entityId: row.id,
    metadata: { role: row.role },
  });
  return NextResponse.json({
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
    },
  });
}
