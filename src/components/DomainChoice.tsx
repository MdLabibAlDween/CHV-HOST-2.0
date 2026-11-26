"use client";

import { useActionState, useState } from "react";
import { chooseHostingDomainAction, clearHostingDomainAction } from "@/app/actions/customer";
import { inputCls } from "@/lib/ui-classes";

type Mode = "register" | "transfer" | "existing";

const TABS: { mode: Mode; label: string; hint: string; button: string }[] = [
  { mode: "register", label: "Register a new domain", hint: "Search for a free name. It is added to this order.", button: "Check & add" },
  { mode: "transfer", label: "Transfer my domain", hint: "Move a domain you own to CHV Host. We ask for the EPP code at checkout.", button: "Add transfer" },
  { mode: "existing", label: "I already have a domain", hint: "Keep it where it is and point its nameservers to us later.", button: "Use this domain" },
];

/** Domain step for a hosting plan: register, transfer or use an existing domain. */
export function DomainChoice({ id, current, currentMode }: { id: string; current?: string; currentMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(currentMode ?? "register");
  const [domain, setDomain] = useState("");
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState("");
  const [state, action, pending] = useActionState(chooseHostingDomainAction, null);
  const tab = TABS.find((t) => t.mode === mode)!;

  if (current) {
    const label = currentMode === "register" ? "New registration" : currentMode === "transfer" ? "Transfer" : "Your existing domain";
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-page/40 px-4 py-3">
        <p className="text-sm">
          <span className="text-ink-dim">Domain: </span>
          <span className="font-semibold text-heading">{current}</span>
          <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-accent">{label}</span>
        </p>
        <form action={clearHostingDomainAction}>
          <input type="hidden" name="id" value={id} />
          <button className="text-xs text-ink-dim hover:text-heading">Change</button>
        </form>
      </div>
    );
  }

  /** check availability first, so customers don't buy a taken name or transfer an unregistered one */
  async function precheck(e: React.FormEvent<HTMLFormElement>) {
    setNote("");
    // second pass (after the check) or "existing": let the server action run
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    if (mode === "existing" || submitter?.hasAttribute("data-confirm")) return;
    e.preventDefault();
    const form = e.currentTarget;
    const name = domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
    const full = name.includes(".") ? name : `${name}.com`;
    setDomain(full);
    setChecking(true);
    try {
      const res = await fetch(`/api/domain?q=${encodeURIComponent(full)}`);
      const data = (await res.json()) as { status?: string; error?: string };
      if (!res.ok || data.error) return setNote(data.error ?? "Could not check this domain. Please try again.");
      const free = data.status === "available" || data.status === "unknown";
      if (mode === "register" && !free) return setNote(`${full} is already registered. If it's yours, choose "Transfer my domain" or "I already have a domain".`);
      if (mode === "transfer" && data.status === "available") return setNote(`${full} isn't registered yet, so it can't be transferred. Choose "Register a new domain".`);
      // checks passed: submit to the server action
      const input = form.querySelector<HTMLInputElement>('input[name="domain"]');
      if (input) input.value = full;
      form.requestSubmit(form.querySelector<HTMLButtonElement>("button[data-confirm]") ?? undefined);
    } catch {
      setNote("Network error. Please try again.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-line bg-page/40 p-4">
      <p className="mb-3 text-sm font-semibold text-heading">Domain for this plan</p>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Domain option">
        {TABS.map((t) => (
          <button
            key={t.mode}
            type="button"
            role="tab"
            aria-selected={mode === t.mode}
            onClick={() => {
              setMode(t.mode);
              setNote("");
            }}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
              mode === t.mode ? "border-primary/60 bg-primary/15 text-heading" : "border-line text-ink-dim hover:text-heading"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-dim">{tab.hint}</p>
      <form action={action} onSubmit={(e) => void precheck(e)} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="mode" value={mode} />
        <label className="sr-only" htmlFor={`dom-${id}`}>
          Domain name
        </label>
        <input
          id={`dom-${id}`}
          name="domain"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          required
          autoComplete="off"
          spellCheck={false}
          placeholder={mode === "register" ? "yourbusiness.com" : "yourdomain.com"}
          className={`${inputCls} !py-2 min-w-0 flex-1 text-sm sm:max-w-xs`}
        />
        <button disabled={pending || checking} className="btn btn-primary !py-2 text-sm disabled:opacity-60">
          {checking ? "Checking…" : pending ? "Adding…" : tab.button}
        </button>
        {/* hidden submitter used after the availability check passes */}
        <button type="submit" data-confirm hidden tabIndex={-1} aria-hidden />
      </form>
      {note ? <p className="mt-2 text-xs text-warn">{note}</p> : state?.error ? <p className="mt-2 text-xs text-bad">{state.error}</p> : null}
    </div>
  );
}
