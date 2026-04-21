import { getSessionFromCookies } from "@/lib/session";
import { redirect, notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { clients } from "@osm/db";
import { getDb } from "@/lib/db";
import { assertManagerClient } from "@/lib/scope";
import { SitesView } from "./SitesView";

type Props = { params: Promise<{ clientId: string }> };

export default async function ClientSitesPage({ params }: Props) {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.role === "executive") {
    return <p className="text-zinc-600">No access.</p>;
  }
  const { clientId } = await params;
  const db = getDb();
  const [client] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
  if (!client) notFound();
  if (session.role === "manager" || session.role === "hod") {
    try {
      await assertManagerClient(session, clientId);
    } catch {
      notFound();
    }
  }
  return <SitesView clientId={clientId} clientName={client.name} role={session.role} />;
}
