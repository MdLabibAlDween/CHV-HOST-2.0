/* Shared building blocks for the /admin pages, styled like the public site. */

export const field =
  "w-full rounded-xl border border-white/10 bg-page/60 px-3.5 py-2.5 text-sm text-heading placeholder:text-ink-dim/60 transition focus:border-primary/60 focus:outline-none";

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">{title}</h1>
        {sub ? <p className="mt-1.5 max-w-2xl text-sm text-ink-dim">{sub}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, sub, children, className = "" }: { title?: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-white/10 bg-surface p-5 sm:p-6 ${className}`}>
      {title ? (
        <header className="mb-5">
          <h2 className="font-semibold text-heading">{title}</h2>
          {sub ? <p className="mt-1 text-xs text-ink-dim">{sub}</p> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Field({ name, label, value, area, rows = 3, hint, mono }: { name: string; label: string; value: string; area?: boolean; rows?: number; hint?: string; mono?: boolean }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-ink">{label}</span>
      {area ? (
        <textarea name={name} defaultValue={value} rows={rows} className={`${field} ${mono ? "font-mono" : ""}`} />
      ) : (
        <input name={name} defaultValue={value} className={field} />
      )}
      {hint ? <span className="mt-1 block text-xs text-ink-dim">{hint}</span> : null}
    </label>
  );
}

const TONE = {
  good: "border-good/40 bg-good/10",
  warn: "border-warn/40 bg-warn/10",
  bad: "border-bad/40 bg-bad/10",
} as const;

export function Notice({ tone, children }: { tone: keyof typeof TONE; children: React.ReactNode }) {
  return <p className={`rounded-xl border px-4 py-3 text-sm text-ink ${TONE[tone]}`}>{children}</p>;
}

export function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${ok ? "bg-good/15 text-good" : "bg-warn/15 text-warn"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-good" : "bg-warn"}`} />
      {label}
    </span>
  );
}

export function SaveBar({ label = "Save and publish" }: { label?: string }) {
  return (
    <div className="sticky bottom-4 z-10 flex justify-end">
      <div className="rounded-full border border-white/10 bg-surface/95 p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur">
        <button className="btn btn-primary !rounded-full !px-6 !py-2.5 text-sm">{label}</button>
      </div>
    </div>
  );
}
