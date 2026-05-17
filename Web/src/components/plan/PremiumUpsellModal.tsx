"use client";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { OwnerUpsellFeature } from "@/lib/plan-gating";
import { getOwnerUpsellCopy } from "@/lib/plan-gating";

const SETTINGS_HREF = "/panel/hayvan-sahibi/ayarlar#paket";

type PremiumUpsellModalProps = {
  open: boolean;
  onClose: () => void;
  feature: OwnerUpsellFeature;
};

export function PremiumUpsellModal({ open, onClose, feature }: PremiumUpsellModalProps) {
  const { title, description } = getOwnerUpsellCopy(feature);
  return (
    <Modal open={open} onClose={onClose} title={title} size="md">
      <p className="font-sans text-sm leading-relaxed text-slate-600">{description}</p>
      <ul className="mt-4 space-y-2 font-sans text-sm text-slate-700">
        <li>· Sınırsız hayvan ve randevu</li>
        <li>· Mesajlaşma ve veteriner bağlantısı</li>
        <li>· Gelişmiş arama ve detaylı profiller</li>
        <li>· Reklamsız deneyim ve öncelikli destek</li>
      </ul>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="md" onClick={onClose}>
          Kapat
        </Button>
        <Button type="button" variant="primary" size="md" href={SETTINGS_HREF} onClick={onClose}>
          Paketleri gör
        </Button>
      </div>
    </Modal>
  );
}
