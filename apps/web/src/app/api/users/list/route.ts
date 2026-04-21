import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { users } from "@osm/db";
import { getDb } from "@/lib/db";
import { requireSession, requireRole } from "@/lib/api-auth";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  const denied = requireRole(session, ["super_admin"]);
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const role = searchParams.get("role") as
    | "super_admin"
    | "hod"
    | "manager"
    | "executive"
    | null;
  const db = getDb();
  const rows = role
    ? await db.select().from(users).where(eq(users.role, role))
    : await db.select().from(users);
  return NextResponse.json({
    users: rows.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
    })),
  });
}
