import { NextResponse } from "next/server";
import { CONSOLE_LOGIN_PATH } from "@/lib/console/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Supabase env yoksa sessizce devam: cookie temizliği zaten signOut tarafından yapılır.
  }
  return NextResponse.json({ ok: true });
}

export async function GET(req: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // sessiz geç
  }
  const url = new URL(req.url);
  return NextResponse.redirect(new URL(CONSOLE_LOGIN_PATH, url.origin));
}
