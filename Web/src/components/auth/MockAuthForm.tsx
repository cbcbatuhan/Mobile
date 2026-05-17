"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/form/TextField";
import { resolvePostLoginPath } from "@/lib/role-routing";
import { authErrorToTr } from "@/lib/supabase/auth-errors";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { hydrateSessionStoreFromSupabase } from "@/lib/supabase/sync-user-session";
import { useUserSessionStore } from "@/stores/useUserSessionStore";

type MockAuthFormProps = {
  mode: "giris" | "kayit";
};

function redirectAfterAuth(router: ReturnType<typeof useRouter>) {
  const session = useUserSessionStore.getState();
  if (session.enrolledRoles.length === 0) {
    router.push("/onboarding/roller");
    return;
  }
  if (session.enrolledRoles.length === 1) {
    session.setActiveRole(session.enrolledRoles[0]);
  }
  router.push(resolvePostLoginPath(session.enrolledRoles, session.roleSetupComplete));
}

export function MockAuthForm({ mode }: MockAuthFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function validate() {
    const next: typeof errors = {};
    if (!email.trim()) next.email = "E-posta gereklidir.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Geçerli bir e-posta girin.";
    }
    if (!password) next.password = "Şifre gereklidir.";
    else if (password.length < 6) next.password = "Şifre en az 6 karakter olmalıdır.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setInfoMessage(null);
    if (!validate()) return;

    let supabase;
    try {
      getSupabaseEnv();
      supabase = createSupabaseBrowserClient();
    } catch {
      setFormError(
        "Supabase yapılandırması eksik. Web/.env.local içinde NEXT_PUBLIC_SUPABASE_URL ve NEXT_PUBLIC_SUPABASE_ANON_KEY tanımlı olmalı."
      );
      return;
    }

    setPending(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === "kayit") {
        const redirectTo =
          typeof window !== "undefined" ? `${window.location.origin}/giris` : undefined;
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
        });
        if (error) {
          setFormError(authErrorToTr(error));
          return;
        }
        // Supabase bazen mevcut e-postada error vermez; user varken boş identities = zaten kayıtlı (sızdırmama).
        const user = data.user;
        const identities = user?.identities ?? [];
        if (user && identities.length === 0) {
          setFormError(
            "Bu e-posta ile zaten bir hesap var veya bu adresle kayıt tamamlanmış. Giriş yapmayı deneyin."
          );
          return;
        }
        if (!data.session) {
          setInfoMessage(
            "Kayıt alındı. Hesabınızı kullanmak için e-postanızdaki doğrulama bağlantısına tıklayın; ardından buradan giriş yapın."
          );
          return;
        }
        await hydrateSessionStoreFromSupabase(supabase);
        redirectAfterAuth(router);
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (error) {
        setFormError(authErrorToTr(error));
        return;
      }
      await hydrateSessionStoreFromSupabase(supabase);
      redirectAfterAuth(router);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="border-primary/26 bg-gradient-to-br from-white via-primary/[0.18] to-accent/[0.20] shadow-xl shadow-primary/25">
      <form className="space-y-5" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <TextField
          name="email"
          type="email"
          autoComplete="email"
          label="E-posta"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFormError(null);
            setInfoMessage(null);
            if (errors.email) setErrors((s) => ({ ...s, email: undefined }));
          }}
          error={errors.email}
          required
        />
        <TextField
          name="password"
          type="password"
          autoComplete={mode === "giris" ? "current-password" : "new-password"}
          label="Şifre"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) setErrors((s) => ({ ...s, password: undefined }));
          }}
          error={errors.password}
          required
        />
        <Button type="submit" variant="accent" size="lg" className="w-full" disabled={pending}>
          {pending ? "İşleniyor…" : mode === "giris" ? "Giriş yap" : "Kayıt ol ve devam et"}
        </Button>
        {formError ? (
          <p className="rounded-xl border border-primary/20 bg-primary/[0.08] px-4 py-3 text-center font-sans text-sm text-slate-700">
            {formError}
          </p>
        ) : null}
        {infoMessage ? (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center font-sans text-sm text-slate-800">
            {infoMessage}
          </p>
        ) : null}
      </form>
      <p className="mt-6 text-center font-sans text-sm text-slate-600">
        {mode === "giris" ? (
          <>
            Hesabınız yok mu?{" "}
            <Link href="/kayit" className="font-semibold text-primary underline-offset-2 hover:underline">
              Kayıt olun
            </Link>
          </>
        ) : (
          <>
            Zaten hesabınız var mı?{" "}
            <Link href="/giris" className="font-semibold text-primary underline-offset-2 hover:underline">
              Giriş yapın
            </Link>
          </>
        )}
      </p>
      <p className="mt-4 text-center font-meta text-xs text-slate-500">
        Kimlik doğrulama Supabase üzerinden yapılır. E-posta doğrulaması açıksa kayıttan sonra gelen kutunuzu kontrol edin.
      </p>
    </Card>
  );
}
