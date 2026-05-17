"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ToggleRow } from "@/components/form/ToggleRow";

type Props = {
  open: boolean;
  ownerDisplayLabel: string;
  onClose: () => void;
  onConfirm: (removeLinkedPatientRecords: boolean) => Promise<string | null>;
};

export function RemoveLinkedOwnerDialog({ open, ownerDisplayLabel, onClose, onConfirm }: Props) {
  const [removePatients, setRemovePatients] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setRemovePatients(false);
      setErr(null);
    }
  }, [open, ownerDisplayLabel]);

  async function handleConfirm() {
    setErr(null);
    setBusy(true);
    try {
      const msg = await onConfirm(removePatients);
      if (msg) {
        setErr(msg);
        return;
      }
      setRemovePatients(false);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="Bağlantıyı kaldır"
      size="md"
      className="max-w-lg"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" size="md" variant="outline" disabled={busy} onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="button" size="md" variant="accent" disabled={busy} onClick={() => void handleConfirm()}>
            {busy ? "İşleniyor…" : "Bağlantıyı kaldır"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 font-sans text-sm text-slate-800">
        <p>
          <span className="font-semibold text-slate-900">{ownerDisplayLabel}</span> ile platform üzerindeki aktif
          bağlantı sonlandırılacak. Sahip tarafında da bağlantı kopmuş görünür; isterseniz daha sonra yeniden istek
          gönderebilir veya sahip size yeni istek gönderebilir.
        </p>
        <ToggleRow
          title="Bu hayvan sahibine ait hasta kayıtları da kaldırılsın"
          description="Açıkken, bu sahibe bağlı platform hayvanlarınızın veteriner hasta listenizdeki satırları silinir (klinik kartlar). Kapalıyken yalnızca bağlantı kesilir; hasta kayıtlarınız listede kalır — sahip uygulamayı bıraksa bile siz klinik kayıtlarınıza devam edebilirsiniz."
          checked={removePatients}
          onChange={setRemovePatients}
        />
        {removePatients ? (
          <p className="rounded-lg border border-amber-200/90 bg-amber-50/80 px-3 py-2 text-xs text-amber-950">
            Bu seçenekte, bu sahibe bağlı platform hayvanlarınızın sizin hasta listenizdeki klinik satırları silinir.
            Hayvan sahibinin kendi hesabındaki hayvan kayıtları ayrı kalır.
          </p>
        ) : null}
        {err ? (
          <p className="rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 text-sm text-red-900">{err}</p>
        ) : null}
      </div>
    </Modal>
  );
}
