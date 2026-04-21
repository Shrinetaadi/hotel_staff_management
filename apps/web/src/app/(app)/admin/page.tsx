import { getSessionFromCookies } from "@/lib/session";
import { redirect } from "next/navigation";
import { AdminView } from "./AdminView";

export default async function AdminPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.role !== "super_admin") {
    return <p className="text-zinc-600">Super admin only.</p>;
  }
  return <AdminView />;
}
