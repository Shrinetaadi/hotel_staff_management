"use client";

import { useCallback, useEffect, useState } from "react";

type Session = {
  id: string;
  userId: string;
  userName: string | null;
  siteId: string;
  checkInAt: string;
  checkInLatitude?: number | null;
  checkInLongitude?: number | null;
  checkInAccuracyM?: number | null;
  checkOutAt: string | null;
  checkOutLatitude?: number | null;
  checkOutLongitude?: number | null;
  checkOutAccuracyM?: number | null;
  status: string;
};

type Site = { id: string; name: string };

export function TimeView({
  role,
}: {
  role: "super_admin" | "hod" | "manager" | "executive";
}) {
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState("");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadSites = useCallback(async () => {
    const res = await fetch("/api/sites");
    const data = await res.json();
    if (res.ok) {
      setSites(data.sites ?? []);
      if (!siteId && data.sites?.length === 1) {
        setSiteId(data.sites[0].id);
      }
    }
  }, [siteId]);

  const loadSessions = useCallback(async () => {
    const q = siteId ? `?siteId=${siteId}` : "";
    const res = await fetch(`/api/attendance${q}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed");
      return;
    }
    setSessions(data.sessions ?? []);
  }, [siteId]);

  useEffect(() => {
    loadSites();
  }, [loadSites]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function getLocation() {
    if (!navigator.geolocation) return {};
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
        }),
      );
      return {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracyM: pos.coords.accuracy,
      };
    } catch {
      return {};
    }
  }

  async function checkIn() {
    if (!siteId) return;
    setError(null);
    const location = await getLocation();
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteId, ...location }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error ?? data.message ?? "Failed");
    loadSessions();
  }

  async function checkOut(id: string) {
    const location = await getLocation();
    await fetch(`/api/attendance/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(location),
    });
    loadSessions();
  }

  const openForMe = role === "executive" ? sessions.find((session) => session.status === "open") : null;
  const activeCount = sessions.filter((session) => session.status === "open").length;

  return (
    <div className="app-page">
      <section className="app-card overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="app-page-title">Attendance</h1>
          </div>
          <div className="app-card-soft p-4">
            <p className="app-kicker">Open sessions</p>
            <p className="mt-3 text-3xl font-semibold text-[color:var(--foreground)]">{activeCount}</p>
          </div>
        </div>
      </section>

      {role === "executive" && (
        <section className="app-card p-5">
          <p className="app-kicker">Quick action</p>
          <h2 className="mt-2 text-xl font-semibold text-[color:var(--foreground)]">Check in or out</h2>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <select value={siteId} onChange={(e) => setSiteId(e.target.value)} className="app-input">
              <option value="">Select site</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={checkIn}
              disabled={!siteId || !!openForMe}
              className="app-button"
            >
              Check in
            </button>

            {openForMe && (
              <button
                type="button"
                onClick={() => checkOut(openForMe.id)}
                className="app-button-secondary"
              >
                Check out
              </button>
            )}
          </div>

          {openForMe && (
            <div className="mt-4 rounded-2xl bg-[color:var(--soft)] px-4 py-3 text-sm text-[color:var(--muted)]">
              <p>Active session started at {new Date(openForMe.checkInAt).toLocaleString()}.</p>
              {openForMe.checkInLatitude != null && openForMe.checkInLongitude != null && (
                <p className="mt-1">
                  Check-in location: {openForMe.checkInLatitude.toFixed(5)}, {openForMe.checkInLongitude.toFixed(5)}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <section className="app-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="app-kicker">Timeline</p>
            <h2 className="mt-2 text-xl font-semibold text-[color:var(--foreground)]">Session history</h2>
          </div>

          <select value={siteId} onChange={(e) => setSiteId(e.target.value)} className="app-input sm:max-w-xs">
            <option value="">All visible sites</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-5 space-y-3">
          {sessions.map((session) => {
            const site = sites.find((item) => item.id === session.siteId);
            return (
              <article key={session.id} className="rounded-[28px] bg-[color:var(--surface)] p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold text-[color:var(--foreground)]">
                        {site?.name ?? session.siteId.slice(0, 8)}
                      </h3>
                      <span className="app-badge">{session.status}</span>
                    </div>
                    {role !== "executive" && (
                      <p className="mt-2 text-sm text-[color:var(--muted)]">
                        {session.userName ?? session.userId.slice(0, 8)}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-1 text-sm text-[color:var(--muted)] sm:text-right">
                    <p>In: {new Date(session.checkInAt).toLocaleString()}</p>
                    {session.checkInLatitude != null && session.checkInLongitude != null && (
                      <p>
                        In location: {session.checkInLatitude.toFixed(5)}, {session.checkInLongitude.toFixed(5)}
                      </p>
                    )}
                    <p>
                      Out: {session.checkOutAt ? new Date(session.checkOutAt).toLocaleString() : "Open"}
                    </p>
                    {session.checkOutLatitude != null && session.checkOutLongitude != null && (
                      <p>
                        Out location: {session.checkOutLatitude.toFixed(5)}, {session.checkOutLongitude.toFixed(5)}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {sessions.length === 0 && (
            <div className="rounded-[28px] bg-[color:var(--soft)]/60 p-5 text-sm text-[color:var(--muted)]">
              No attendance entries yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
