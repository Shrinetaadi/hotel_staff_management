import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { users } from "@osm/db";
import { verifyToken, cookieName, type JwtPayload } from "./jwt";
import { getDb } from "./db";

export type SessionUser = JwtPayload & {
  name: string;
};

export async function getTokenFromRequest(request: Request): Promise<string | null> {
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    return auth.slice(7);
  }
  return null;
}

export async function getSessionFromCookies(): Promise<SessionUser | null> {
  const jar = await cookies();
  const t = jar.get(cookieName())?.value;
  if (!t) return null;
  const payload = await verifyToken(t);
  if (!payload) return null;
  const db = getDb();
  const [u] = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
  if (!u) return null;
  return {
    sub: u.id,
    email: u.email,
    role: u.role,
    name: u.name,
  };
}

function parseCookieHeader(header: string | null, name: string) {
  if (!header) return null;
  const parts = header.split(";").map((p) => p.trim());
  const prefix = `${name}=`;
  for (const p of parts) {
    if (p.startsWith(prefix)) return decodeURIComponent(p.slice(prefix.length));
  }
  return null;
}

export async function getSessionFromRequest(request: Request): Promise<SessionUser | null> {
  const bearer = await getTokenFromRequest(request);
  const token =
    bearer ??
    parseCookieHeader(request.headers.get("cookie"), cookieName());
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;
  const db = getDb();
  const [u] = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
  if (!u) return null;
  return {
    sub: u.id,
    email: u.email,
    role: u.role,
    name: u.name,
  };
}
