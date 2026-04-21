"use client";

import { useRouter } from "next/navigation";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
        router.refresh();
      }}
      className={
        compact
          ? "app-button-secondary min-w-[92px] px-4 py-3"
          : "app-button-secondary w-full justify-start px-4 py-3"
      }
    >
      Log out
    </button>
  );
}
