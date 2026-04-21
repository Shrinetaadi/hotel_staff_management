import { NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { eq } from "drizzle-orm";
import { users } from "@osm/db";
import { getDb } from "@/lib/db";
import { listExecutivesForHod, listExecutivesForManager } from "@/lib/scope";

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof NextResponse) return session;
  if (session.role !== "hod" && session.role !== "manager" && session.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (session.role === "manager") {
    const executives = await listExecutivesForManager(session.sub);
    return NextResponse.json({ executives });
  }
  if (session.role === "hod") {
    const executives = await listExecutivesForHod(session.sub);
    return NextResponse.json({ executives });
  }
  const db = getDb();
  const rows = await db.select().from(users).where(eq(users.role, "executive"));
  return NextResponse.json({
    executives: rows.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      sites: [],
    })),
  });
}
