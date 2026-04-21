"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Site = {
  id: string;
  name: string;
  address: string | null;
  clientId: string;
};

export function SitesView({
  clientId,
  clientName,
  role,
}: {
  clientId: string;
  clientName: string;
  role: "super_admin" | "hod" | "manager";
}) {
  const [sites, setSites] = useState<Site[]>([]);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<{ id: string; name: string; email: string }[]>(
    [],
  );
  const [siteForUser, setSiteForUser] = useState<string>("");
  const [userForSite, setUserForSite] = useState<string>("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/sites?clientId=${clientId}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed");
      return;
    }
    setSites(data.sites ?? []);
  }, [clientId]);

  const loadExecutives = useCallback(async () => {
    if (role === "super_admin") {
      const res = await fetch("/api/users/list?role=executive");
      const data = await res.json();
      if (res.ok) setUsers(data.users ?? []);
      return;
    }
    const res = await fetch("/api/executives");
    const data = await res.json();
    if (res.ok) {
      setUsers(
        (data.executives ?? []).map(
          (e: { id: string; name: string; email: string }) => ({
            id: e.id,
            name: e.name,
            email: e.email,
          }),
        ),
      );
    }
  }, [role]);

  useEffect(() => {
    load();
    loadExecutives();
  }, [load, loadExecutives]);

  async function addSite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId,
        name,
        address: address || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed");
      return;
    }
    setName("");
    setAddress("");
    load();
  }

  async function linkUserSite(e: React.FormEvent) {
    e.preventDefault();
    if (!siteForUser || !userForSite) return;
    const res = await fetch("/api/user-sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: userForSite, siteId: siteForUser }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Failed");
    else setError(null);
  }

  return (
    <div className="app-page">
      <section className="app-card overflow-hidden p-5 sm:p-6">
        <Link href="/clients" className="text-sm font-semibold text-[color:var(--accent)]">
          Back to clients
        </Link>
        <h1 className="app-page-title mt-3">{clientName}</h1>
      </section>
      <form onSubmit={addSite} className="app-card p-5 space-y-3">
        <h2 className="text-xl font-semibold text-[color:var(--foreground)]">Add site</h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Site name"
            className="app-input"
          />
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address (optional)"
            className="app-input"
          />
          <button type="submit" className="app-button sm:min-w-[120px]">Add</button>
        </div>
      </form>
      {users.length > 0 && sites.length > 0 && (
        <form onSubmit={linkUserSite} className="app-card p-5 space-y-3">
          <h2 className="text-xl font-semibold text-[color:var(--foreground)]">Assign executive to site</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={userForSite}
              onChange={(e) => setUserForSite(e.target.value)}
              className="app-input"
            >
              <option value="">Executive…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
            <select
              value={siteForUser}
              onChange={(e) => setSiteForUser(e.target.value)}
              className="app-input"
            >
              <option value="">Site…</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button type="submit" className="app-button">Link</button>
          </div>
        </form>
      )}
      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <ul className="space-y-3">
        {sites.map((s) => (
          <li
            key={s.id}
            className="app-card p-5"
          >
            <span className="text-lg font-semibold text-[color:var(--foreground)]">{s.name}</span>
            {s.address && (
              <p className="mt-2 text-sm text-[color:var(--muted)]">{s.address}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
