"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  IMAGE_UPLOAD_CONSTRAINTS,
  validateUploadFile,
} from "@/lib/upload-file-validation";

type ImageUploadFieldBase = {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  /** true iken (isteğe bağlı) etiketi gösterilmez. */
  required?: boolean;
};

type ImageUploadFieldProps = ImageUploadFieldBase &
  (
    | {
        /** Önizleme (blob URL) — hassas belgeler için kullanmayın. */
        sensitive?: false;
        previewUrl: string | null;
        onFileChange: (file: File | null, previewUrl: string | null) => void;
      }
    | {
        sensitive: true;
        hasDocument: boolean;
        onFileChange: (file: File | null) => void;
      }
  );

export function ImageUploadField(props: ImageUploadFieldProps) {
  const { label, hint, error, className, required } = props;
  const sensitive = props.sensitive === true;
  const onFileChange = props.onFileChange;
  const previewUrl = !sensitive ? props.previewUrl : null;
  const hasDocument = sensitive ? props.hasDocument : Boolean(previewUrl);

  const inputRef = useRef<HTMLInputElement>(null);
  const reactId = useId();
  const inputId = `image-upload-${reactId}`;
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
        {!required ? (
          <span className="ml-1 font-normal text-slate-500">(isteğe bağlı)</span>
        ) : null}
      </label>
      <div
        className={cn(
          "flex flex-col gap-4 rounded-xl border border-dashed p-4 sm:flex-row sm:items-center",
          mergedError ? "border-accent/70 bg-accent/5" : "border-primary/20 bg-muted/30",
        )}
      >
        <div
          className={cn(
            "relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-white",
            hasDocument && !sensitive && previewUrl
              ? "border-primary/15"
              : "border-slate-200",
          )}
        >
          {sensitive ? (
            <span
              className={cn(
                "px-2 text-center font-meta text-xs",
                hasDocument ? "text-primary" : "text-slate-400",
              )}
            >
              {hasDocument ? "Fotoğraf seçildi" : "Önizleme yok"}
            </span>
          ) : previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Yükleme önizlemesi"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="px-2 text-center font-meta text-xs text-slate-400">Önizleme</span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-sans text-sm text-slate-600">
            {sensitive
              ? "JPG, PNG veya WebP (en fazla 5 MB). Önizleme gösterilmez; dosya yalnızca onay akışı için iletilir."
              : "JPG, PNG veya WebP yükleyebilirsiniz (en fazla 5 MB). Önizleme anında gösterilir."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-full border-2 border-primary bg-white px-4 py-2 font-meta text-sm font-semibold text-primary transition hover:bg-primary/5"
            >
              {hasDocument ? "Fotoğrafı değiştir" : "Fotoğraf seç"}
            </button>
            {hasDocument ? (
              <button
                type="button"
                onClick={() => {
                  setFileReject(null);
                  if (sensitive) {
                    (onFileChange as (f: File | null) => void)(null);
                  } else {
                    (onFileChange as (f: File | null, u: string | null) => void)(null, null);
                  }
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className="rounded-full border border-slate-200 px-4 py-2 font-meta text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Kaldır
              </button>
            ) : null}
          </div>
        </div>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => {
            const { files } = e.target;
            if (!files || files.length === 0) {
              return;
            }
            const file = files[0];
            const result = validateUploadFile(file, IMAGE_UPLOAD_CONSTRAINTS);
            if (!result.ok) {
              e.target.value = "";
              setFileReject(result.message);
              return;
            }
            setFileReject(null);
            if (sensitive) {
              (onFileChange as (f: File | null) => void)(result.file);
            } else {
              const url = URL.createObjectURL(result.file);
              (onFileChange as (a: File | null, b: string | null) => void)(result.file, url);
            }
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
