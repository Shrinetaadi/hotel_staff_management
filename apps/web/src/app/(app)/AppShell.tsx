"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "./LogoutButton";

type Session = {
  name: string;
  email: string;
  role: "super_admin" | "hod" | "manager" | "executive";
};

type LinkItem = {
  href: string;
  label: string;
};

const dockOrder = [
  "/dashboard",
  "/tasks",
  "/time",
  "/files",
  "/clients",
  "/executives",
  "/admin",
];

function formatRole(role: Session["role"]) {
  if (role === "hod") return "HOD";
  return role.replace("_", " ");
}

function normalize(pathname: string) {
  if (pathname === "/") return pathname;
  return pathname.replace(/\/$/, "");
}

export function AppShell({
  session,
  links,
  children,
}: {
  session: Session;
  links: LinkItem[];
  children: React.ReactNode;
}) {
  const pathname = normalize(usePathname());
  const active = links.find((link) => pathname === link.href || pathname.startsWith(`${link.href}/`));
  const dockLinks = dockOrder
    .map((href) => links.find((link) => link.href === href))
    .filter((link): link is LinkItem => Boolean(link));

  if (active && !dockLinks.some((link) => link.href === active.href)) {
    dockLinks.push(active);
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col md:flex-row">
        <aside className="hidden w-80 shrink-0 border-r border-white/60 bg-white/55 px-6 py-8 backdrop-blur-xl md:flex md:flex-col">
          <h1 className="text-3xl font-semibold tracking-tight text-[color:var(--foreground)]">
            {active?.label ?? "Workspace"}
          </h1>

          <div className="app-card mt-8 space-y-2 p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-[color:var(--muted)]">
              Signed in
            </p>
            <p className="text-lg font-semibold text-[color:var(--foreground)]">
              {session.name}
            </p>
            <p className="text-sm text-[color:var(--muted)]">{session.email}</p>
            <span className="app-badge w-fit capitalize">
              {formatRole(session.role)}
            </span>
          </div>

          <nav className="mt-8 space-y-2">
            {links.map((link) => {
              const isActive =
                pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`block rounded-2xl px-4 py-3 text-sm font-medium transition ${
                    isActive
                      ? "bg-[color:var(--ink)] !text-white shadow-[0_16px_36px_-20px_rgba(23,35,28,0.8)]"
                      : "text-[color:var(--foreground)] hover:bg-white/75"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto pt-8">
            <LogoutButton />
          </div>
        </aside>

        <main className="flex-1">
          <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col px-4 pb-28 pt-5 sm:px-6 md:px-8 md:pb-10 md:pt-8">
            <header className="app-card mb-6 overflow-hidden p-5 md:hidden">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--foreground)]">
                    {active?.label ?? "Workspace"}
                  </h1>
                  <p className="mt-2 text-sm text-[color:var(--muted)]">
                    {session.name} · {formatRole(session.role)}
                  </p>
                </div>
                <span className="app-badge shrink-0">Live</span>
              </div>
            </header>

            <div className="flex-1">{children}</div>
          </div>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/70 bg-[rgba(245,239,227,0.9)] px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl md:hidden">
        <div className="mx-auto flex max-w-4xl gap-2 overflow-x-auto">
          {dockLinks.map((link) => {
            const isActive =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`shrink-0 rounded-2xl px-4 py-3 text-sm font-medium transition ${
                  isActive
                    ? "bg-[color:var(--ink)] !text-white shadow-[0_16px_36px_-22px_rgba(23,35,28,0.82)]"
                    : "bg-white text-[color:var(--foreground)]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          <div className="shrink-0">
            <LogoutButton compact />
          </div>
        </div>
      </nav>
    </div>
  );
}
