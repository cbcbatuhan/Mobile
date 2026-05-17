import type { SupabaseClient } from "@supabase/supabase-js";

export type SC = SupabaseClient;

export function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

export function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

export function str(r: Record<string, unknown> | null, ...keys: string[]): string {
  if (!r) return "";
  for (const k of keys) {
    const v = r[k];
    if (typeof v === "string") return v;
  }
  return "";
}

export function strOrNull(r: Record<string, unknown> | null, ...keys: string[]): string | null {
  if (!r) return null;
  for (const k of keys) {
    const v = r[k];
    if (typeof v === "string") return v;
    if (v === null) return null;
  }
  return null;
}

export function num(r: Record<string, unknown> | null, ...keys: string[]): number {
  if (!r) return 0;
  for (const k of keys) {
    const v = r[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim()) {
      const n = Number(v);
      if (Number.isFinite(n)) return n;
    }
  }
  return 0;
}

export function bool(r: Record<string, unknown> | null, key: string, fallback = false): boolean {
  if (!r) return fallback;
  const v = r[key];
  if (typeof v === "boolean") return v;
  if (v === "true") return true;
  if (v === "false") return false;
  return fallback;
}

export function strArray(r: Record<string, unknown> | null, key: string): string[] {
  if (!r) return [];
  const v = r[key];
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string");
}

export class ConsoleDataError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export function throwIfError<T>(res: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    const code = res.error.code || "supabase_error";
    throw new ConsoleDataError(code, res.error.message);
  }
  if (res.data === null) {
    throw new ConsoleDataError("empty_response");
  }
  return res.data;
}
