import { FAQ_CATEGORIES, getContent } from "@/lib/content";
import { requireAdmin } from "@/lib/admin-auth";
import { saveContentAction } from "../../actions";
import { Card, Field, Notice, PageHead, SaveBar, field } from "../../ui";

const SECTIONS = [
  ["hero", "Home hero"],
  ["announcement", "Announcement"],
  ["contact", "Contact"],
  ["social", "Social"],
  ["stats", "Numbers"],
  ["support", "Support"],
  ["migration", "Migration"],
  ["faq", "FAQ"],
  ["reviews", "Reviews"],
  ["legal", "Legal pages"],
] as const;

export default async function ContentEditor({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  // the layout's check runs in parallel with this page, so check here before loading any data
  await requireAdmin();
  const [c, { saved }] = await Promise.all([getContent(), searchParams]);
  const h = c.hero.slides[0];
  return (
    <div className="max-w-5xl space-y-8">
      <PageHead title="Site content" sub="Text, contact details and legal pages. Changes go live as soon as you save." />
      {saved ? <Notice tone="good">Saved and published.</Notice> : null}

      <nav className="flex flex-wrap gap-2" aria-label="Sections">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded-full border border-white/10 bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-dim transition hover:border-primary/40 hover:text-heading">
            {label}
          </a>
        ))}
      </nav>

      <form action={saveContentAction} className="space-y-6">
        <div id="hero" className="scroll-mt-6">
          <Card title="Home hero" sub="The first thing visitors see on the home page, beside the terminal.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field name="hero.eyebrow" label="Small label above the title" value={h.eyebrow} />
              </div>
              <div className="sm:col-span-2">
                <Field name="hero.title" label="Title" value={h.title} hint="Put a | where the coloured second line starts, e.g. Build faster.|Host smarter." />
              </div>
              <div className="sm:col-span-2">
                <Field name="hero.text" label="Paragraph" value={h.text} area />
              </div>
              <div className="sm:col-span-2">
                <Field name="hero.bullets" label="Check points" value={h.bullets.join("\n")} area hint="One per line, up to 5." />
              </div>
              <Field name="hero.cta" label="Button text" value={h.cta} />
              <Field name="hero.href" label="Button link" value={h.href} hint="A page on this site, e.g. /pricing or /bdix-hosting" />
            </div>
          </Card>
        </div>

        <div id="announcement" className="scroll-mt-6">
          <Card title="Announcement bar" sub="A thin bar above the menu on every page, for offers or notices.">
            <label className="mb-4 flex items-center gap-3 text-sm text-ink">
              <input type="checkbox" name="announcement.enabled" defaultChecked={c.announcement.enabled} className="h-4 w-4 accent-[var(--brand-primary)]" />
              Show the announcement bar
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="announcement.text" label="Text" value={c.announcement.text} />
              <Field name="announcement.href" label="Link (optional)" value={c.announcement.href} />
            </div>
          </Card>
        </div>

        <div id="contact" className="scroll-mt-6">
          <Card title="Contact details" sub="Used in the footer, contact page and support links.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="contact.phone" label="Phone" value={c.contact.phone} />
              <Field name="contact.email" label="Email" value={c.contact.email} />
              <Field name="contact.whatsapp" label="WhatsApp number" value={c.contact.whatsapp} />
              <Field name="contact.address" label="Address" value={c.contact.address} />
            </div>
          </Card>
        </div>

        <div id="social" className="scroll-mt-6">
          <Card title="Social links" sub="Leave a link empty to hide its icon.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="social.facebook" label="Facebook" value={c.social.facebook} />
              <Field name="social.x" label="X" value={c.social.x} />
              <Field name="social.linkedin" label="LinkedIn" value={c.social.linkedin} />
              <Field name="social.youtube" label="YouTube" value={c.social.youtube} />
            </div>
          </Card>
        </div>

        <div id="stats" className="scroll-mt-6">
          <Card title="Home page numbers" sub="The band under the hero. Only publish figures you can back up; uptime is shown as a target.">
            <div className="grid gap-4 sm:grid-cols-4">
              <Field name="stats.customers" label="Happy customers" value={c.stats.customers} />
              <Field name="stats.websites" label="Websites hosted" value={c.stats.websites} />
              <Field name="stats.uptime" label="Uptime target" value={c.stats.uptime} />
              <Field name="stats.support" label="Support" value={c.stats.support} />
            </div>
          </Card>
        </div>

        <div id="support" className="scroll-mt-6">
          <Card title="Support hours" sub="Shown in the support section, contact panel and help page.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="support.hours" label="Hours" value={c.support.hours} />
              <Field name="support.response" label="Expected response" value={c.support.response} />
            </div>
          </Card>
        </div>

        <div id="migration" className="scroll-mt-6">
          <Card title="Free migration" sub="Only advertise migration for plans that really include it.">
            <label className="mb-4 flex items-center gap-3 text-sm text-ink">
              <input type="checkbox" name="migration.enabled" defaultChecked={c.migration.enabled} className="h-4 w-4 accent-[var(--brand-primary)]" />
              Show the free migration section and request form
            </label>
            <Field name="migration.eligible" label="Free for" value={c.migration.eligible} hint="e.g. BDIX hosting and WordPress hosting plans" />
          </Card>
        </div>

        <div id="faq" className="scroll-mt-6">
          <Card title="FAQ" sub="All questions appear on /faq. Tick Home for the ones shown on the home page (up to 6). Clear a question to delete it.">
            <div className="space-y-4">
              {[...c.faq, { category: FAQ_CATEGORIES[0], q: "", a: "", home: false }, { category: FAQ_CATEGORIES[0], q: "", a: "", home: false }].map((f, i) => (
                <div key={i} className="grid gap-3 rounded-xl border border-white/10 bg-page/40 p-4 sm:grid-cols-[1fr_200px_auto]">
                  <input name="faq.q" defaultValue={f.q} placeholder={i >= c.faq.length ? "New question" : "Question"} className={field} />
                  <select name="faq.category" defaultValue={f.category} className={field}>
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
          </Card>
        </div>

        <div id="reviews" className="scroll-mt-6">
          <Card title="Customer reviews" sub="Add only real reviews from real customers. The section stays hidden until at least one is approved. Tick Verified only if they have a paid service.">
            <div className="space-y-4">
              {[...c.reviews, { id: "", name: "", service: "", rating: 5, text: "", date: "", verified: false, approved: false }].map((r, i) => (
                <div key={r.id || `new-${i}`} className="grid gap-3 rounded-xl border border-white/10 bg-page/40 p-4 sm:grid-cols-4">
                  <input type="hidden" name="review.id" value={r.id} />
                  <input name="review.name" defaultValue={r.name} placeholder={r.id ? "Name" : "New review: customer name"} className={field} />
                  <input name="review.service" defaultValue={r.service} placeholder="Service, e.g. BDIX Hosting" className={field} />
                  <input name="review.date" defaultValue={r.date} placeholder="Date, e.g. Nov 2026" className={field} />
                  <select name="review.rating" defaultValue={String(r.rating)} className={field} aria-label="Rating">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} stars</option>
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
          </Card>
        </div>

        <div id="legal" className="scroll-mt-6">
          <Card title="Legal pages" sub="Plain text. Leave a blank line between paragraphs and start a line with # for a heading.">
            <div className="space-y-4">
              <Field name="legal.terms" label="Terms of service (/terms)" value={c.legal.terms} area rows={8} mono />
              <Field name="legal.privacy" label="Privacy policy (/privacy)" value={c.legal.privacy} area rows={8} mono />
              <Field name="legal.refund" label="Refund policy (/refund-policy)" value={c.legal.refund} area rows={8} mono />
            </div>
          </Card>
        </div>

        <SaveBar />
      </form>
    </div>
  );
}
