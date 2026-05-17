"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOutApp } from "@/lib/supabase/sign-out";

type SignOutButtonProps = {
  className?: string;
};

export function SignOutButton({ className }: SignOutButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    try {
      await signOutApp();
      // Tam sayfa geçişi: panel guard + client router bazen takılı kalıyordu
      if (typeof window !== "undefined") {
        window.location.replace("/");
      } else {
        router.replace("/");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={pending}
      className={
        className ??
        "rounded-full border border-slate-200 bg-white px-3 py-1.5 font-meta text-xs font-semibold text-slate-700 transition hover:border-primary/30 hover:bg-primary/[0.04] disabled:opacity-60"
      }
    >
      {pending ? "Çıkılıyor…" : "Çıkış yap"}
    </button>
  );
}
