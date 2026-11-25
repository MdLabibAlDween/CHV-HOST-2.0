"use client";

import { useActionState } from "react";
import { openTicketAction } from "@/app/actions/customer";
import { FormMessage, inputCls } from "./AuthForms";

export function TicketForm({ departments, defaultSubject }: { departments: { id: number; name: string }[]; defaultSubject: string }) {
  const [state, action, pending] = useActionState(openTicketAction, null);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Department</span>
        <select name="dept" className={inputCls}>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Subject</span>
        <input name="subject" required minLength={3} defaultValue={defaultSubject} className={inputCls} />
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
