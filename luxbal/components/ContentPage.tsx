import Breadcrumbs from "@/components/Breadcrumbs";
import PageHeader from "@/components/PageHeader";
import type { Dict } from "@/lib/dict";
import type { Lang } from "@/lib/i18n";

/** Rend un texte simple (paragraphes séparés par une ligne vide). */
export function Prose({ text }: { text: string }) {
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-navy/85">
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i} className="whitespace-pre-line">
          {para}
        </p>
      ))}
    </div>
  );
}

export default function ContentPage({ lang, t, title, body, children }: { lang: Lang; t: Dict; title: string; body?: string; children?: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title}>
        <Breadcrumbs lang={lang} items={[{ label: t.common.breadcrumbHome, path: "" }, { label: title }]} dark />
      </PageHeader>
      <article className="mx-auto max-w-3xl px-6 py-12">
        {body && <Prose text={body} />}
        {children}
      </article>
    </>
  );
}
