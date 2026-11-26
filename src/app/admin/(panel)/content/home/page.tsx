import { requireAdmin } from "@/lib/admin-auth";
import { getContent } from "@/lib/content";
import { Card, Field, PageHead } from "../../../ui";
import { ContentTabs, SectionForm } from "../shared";

export default async function HomeContent({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const [c, { saved }] = await Promise.all([getContent(), searchParams]);
  const h = c.hero.slides[0];
  return (
    <div className="max-w-5xl space-y-6">
      <PageHead title="Home page" sub="The texts on chvhost.com's home page. Plans and prices on it come from WHMCS.">
        <a href="/" target="_blank" rel="noopener" className="btn btn-ghost !py-2 text-sm">View page ↗</a>
      </PageHead>
      <ContentTabs current="/admin/content/home" />
      <SectionForm section="home" back="/admin/content/home" saved={Boolean(saved)}>
        <Card title="Hero" sub="The first thing visitors see, beside the terminal animation.">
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

        <Card title="Numbers band" sub="Under the hero. Only publish figures you can back up; uptime is shown as a target.">
          <div className="grid gap-4 sm:grid-cols-4">
            <Field name="stats.customers" label="Happy customers" value={c.stats.customers} />
            <Field name="stats.websites" label="Websites hosted" value={c.stats.websites} />
            <Field name="stats.uptime" label="Uptime target" value={c.stats.uptime} />
            <Field name="stats.support" label="Support" value={c.stats.support} />
          </div>
        </Card>

        <Card title="Plans section" sub="Heading above the plan tabs.">
          <div className="grid gap-4">
            <Field name="homeText.plansTitle" label="Heading" value={c.homeText.plansTitle} />
            <Field name="homeText.plansSub" label="Line under the heading" value={c.homeText.plansSub} area rows={2} />
          </div>
        </Card>

        <Card title="Closing banner" sub="The last block above the footer, with the phone number.">
          <div className="grid gap-4">
            <Field name="homeText.ctaTitle" label="Heading" value={c.homeText.ctaTitle} />
            <Field name="homeText.ctaText" label="Text" value={c.homeText.ctaText} area rows={2} />
          </div>
        </Card>
      </SectionForm>
    </div>
  );
}
