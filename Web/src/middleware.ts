import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { CONSOLE_LOGIN_PATH } from "@/lib/console/constants";
import { copyCookies, updateSupabaseSession } from "@/lib/supabase/middleware";
import { getSupabaseEnv } from "@/lib/supabase/env";

export async function middleware(request: NextRequest) {
  let response: NextResponse;
  try {
    response = await updateSupabaseSession(request);
  } catch {
    response = NextResponse.next({ request });
  }

  const { pathname } = request.nextUrl;
  const isConsole =
    pathname === "/console" || pathname.startsWith("/console/");

  if (!isConsole) {
    return response;
  }

  if (pathname === CONSOLE_LOGIN_PATH || pathname.startsWith(`${CONSOLE_LOGIN_PATH}/`)) {
    return response;
  }

  const strictHost = process.env.CONSOLE_REQUIRE_HOST?.trim().toLowerCase();
  if (strictHost) {
    const host = request.headers.get("host")?.split(":")[0]?.toLowerCase() ?? "";
    if (host && host !== strictHost) {
      return new NextResponse("Not Found", { status: 404 });
    }
  }

  let env;
  try {
    env = getSupabaseEnv();
  } catch {
    return response;
  }

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll() {
        // Supabase oturumu zaten updateSupabaseSession ile yenilendi; burada cookie yazmıyoruz.
      },
    },
  });

  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user ?? null;

  if (!user) {
    const login = new URL(CONSOLE_LOGIN_PATH, request.url);
    login.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(login);
    copyCookies(response, redirect);
    return redirect;
  }

  const { data: adminRow } = await supabase
    .from("platform_admin_roles")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!adminRow) {
    const forbidden = new URL("/console/erisim-yok", request.url);
    const redirect = NextResponse.redirect(forbidden);
    copyCookies(response, redirect);
    return redirect;
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|icon\\.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
