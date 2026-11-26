import { requireAdmin } from "@/lib/admin-auth";
import { getContent } from "@/lib/content";
import { Card, Field, PageHead } from "../../../ui";
import { ContentTabs, SectionForm } from "../shared";

export default async function SettingsContent({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const [c, { saved }] = await Promise.all([getContent(), searchParams]);
  return (
    <div className="max-w-5xl space-y-6">
      <PageHead title="Site settings" sub="Details used across every page: the announcement bar, contact details, social links and support hours." />
      <ContentTabs current="/admin/content/settings" />
      <SectionForm section="settings" back="/admin/content/settings" saved={Boolean(saved)}>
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

        <Card title="Contact details" sub="Used in the footer, contact page, closing banners and support links.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="contact.phone" label="Phone" value={c.contact.phone} />
            <Field name="contact.email" label="Email" value={c.contact.email} />
            <Field name="contact.whatsapp" label="WhatsApp number" value={c.contact.whatsapp} />
            <Field name="contact.address" label="Address" value={c.contact.address} />
          </div>
        </Card>

        <Card title="Social links" sub="Leave a link empty to hide its icon.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="social.facebook" label="Facebook" value={c.social.facebook} />
            <Field name="social.x" label="X" value={c.social.x} />
            <Field name="social.linkedin" label="LinkedIn" value={c.social.linkedin} />
            <Field name="social.youtube" label="YouTube" value={c.social.youtube} />
          </div>
        </Card>

        <Card title="Support hours" sub="Shown in the support section, contact panel and help pages.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="support.hours" label="Hours" value={c.support.hours} />
            <Field name="support.response" label="Expected response" value={c.support.response} />
          </div>
        </Card>

        <Card title="Free migration" sub="Only advertise migration for plans that really include it.">
          <label className="mb-4 flex items-center gap-3 text-sm text-ink">
            <input type="checkbox" name="migration.enabled" defaultChecked={c.migration.enabled} className="h-4 w-4 accent-[var(--brand-primary)]" />
            Show the free migration section and request form
          </label>
          <Field name="migration.eligible" label="Free for" value={c.migration.eligible} hint="e.g. BDIX hosting and WordPress hosting plans" />
        </Card>
      </SectionForm>
    </div>
  );
}
