import type { AuthError } from "@supabase/supabase-js";

export function authErrorToTr(error: AuthError): string {
  const code = error.code ?? "";
  const msg = error.message ?? "";
  const lower = msg.toLowerCase();

  if (
    code === "user_already_exists" ||
    lower.includes("already registered") ||
    lower.includes("already been registered") ||
    lower.includes("user already exists") ||
    lower.includes("email address is already registered") ||
    lower.includes("database error saving new user")
  ) {
    return "Bu e-posta ile zaten bir hesap var. Giriş sayfasından deneyin.";
  }
  if (code === "invalid_credentials" || msg.includes("Invalid login credentials")) {
    return "E-posta veya şifre hatalı.";
  }
  if (code === "email_not_confirmed" || msg.toLowerCase().includes("email not confirmed")) {
    return "E-posta adresinizi henüz doğrulamadınız. Gelen kutunuzdaki bağlantıya tıklayın.";
  }
  if (code === "weak_password" || msg.toLowerCase().includes("password")) {
    return "Şifre çok zayıf veya kurallara uymuyor. Daha uzun bir şifre deneyin.";
  }
  if (msg.toLowerCase().includes("network")) {
    return "Bağlantı hatası. İnternetinizi kontrol edip tekrar deneyin.";
  }
  return msg || "Bir hata oluştu. Lütfen tekrar deneyin.";
}
