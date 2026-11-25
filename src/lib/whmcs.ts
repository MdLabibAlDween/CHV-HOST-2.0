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
}

export async function whmcs<T = Record<string, unknown>>(
  action: string,
  params: Record<string, Param> = {},
  opts: WhmcsOptions = {},
): Promise<T & { result: string }> {
  if (!whmcsConfigured()) throw new WhmcsError("WHMCS API credentials are not configured", action);

  const body = new URLSearchParams({
    action,
    identifier: process.env.WHMCS_IDENTIFIER!,
    secret: process.env.WHMCS_SECRET!,
    responsetype: "json",
  });
  if (process.env.WHMCS_ACCESS_KEY) body.set("accesskey", process.env.WHMCS_ACCESS_KEY);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) body.set(k, String(v));
  }

  const init: RequestInit & { next?: { revalidate?: number; tags?: string[] } } = {
    method: "POST",
    body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    signal: AbortSignal.timeout(15_000),
  };
  if (opts.revalidate !== undefined) init.next = { revalidate: opts.revalidate, tags: opts.tags };
  else init.cache = "no-store";

  let res: Response;
  try {
    res = await fetch(`${WHMCS_URL}/includes/api.php`, init);
  } catch (e) {
    throw new WhmcsError(`Could not reach WHMCS: ${(e as Error).message}`, action);
  }
  if (!res.ok) throw new WhmcsError(`WHMCS returned HTTP ${res.status}`, action);

  const data = (await res.json()) as T & { result: string; message?: string };
  if (data.result !== "success") throw new WhmcsError(data.message ?? "WHMCS API error", action);
  return data;
}
