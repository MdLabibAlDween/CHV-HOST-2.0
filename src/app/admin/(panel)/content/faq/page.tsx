import { requireAdmin } from "@/lib/admin-auth";
import { FAQ_CATEGORIES, getContent } from "@/lib/content";
import { PageHead, field } from "../../../ui";
import { ContentTabs, SectionForm } from "../shared";

export default async function FaqContent({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const [c, { saved }] = await Promise.all([getContent(), searchParams]);
  const rows = [...c.faq, ...Array.from({ length: 3 }, () => ({ category: FAQ_CATEGORIES[0] as string, q: "", a: "", home: false }))];
  return (
    <div className="max-w-5xl space-y-6">
      <PageHead title="FAQ" sub="All questions appear on /faq. Tick Home for the ones shown on the home page (up to 6). Clear a question to delete it; fill an empty row to add one.">
        <a href="/faq" target="_blank" rel="noopener" className="btn btn-ghost !py-2 text-sm">View page ↗</a>
      </PageHead>
      <ContentTabs current="/admin/content/faq" />
      <SectionForm section="faq" back="/admin/content/faq" saved={Boolean(saved)}>
        <div className="space-y-3">
          {rows.map((f, i) => (
            <div key={i} className={`grid gap-3 rounded-2xl border p-4 sm:grid-cols-[1fr_200px_auto] ${i >= c.faq.length ? "border-dashed border-white/15 bg-page/30" : "border-white/10 bg-surface"}`}>
              <input name="faq.q" defaultValue={f.q} placeholder={i >= c.faq.length ? "New question" : "Question"} className={field} />
              <select name="faq.category" defaultValue={f.category} className={field} aria-label="Category">
                {FAQ_CATEGORIES.map((cat) => (
                  <option key={cat}>{cat}</option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="faq.home" value={i} defaultChecked={f.home} className="h-4 w-4 accent-[var(--brand-primary)]" />
                Home
              </label>
              <textarea name="faq.a" defaultValue={f.a} rows={2} placeholder="Answer" className={`${field} sm:col-span-3`} />
            </div>
          ))}
        </div>
      </SectionForm>
    </div>
  );
}
