"use client";

import { useCallback, useEffect, useState } from "react";

type Exec = {
  id: string;
  email: string;
  name: string;
  sites: { id: string; name: string; clientId: string }[];
};

export function ExecutivesView() {
  const [executives, setExecutives] = useState<Exec[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/executives");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed");
      return;
    }
    setExecutives(data.executives ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="app-page">
      <section className="app-card overflow-hidden p-5 sm:p-6">
        <h1 className="app-page-title">Executives</h1>
      </section>

      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="space-y-3">
        {executives.map((e) => (
          <article key={e.id} className="app-card p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--foreground)]">{e.name}</h2>
                <p className="mt-1 text-sm text-[color:var(--muted)]">{e.email}</p>
              </div>
              <span className="app-badge">{e.sites?.length ?? 0} sites</span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {e.sites?.length ? (
                e.sites.map((site) => (
                  <span key={site.id} className="rounded-full bg-[color:var(--soft)] px-3 py-2 text-sm text-[color:var(--foreground)]">
                    {site.name}
                  </span>
                ))
              ) : (
                <p className="text-sm text-[color:var(--muted)]">No sites assigned.</p>
              )}
            </div>
          </article>
        ))}
      </div>
      {executives.length === 0 && (
        <p className="app-card p-5 text-sm text-[color:var(--muted)]">No executives in scope.</p>
      )}
    </div>
  );
}
