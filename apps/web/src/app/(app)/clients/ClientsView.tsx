"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Client = {
  id: string;
  name: string;
  createdAt: string;
  siteCount?: number;
  executiveCount?: number;
  openTaskCount?: number;
};

export function ClientsView({ role }: { role: "super_admin" | "hod" | "manager" }) {
  const [clients, setClients] = useState<Client[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/clients");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed to load");
      return;
    }
    setClients(data.clients ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createClient(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed");
      return;
    }
    setName("");
    load();
  }

  return (
    <div className="app-page">
      <section className="app-card overflow-hidden p-5 sm:p-6">
        <h1 className="app-page-title">Clients</h1>
      </section>

      {role === "super_admin" && (
        <form onSubmit={createClient} className="app-card p-5">
          <label className="mb-2 block text-sm font-semibold text-[color:var(--foreground)]">
            Add client
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Client name"
              required
              className="app-input"
            />
            <button type="submit" className="app-button sm:min-w-[140px]">
              Add client
            </button>
          </div>
        </form>
      )}
      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <ul className="space-y-3">
        {clients.map((c) => (
          <li
            key={c.id}
            className="app-card p-5"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-lg font-semibold text-[color:var(--foreground)]">{c.name}</p>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  {c.siteCount ?? 0} sites · {c.executiveCount ?? 0} executives · {c.openTaskCount ?? 0} open tasks
                </p>
              </div>
              <Link href={`/clients/${c.id}`} className="app-button-secondary">
                Open sites
              </Link>
            </div>
          </li>
        ))}
      </ul>
      {clients.length === 0 && (
        <p className="app-card p-5 text-sm text-[color:var(--muted)]">No clients yet.</p>
      )}
    </div>
  );
}
