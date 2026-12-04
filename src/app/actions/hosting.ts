"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { backend, BackendError, type HostingAccess } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { allow, clientIp } from "@/lib/rate-limit";
import { logError } from "@/lib/error-log";
import {
  CpanelError,
  changeCpanelPassword,
  createEmailAccount,
  deleteEmailAccount,
  setEmailPassword,
  setEmailQuota,
} from "@/lib/cpanel";

export type HostingActionState = { ok?: string; error?: string } | null;

const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const EMAIL_RE = /^[a-z0-9][a-z0-9._+-]*@[a-z0-9.-]+\.[a-z]{2,}$/i;
const LOGIN_RE = /^[a-z0-9][a-z0-9._+-]{0,63}$/i;

function friendly(e: unknown, where: string, serviceId: number): string {
  if (e instanceof CpanelError) {
    void logError(where, e.userMessage, `service ${serviceId}: ${e.message}`);
    return e.userMessage;
  }
  if (e instanceof BackendError) {
    if (e.message !== e.userMessage) void logError(where, e.userMessage, `service ${serviceId}: ${e.message}`);
    return e.userMessage;
  }
  const shown = "Something went wrong on our side. Please try again in a minute.";
  void logError(where, shown, `service ${serviceId}: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`);
  return shown;
}

/** Ownership and status are checked on every action; the browser only sends a service id. */
async function accessFor(clientId: number, serviceId: number): Promise<HostingAccess> {
  if (!Number.isInteger(serviceId) || serviceId <= 0) throw new BackendError("Unknown service.");
  const access = await backend().hostingAccess(clientId, serviceId);
  if (!access) throw new BackendError("This service does not have hosting controls.");
  if (access.status !== "Active") {
    throw new BackendError(`This service is ${access.status.toLowerCase()}, so email changes are not available.`);
  }
  return access;
}

function parseQuota(raw: string): number | null {
  if (!raw) return 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000) return null;
  return Math.floor(n);
}

export async function createEmailAccountAction(_prev: HostingActionState, form: FormData): Promise<HostingActionState> {
  const customer = await requireCustomer("/account/services");
  const serviceId = Number(form.get("serviceId"));
  if (!allow(`email:${customer.clientId}:${clientIp(await headers())}`, 30, 10 * 60_000)) {
    return { error: "Too many email changes. Please wait a few minutes." };
  }
  const login = field(form, "login").toLowerCase();
  const domain = field(form, "domain").toLowerCase();
  const password = String(form.get("password") ?? "");
  const quota = parseQuota(field(form, "quota"));
  if (!LOGIN_RE.test(login)) return { error: "Enter a mailbox name using letters, numbers, dots, hyphens or underscores." };
  if (!domain) return { error: "Choose an email domain." };
  if (password.length < 8 || password.length > 100 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    return { error: "Use at least 8 characters for the password, with letters and numbers." };
  }
  if (quota === null) return { error: "Enter a quota in MB, or 0 for unlimited." };
  try {
    const access = await accessFor(customer.clientId, serviceId);
    await createEmailAccount(access, { login, domain, password, quota });
    revalidatePath(`/account/services/${serviceId}`);
    return { ok: `Mailbox ${login}@${domain} created.` };
  } catch (e) {
    return { error: friendly(e, "create email account", serviceId) };
  }
}

export async function deleteEmailAccountAction(_prev: HostingActionState, form: FormData): Promise<HostingActionState> {
  const customer = await requireCustomer("/account/services");
  const serviceId = Number(form.get("serviceId"));
  const email = field(form, "email").toLowerCase();
  if (!allow(`email:${customer.clientId}:${clientIp(await headers())}`, 30, 10 * 60_000)) {
    return { error: "Too many email changes. Please wait a few minutes." };
  }
  if (!EMAIL_RE.test(email)) return { error: "Unknown email account." };
  try {
    const access = await accessFor(customer.clientId, serviceId);
    await deleteEmailAccount(access, email);
    revalidatePath(`/account/services/${serviceId}`);
    return { ok: `${email} deleted.` };
  } catch (e) {
    return { error: friendly(e, "delete email account", serviceId) };
  }
}

export async function setEmailPasswordAction(_prev: HostingActionState, form: FormData): Promise<HostingActionState> {
  const customer = await requireCustomer("/account/services");
  const serviceId = Number(form.get("serviceId"));
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!allow(`email:${customer.clientId}:${clientIp(await headers())}`, 30, 10 * 60_000)) {
    return { error: "Too many email changes. Please wait a few minutes." };
  }
  if (!EMAIL_RE.test(email)) return { error: "Unknown email account." };
  if (password.length < 8 || password.length > 100 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    return { error: "Use at least 8 characters for the password, with letters and numbers." };
  }
  try {
    const access = await accessFor(customer.clientId, serviceId);
    await setEmailPassword(access, email, password);
    return { ok: `Password changed for ${email}.` };
  } catch (e) {
    return { error: friendly(e, "change email password", serviceId) };
  }
}

export async function changeHostingPasswordAction(_prev: HostingActionState, form: FormData): Promise<HostingActionState> {
  const customer = await requireCustomer("/account/services");
  const serviceId = Number(form.get("serviceId"));
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (!allow(`hosting-password:${customer.clientId}:${clientIp(await headers())}`, 5, 10 * 60_000)) {
    return { error: "Too many password changes. Please wait a few minutes." };
  }
  if (password.length < 10 || password.length > 100 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    return { error: "Use at least 10 characters for the new password, with letters and numbers." };
  }
  if (password !== confirm) return { error: "The two passwords do not match." };

  let access: HostingAccess | null = null;
  try {
    access = await accessFor(customer.clientId, serviceId);
    if (!access.password) {
      return { error: "We do not have the current cPanel password on file. Please open a ticket and we will set it." };
    }
    await changeCpanelPassword(access, access.password, password);
  } catch (e) {
    return { error: friendly(e, "change hosting password", serviceId) };
  }

  try {
    await backend().updateServicePassword(customer.clientId, serviceId, password);
  } catch (e) {
    // The server password already changed; put the old one back so the cPanel
    // button on this page cannot end up using a password WHMCS no longer has.
    let reverted = false;
    try {
      await changeCpanelPassword(access, password, access.password!);
      reverted = true;
    } catch (revertError) {
      void logError(
        "change hosting password",
        "cPanel password changed but billing update failed and revert failed",
        `service ${serviceId}: ${(revertError as Error).message}`,
      );
    }
    if (reverted) {
      return { error: "The new password could not be saved. Your old password is still active. Please try again." };
    }
    void logError("change hosting password", "password changed but not saved in billing", `service ${serviceId}: ${(e as Error).message}`);
    return { error: "The password was changed on cPanel but could not be saved in billing. Please open a ticket so we can sync it." };
  }

  revalidatePath(`/account/services/${serviceId}`);
  return { ok: "cPanel password changed. Use the new password for cPanel, FTP and mail apps." };
}

export async function setEmailQuotaAction(_prev: HostingActionState, form: FormData): Promise<HostingActionState> {
  const customer = await requireCustomer("/account/services");
  const serviceId = Number(form.get("serviceId"));
  const email = field(form, "email").toLowerCase();
  const quota = parseQuota(field(form, "quota"));
  if (!allow(`email:${customer.clientId}:${clientIp(await headers())}`, 30, 10 * 60_000)) {
    return { error: "Too many email changes. Please wait a few minutes." };
  }
  if (!EMAIL_RE.test(email)) return { error: "Unknown email account." };
  if (quota === null) return { error: "Enter a quota in MB, or 0 for unlimited." };
  try {
    const access = await accessFor(customer.clientId, serviceId);
    await setEmailQuota(access, email, quota);
    revalidatePath(`/account/services/${serviceId}`);
    return { ok: `Quota updated for ${email}.` };
  } catch (e) {
    return { error: friendly(e, "change email quota", serviceId) };
  }
}
