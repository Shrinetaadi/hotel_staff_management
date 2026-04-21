import * as jose from "jose";

export type JwtPayload = {
  sub: string;
  email: string;
  role: "super_admin" | "hod" | "manager" | "executive";
};

const COOKIE = "osm_token";

export function cookieName() {
  return COOKIE;
}

function getSecret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) {
    throw new Error("JWT_SECRET must be set (min 16 chars)");
  }
  return new TextEncoder().encode(s);
}

export async function signToken(payload: JwtPayload, expiresIn = "7d") {
  return new jose.SignJWT({
    email: payload.email,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getSecret());
}

export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jose.jwtVerify(token, getSecret());
    const sub = String(payload.sub ?? "");
    const email = String((payload as Record<string, unknown>).email ?? "");
    const role = (payload as Record<string, unknown>).role as JwtPayload["role"];
    if (!sub || !email || !role) return null;
    return { sub, email, role };
  } catch {
    return null;
  }
}
