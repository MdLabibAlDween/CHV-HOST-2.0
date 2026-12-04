const TONE: Record<string, string> = {
  active: "bg-good/15 text-good",
  paid: "bg-good/15 text-good",
  open: "bg-blue-600/20 text-blue-400",
  answered: "bg-blue-600/20 text-blue-400",
  "customer-reply": "bg-blue-600/20 text-blue-400",
  pending: "bg-warn/15 text-warn",
  unpaid: "bg-warn/15 text-warn",
  "in progress": "bg-warn/15 text-warn",
  overdue: "bg-bad/15 text-bad",
  suspended: "bg-bad/15 text-bad",
  cancelled: "bg-ink/10 text-ink-dim",
  terminated: "bg-ink/10 text-ink-dim",
  closed: "bg-ink/10 text-ink-dim",
  expired: "bg-bad/15 text-bad",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[status.toLowerCase()] ?? "bg-ink/10 text-ink"}`}>
      {status}
    </span>
  );
}

export function Empty({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-10 text-center">
      <p className="text-ink-dim">{text}</p>
      {children ? <div className="mt-5">{children}</div> : null}
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="font-display text-2xl font-bold text-heading sm:text-3xl">{title}</h1>
      {children}
    </div>
  );
}

export function fmtDate(d: string) {
  if (!d || d.startsWith("0000")) return "—";
  const t = Date.parse(d);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" }) : d;
}

export function fmtMoney(n: number, prefix: string) {
  return `${prefix}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** cPanel/WHMCS storage numbers are in MB; show GB once they get large. */
export function fmtMb(n: number) {
  if (!n) return "0 MB";
  if (n >= 1024) {
    const gb = n / 1024;
    return `${gb >= 10 ? Math.round(gb) : gb.toFixed(1)} GB`;
  }
  return `${Math.round(n)} MB`;
}
