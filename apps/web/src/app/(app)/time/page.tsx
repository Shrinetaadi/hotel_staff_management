import { getSessionFromCookies } from "@/lib/session";
import { TimeView } from "./TimeView";

export default async function TimePage() {
  const session = await getSessionFromCookies();
  if (!session) return null;
  return <TimeView role={session.role} />;
}
