"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { RequireArea } from "@/components/admin/AdminShell";
import { BannersSection, FaqSection, NewsletterSection, PagesSection, PostsSection } from "@/components/admin/content";
import { Loading, PageHeader, Tabs } from "@/components/admin/ui";

const TABS = [
  { value: "pages", label: "Pages" },
  { value: "bannieres", label: "Bannières" },
  { value: "journal", label: "Journal" },
  { value: "faq", label: "FAQ" },
  { value: "newsletter", label: "Newsletter" },
] as const;
type Tab = (typeof TABS)[number]["value"];

export default function ContentPage() {
  return (
    <RequireArea area="content">
      <Suspense fallback={<Loading />}>
        <Content />
      </Suspense>
    </RequireArea>
  );
}

function Content() {
  const sp = useSearchParams();
  const router = useRouter();
  const raw = sp.get("onglet");
  const tab: Tab = TABS.some((t) => t.value === raw) ? (raw as Tab) : "pages";

  return (
    <>
      <PageHeader title="Contenus" subtitle="Textes du site en français, anglais et arabe" />
      <Tabs tabs={[...TABS]} value={tab} onChange={(v) => router.replace(`/admin/contenus?onglet=${v}`, { scroll: false })} />
      {tab === "pages" && <PagesSection />}
      {tab === "bannieres" && <BannersSection />}
      {tab === "journal" && <PostsSection />}
      {tab === "faq" && <FaqSection />}
      {tab === "newsletter" && <NewsletterSection />}
    </>
  );
}
