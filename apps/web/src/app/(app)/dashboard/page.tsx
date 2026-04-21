import { getSessionFromCookies } from "@/lib/session";
import { DashboardView } from "./DashboardView";

export default async function DashboardPage() {
  const session = await getSessionFromCookies();
  if (!session) return null;

  return <DashboardView role={session.role} />;
}
