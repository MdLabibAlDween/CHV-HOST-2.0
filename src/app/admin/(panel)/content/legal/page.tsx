import { requireAdmin } from "@/lib/admin-auth";
import { getContent } from "@/lib/content";
import { Card, Notice, PageHead, field } from "../../../ui";
import { saveSectionAction } from "../../../actions";
import { ContentTabs } from "../shared";

const PAGES = [
  { key: "terms", title: "Terms of service", path: "/terms" },
  { key: "privacy", title: "Privacy policy", path: "/privacy" },
  { key: "refund", title: "Refund policy", path: "/refund-policy" },
] as const;

export default async function LegalContent({ searchParams }: { searchParams: Promise<{ saved?: string; page?: string }> }) {
  await requireAdmin();
  const [c, { saved, page }] = await Promise.all([getContent(), searchParams]);
  const active = PAGES.find((p) => p.key === page) ?? PAGES[0];
  const text = c.legal[active.key];
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (
    <div className="max-w-5xl space-y-6">
      <PageHead title="Legal pages" sub="Terms, privacy and refund policy. Each page is saved on its own." />
      <ContentTabs current="/admin/content/legal" />

      <nav className="flex flex-wrap gap-2" aria-label="Legal page">
        {PAGES.map((p) => (
          <a
            key={p.key}
            href={`/admin/content/legal?page=${p.key}`}
            aria-current={p.key === active.key ? "page" : undefined}
            className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
              p.key === active.key ? "border-primary/60 bg-primary/15 text-heading" : "border-white/10 bg-surface text-ink-dim hover:text-heading"
            }`}
          >
            {p.title}
            {c.legal[p.key].trim() ? "" : " (empty)"}
          </a>
        ))}
      </nav>

      <form action={saveSectionAction} className="space-y-4">
        <input type="hidden" name="section" value="legal" />
        <input type="hidden" name="back" value={`/admin/content/legal?page=${active.key}`} />
        {saved ? <Notice tone="good">{active.title} saved and published.</Notice> : null}
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-heading">{active.title}</h2>
            <span className="flex items-center gap-4 text-xs text-ink-dim">
              {words} words
              <a href={active.path} target="_blank" rel="noopener" className="font-semibold text-accent hover:underline">
                View {active.path} ↗
              </a>
            </span>
          </div>
          <textarea name={`legal.${active.key}`} defaultValue={text} rows={24} className={`${field} font-mono leading-relaxed`} />
          <div className="mt-4 grid gap-2 rounded-xl border border-white/10 bg-page/40 p-4 text-xs text-ink-dim sm:grid-cols-3">
            <p>
              <span className="font-mono text-ink"># Heading</span> starts a section heading
            </p>
            <p>Each line is its own paragraph, so pasted text keeps its line breaks</p>
            <p>An empty page shows &quot;This page is being updated&quot; with your contact details</p>
          </div>
        </Card>
        <div className="sticky bottom-4 z-10 flex justify-end">
          <div className="rounded-full border border-white/10 bg-surface/95 p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur">
            <button className="btn btn-primary !rounded-full !px-6 !py-2.5 text-sm">Save {active.title.toLowerCase()}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
