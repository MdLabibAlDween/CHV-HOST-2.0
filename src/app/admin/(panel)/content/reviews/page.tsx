import { requireAdmin } from "@/lib/admin-auth";
import { getContent } from "@/lib/content";
import { PageHead, field } from "../../../ui";
import { ContentTabs, SectionForm } from "../shared";

export default async function ReviewsContent({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const [c, { saved }] = await Promise.all([getContent(), searchParams]);
  const rows = [...c.reviews, { id: "", name: "", service: "", rating: 5, text: "", date: "", verified: false, approved: false }];
  return (
    <div className="max-w-5xl space-y-6">
      <PageHead title="Reviews" sub="Add only real reviews from real customers. The section stays hidden until at least one is approved. Tick Verified only if they have a paid service. Clear the name to delete a review." />
      <ContentTabs current="/admin/content/reviews" />
      <SectionForm section="reviews" back="/admin/content/reviews" saved={Boolean(saved)}>
        <div className="space-y-3">
          {rows.map((r, i) => (
            <div key={r.id || `new-${i}`} className={`grid gap-3 rounded-2xl border p-4 sm:grid-cols-4 ${r.id ? "border-white/10 bg-surface" : "border-dashed border-white/15 bg-page/30"}`}>
              <input type="hidden" name="review.id" value={r.id} />
              <input name="review.name" defaultValue={r.name} placeholder={r.id ? "Name" : "New review: customer name"} className={field} />
              <input name="review.service" defaultValue={r.service} placeholder="Service, e.g. BDIX Hosting" className={field} />
              <input name="review.date" defaultValue={r.date} placeholder="Date, e.g. Nov 2026" className={field} />
              <select name="review.rating" defaultValue={String(r.rating)} className={field} aria-label="Rating">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} stars
                  </option>
                ))}
              </select>
              <textarea name="review.text" defaultValue={r.text} rows={2} placeholder="What they said" className={`${field} sm:col-span-4`} />
              <div className="flex gap-6 text-sm text-ink sm:col-span-4">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="review.verified" value={i} defaultChecked={r.verified} className="h-4 w-4 accent-[var(--brand-primary)]" />
                  Verified customer
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="review.approved" value={i} defaultChecked={r.approved} className="h-4 w-4 accent-[var(--brand-primary)]" />
                  Approved (show on site)
                </label>
              </div>
            </div>
          ))}
        </div>
      </SectionForm>
    </div>
  );
}
