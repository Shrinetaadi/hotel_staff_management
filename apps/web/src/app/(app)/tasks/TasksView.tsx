"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Task = {
  id: string;
  siteId: string;
  title: string;
  description: string | null;
  status: string;
  assignedToUserId: string | null;
  assigneeName: string | null;
  clientName: string | null;
  createdByUserId: string;
  dueAt: string | null;
  createdAt: string;
  assignedAt: string;
  completedAt: string | null;
};

type Site = { id: string; name: string };

export function TasksView({
  role,
  userId,
}: {
  role: "super_admin" | "hod" | "manager" | "executive";
  userId: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignee, setAssignee] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [executives, setExecutives] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  const loadTasks = useCallback(async () => {
    const q = siteId ? `?siteId=${siteId}` : "";
    const res = await fetch(`/api/tasks${q}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed");
      return;
    }
    setTasks(data.tasks ?? []);
  }, [siteId]);

  const loadExecs = useCallback(async () => {
    if (role === "executive") return;
    const res = await fetch("/api/executives");
    const data = await res.json();
    if (res.ok) {
      setExecutives(
        (data.executives ?? []).map((e: { id: string; name: string }) => ({
          id: e.id,
          name: e.name,
        })),
      );
    }
  }, [role]);

  useEffect(() => {
    loadSites();
    loadExecs();
  }, [loadSites, loadExecs]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    if (!siteId) {
      setError("Pick a site before creating a task.");
      return;
    }

    setSaving(true);
    setError(null);

    const body: Record<string, unknown> = {
      siteId,
      title,
      description,
      assignedToUserId: role === "executive" ? userId : assignee || null,
    };

    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    let data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed");
      setSaving(false);
      return;
    }

    if (attachment && data.task?.id) {
      const fd = new FormData();
      fd.set("file", attachment);
      fd.set(
        "metadata",
        JSON.stringify({
          siteId,
          taskId: data.task.id,
          description: `Task attachment: ${title}`,
          capturedAt: new Date().toISOString(),
        }),
      );
      const uploadRes = await fetch("/api/attachments", { method: "POST", body: fd });
      if (!uploadRes.ok) {
        data = await uploadRes.json();
        setError(data.error ?? "Task created but attachment upload failed");
      }
    }

    setTitle("");
    setDescription("");
    setAssignee("");
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setSaving(false);
    loadTasks();
  }

  async function patchTask(id: string, patch: Partial<Task>) {
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    loadTasks();
  }

  const openTasks = tasks.filter((task) => task.status !== "done" && task.status !== "cancelled");
  const doneTasks = tasks.filter((task) => task.status === "done");

  return (
    <div className="app-page">
      <section className="app-card overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="app-page-title">Tasks</h1>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="app-card-soft p-4">
              <p className="app-kicker">Open</p>
              <p className="mt-3 text-3xl font-semibold text-[color:var(--foreground)]">
                {openTasks.length}
              </p>
            </div>
            <div className="app-card-soft p-4">
              <p className="app-kicker">Done</p>
              <p className="mt-3 text-3xl font-semibold text-[color:var(--accent)]">
                {doneTasks.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="app-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="app-kicker">Filter</p>
            <h2 className="mt-2 text-xl font-semibold text-[color:var(--foreground)]">Visible tasks</h2>
          </div>
          <select value={siteId} onChange={(e) => setSiteId(e.target.value)} className="app-input sm:max-w-xs">
            <option value="">All my sites</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="app-card p-5">
        <p className="app-kicker">Create</p>
        <h2 className="mt-2 text-xl font-semibold text-[color:var(--foreground)]">New task</h2>
        <form onSubmit={createTask} className="mt-5 space-y-4">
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
                <option value="">Select site</option>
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
                  Assign to
                </label>
                <select
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="app-input"
                >
                  <option value="">Leave unassigned</option>
                  {executives.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid gap-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-[color:var(--foreground)]">
                Title
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Example: Replace lobby signage"
                className="app-input"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[color:var(--foreground)]">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What needs to be done?"
                rows={4}
                className="app-input resize-none"
              />
            </div>
          </div>

          <div className="rounded-[26px] bg-[color:var(--soft)]/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                  {attachment ? attachment.name : "Optional proof attachment"}
                </p>
                <p className="mt-1 text-sm text-[color:var(--muted)]">
                  Add a photo, video, or PDF while creating the task.
                </p>
              </div>
              <label className="app-button-secondary cursor-pointer">
                Add attachment
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*,application/pdf"
                  onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {error && (
            <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
          )}

          <button type="submit" disabled={saving} className="app-button w-full sm:w-auto">
            {saving ? "Saving..." : "Create task"}
          </button>
        </form>
      </section>

      <section className="space-y-3">
        {tasks.map((task) => (
          <article key={task.id} className="app-card p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-[color:var(--foreground)]">{task.title}</h3>
                  <span className="app-badge">{task.status.replace("_", " ")}</span>
                </div>
                {task.description && (
                  <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">{task.description}</p>
                )}
                <div className="mt-4 grid gap-2 text-sm text-[color:var(--muted)] sm:grid-cols-2">
                  <p>Assigned to: {task.assigneeName ?? "Unassigned"}</p>
                  <p>Client: {task.clientName ?? "Unknown"}</p>
                  <p>Assigned: {new Date(task.assignedAt).toLocaleString()}</p>
                  <p>
                    Completed: {task.completedAt ? new Date(task.completedAt).toLocaleString() : "Not yet"}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:min-w-[280px] lg:max-w-[320px]">
                {(role === "hod" || role === "manager" || role === "super_admin") && (
                  <select
                    value={task.assignedToUserId ?? ""}
                    onChange={(e) =>
                      patchTask(task.id, {
                        assignedToUserId: e.target.value || null,
                      })
                    }
                    className="app-input"
                  >
                    <option value="">Unassigned</option>
                    {executives.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  value={task.status}
                  onChange={(e) => patchTask(task.id, { status: e.target.value })}
                  className="app-input"
                >
                  <option value="open">open</option>
                  <option value="in_progress">in progress</option>
                  <option value="done">done</option>
                  <option value="cancelled">cancelled</option>
                </select>
              </div>
            </div>
          </article>
        ))}

        {tasks.length === 0 && (
          <div className="app-card p-5 text-sm text-[color:var(--muted)]">No tasks in this view yet.</div>
        )}
      </section>
    </div>
  );
}
