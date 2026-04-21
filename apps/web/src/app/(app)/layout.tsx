import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/session";
import { AppShell } from "./AppShell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");

  const all: { href: string; label: string; roles: typeof session.role[] }[] = [
    { href: "/dashboard", label: "Home", roles: ["super_admin", "hod", "manager", "executive"] },
    { href: "/clients", label: "Clients", roles: ["super_admin", "hod", "manager"] },
    { href: "/executives", label: "Executives", roles: ["super_admin", "hod", "manager"] },
    { href: "/tasks", label: "Tasks", roles: ["super_admin", "hod", "manager", "executive"] },
    { href: "/time", label: "Attendance", roles: ["super_admin", "hod", "manager", "executive"] },
    { href: "/files", label: "Files", roles: ["super_admin", "hod", "manager", "executive"] },
    { href: "/admin", label: "Admin", roles: ["super_admin"] },
  ];
  const links = all.filter((l) => l.roles.includes(session.role));

  return (
    <AppShell session={session} links={links}>
      {children}
    </AppShell>
  );
}
