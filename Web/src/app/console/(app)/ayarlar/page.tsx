import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { ConsoleSettingsClient } from "@/components/console/ConsoleSettingsClient";
import { requireConsoleFeature } from "@/lib/console/guard";

export default async function ConsoleSettingsPage() {
  const session = await requireConsoleFeature("settings");

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Sistem ayarları ve güvenlik"
        description="Admin rolleri, yetki seviyeleri, güvenlik politikaları, bildirim ve moderasyon ayarları. Tüm kritik değişiklikler denetim günlüğüne düşer."
        bullets={[
          "Anormal davranış: sık rol değişimi, başarısız giriş patikaları, spam kayıt, şüpheli mesajlaşma, sahte profil sinyalleri, olağan dışı aşı girişleri",
        ]}
      />
      <ConsoleSettingsClient adminEmail={session.email} />
    </div>
  );
}
