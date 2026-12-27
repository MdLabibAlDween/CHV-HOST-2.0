import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/** Customer session: a signed, httpOnly cookie holding the WHMCS client id. */

const COOKIE = "chv_session";
/** Non-secret cookie the header reads to show "My account" instead of "Log in". */
export const NAME_COOKIE = "chv_name";
/** Set only when an admin started this customer session with "Log in as client". */
export const ACTING_COOKIE = "chv_acting";

export interface CustomerSession {
  clientId: number;
  email: string;
  name: string;
  exp: number;
}

function secret() {
  const s = process.env.SESSION_SECRET || process.env.ADMIN_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters");
  return s;
}

const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function startCustomerSession(s: Omit<CustomerSession, "exp">, remember: boolean) {
  const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
  const payload = Buffer.from(JSON.stringify({ ...s, exp: Math.floor(Date.now() / 1000) + maxAge })).toString("base64url");
  const jar = await cookies();
  const secure = process.env.NODE_ENV === "production";
  jar.set(COOKIE, `${payload}.${sign(payload)}`, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge });
  jar.set(NAME_COOKIE, encodeURIComponent(s.name.split(" ")[0] || "Account"), { secure, sameSite: "lax", path: "/", maxAge });
}

export async function endCustomerSession() {
  const jar = await cookies();
  jar.delete(COOKIE);
  jar.delete(NAME_COOKIE);
  jar.delete(ACTING_COOKIE);
}

/** Admin "Log in as client": start a normal customer session and flag it as an admin view. */
export async function startImpersonationSession(s: { clientId: number; email: string; name: string }) {
  await startCustomerSession(s, false);
  const secure = process.env.NODE_ENV === "production";
  (await cookies()).set(ACTING_COOKIE, String(s.clientId), {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

/** True when the current customer session was started from the admin panel. */
export async function isImpersonating(): Promise<boolean> {
  return Boolean((await cookies()).get(ACTING_COOKIE)?.value);
}

export async function getCustomer(): Promise<CustomerSession | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString()) as CustomerSession;
    return s.exp > Date.now() / 1000 && Number.isInteger(s.clientId) ? s : null;
  } catch {
    return null;
  }
}

export async function requireCustomer(next = "/account"): Promise<CustomerSession> {
  const s = await getCustomer();
  if (!s) redirect(`/login?next=${encodeURIComponent(next)}`);
  return s;
}

/** Only allow redirects back to our own pages. */
export function safeNext(next: unknown, fallback = "/account") {
  return typeof next === "string" && /^\/(?!\/)/.test(next) ? next : fallback;
}
