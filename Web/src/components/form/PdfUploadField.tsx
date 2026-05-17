"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  PDF_UPLOAD_CONSTRAINTS,
  validateUploadFile,
} from "@/lib/upload-file-validation";

type PdfUploadFieldBase = {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  required?: boolean;
};

type PdfUploadFieldProps = PdfUploadFieldBase &
  (
    | {
        /** Varsayılan: dosya adı gösterilir (panelde hassas belgeler için kullanmayın). */
        sensitive?: false;
        fileName: string | null;
        onFileChange: (file: File | null) => void;
      }
    | {
        sensitive: true;
        /** Dosya adı veya önizleme yok; yalnızca seçim durumu. */
        hasDocument: boolean;
        onFileChange: (file: File | null) => void;
      }
  );

export function PdfUploadField(props: PdfUploadFieldProps) {
  const { label, hint, error, className, required } = props;
  const sensitive = props.sensitive === true;
  const fileName = !sensitive ? props.fileName : null;
  const hasDocument = sensitive ? props.hasDocument : Boolean(fileName);
  const onFileChange = props.onFileChange;

  const inputRef = useRef<HTMLInputElement>(null);
  const reactId = useId();
  const inputId = `pdf-upload-${reactId}`;
  const [fileReject, setFileReject] = useState<string | null>(null);

  useEffect(() => {
    if (!fileReject) return;
    const t = window.setTimeout(() => setFileReject(null), 4000);
    return () => window.clearTimeout(t);
  }, [fileReject]);

  const mergedError = error ?? fileReject;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={inputId}
        className="block font-meta text-sm font-semibold text-slate-800"
      >
        {label}
        {required ? (
          <span className="ml-0.5 font-normal text-accent" aria-hidden>
            *
          </span>
        ) : null}
      </label>
      <div
        className={cn(
          "rounded-xl border border-dashed bg-muted/40 p-4 transition",
          mergedError ? "border-accent/70 bg-accent/5" : "border-primary/20 hover:border-primary/40",
        )}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-sans text-sm text-slate-700">
              {sensitive ? (
                <span>
                  {hasDocument ? (
                    <span className="font-medium text-slate-900">PDF eklendi</span>
                  ) : (
                    <span className="text-slate-500">PDF seçilmedi</span>
                  )}
                </span>
              ) : fileName ? (
                <span className="break-all font-medium text-slate-900">{fileName}</span>
              ) : (
                <span className="text-slate-500">Henüz dosya seçilmedi</span>
              )}
            </p>
            <p className="mt-1 font-sans text-xs text-slate-500">
              Yalnızca PDF (en fazla 10 MB).
              {sensitive
                ? " Seçtiğiniz belgenin adı bu panelde gösterilmez; yalnızca gönderim oluşturulur."
                : " Dosya adı panelde listelenebilir."}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-full border-2 border-primary bg-white px-4 py-2 font-meta text-sm font-semibold text-primary transition hover:bg-primary/5"
            >
              {hasDocument ? (sensitive ? "PDF değiştir" : "PDF’i değiştir") : "Dosya seç"}
            </button>
            {hasDocument ? (
              <button
                type="button"
                onClick={() => {
                  setFileReject(null);
                  onFileChange(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className="rounded-full border border-slate-200 px-4 py-2 font-meta text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                {sensitive ? "Seçimi kaldır" : "PDF’i kaldır"}
              </button>
            ) : null}
          </div>
        </div>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="application/pdf"
          className="sr-only"
          onChange={(e) => {
            const { files } = e.target;
            if (!files || files.length === 0) {
              return;
            }
            const file = files[0];
            const result = validateUploadFile(file, PDF_UPLOAD_CONSTRAINTS);
            if (!result.ok) {
              e.target.value = "";
              setFileReject(result.message);
              return;
            }
            setFileReject(null);
            onFileChange(result.file);
          }}
        />
      </div>
      {hint && !mergedError ? (
        <p className="font-sans text-xs text-slate-500">{hint}</p>
      ) : null}
      {mergedError ? (
        <p role="alert" className="font-meta text-xs font-medium text-accent">
          {mergedError}
        </p>
      ) : null}
    </div>
  );
}
