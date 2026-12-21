import { NextResponse, type NextRequest } from "next/server";

const LANGS = ["fr", "en", "ar"];

function preferredLang(req: NextRequest) {
  const saved = req.cookies.get("NEXT_LOCALE")?.value;
  if (saved && LANGS.includes(saved)) return saved;
  const accept = req.headers.get("accept-language") ?? "";
  for (const part of accept.split(",")) {
    const code = part.split(";")[0].trim().slice(0, 2).toLowerCase();
    if (LANGS.includes(code)) return code;
  }
  return "fr";
}

/** Préfixe la langue (/fr, /en, /ar) aux URL qui n'en ont pas. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (LANGS.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) return;
  const url = req.nextUrl.clone();
  url.pathname = `/${preferredLang(req)}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Exclut fichiers statiques, API, médias, administration et fichiers SEO
  matcher: ["/((?!_next|api|media|admin|brand|demo|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)"],
};
