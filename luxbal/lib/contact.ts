import { site } from "./site";
import type { Lang } from "./i18n";
import type { Settings } from "./types";

/** Coordonnées : celles de l'API (modifiables en admin) ou, à défaut, celles de la carte de visite. */
export function contactInfo(s: Settings | null, lang: Lang) {
  const c = s?.contact;
  return {
    phones: c?.phones ?? site.phones.map((p) => ({ name: p.name, name_ar: p.nameAr, display: p.display, tel: p.tel, wa: p.wa })),
    whatsapp: c?.whatsapp ?? site.phones[0].wa,
    email: c?.email ?? "contact@luxbal.com",
    address: c?.address?.[lang] ?? (lang === "ar" ? site.address.ar : site.address.fr),
    addressAr: c?.address?.ar ?? site.address.ar,
    hours: c?.hours?.[lang] ?? "",
    mapQuery: c?.map_query ?? site.address.mapsQuery,
    socials: s?.socials?.map((x) => ({ network: x.network, label: x.handle, href: x.url })) ?? site.socials.map((x) => ({ ...x })),
  };
}
