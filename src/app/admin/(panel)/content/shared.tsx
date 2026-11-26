import Link from "next/link";
import { saveSectionAction } from "../../actions";
import { Notice, SaveBar } from "../../ui";

export const CONTENT_PAGES = [
  { href: "/admin/content/home", label: "Home page", desc: "Hero, numbers, plans heading and closing banner." },
  { href: "/admin/content/services", label: "Service pages", desc: "Title, headline, intro and points of each product page." },
  { href: "/admin/content/legal", label: "Legal pages", desc: "Terms of service, privacy policy and refund policy." },
  { href: "/admin/content/faq", label: "FAQ", desc: "Questions on /faq and on the home page." },
  { href: "/admin/content/reviews", label: "Reviews", desc: "Real customer reviews shown on the home page." },
  { href: "/admin/content/settings", label: "Site settings", desc: "Announcement bar, contact details, social links, support hours, migration." },
] as const;

/** Tabs across the content pages, with the current one highlighted. */
export function ContentTabs({ current }: { current: string }) {
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto pb-1" aria-label="Content sections">
      {CONTENT_PAGES.map((p) => {
        const on = p.href === current;
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={on ? "page" : undefined}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              on ? "border-primary/60 bg-primary/15 text-heading" : "border-white/10 bg-surface text-ink-dim hover:border-primary/40 hover:text-heading"
            }`}
          >
            {p.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** A content form that saves only its own section; shows "Saved" after a save. */
export function SectionForm({
  section,
  back,
  saved,
  children,
  label,
}: {
  section: "home" | "settings" | "faq" | "reviews" | "legal" | "services";
  back: string;
  saved?: boolean;
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <form action={saveSectionAction} className="space-y-6">
      <input type="hidden" name="section" value={section} />
      <input type="hidden" name="back" value={back} />
      {saved ? <Notice tone="good">Saved and published. The website shows the change now.</Notice> : null}
      {children}
      <SaveBar label={label} />
    </form>
  );
}
