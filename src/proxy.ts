import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims valide le jeton localement (sans aller-retour réseau vers Supabase) et le rafraîchit s’il est expiré.
  const { data: auth } = await supabase.auth.getClaims();
  const user = auth?.claims ?? null;

  const path = request.nextUrl.pathname;
  const isAuthPage = path.startsWith("/login") || path.startsWith("/auth") || path.startsWith("/api/cron") || path.startsWith("/update/");
  // L'API de l'assistant accepte aussi un jeton Bearer (application Android) ; la route le vérifie elle-même.
  const isBearerApi = (path === "/api/assistant" || path === "/api/mobile") && /^Bearer\s+\S+/i.test(request.headers.get("authorization") ?? "");

  if (!user && !isAuthPage && !isBearerApi) {
    const url = request.nextUrl.clone();
    const target = request.nextUrl.pathname + request.nextUrl.search;
    url.pathname = "/login";
    url.search = target !== "/" ? `?next=${encodeURIComponent(target)}` : "";
    return NextResponse.redirect(url);
  }
  if (user && path.startsWith("/login")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
