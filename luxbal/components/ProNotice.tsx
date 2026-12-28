"use client";

import Link from "next/link";
import type { Dict } from "@/lib/dict";
import { href, type Lang } from "@/lib/i18n";
import { useAccount } from "./shop/ProProvider";

/** Bandeau des pages professionnelles : inviter à ouvrir un compte, ou rappeler que les tarifs du client sont affichés. */
export default function ProNotice({ lang, t }: { lang: Lang; t: Dict }) {
  const { user, pro } = useAccount();
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-navy px-6 py-5 text-ivory">
      <div>
        <p className="font-display text-lg font-bold text-gold-light">{pro ? t.pro.badge : t.pro.title}</p>
        <p className="mt-1 max-w-2xl text-sm text-ivory/75">
          {pro ? [user?.company?.name, user?.group_name && `${t.pro.group} : ${user.group_name}`].filter(Boolean).join(" · ") : user?.pro_status === "pending" ? t.pro.pending : t.pro.intro}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wider">
        {!pro && user?.pro_status !== "pending" && (
          <Link href={href(lang, "/compte?pro=1")} className="bg-gold-gradient rounded-full px-5 py-2.5 text-navy">
            {t.pro.openAccount}
          </Link>
        )}
        <Link href={href(lang, "/demande-devis")} className="rounded-full border border-gold px-5 py-2.5 text-gold-light hover:bg-gold hover:text-navy">
          {t.menu.quoteList}
        </Link>
      </div>
    </div>
  );
}
