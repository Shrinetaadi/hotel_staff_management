import { getSessionFromCookies } from "@/lib/session";
import { TasksView } from "./TasksView";

export default async function TasksPage() {
  const session = await getSessionFromCookies();
  if (!session) return null;
  return <TasksView role={session.role} userId={session.sub} />;
}
