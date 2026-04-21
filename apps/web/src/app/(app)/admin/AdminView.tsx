"use client";

import { useCallback, useEffect, useState } from "react";

export function AdminView() {
  const [domains, setDomains] = useState<{ id: string; domain: string }[]>([]);
  const [domInput, setDomInput] = useState("");
  const [hods, setHods] = useState<{ id: string; name: string }[]>([]);
  const [managers, setManagers] = useState<{ id: string; name: string }[]>([]);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [hod, setHod] = useState("");
  const [mgr, setMgr] = useState("");
  const [cli, setCli] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [userRole, setUserRole] = useState<"hod" | "manager" | "executive">("hod");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [d, hodRes, mgrRes, c] = await Promise.all([
      fetch("/api/domains"),
      fetch("/api/users/list?role=hod"),
      fetch("/api/users/list?role=manager"),
      fetch("/api/clients"),
    ]);
    const dj = await d.json();
    const hodJson = await hodRes.json();
    const mgrJson = await mgrRes.json();
    const cj = await c.json();
    if (d.ok) setDomains(dj.domains ?? []);
    setHods((hodRes.ok ? hodJson.users : []) ?? []);
    setManagers((mgrRes.ok ? mgrJson.users : []) ?? []);
    if (c.ok) setClients(cj.clients ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addDomain(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: domInput }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Saved" : data.error);
    setDomInput("");
    load();
  }

  async function removeDomain(id: string) {
    await fetch(`/api/domains?id=${id}`, { method: "DELETE" });
    load();
  }

  async function linkManager(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/manager-clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ managerUserId: mgr, clientId: cli }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Linked" : data.error);
  }

  async function linkHodManager(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/hod-managers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hodUserId: hod, managerUserId: mgr }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Hierarchy linked" : data.error);
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name, role: userRole }),
    });
    const data = await res.json();
    setMsg(res.ok ? "User created" : data.error);
    if (res.ok) {
      setEmail("");
      setPassword("");
      setName("");
    }
    load();
  }

  return (
    <div className="app-page">
      <section className="app-card overflow-hidden p-5 sm:p-6">
        <h1 className="app-page-title">Admin</h1>
      </section>
      {msg && <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</p>}

      <section className="app-card p-5 space-y-3">
        <h2 className="text-xl font-semibold text-[color:var(--foreground)]">Allowed email domains</h2>
        <form onSubmit={addDomain} className="flex flex-col gap-3 sm:flex-row">
          <input
            value={domInput}
            onChange={(e) => setDomInput(e.target.value)}
            placeholder="company.com"
            className="app-input"
          />
          <button type="submit" className="app-button sm:min-w-[120px]">Add</button>
        </form>
        <ul className="space-y-2 text-sm">
          {domains.map((d) => (
            <li key={d.id} className="flex items-center justify-between rounded-2xl bg-[color:var(--soft)]/70 px-4 py-3">
              <span>@{d.domain}</span>
              <button
                type="button"
                className="font-semibold text-red-600"
                onClick={() => removeDomain(d.id)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="app-card p-5 space-y-3">
        <h2 className="text-xl font-semibold text-[color:var(--foreground)]">Assign HOD to manager</h2>
        <form onSubmit={linkHodManager} className="grid gap-3 sm:grid-cols-3">
          <select
            value={hod}
            onChange={(e) => setHod(e.target.value)}
            className="app-input"
          >
            <option value="">HOD...</option>
            {hods.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
          <select
            value={mgr}
            onChange={(e) => setMgr(e.target.value)}
            className="app-input"
          >
            <option value="">Manager...</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button type="submit" className="app-button">Link</button>
        </form>
      </section>

      <section className="app-card p-5 space-y-3">
        <h2 className="text-xl font-semibold text-[color:var(--foreground)]">Assign manager to client</h2>
        <form onSubmit={linkManager} className="grid gap-3 sm:grid-cols-3">
          <select
            value={mgr}
            onChange={(e) => setMgr(e.target.value)}
            className="app-input"
          >
            <option value="">Manager...</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select
            value={cli}
            onChange={(e) => setCli(e.target.value)}
            className="app-input"
          >
            <option value="">Client…</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit" className="app-button">Link</button>
        </form>
      </section>

      <section className="app-card p-5 space-y-3">
        <h2 className="text-xl font-semibold text-[color:var(--foreground)]">Create user</h2>
        <form onSubmit={createUser} className="space-y-2">
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="app-input"
          />
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 8)"
            className="app-input"
          />
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            className="app-input"
          />
          <select
            value={userRole}
            onChange={(e) =>
              setUserRole(e.target.value as "hod" | "manager" | "executive")
            }
            className="app-input"
          >
            <option value="hod">HOD</option>
            <option value="manager">Manager</option>
            <option value="executive">Executive</option>
          </select>
          <button type="submit" className="app-button w-full sm:w-auto">Create</button>
        </form>
      </section>
    </div>
  );
}
