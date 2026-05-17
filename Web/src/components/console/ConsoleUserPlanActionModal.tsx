"use client";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { ConsoleUserRow } from "@/types/console";

type ConsoleUserPlanActionModalProps = {
  open: boolean;
  onClose: () => void;
  mode: "grant" | "revoke";
  row: ConsoleUserRow | null;
  onConfirm: () => void;
};

export function ConsoleUserPlanActionModal({
  open,
  onClose,
  mode,
  row,
  onConfirm,
}: ConsoleUserPlanActionModalProps) {
  if (!open || !row) return null;
  const grant = mode === "grant";
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={grant ? "Premium atansın mı?" : "Premium kaldırılsın mı?"}
      description={
        grant
          ? `${row.fullName} (${row.email}) hesabına Premium üyelik atanacak. Uygulama oturumu açıksa paket anında güncellenir.`
          : `${row.fullName} (${row.email}) hesabı Free pakete alınacak; Premium özellikleri kapanır. Oturum açıksa değişiklik anında uygulanır.`
      }
      size="sm"
      footer={
        <>
          <Button type="button" variant="ghost" size="md" onClick={onClose}>
            Vazgeç
          </Button>
          <Button
            type="button"
            variant={grant ? "primary" : "outline"}
            size="md"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {grant ? "Evet, Premium yap" : "Evet, Free’ye al"}
          </Button>
        </>
      }
    />
  );
}
