"use client";

import { useState } from "react";

export const DEPARTMENTS = ["Sales", "Technical support", "Billing", "Migration"] as const;

const field =
  "w-full rounded-xl border border-white/10 bg-page/60 px-4 py-3 text-heading placeholder:text-ink-dim/60 transition focus:border-primary/60 focus:outline-none";

/**
 * Contact / migration request form. Messages land in /admin > Leads.
 * Never asks for passwords: migration logins are collected later through a support ticket.
 */
export function ContactForm({
  defaultSubject = "",
  department = "Sales",
  migration = false,
}: {
  defaultSubject?: string;
  department?: (typeof DEPARTMENTS)[number];
  /** migration request variant: asks for the website address instead of a subject */
  migration?: boolean;
}) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (migration) {
      data.department = "Migration";
      data.subject = `Migration request: ${data.site}`;
    }
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, page: location.pathname }),
    }).catch(() => null);
    if (res?.ok) setState("sent");
    else {
      setState("error");
      setError(((await res?.json().catch(() => ({}))) as { error?: string })?.error ?? "Something went wrong. Please call us instead.");
    }
  }

  if (state === "sent") {
    return (
      <div className="rounded-2xl border border-good/40 bg-good/10 p-6" role="status">
        <p className="font-semibold text-heading">{migration ? "Migration request received." : "Message received."}</p>
        <p className="mt-1 text-sm text-ink-dim">
          {migration
            ? "Our team will email you to plan the move. We never ask for passwords by email or in this form."
            : "Our team will reply by email soon."}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink">Name *</span>
        <input name="name" required minLength={2} className={field} autoComplete="name" />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink">Email *</span>
        <input name="email" type="email" required className={field} autoComplete="email" />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink">Phone</span>
        <input name="phone" type="tel" className={field} autoComplete="tel" placeholder="01XXXXXXXXX" />
      </label>
      {migration ? (
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-ink">Website to move *</span>
          <input name="site" required minLength={3} className={field} placeholder="yourdomain.com" />
        </label>
      ) : (
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-ink">Department</span>
          <select name="department" defaultValue={department} className={field}>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </label>
      )}
      {migration ? null : (
        <label className="block text-sm sm:col-span-2">
          <span className="mb-1.5 block font-medium text-ink">Subject *</span>
          <input name="subject" required minLength={2} defaultValue={defaultSubject} className={field} />
        </label>
      )}
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1.5 block font-medium text-ink">{migration ? "Tell us about the site *" : "Message *"}</span>
        <textarea
          name="message"
          required
          minLength={5}
          rows={migration ? 4 : 5}
          className={field}
          placeholder={migration ? "Where it is hosted now, roughly how big it is, and any deadline." : undefined}
        />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <p className="flex items-start gap-2 text-xs text-ink-dim sm:col-span-2">
        <svg viewBox="0 0 24 24" className="mt-px h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 11V8a6 6 0 1 1 12 0v3M5 11h14v10H5z" />
        </svg>
        Never send passwords or card details here. {migration ? "We ask for hosting logins later, through a ticket in your account." : ""}
      </p>
      {state === "error" ? <p className="text-sm text-bad sm:col-span-2" role="alert">{error}</p> : null}
      <div className="sm:col-span-2">
        <button type="submit" disabled={state === "sending"} className="btn btn-primary w-full disabled:opacity-60 sm:w-auto">
          {state === "sending" ? "Sending..." : migration ? "Request free migration" : "Send message"}
        </button>
      </div>
    </form>
  );
}
