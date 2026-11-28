"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { openTicketAction } from "@/app/actions/customer";
import { FormMessage, inputCls } from "./AuthForms";

export function TicketForm({ departments, defaultSubject }: { departments: { id: number; name: string }[]; defaultSubject: string }) {
  const [state, action, pending] = useActionState(openTicketAction, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!state?.ok) return;
    ref.current?.reset();
    router.refresh();
  }, [state, router]);
  return (
    <form
      ref={ref}
      // submitting through onSubmit stops React from clearing the fields, so a mistake never loses what was typed
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-4"
    >
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Department</span>
        <select name="dept" className={inputCls}>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Subject</span>
        <input name="subject" required minLength={3} maxLength={200} defaultValue={defaultSubject} className={inputCls} />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">How can we help?</span>
        <textarea name="message" required minLength={10} rows={6} className={inputCls} />
      </label>
      <FormMessage state={state} />
      <button disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Sending…" : "Open ticket"}</button>
    </form>
  );
}
