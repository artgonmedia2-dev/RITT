import type { ReactNode } from "react";

export default function PageHeader({ kicker, title, intro, children, dark = false, image }: { kicker?: string; title: string; intro?: string; children?: ReactNode; dark?: boolean; image?: string }) {
  return (
    <div className={`${dark ? "bg-ink" : "bg-navy"} relative overflow-hidden text-ivory`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
      <div className="relative mx-auto max-w-7xl px-6 py-12 sm:py-16">
        {children}
        {kicker && <p className="mt-4 text-xs font-semibold uppercase tracking-luxe text-gold-light">{kicker}</p>}
        <h1 className="text-gold-gradient !px-0 font-display text-4xl font-bold sm:text-5xl">{title}</h1>
        {intro && <p className="mt-2 max-w-2xl text-ivory/75">{intro}</p>}
      </div>
      <div className="gold-rule" />
    </div>
  );
}
