"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

let bodyScrollLockCount = 0;
let bodyOverflowBeforeLock = "";

function lockBodyScroll() {
  if (bodyScrollLockCount === 0) {
    bodyOverflowBeforeLock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  bodyScrollLockCount += 1;
}

function unlockBodyScroll() {
  bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1);
  if (bodyScrollLockCount === 0) {
    document.body.style.overflow = bodyOverflowBeforeLock;
  }
}

export type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  /** Dar, orta veya geniş içerik (uzun formlar için `lg` + gövde kaydırma) */
  size?: "sm" | "md" | "lg";
  className?: string;
};

/**
 * Basit erişilebilir diyalog: Escape ile kapanır, arka plan tıklaması `onClose` tetikler.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  className,
}: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    function onKey(ev: KeyboardEvent) {
      if (ev.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("keydown", onKey);
    lockBodyScroll();
    return () => {
      document.removeEventListener("keydown", onKey);
      unlockBodyScroll();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex max-h-[100dvh] items-center justify-center overflow-y-auto overscroll-y-contain p-3 sm:p-4"
      role="presentation"
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        aria-label="Kapat"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cn(
          "relative z-[101] my-auto flex w-full max-h-[min(90dvh,880px)] flex-col overflow-hidden rounded-2xl border border-primary/20 bg-white shadow-2xl shadow-primary/15",
          size === "sm" ? "max-w-md" : size === "lg" ? "max-w-2xl" : "max-w-lg",
          className,
        )}
      >
        <div className="shrink-0 px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 id={titleId} className="font-meta text-lg font-bold text-slate-900">
            {title}
          </h2>
          {description ? (
            <p id={descId} className="mt-2 font-sans text-sm leading-relaxed text-slate-600">
              {description}
            </p>
          ) : null}
        </div>
        {children ? (
          <div
            className={cn(
              "min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-5 py-3 sm:px-6",
              description ? "" : "pt-2",
            )}
          >
            {children}
          </div>
        ) : null}
        {footer ? (
          <div className="shrink-0 border-t border-slate-100 bg-white px-5 py-4 sm:px-6 sm:pb-5">
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
