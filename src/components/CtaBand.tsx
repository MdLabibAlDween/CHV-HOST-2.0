import Link from "next/link";

/** Closing call-to-action used at the bottom of service, pricing and domain pages. */
export function CtaBand({
  phone,
  title = "Not sure which plan fits?",
  text = "Tell us about your project and our team will recommend the right server, in Bengali or English.",
  subject,
}: {
  phone: string;
  title?: string;
  text?: string;
  subject?: string;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-transparent p-px [background:linear-gradient(120deg,var(--brand-primary),var(--brand-secondary))_border-box]">
        <div className="relative overflow-hidden rounded-[calc(1.5rem-1px)] bg-surface px-6 py-10 sm:px-12 sm:py-12">
          <div className="glow-brand pointer-events-none absolute -top-32 -right-20 h-72 w-72" aria-hidden />
          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">{title}</h2>
              <p className="mt-3 text-ink-dim">{text}</p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link href={subject ? `/contact?subject=${encodeURIComponent(subject)}` : "/contact"} className="btn btn-primary">
                Talk to sales
              </Link>
              <a href={`tel:${phone}`} className="btn btn-ghost">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
                </svg>
                {phone}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
