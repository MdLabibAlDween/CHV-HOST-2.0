"use client";

import { useState } from "react";

const input =
  "w-full rounded-xl border border-white/10 bg-page/60 px-3.5 py-2.5 text-sm text-heading placeholder:text-ink-dim/60 transition focus:border-primary/60 focus:outline-none";

type Row = { key: number; description: string; amount: string; taxed: boolean };

/** Dynamic line items for CreateInvoice. Names: {prefix}_desc_N, {prefix}_amount_N, {prefix}_taxed_N, {prefix}_count. */
export function NewInvoiceItems({ prefix = "item" }: { prefix?: string }) {
  const [rows, setRows] = useState<Row[]>([{ key: 1, description: "", amount: "", taxed: false }]);
  const nextKey = () => rows.reduce((m, r) => Math.max(m, r.key), 0) + 1;
  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-3">
      <input type="hidden" name={`${prefix}_count`} value={rows.length} />
      {rows.map((r, i) => (
        <div key={r.key} className="grid gap-2 sm:grid-cols-[1fr_140px_auto_auto] sm:items-center">
          <input
            name={`${prefix}_desc_${i}`}
            value={r.description}
            onChange={(e) => update(r.key, { description: e.target.value })}
            placeholder="Line item description"
            className={input}
            aria-label="Description"
          />
          <input
            name={`${prefix}_amount_${i}`}
            value={r.amount}
            onChange={(e) => update(r.key, { amount: e.target.value })}
            placeholder="Amount"
            inputMode="decimal"
            className={input}
            aria-label="Amount"
          />
          <label className="flex items-center gap-2 text-xs whitespace-nowrap text-ink">
            <input
              type="checkbox"
              name={`${prefix}_taxed_${i}`}
              value="1"
              checked={r.taxed}
              onChange={(e) => update(r.key, { taxed: e.target.checked })}
              className="h-4 w-4 accent-[var(--brand-primary)]"
            />
            Taxed
          </label>
          <button
            type="button"
            onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : rs))}
            className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-ink-dim transition hover:border-bad/40 hover:text-bad disabled:opacity-30"
            disabled={rows.length === 1}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => setRows((rs) => [...rs, { key: nextKey(), description: "", amount: "", taxed: false }])}
        className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-primary/40 hover:text-heading"
      >
        + Add line item
      </button>
    </div>
  );
}

export type ExistingItem = { id: number; description: string; amount: number; taxed: boolean };

/** Edit / delete existing lines and add new ones for UpdateInvoice. */
export function EditInvoiceItems({ items }: { items: ExistingItem[] }) {
  const [existing, setExisting] = useState(() => items.map((it) => ({ ...it, description: it.description, amount: String(it.amount) })));
  const [newRows, setNewRows] = useState<Row[]>([]);
  const nextKey = () => newRows.reduce((m, r) => Math.max(m, r.key), 0) + 1;
  return (
    <div className="space-y-4">
      {existing.length ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-ink-dim uppercase">Existing items</p>
          {existing.map((it, i) => (
            <div key={it.id} className="grid gap-2 sm:grid-cols-[1fr_130px_auto_auto] sm:items-center">
              <input
                name={`ex_desc_${i}`}
                value={it.description}
                onChange={(e) => setExisting((rs) => rs.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
                className={input}
                aria-label={`Description for item ${it.id}`}
              />
              <input
                name={`ex_amount_${i}`}
                value={it.amount}
                onChange={(e) => setExisting((rs) => rs.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))}
                inputMode="decimal"
                className={input}
                aria-label={`Amount for item ${it.id}`}
              />
              <label className="flex items-center gap-1.5 text-xs whitespace-nowrap text-ink-dim">
                <input type="checkbox" name={`ex_taxed_${i}`} value="1" defaultChecked={it.taxed} className="h-4 w-4 accent-[var(--brand-primary)]" />
                Taxed
              </label>
              <label className="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap text-bad">
                <input type="checkbox" name={`ex_del_${i}`} value="1" className="h-4 w-4 accent-[var(--bad)]" />
                Delete
              </label>
            </div>
          ))}
        </div>
      ) : null}

      {newRows.length ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-ink-dim uppercase">New items</p>
          {newRows.map((r, i) => (
            <div key={r.key} className="grid gap-2 sm:grid-cols-[1fr_130px_auto_auto] sm:items-center">
              <input
                name={`new_desc_${i}`}
                value={r.description}
                onChange={(e) => setNewRows((rs) => rs.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
                placeholder="New line item description"
                className={input}
                aria-label="New item description"
              />
              <input
                name={`new_amount_${i}`}
                value={r.amount}
                onChange={(e) => setNewRows((rs) => rs.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))}
                placeholder="Amount"
                inputMode="decimal"
                className={input}
                aria-label="New item amount"
              />
              <label className="flex items-center gap-1.5 text-xs whitespace-nowrap text-ink-dim">
                <input
                  type="checkbox"
                  name={`new_taxed_${i}`}
                  value="1"
                  checked={r.taxed}
                  onChange={(e) => setNewRows((rs) => rs.map((x, j) => (j === i ? { ...x, taxed: e.target.checked } : x)))}
                  className="h-4 w-4 accent-[var(--brand-primary)]"
                />
                Taxed
              </label>
              <button
                type="button"
                onClick={() => setNewRows((rs) => rs.filter((x) => x.key !== r.key))}
                className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-ink-dim transition hover:border-bad/40 hover:text-bad"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <input type="hidden" name="ex_count" value={existing.length} />
      <input type="hidden" name="new_count" value={newRows.length} />
      <button
        type="button"
        onClick={() => setNewRows((rs) => [...rs, { key: nextKey(), description: "", amount: "", taxed: false }])}
        className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-primary/40 hover:text-heading"
      >
        + Add new line item
      </button>
    </div>
  );
}
