/* Building blocks shared by the WHMCS pages in /admin. Server-safe (no hooks). */

import Link from "next/link";
import { Notice } from "./ui";

export type SP = Record<string, string | string[] | undefined>;

/** First value of a search param. */
export function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

export function pageNo(v: string | string[] | undefined): number {
  const n = Number(one(v));
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export function intParam(v: string | string[] | undefined): number | undefined {
  const n = Number(one(v));
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/** Success / error banner driven by ?ok= / ?err= after a server action redirect. */
export function Flash({ ok, err }: { ok?: string; err?: string }) {
  return (
    <>
      {ok ? (
        <Notice tone="good">
          <span className="break-words">{ok}</span>
        </Notice>
      ) : null}
      {err ? (
        <Notice tone="bad">
          <span className="break-words">{err}</span>
        </Notice>
      ) : null}
    </>
  );
}

export function ErrorNotice({ error }: { error?: string }) {
  return error ? <Notice tone="bad">{error}</Notice> : null;
}

export const TABLE_WRAP = "overflow-x-auto rounded-2xl border border-white/10 bg-surface";
export const TABLE = "w-full text-left text-sm";
export const THEAD = "border-b border-white/10 text-xs tracking-wider text-ink-dim uppercase";
export const TH = "p-3.5 font-semibold whitespace-nowrap";
export const TD = "p-3.5 align-middle";
export const TR = "border-b border-white/5 last:border-0";

const TONES = {
  good: "bg-good/15 text-good",
  warn: "bg-warn/15 text-warn",
  bad: "bg-bad/15 text-bad",
  info: "bg-primary/15 text-accent",
  dim: "bg-white/10 text-ink-dim",
} as const;

export function StatusPill({ status, tone }: { status: string; tone?: keyof typeof TONES }) {
  const t = tone ?? toneFor(status);
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[t]}`}>{status || "—"}</span>;
}

export function toneFor(status: string): keyof typeof TONES {
  const v = status.toLowerCase();
  if (/unpaid|pending|draft|open|awaiting|in progress|on hold|processing|due/.test(v)) return "warn";
  if (/cancel|terminat|suspend|fraud|closed|overdue|failed|inactive|refunded/.test(v)) return "bad";
  if (/paid|active|completed|success|answered/.test(v)) return "good";
  return "dim";
}

export function Empty({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="p-8 text-center text-sm text-ink-dim">
        {children}
      </td>
    </tr>
  );
}

function buildHref(base: string, params: Record<string, string | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) p.set(k, v);
  const q = p.toString();
  return q ? `${base}?${q}` : base;
}

/** Pill tabs that set one query parameter (e.g. status filter) and reset paging. */
export function FilterTabs({
  base,
  param,
  current,
  items,
  extra,
}: {
  base: string;
  param: string;
  current: string;
  items: { label: string; value: string; count?: number }[];
  extra?: Record<string, string | undefined>;
}) {
  return (
    <nav className="-mx-1 flex gap-1.5 overflow-x-auto pb-1" aria-label="Filters">
      {items.map((it) => {
        const on = it.value === current;
        const href = buildHref(base, { ...extra, [param]: it.value || undefined });
        return (
          <Link
            key={it.value || "all"}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
              on ? "border-primary/60 bg-primary/15 text-heading" : "border-white/10 bg-surface text-ink-dim hover:border-primary/40 hover:text-heading"
            }`}
          >
            {it.label}
            {it.count !== undefined ? <span className="ml-1.5 opacity-70">{it.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Previous / next pager preserving filters. */
export function Pager({
  base,
  page,
  perPage,
  total,
  params = {},
}: {
  base: string;
  page: number;
  perPage: number;
  total: number;
  params?: Record<string, string | undefined>;
}) {
  if (total <= perPage && page === 1) return null;
  const from = total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(total, page * perPage);
  const prev = page > 1 ? buildHref(base, { ...params, page: String(page - 1) }) : null;
  const next = page * perPage < total ? buildHref(base, { ...params, page: String(page + 1) }) : null;
  const linkCls = "rounded-full border border-white/10 bg-surface px-4 py-1.5 text-xs font-semibold text-ink transition hover:border-primary/40 hover:text-heading";
  const offCls = "rounded-full border border-white/5 px-4 py-1.5 text-xs font-semibold text-ink-dim/40";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-dim">
      <span>
        Showing {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-2">
        {prev ? <Link href={prev} className={linkCls}>← Previous</Link> : <span className={offCls}>← Previous</span>}
        <span className="px-1">Page {page}</span>
        {next ? <Link href={next} className={linkCls}>Next →</Link> : <span className={offCls}>Next →</span>}
      </div>
    </div>
  );
}

/** Label / value row for detail pages. */
export function Detail({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="grid gap-1 py-2.5 sm:grid-cols-[170px_1fr] sm:gap-4">
      <dt className="text-xs font-semibold tracking-wide text-ink-dim uppercase">{label}</dt>
      <dd className={`min-w-0 text-sm break-words text-ink ${mono ? "font-mono text-xs" : ""}`}>{children}</dd>
    </div>
  );
}

/** Small back link for detail pages. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-xs font-semibold text-accent hover:underline">
      ← {children}
    </Link>
  );
}

/** Client id → link helper used in tables. */
export function ClientLink({ id, name }: { id: number; name?: string }) {
  if (!id) return <span className="text-ink-dim">Guest</span>;
  return (
    <Link href={`/admin/clients/${id}`} className="font-medium text-accent hover:underline">
      {name ? `${name} ` : ""}
      <span className="font-mono text-xs text-ink-dim">#{id}</span>
    </Link>
  );
}
