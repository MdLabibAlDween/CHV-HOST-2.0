"use client";

import { useActionState } from "react";
import { loginAction } from "../actions";
import { field } from "../ui";

export function LoginForm() {
  const [error, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink">Email</span>
        <input name="email" type="email" required autoComplete="username" className={`${field} !py-3`} />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium text-ink">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className={`${field} !py-3`} />
      </label>
      {error ? <p className="text-sm text-bad">{error}</p> : null}
      <button type="submit" disabled={pending} className="btn btn-primary w-full !py-3 disabled:opacity-60">
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
