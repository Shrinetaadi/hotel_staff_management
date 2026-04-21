"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Login failed");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl items-center justify-center">
        <div className="grid w-full gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="app-card hidden p-8 lg:block">
            <Image
              src="/catvision-logo.svg"
              alt="Catvision logo"
              width={220}
              height={44}
              priority
            />
            <h1 className="mt-4 text-5xl font-semibold tracking-tight text-[color:var(--foreground)]">
              Coordinate hotel field operations from one live workspace.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[color:var(--muted)]">
              Track attendance, assign tasks, review proof uploads, and monitor client-site coverage in
              real time.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {["Task dispatch", "Proof uploads", "Site attendance"].map((item) => (
                <div key={item} className="rounded-[24px] bg-[color:var(--soft)]/80 p-4">
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">{item}</p>
                </div>
              ))}
            </div>
          </section>

          <div className="app-card mx-auto w-full max-w-md p-6 sm:p-8">
            <p className="app-kicker">Welcome back</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[color:var(--foreground)]">
              Sign in
            </h1>
            <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
              Use your company email to open the mobile workspace.
            </p>

            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-[color:var(--foreground)]">
                  Email
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="app-input"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[color:var(--foreground)]">
                  Password
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="app-input"
                />
              </div>

              {error && (
                <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="app-button w-full"
              >
                {loading ? "Signing in..." : "Open dashboard"}
              </button>
            </form>

            <div className="mt-5 rounded-[24px] bg-[color:var(--soft)]/75 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Local demo access
              </p>
              <p className="mt-2 text-sm text-[color:var(--foreground)]">
                `admin@example.com` / `changeme123`
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
