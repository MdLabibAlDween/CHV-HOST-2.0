"use client";

import { useActionState, useEffect, useRef } from "react";
import { changeHostingPasswordAction } from "@/app/actions/hosting";
import { FormMessage, inputCls } from "./AuthForms";

export function HostingPasswordForm({ serviceId }: { serviceId: number }) {
  const [state, action, pending] = useActionState(changeHostingPasswordAction, null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    // Keep the panel open so the success message stays visible; the cPanel
    // handoff routes read the new password from billing on their next request.
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="serviceId" value={serviceId} />
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">New password</span>
        <input type="password" name="password" required minLength={10} maxLength={100} autoComplete="new-password" className={inputCls} />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Confirm new password</span>
        <input type="password" name="confirm" required minLength={10} maxLength={100} autoComplete="new-password" className={inputCls} />
      </label>
      <div className="sm:col-span-2">
        <button type="submit" className="btn btn-primary !py-2 text-sm disabled:opacity-60" disabled={pending}>
          {pending ? "Changing…" : "Change cPanel password"}
        </button>
      </div>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
