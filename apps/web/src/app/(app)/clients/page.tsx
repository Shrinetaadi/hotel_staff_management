import { getSessionFromCookies } from "@/lib/session";
import { ClientsView } from "./ClientsView";

export default async function ClientsPage() {
  const session = await getSessionFromCookies();
  if (!session) return null;
  if (session.role === "executive") {
    return (
      <p className="text-zinc-600 dark:text-zinc-400">
        You don&apos;t have access to this page.
      </p>
    );
  }
  return <ClientsView role={session.role} />;
}
