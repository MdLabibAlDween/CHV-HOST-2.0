"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction, type FormState } from "@/app/actions/customer";

export const inputCls =
  "w-full rounded-lg border border-line bg-surface-2 px-4 py-3 text-heading placeholder:text-ink-dim/50 focus:border-blue-400 focus:outline-none";

export const DIVISIONS = ["Dhaka", "Chattogram", "Rajshahi", "Khulna", "Barishal", "Sylhet", "Rangpur", "Mymensingh"];

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block text-ink-dim">{text}</span>
      {children}
    </label>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-ink">{state.error}</p>;
  if (state.ok) return <p role="status" className="rounded-lg border border-good/40 bg-good/10 px-4 py-3 text-sm text-ink">{state.ok}</p>;
  return null;
}

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Label text="Email">
        <input name="email" type="email" required autoComplete="email" className={inputCls} />
      </Label>
      <Label text="Password">
        <input name="password" type="password" required autoComplete="current-password" className={inputCls} />
      </Label>
      <p className="-mt-2 text-right text-sm">
        <Link href="/forgot-password" className="text-ink-dim hover:text-heading">Forgot password?</Link>
      </p>
      <label className="flex items-center gap-2 text-sm text-ink-dim">
        <input type="checkbox" name="remember" defaultChecked className="h-4 w-4 accent-blue-600" /> Keep me signed in for 30 days
      </label>
      <FormMessage state={state} />
      <button disabled={pending} className="btn btn-primary w-full disabled:opacity-60">{pending ? "Signing in…" : "Log in"}</button>
    </form>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(registerAction, null);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="next" value={next} />
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <Label text="First name"><input name="firstname" required autoComplete="given-name" className={inputCls} /></Label>
      <Label text="Last name"><input name="lastname" required autoComplete="family-name" className={inputCls} /></Label>
      <Label text="Email"><input name="email" type="email" required autoComplete="email" className={inputCls} /></Label>
      <Label text="Mobile number"><input name="phonenumber" type="tel" required autoComplete="tel" placeholder="01XXXXXXXXX" className={inputCls} /></Label>
      <div className="sm:col-span-2">
        <Label text="Address"><input name="address1" required autoComplete="street-address" className={inputCls} /></Label>
      </div>
      <Label text="City"><input name="city" required autoComplete="address-level2" className={inputCls} /></Label>
      <div className="grid grid-cols-2 gap-4">
        <Label text="Division">
          <select name="state" required defaultValue="Dhaka" className={inputCls}>
            {DIVISIONS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Label>
        <Label text="Postcode"><input name="postcode" required inputMode="numeric" autoComplete="postal-code" className={inputCls} /></Label>
      </div>
      <Label text="Password (8+ characters)"><input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} /></Label>
      <Label text="Confirm password"><input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={inputCls} /></Label>
      <label className="flex items-start gap-2 text-sm text-ink-dim sm:col-span-2">
        <input type="checkbox" name="terms" required className="mt-0.5 h-4 w-4 accent-blue-600" />
        <span>I agree to the <Link href="/terms" target="_blank" className="text-blue-400 hover:text-heading">terms of service</Link> and <Link href="/privacy" target="_blank" className="text-blue-400 hover:text-heading">privacy policy</Link>.</span>
      </label>
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <button disabled={pending} className="btn btn-primary sm:col-span-2 disabled:opacity-60">{pending ? "Creating account…" : "Create account"}</button>
    </form>
  );
}
