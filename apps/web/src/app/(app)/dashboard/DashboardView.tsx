"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Task = { id: string; title: string; assigneeName: string | null; status: string };
type Session = {
  id: string;
  userName: string | null;
  siteName?: string | null;
  checkInAt: string;
  checkOutAt: string | null;
};
type Client = { id: string; name: string; siteCount?: number; openTaskCount?: number };

export function DashboardView({
  role,
}: {
  role: "super_admin" | "hod" | "manager" | "executive";
}) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [clients, setClients] = useState<Client[]>([]);

  const loadDashboard = useCallback(async () => {
    const [tasksRes, attendanceRes] = await Promise.all([
      fetch("/api/tasks"),
      fetch("/api/attendance"),
    ]);

    if (tasksRes.ok) setTasks((await tasksRes.json()).tasks ?? []);
    if (attendanceRes.ok) setSessions((await attendanceRes.json()).sessions ?? []);

    if (role === "executive") {
      setClients([]);
      return;
    }

    const clientsRes = await fetch("/api/clients");
    if (clientsRes.ok) setClients((await clientsRes.json()).clients ?? []);
  }, [role]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const openTasks = tasks.filter((task) => task.status !== "done" && task.status !== "cancelled");
  const activeSessions = sessions.filter((session) => !session.checkOutAt);

  return (
    <div className="app-page">
      <section className="app-card overflow-hidden p-5 sm:p-6">
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="app-page-title">Dashboard</h1>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <Link href="/tasks" className="app-button shrink-0 !text-white">
              Manage tasks
            </Link>
            <Link href="/files" className="app-button-secondary shrink-0">
              Upload files
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Open tasks", value: openTasks.length, tone: "text-[color:var(--ink)]" },
          { label: "People on shift", value: activeSessions.length, tone: "text-[color:var(--accent)]" },
          { label: "Active clients", value: clients.length, tone: "text-[color:var(--foreground)]" },
        ].map((item) => (
          <div key={item.label} className="app-card-soft p-5">
            <p className="app-kicker">{item.label}</p>
            <p className={`mt-3 text-4xl font-semibold tracking-tight ${item.tone}`}>
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="app-card p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="app-kicker">Task feed</p>
              <h2 className="mt-2 text-xl font-semibold text-[color:var(--foreground)]">
                Recent assignments
              </h2>
            </div>
            <Link href="/tasks" className="text-sm font-semibold text-[color:var(--accent)]">
              See all
            </Link>
          </div>

          <ul className="mt-4 space-y-3">
            {tasks.slice(0, 6).map((task) => (
              <li key={task.id} className="rounded-3xl bg-[color:var(--soft)]/70 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[color:var(--foreground)]">{task.title}</p>
                    <p className="mt-1 text-sm text-[color:var(--muted)]">
                      {task.assigneeName ?? "Unassigned"}
                    </p>
                  </div>
                  <span className="app-badge">{task.status.replace("_", " ")}</span>
                </div>
              </li>
            ))}
            {tasks.length === 0 && (
              <li className="rounded-3xl bg-[color:var(--soft)]/50 p-4 text-sm text-[color:var(--muted)]">
                No tasks yet.
              </li>
            )}
          </ul>
        </section>

        <section className="app-card p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="app-kicker">Attendance</p>
              <h2 className="mt-2 text-xl font-semibold text-[color:var(--foreground)]">
                Live check-ins
              </h2>
            </div>
            <Link href="/time" className="text-sm font-semibold text-[color:var(--accent)]">
              Open attendance
            </Link>
          </div>

          <ul className="mt-4 space-y-3">
            {sessions.slice(0, 6).map((session) => (
              <li key={session.id} className="rounded-3xl bg-[color:var(--surface)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[color:var(--foreground)]">
                      {session.userName ?? "Executive"}
                    </p>
                    <p className="mt-1 text-sm text-[color:var(--muted)]">
                      {session.siteName ?? "Unknown site"} · In {new Date(session.checkInAt).toLocaleTimeString()}
                    </p>
                  </div>
                  <span className="text-sm font-medium text-[color:var(--muted)]">
                    {session.checkOutAt
                      ? `Out ${new Date(session.checkOutAt).toLocaleTimeString()}`
                      : "Open"}
                  </span>
                </div>
              </li>
            ))}
            {sessions.length === 0 && (
              <li className="rounded-3xl bg-[color:var(--soft)]/50 p-4 text-sm text-[color:var(--muted)]">
                No attendance records yet.
              </li>
            )}
          </ul>
        </section>
      </div>

      <section className="app-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="app-kicker">Portfolio</p>
            <h2 className="mt-2 text-xl font-semibold text-[color:var(--foreground)]">
              Clients at a glance
            </h2>
          </div>
            {role !== "executive" ? (
              <Link href="/clients" className="text-sm font-semibold text-[color:var(--accent)]">
                Open clients
              </Link>
            ) : (
              <Link href="/files" className="text-sm font-semibold text-[color:var(--accent)]">
                Open files
              </Link>
            )}
          </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {clients.map((c) => (
            <div key={c.id} className="rounded-[26px] bg-[color:var(--surface)] p-4">
              <p className="font-semibold text-[color:var(--foreground)]">{c.name}</p>
              <p className="mt-2 text-sm text-[color:var(--muted)]">
                {c.siteCount ?? 0} sites · {c.openTaskCount ?? 0} open tasks
              </p>
            </div>
          ))}
          {clients.length === 0 && (
            <p className="rounded-[26px] bg-[color:var(--soft)]/50 p-4 text-sm text-[color:var(--muted)]">
              No clients available.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
