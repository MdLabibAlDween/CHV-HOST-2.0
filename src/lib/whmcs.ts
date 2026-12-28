import "server-only";

/**
 * Server-only WHMCS API client. The browser never talks to WHMCS directly;
 * credentials live in environment variables on the website server.
 * Docs: https://developers.whmcs.com/api/
 */

export class WhmcsError extends Error {
  constructor(message: string, public action: string) {
    super(message);
    this.name = "WhmcsError";
  }
}

export const WHMCS_URL = (process.env.WHMCS_URL ?? "https://billing.chvhost.com").replace(/\/+$/, "");

export function whmcsConfigured(): boolean {
  return Boolean(process.env.WHMCS_IDENTIFIER && process.env.WHMCS_SECRET);
}

type Param = string | number | boolean | undefined | null;

export interface WhmcsOptions {
  /** Seconds to let Next.js cache the response. Omit for live (no-store) calls. */
  revalidate?: number;
  tags?: string[];
  /** Request timeout in ms (default 15 s). AddOrder can be slow while WHMCS sends emails. */
  timeoutMs?: number;
  /** Override the API credential (used by the admin panel's optional dedicated WHMCS_ADMIN_* credential). */
  identifier?: string;
  secret?: string;
  accessKey?: string;
}

/** True when the call may still have run in WHMCS (timeout or connection lost), so the outcome is unknown. */
export const isUnknownOutcome = (e: unknown) => e instanceof WhmcsError && /^Could not reach WHMCS/.test(e.message);

export async function whmcs<T = Record<string, unknown>>(
  action: string,
  params: Record<string, Param> = {},
  opts: WhmcsOptions = {},
): Promise<T & { result: string }> {
  const identifier = opts.identifier ?? process.env.WHMCS_IDENTIFIER;
  const secret = opts.secret ?? process.env.WHMCS_SECRET;
  if (!identifier || !secret) throw new WhmcsError("WHMCS API credentials are not configured", action);
  const accessKey = opts.accessKey ?? process.env.WHMCS_ACCESS_KEY;

  const body = new URLSearchParams({
    action,
    identifier,
    secret,
    responsetype: "json",
  });
  if (accessKey) body.set("accesskey", accessKey);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) body.set(k, String(v));
  }

  const init: RequestInit & { next?: { revalidate?: number; tags?: string[] } } = {
    method: "POST",
    body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
  };
  if (opts.revalidate !== undefined) init.next = { revalidate: opts.revalidate, tags: opts.tags };
  else init.cache = "no-store";

  let res: Response;
  try {
    res = await fetch(`${WHMCS_URL}/includes/api.php`, init);
  } catch (e) {
    throw new WhmcsError(`Could not reach WHMCS: ${(e as Error).message}`, action);
  }
  // WHMCS sends errors (e.g. 403 "Invalid Permissions") as JSON too, so read the message first
  let data: T & { result: string; message?: string };
  try {
    data = (await res.json()) as T & { result: string; message?: string };
  } catch {
    throw new WhmcsError(`WHMCS returned HTTP ${res.status}`, action);
  }
  if (!res.ok) throw new WhmcsError(data.message ?? `WHMCS returned HTTP ${res.status}`, action);
  if (data.result !== "success") throw new WhmcsError(data.message ?? "WHMCS API error", action);
  return data;
}

/** WHMCS answers this when the API role does not tick the action. */
export const isPermissionError = (e: unknown) => e instanceof WhmcsError && /invalid permissions|not allowed/i.test(e.message);

/**
 * Every API action the website uses, with parameters that cannot change data
 * (unknown ids / empty input). Used by the admin dashboard to list actions the
 * WHMCS API role still has to allow.
 */
const PROBES: [string, Record<string, Param>][] = [
  ["GetProducts", { pid: 0 }],
  ["GetCurrencies", {}],
  ["GetTLDPricing", { currencyid: 1 }],
  ["GetPaymentMethods", {}],
  ["ValidateLogin", { email: "probe@invalid.invalid", password2: "x" }],
  ["GetClients", { search: "probe@invalid.invalid", limitnum: 1 }],
  ["GetClientsDetails", { clientid: 0 }],
  ["UpdateClient", { clientid: 0 }],
  ["ResetPassword", { id: 0 }],
  ["AddOrder", { clientid: 0 }],
  ["GetInvoices", { userid: 0, limitnum: 1 }],
  ["GetInvoice", { invoiceid: 0 }],
  ["UpdateInvoice", { invoiceid: 0 }],
  ["AddInvoicePayment", { invoiceid: 0 }],
  ["GetClientsProducts", { clientid: 0, limitnum: 1 }],
  ["UpdateClientProduct", { serviceid: 0 }],
  ["GetClientsDomains", { clientid: 0, limitnum: 1 }],
  ["GetTickets", { clientid: 0, limitnum: 1 }],
  ["GetTicket", { ticketid: 0 }],
  ["OpenTicket", { clientid: 0 }],
  ["AddTicketReply", { ticketid: 0 }],
  ["SendEmail", { messagename: "Client Signup Email", id: 0 }],
  ["GetSupportDepartments", {}],
  ["UpdateTicket", { ticketid: 0 }],
  ["GetUsers", { limitnum: 1 }],
  ["UpdateUser", { user_id: 0 }],
  ["CreateClientInvite", { client_id: 0 }],
  ["DeleteUserClient", { user_id: 0, client_id: 0 }],
  ["DomainWhois", { domain: "" }],
  ["DomainGetNameservers", { domainid: 0 }],
  ["DomainUpdateNameservers", { domainid: 0, ns1: "ns1.invalid", ns2: "ns2.invalid" }],
  ["DomainGetLockingStatus", { domainid: 0 }],
  ["DomainUpdateLockingStatus", { domainid: 0, lockstatus: 1 }],
  ["DomainGetWhoisInfo", { domainid: 0 }],
  ["DomainUpdateWhoisInfo", { domainid: 0, xml: "" }],
  ["DomainRequestEPP", { domainid: 0 }],
  ["DomainToggleIdProtect", { domainid: 0, idprotect: 1 }],
  ["UpdateClientDomain", { domainid: 0 }],
];

/** Returns the API actions the role does not allow yet (AddClient is not probed: it is used at sign-up). */
let permCache: { at: number; missing: string[] } | null = null;

export async function missingWhmcsPermissions(): Promise<string[]> {
  if (!whmcsConfigured()) return [];
  // 21 API calls: reuse the answer for 10 minutes
  if (permCache && Date.now() - permCache.at < 10 * 60_000) return permCache.missing;
  const results = await Promise.all(
    PROBES.map(async ([action, params]) => {
      try {
        await whmcs(action, params);
        return null;
      } catch (e) {
        return isPermissionError(e) ? action : null;
      }
    }),
  );
  const missing = results.filter((a): a is string => Boolean(a));
  permCache = { at: Date.now(), missing };
  return missing;
}
