import { NextResponse } from "next/server";
import { getSessionFromRequest, type SessionUser } from "./session";

export async function requireSession(
  request: Request,
): Promise<SessionUser | NextResponse> {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return session;
}

export function requireRole(session: SessionUser, roles: SessionUser["role"][]) {
  if (!roles.includes(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return null;
}
