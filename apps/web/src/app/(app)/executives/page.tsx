import { getSessionFromCookies } from "@/lib/session";
import { ExecutivesView } from "./ExecutivesView";

export default async function ExecutivesPage() {
  const session = await getSessionFromCookies();
  if (!session) return null;
  if (session.role === "executive") {
    return <p className="text-zinc-600">No access.</p>;
  }
  return <ExecutivesView />;
}
