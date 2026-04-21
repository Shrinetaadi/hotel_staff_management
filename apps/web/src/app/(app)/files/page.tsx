import { getSessionFromCookies } from "@/lib/session";
import { FilesView } from "./FilesView";

export default async function FilesPage() {
  const session = await getSessionFromCookies();
  if (!session) return null;
  return <FilesView role={session.role} />;
}
