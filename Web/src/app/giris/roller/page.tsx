import type { Metadata } from "next";
import { LoginRolePickerClient } from "@/components/auth/LoginRolePickerClient";
import { AuthShell } from "@/components/layout/AuthShell";

export const metadata: Metadata = {
  title: "Rol seçimi — AnimaBuddy",
  description: "Giriş sonrası hangi rol ile devam edeceğinizi seçin.",
};

export default function GirisRolSecimiPage() {
  return (
    <AuthShell
      title="Devam etmek için rol seçin"
      subtitle="Bu adım yalnızca mevcut rolleriniz arasında seçim yapar; yeni form veya kayıt adımı değildir."
      className="max-w-3xl lg:max-w-5xl"
    >
      <LoginRolePickerClient />
    </AuthShell>
  );
}
