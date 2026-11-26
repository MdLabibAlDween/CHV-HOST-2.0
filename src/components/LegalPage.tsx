import Link from "next/link";
import { getContent } from "@/lib/content";

const PAGES = [
  ["/terms", "Terms of service"],
  ["/privacy", "Privacy policy"],
  ["/refund-policy", "Refund policy"],
] as const;

// Unicode line/paragraph separators and hard spaces, built from code points so no raw separator sits in the source
const LINE_SEPARATORS = new RegExp("[" + [0x2028, 0x2029, 0x85, 0x0b, 0x0c].map((c) => String.fromCharCode(c)).join("") + "]", "g");
const HARD_SPACES = new RegExp("[" + String.fromCharCode(0xa0, 0x202f) + "]", "g");

export async function LegalPage({ title, field }: { title: string; field: "terms" | "privacy" | "refund" }) {
  const content = await getContent();
  const text = content.legal[field].trim();
  // Text pasted from Word, Google Docs or a PDF often has single line breaks (or Unicode line
  // separators) between paragraphs: every line is its own paragraph, lines starting with # are headings.
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .replace(LINE_SEPARATORS, "\n")
    .replace(HARD_SPACES, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const headings = blocks.filter((b) => b.startsWith("#")).map((b) => b.replace(/^#+\s*/, ""));
  const anchor = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="glow-brand pointer-events-none absolute -top-32 left-1/3 h-72 w-96 max-w-[75vw]" aria-hidden />
        <div className="relative mx-auto max-w-5xl px-4 py-14 text-center sm:px-6 lg:py-20">
          <nav className="text-xs text-ink-dim" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-heading">Home</Link> <span aria-hidden>/</span> Legal
          </nav>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-heading sm:text-5xl">{title}</h1>
          <div className="mt-6 inline-flex flex-wrap justify-center gap-1 rounded-full border border-white/10 bg-surface p-1">
            {PAGES.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  label === title ? "bg-linear-to-r from-primary to-secondary text-white" : "text-ink-dim hover:text-heading"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_240px]">
        <article className="rounded-2xl border border-white/10 bg-surface p-6 leading-relaxed text-ink sm:p-10">
          {blocks.length ? (
            <div className="space-y-5">
              {blocks.map((b, i) => {
                if (b.startsWith("#")) {
                  const h = b.replace(/^#+\s*/, "");
                  return (
                    <h2 key={i} id={anchor(h)} className="scroll-mt-28 border-t border-white/10 pt-6 text-xl font-bold text-heading first:border-0 first:pt-0">
                      {h}
                    </h2>
                  );
                }
                return <p key={i} className="text-ink-dim">{b}</p>;
              })}
            </div>
          ) : (
            <p className="text-ink-dim">
              This page is being updated. For any question, email{" "}
              <a href={`mailto:${content.contact.email}`} className="text-accent hover:underline">{content.contact.email}</a> or call {content.contact.phone}.
            </p>
          )}
        </article>

        <aside className="space-y-4 lg:sticky lg:top-28 lg:h-fit">
          {headings.length > 1 ? (
            <div className="rounded-2xl border border-white/10 bg-surface p-5">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-ink-dim uppercase">On this page</p>
              <ul className="mt-3 space-y-2 text-sm">
                {headings.map((h) => (
                  <li key={h}>
                    <a href={`#${anchor(h)}`} className="text-ink-dim hover:text-heading">{h}</a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="rounded-2xl border border-white/10 bg-surface p-5 text-sm">
            <p className="font-semibold text-heading">Questions?</p>
            <p className="mt-1 text-ink-dim">Our team is here 24/7.</p>
            <a href={`mailto:${content.contact.email}`} className="mt-3 block truncate text-accent hover:underline">{content.contact.email}</a>
            <a href={`tel:${content.contact.phone}`} className="mt-1 block text-accent hover:underline">{content.contact.phone}</a>
          </div>
        </aside>
      </div>
    </>
  );
}
