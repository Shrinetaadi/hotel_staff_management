import { eq, inArray, and } from "drizzle-orm";
import { managerClients, userSites, sites, users, hodManagers } from "@osm/db";
import { getDb } from "./db";
import type { SessionUser } from "./session";

export function isLeadRole(role: SessionUser["role"]) {
  return role === "hod" || role === "manager";
}

export async function getManagerClientIds(managerUserId: string) {
  const db = getDb();
  const rows = await db
    .select({ clientId: managerClients.clientId })
    .from(managerClients)
    .where(eq(managerClients.managerUserId, managerUserId));
  return rows.map((r) => r.clientId);
}

export async function getHodManagerIds(hodUserId: string) {
  const db = getDb();
  const rows = await db
    .select({ managerUserId: hodManagers.managerUserId })
    .from(hodManagers)
    .where(eq(hodManagers.hodUserId, hodUserId));
  return rows.map((r) => r.managerUserId);
}

export async function getExecutiveSiteIds(userId: string) {
  const db = getDb();
  const rows = await db
    .select({ siteId: userSites.siteId })
    .from(userSites)
    .where(eq(userSites.userId, userId));
  return rows.map((r) => r.siteId);
}

export async function assertManagerClient(
  session: SessionUser,
  clientId: string,
) {
  if (session.role === "super_admin") return;
  if (!isLeadRole(session.role)) throw new Error("Forbidden");
  const db = getDb();
  const [row] = await db
    .select()
    .from(managerClients)
    .where(
      and(
        eq(managerClients.managerUserId, session.sub),
        eq(managerClients.clientId, clientId),
      ),
    )
    .limit(1);
  if (!row) throw new Error("Forbidden");
}

export async function assertExecutiveSite(session: SessionUser, siteId: string) {
  if (session.role === "super_admin") return;
  if (isLeadRole(session.role)) {
    const db = getDb();
    const clientIds = await getManagerClientIds(session.sub);
    if (clientIds.length === 0) throw new Error("Forbidden");
    const [s] = await db
      .select()
      .from(sites)
      .where(
        and(eq(sites.id, siteId), inArray(sites.clientId, clientIds)),
      )
      .limit(1);
    if (!s) throw new Error("Forbidden");
    return;
  }
  if (session.role === "executive") {
    const db = getDb();
    const [row] = await db
      .select()
      .from(userSites)
      .where(
        and(eq(userSites.userId, session.sub), eq(userSites.siteId, siteId)),
      )
      .limit(1);
    if (!row) throw new Error("Forbidden");
    return;
  }
  throw new Error("Forbidden");
}

export async function listExecutivesForManager(managerUserId: string) {
  const db = getDb();
  const clientIds = await getManagerClientIds(managerUserId);
  if (clientIds.length === 0) return [];

  const siteRows = await db
    .select({ id: sites.id, name: sites.name, clientId: sites.clientId })
    .from(sites)
    .where(inArray(sites.clientId, clientIds));

  const siteIds = siteRows.map((s) => s.id);
  if (siteIds.length === 0) return [];

  const links = await db
    .select({
      userId: userSites.userId,
      siteId: userSites.siteId,
    })
    .from(userSites)
    .where(inArray(userSites.siteId, siteIds));

  const userIds = [...new Set(links.map((l) => l.userId))];
  if (userIds.length === 0) return [];

  const execUsers = await db
    .select()
    .from(users)
    .where(
      and(inArray(users.id, userIds), eq(users.role, "executive")),
    );

  const siteById = new Map(siteRows.map((s) => [s.id, s]));
  const sitesByUser = new Map<string, { id: string; name: string; clientId: string }[]>();
  for (const l of links) {
    const s = siteById.get(l.siteId);
    if (!s) continue;
    const arr = sitesByUser.get(l.userId) ?? [];
    arr.push(s);
    sitesByUser.set(l.userId, arr);
  }

  return execUsers.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    sites: sitesByUser.get(u.id) ?? [],
  }));
}

export async function listExecutivesForHod(hodUserId: string) {
  const managerIds = await getHodManagerIds(hodUserId);
  if (managerIds.length === 0) return [];
  const nested = await Promise.all(
    managerIds.map((managerId) => listExecutivesForManager(managerId)),
  );
  const byId = new Map<string, Awaited<ReturnType<typeof listExecutivesForManager>>[number]>();
  for (const items of nested) {
    for (const item of items) {
      const existing = byId.get(item.id);
      if (!existing) {
        byId.set(item.id, item);
        continue;
      }
      const seenSiteIds = new Set(existing.sites.map((s) => s.id));
      for (const site of item.sites) {
        if (!seenSiteIds.has(site.id)) {
          existing.sites.push(site);
          seenSiteIds.add(site.id);
        }
      }
    }
  }
  return [...byId.values()];
}
