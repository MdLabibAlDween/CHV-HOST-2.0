import "server-only";
import type { EmailAccount, HostingAccess } from "./backend/types";

export type { EmailAccount };

/**
 * cPanel UAPI client for shared hosting. Calls go from the website server to the
 * customer's cPanel server with that service's own API token (stored in the
 * WHMCS product custom field "cpanel_api_token"). Tokens and passwords never
 * reach the browser.
 */

export class CpanelError extends Error {
  /** message safe to show to the customer */
  constructor(public userMessage: string, detail?: string) {
    super(detail ?? userMessage);
    this.name = "CpanelError";
  }
}

/** cPanel app entry points used by the WHMCS-style quick shortcuts. */
export const CPANEL_APPS = {
  email_accounts: "frontend/jupiter/email_accounts/index.html",
  email_forwarders: "frontend/jupiter/mail/fwds.html",
  email_autoresponders: "frontend/jupiter/mail/autores.html",
  file_manager: "frontend/jupiter/filemanager/index.html",
  backup: "frontend/jupiter/backup/index.html",
  domains: "frontend/jupiter/domains/index.html",
  cron: "frontend/jupiter/cron/index.html",
  mysql: "frontend/jupiter/sql/index.html",
  phpmyadmin: "frontend/jupiter/sql/PhpMyAdmin.html",
  awstats: "frontend/jupiter/stats/awstats_landing.html",
  password: "frontend/jupiter/passwd/index.html",
} as const;

export type CpanelApp = keyof typeof CPANEL_APPS;

export interface WebmailSession {
  host: string;
  /** e.g. /cpsess123456 */
  token: string;
  session: string;
}

/** Accept only a plain hostname / IPv4 from WHMCS before putting it in a URL. */
export function safeHost(raw: string): string {
  const host = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0];
  if (!/^[a-z0-9.-]+$/.test(host) || host.startsWith(".") || host.endsWith(".")) {
    throw new CpanelError("The hosting server address is not valid. Please open a ticket.");
  }
  return host;
}

export const cpanelHost = (access: HostingAccess) => safeHost(access.serverHostname);

function friendly(raw: string): string {
  if (/already exists|already in use/i.test(raw)) return "That email address already exists. Choose another mailbox name.";
  if (/do not have an email account named|does not exist|no such/i.test(raw)) return "That email account no longer exists. Refresh the page and try again.";
  if (/quota/i.test(raw)) return "That mailbox quota is not valid. Enter a number of MB, or 0 for unlimited.";
  if (/reuse the old password|same as the old password/i.test(raw)) return "Choose a password you have not used for this hosting account before.";
  if (/old password|current password|incorrect password/i.test(raw)) return "The current cPanel password on file was not accepted. Please open a ticket.";
  if (/password/i.test(raw)) return "That password is not valid. Use at least 8 characters with letters and numbers.";
  if (/not permitted|access denied|permission|privilege/i.test(raw)) return "Your hosting account does not allow that change. Please open a ticket.";
  if (/domain/i.test(raw)) return "That domain is not set up for email on this hosting account.";
  return "Your hosting server could not complete that request. Please check the details and try again.";
}

async function uapi<T>(
  access: HostingAccess,
  module: string,
  func: string,
  params: Record<string, string | number> = {},
  method: "GET" | "POST" = "GET",
): Promise<T> {
  if (!access.apiToken) {
    throw new CpanelError("Email management is not enabled for this service yet. Please open a ticket and we will turn it on.");
  }
  const query = new URLSearchParams({ "api.version": "1" });
  for (const [k, v] of Object.entries(params)) query.set(k, String(v));
  const body = method === "POST" ? query.toString() : "";
  const url = `https://${cpanelHost(access)}:2083/execute/${module}/${func}` + (method === "GET" ? `?${query}` : "");

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        Authorization: `cpanel ${access.username}:${access.apiToken}`,
        ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      body: method === "POST" ? body : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    throw new CpanelError("We could not reach your hosting server just now. Please try again in a minute.", (e as Error).message);
  }

  const text = await res.text();
  let data: { status?: number; data?: T; errors?: string[] | null; messages?: string[] | null };
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    throw new CpanelError("Your hosting server did not answer correctly. Please try again.", `HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  if (!res.ok) {
    throw new CpanelError("Your hosting server did not accept the request. Please try again.", `HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  if (data.status !== 1) {
    const raw = Array.isArray(data.errors) ? data.errors.filter(Boolean).join(" ") : "";
    throw new CpanelError(friendly(raw), raw || "cPanel returned status 0");
  }
  return data.data as T;
}

export async function mailDomains(access: HostingAccess): Promise<string[]> {
  const rows = await uapi<{ domain?: string }[]>(access, "Email", "list_mail_domains");
  return rows
    .map((r) => String(r.domain ?? "").trim().toLowerCase())
    .filter(Boolean)
    .sort();
}

export async function listEmailAccounts(access: HostingAccess): Promise<EmailAccount[]> {
  const rows = await uapi<{ email?: string; diskquota?: string | number; diskused?: string | number }[]>(
    access,
    "Email",
    "list_pops_with_disk",
  );
  return rows
    .map((r) => {
      const email = String(r.email ?? "").trim().toLowerCase();
      const [login, domain = ""] = email.split("@");
      const quota = Number(r.diskquota);
      const used = Number(r.diskused);
      return {
        email,
        login,
        domain,
        quota: Number.isFinite(quota) ? Math.max(0, quota) : 0,
        used: Number.isFinite(used) ? Math.max(0, used) : 0,
      };
    })
    .filter((a) => a.email && a.login)
    .sort((a, b) => a.email.localeCompare(b.email));
}

export async function createEmailAccount(
  access: HostingAccess,
  input: { login: string; domain: string; password: string; quota: number },
): Promise<void> {
  const domains = await mailDomains(access);
  if (!domains.includes(input.domain.toLowerCase())) {
    throw new CpanelError("Choose an email domain that is set up on this hosting account.");
  }
  await uapi(
    access,
    "Email",
    "add_pop",
    { email: input.login, domain: input.domain, password: input.password, quota: input.quota },
    "POST",
  );
}

export async function deleteEmailAccount(access: HostingAccess, email: string): Promise<void> {
  await uapi(access, "Email", "delete_pop", { email }, "POST");
}

export async function setEmailPassword(access: HostingAccess, email: string, password: string): Promise<void> {
  await uapi(access, "Email", "passwd_pop", { email, password }, "POST");
}

/** Changes the main cPanel account password (also used for FTP and mail clients). */
export async function changeCpanelPassword(access: HostingAccess, oldPassword: string, newPassword: string): Promise<void> {
  await uapi(
    access,
    "Users",
    "change_password",
    { oldpass: oldPassword, newpass: newPassword, enabledigest: 1, enablemysql: 1 },
    "POST",
  );
}

export async function setEmailQuota(access: HostingAccess, email: string, quota: number): Promise<void> {
  const [login, domain] = email.split("@");
  if (!login || !domain) throw new CpanelError("That email address is not valid.");
  // edit_pop_quota takes the mailbox name and domain separately (a full address makes
  // cPanel append the domain a second time).
  await uapi(access, "Email", "edit_pop_quota", { email: login, domain, quota }, "POST");
}

/** Creates a temporary Webmail session; the route handler posts it to port 2096. */
export async function createWebmailSession(access: HostingAccess, email?: string): Promise<WebmailSession> {
  let data: { session?: string; token?: string; hostname?: string | null };
  if (email) {
    const [login, domain] = email.split("@");
    if (!login || !domain) throw new CpanelError("That email address is not valid.");
    data = await uapi(access, "Session", "create_webmail_session_for_mail_user", { domain, login });
  } else {
    data = await uapi(access, "Session", "create_webmail_session_for_self");
  }
  const token = String(data.token ?? "");
  if (!data.session || !/^\/cpsess\d+$/.test(token)) {
    throw new CpanelError("Webmail could not be opened just now. Please try again.");
  }
  return { host: safeHost(data.hostname || access.serverHostname), token, session: data.session };
}
