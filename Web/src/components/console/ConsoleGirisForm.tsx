"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function ConsoleGirisForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError || !data.user) {
        setError("E-posta veya şifre hatalı.");
        return;
      }
      const { data: adminRow, error: roleError } = await supabase
        .from("platform_admin_roles")
        .select("role")
        .eq("user_id", data.user.id)
        .maybeSingle();
      if (roleError) {
        setError("Yetki kontrolü başarısız. Daha sonra tekrar deneyin.");
        await supabase.auth.signOut();
        return;
      }
      if (!adminRow) {
        setError("Bu hesabın konsol erişim yetkisi yok.");
        await supabase.auth.signOut();
        return;
      }
      const next = searchParams.get("next");
      const safe =
        next && next.startsWith("/console") && !next.startsWith("/console/giris") ? next : "/console";
      router.replace(safe);
      router.refresh();
    } catch {
      setError("Giriş başarısız. Tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div>
        <label className="block font-meta text-xs font-medium text-slate-400" htmlFor="cemail">
          E-posta
        </label>
        <input
          id="cemail"
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none ring-0 placeholder:text-slate-600 focus:border-indigo-400/70"
          placeholder="admin@animabuddy.local"
          required
        />
      </div>
      <div>
        <label className="block font-meta text-xs font-medium text-slate-400" htmlFor="cpass">
          Şifre
        </label>
        <input
          id="cpass"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-400/70"
          required
        />
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center rounded-lg bg-indigo-500 py-2.5 font-meta text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
      >
        {loading ? "Giriş yapılıyor…" : "Güvenli giriş"}
      </button>
    </form>
  );
}
