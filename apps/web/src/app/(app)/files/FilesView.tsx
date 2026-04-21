"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Att = {
  id: string;
  siteId: string;
  clientId: string | null;
  mimeType: string;
  originalName: string | null;
  description: string | null;
  capturedAt: string;
  latitude: number | null;
  longitude: number | null;
  url: string | null;
  uploaderName: string | null;
  clientName: string | null;
};

type Site = { id: string; name: string };
type Client = { id: string; name: string };

export function FilesView({
  role,
}: {
  role: "super_admin" | "hod" | "manager" | "executive";
}) {
  const roleLabel = role === "hod" ? "HOD" : role.replace("_", " ");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [siteId, setSiteId] = useState("");
  const [clientId, setClientId] = useState("");
  const [list, setList] = useState<Att[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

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

  const loadClients = useCallback(async () => {
    if (role === "executive") {
      setClients([]);
      return;
    }
    const res = await fetch("/api/clients");
    const data = await res.json();
    if (res.ok) setClients(data.clients ?? []);
  }, [role]);

  const load = useCallback(async () => {
    const q = siteId ? `?siteId=${siteId}` : "";
    const res = await fetch(`/api/attachments${q}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Unable to load uploads");
      return;
    }
    setList(data.attachments ?? []);
  }, [siteId]);

  useEffect(() => {
    loadSites();
    loadClients();
  }, [loadSites, loadClients]);

  useEffect(() => {
    load();
  }, [load]);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !siteId) {
      setError("Choose a site and file first.");
      return;
    }

    setError(null);
    setMessage(null);
    setUploading(true);

    const metadata = {
      siteId,
      clientId: clientId || null,
      description: description || null,
      capturedAt: new Date().toISOString(),
      latitude: null as number | null,
      longitude: null as number | null,
      accuracyM: null as number | null,
    };

    if (navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
          }),
        );
        metadata.latitude = pos.coords.latitude;
        metadata.longitude = pos.coords.longitude;
        metadata.accuracyM = pos.coords.accuracy;
      } catch {
        // Location stays optional on upload.
      }
    }

    const fd = new FormData();
    fd.set("file", file);
    fd.set("metadata", JSON.stringify(metadata));

    const res = await fetch("/api/attachments", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(data.error ?? "Upload failed");
      setUploading(false);
      return;
    }

    setFile(null);
    setDescription("");
    setMessage("File uploaded successfully.");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setUploading(false);
    load();
  }

  return (
    <div className="app-page">
      <section className="app-card overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="app-page-title">Files</h1>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:w-auto">
            <div className="app-card-soft min-w-[126px] p-4">
              <p className="app-kicker">Uploads shown</p>
              <p className="mt-3 text-3xl font-semibold text-[color:var(--foreground)]">{list.length}</p>
            </div>
            <div className="app-card-soft min-w-[126px] p-4">
              <p className="app-kicker">Access</p>
              <p className="mt-3 text-sm font-semibold capitalize text-[color:var(--accent)]">
                {roleLabel}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="app-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="app-kicker">Upload</p>
            <h2 className="mt-2 text-xl font-semibold text-[color:var(--foreground)]">
              New file
            </h2>
            <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
              If your browser supports it, we will attach location to the upload automatically.
            </p>
          </div>
          <span className="app-badge">Mobile ready</span>
        </div>

        <form onSubmit={upload} className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-[color:var(--foreground)]">
                Site
              </label>
              <select
                required
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="app-input"
              >
                <option value="">Choose a site</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.name}
                  </option>
                ))}
              </select>
            </div>

            {role !== "executive" && (
              <div>
                <label className="mb-2 block text-sm font-semibold text-[color:var(--foreground)]">
                  Client
                </label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="app-input"
                >
                  <option value="">Optional</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-[color:var(--foreground)]">
              Notes
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this file show?"
              className="app-input"
            />
          </div>

          <div className="rounded-[26px] bg-[color:var(--soft)]/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                  {file ? file.name : "No file selected yet"}
                </p>
                <p className="mt-1 text-sm text-[color:var(--muted)]">
                  Tap below to open camera, photos, or documents from your phone.
                </p>
              </div>
              <label className="app-button-secondary cursor-pointer">
                Choose file
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*,application/pdf"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {message && (
            <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {message}
            </p>
          )}
          {error && (
            <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="submit" disabled={uploading} className="app-button sm:min-w-[180px]">
              {uploading ? "Uploading..." : "Upload file"}
            </button>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setDescription("");
                setClientId("");
                setError(null);
                setMessage(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="app-button-secondary"
            >
              Clear form
            </button>
          </div>
        </form>
      </section>

      <section className="app-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="app-kicker">Library</p>
            <h2 className="mt-2 text-xl font-semibold text-[color:var(--foreground)]">
              Uploaded files
            </h2>
          </div>

          <select
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="app-input sm:max-w-xs"
          >
            <option value="">All visible sites</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((attachment) => (
            <article key={attachment.id} className="overflow-hidden rounded-[28px] bg-[color:var(--surface)]">
              {attachment.url && attachment.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={attachment.url}
                  alt={attachment.originalName ?? "Attachment preview"}
                  className="h-44 w-full object-cover"
                />
              ) : (
                <div className="flex h-44 items-center justify-center bg-[color:var(--soft)] text-sm font-semibold text-[color:var(--muted)]">
                  {attachment.mimeType.includes("pdf") ? "PDF" : "File preview"}
                </div>
              )}

              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[color:var(--foreground)]">
                      {attachment.originalName ?? "Attachment"}
                    </p>
                    <p className="mt-1 text-sm text-[color:var(--muted)]">
                      {new Date(attachment.capturedAt).toLocaleString()}
                    </p>
                  </div>
                  <span className="app-badge">Proof</span>
                </div>

                {attachment.description && (
                  <p className="text-sm leading-6 text-[color:var(--muted)]">
                    {attachment.description}
                  </p>
                )}

                <div className="space-y-1 text-sm text-[color:var(--muted)]">
                  <p>Client: {attachment.clientName ?? "Not linked"}</p>
                  <p>Uploaded by: {attachment.uploaderName ?? "Unknown"}</p>
                  {attachment.latitude != null && attachment.longitude != null && (
                    <p>
                      {attachment.latitude.toFixed(5)}, {attachment.longitude.toFixed(5)}
                    </p>
                  )}
                </div>

                {attachment.url && (
                  <a
                    href={attachment.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex text-sm font-semibold text-[color:var(--accent)]"
                  >
                    Open file
                  </a>
                )}
              </div>
            </article>
          ))}

          {list.length === 0 && (
            <div className="rounded-[28px] bg-[color:var(--soft)]/60 p-5 text-sm text-[color:var(--muted)]">
              No uploads in this view yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
