"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { backend, BackendError, type Invoice } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { allow } from "@/lib/rate-limit";
import { logError } from "@/lib/error-log";
import { epsConfigured } from "@/lib/eps";
import { zinipayConfigured } from "@/lib/zinipay";

export type PortalState = { error?: string; ok?: string } | null;

export type GatewayUpdateResult = { ok: true; invoice: Invoice } | { ok: false; error: string };

const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Message for the customer; the technical reason goes to the admin error log. */
function friendly(e: unknown, where: string): string {
  if (e instanceof BackendError) {
    if (e.message !== e.userMessage) void logError(where, e.userMessage, e.message);
    return e.userMessage;
  }
  const shown = "Something went wrong on our side. Please try again in a minute.";
  void logError(where, shown, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
  return shown;
}

function cleanForm(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") out[k] = v.trim();
  return out;
}

/* ---------- quotes ---------- */

export async function acceptQuoteAction(_prev: PortalState, form: FormData): Promise<PortalState> {
  const c = await requireCustomer("/account/quotes");
  const quoteId = Number(field(form, "quote"));
  if (!Number.isInteger(quoteId) || quoteId <= 0) return { error: "Quote not found." };
  try {
    await backend().acceptQuote(c.clientId, quoteId);
  } catch (e) {
    return { error: friendly(e, "acceptQuote") };
  }
  revalidatePath("/account/quotes");
  revalidatePath("/account/invoices");
  return { ok: "Quote accepted. We created an invoice for it — open Invoices to pay it." };
}

/* ---------- contacts ---------- */

const contactSchema = z.object({
  firstname: z.string().min(1, "Enter a first name.").max(60),
  lastname: z.string().min(1, "Enter a last name.").max(60),
  companyname: z.string().max(100),
  email: z.string().email("Enter a valid email address.").max(150),
  address1: z.string().min(3, "Enter an address.").max(150),
  address2: z.string().max(150),
  city: z.string().min(2, "Enter a city.").max(60),
  state: z.string().min(2, "Enter a state / division.").max(60),
  postcode: z.string().min(2, "Enter a postcode.").max(12),
  country: z
    .string()
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z]{2}$/.test(v), "Use a two-letter country code such as BD."),
  phonenumber: z.string().max(30),
});

function parseContact(form: FormData) {
  const raw = cleanForm(form);
  return contactSchema.safeParse({
    firstname: raw.firstname ?? "",
    lastname: raw.lastname ?? "",
    companyname: raw.companyname ?? "",
    email: raw.email ?? "",
    address1: raw.address1 ?? "",
    address2: raw.address2 ?? "",
    city: raw.city ?? "",
    state: raw.state ?? "",
    postcode: raw.postcode ?? "",
    country: raw.country ?? "",
    phonenumber: raw.phonenumber ?? "",
  });
}

export async function addContactAction(_prev: PortalState, form: FormData): Promise<PortalState> {
  const c = await requireCustomer("/account/contacts");
  const parsed = parseContact(form);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  try {
    await backend().addContact(c.clientId, parsed.data);
  } catch (e) {
    return { error: friendly(e, "addContact") };
  }
  revalidatePath("/account/contacts");
  return { ok: "Contact added." };
}

export async function updateContactAction(_prev: PortalState, form: FormData): Promise<PortalState> {
  const c = await requireCustomer("/account/contacts");
  const contactId = Number(field(form, "contact"));
  if (!Number.isInteger(contactId) || contactId <= 0) return { error: "Contact not found." };
  const parsed = parseContact(form);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  try {
    await backend().updateContact(c.clientId, contactId, parsed.data);
  } catch (e) {
    return { error: friendly(e, "updateContact") };
  }
  revalidatePath("/account/contacts");
  return { ok: "Contact updated." };
}

export async function deleteContactAction(_prev: PortalState, form: FormData): Promise<PortalState> {
  const c = await requireCustomer("/account/contacts");
  const contactId = Number(field(form, "contact"));
  if (!Number.isInteger(contactId) || contactId <= 0) return { error: "Contact not found." };
  try {
    await backend().deleteContact(c.clientId, contactId);
  } catch (e) {
    return { error: friendly(e, "deleteContact") };
  }
  revalidatePath("/account/contacts");
  return { ok: "Contact removed." };
}

/* ---------- invoice payment method ---------- */

/**
 * Changes the payment gateway on an unpaid invoice (e.g. ZiniPay <-> EPS) and
 * syncs WHMCS so the Gateway Fees addon recalculates the fee line and totals.
 * Returns the refreshed invoice so the invoice page can update live.
 */
export async function setInvoiceGatewayAction(invoiceId: number, gateway: string): Promise<GatewayUpdateResult> {
  const c = await requireCustomer("/account/invoices");
  if (!Number.isInteger(invoiceId) || invoiceId <= 0) return { ok: false, error: "Invoice not found." };
  if (gateway !== "zinipay" && gateway !== "eps") return { ok: false, error: "Choose a payment method." };
  if (gateway === "eps" && !(await epsConfigured())) return { ok: false, error: "EPS is not available right now. Please choose another payment method." };
  if (gateway === "zinipay" && backend().kind !== "demo" && !zinipayConfigured()) {
    return { ok: false, error: "ZiniPay is not available right now. Please choose another payment method." };
  }
  if (!allow(`gateway:${c.clientId}`, 30, 60_000)) return { ok: false, error: "Too many changes. Please wait a minute and try again." };
  try {
    const invoice = await backend().setInvoiceGateway(c.clientId, invoiceId, gateway);
    if (!invoice) return { ok: false, error: "Invoice not found." };
    revalidatePath(`/account/invoices/${invoiceId}`);
    revalidatePath("/account/invoices");
    return { ok: true, invoice };
  } catch (e) {
    return { ok: false, error: friendly(e, "setInvoiceGateway") };
  }
}

/* ---------- add funds ---------- */

export async function startTopUpAction(_prev: PortalState, form: FormData): Promise<PortalState> {
  const c = await requireCustomer("/account/add-funds");
  const amount = Number(field(form, "amount"));
  if (!Number.isFinite(amount) || amount < 20) return { error: "Enter an amount of at least 20." };
  if (amount > 200000) return { error: "For amounts above 200,000 please contact support." };
  const rounded = Math.round(amount * 100) / 100;
  if (!allow(`topup:${c.clientId}`, 5, 10 * 60_000)) return { error: "Too many attempts. Please wait a few minutes and try again." };
  let invoiceId: number;
  try {
    invoiceId = await backend().createTopUpInvoice(c.clientId, rounded);
  } catch (e) {
    return { error: friendly(e, "startTopUp") };
  }
  redirect(`/account/invoices/${invoiceId}?topup=1`);
}

/* ---------- service cancellation request ---------- */

export async function cancelRequestAction(_prev: PortalState, form: FormData): Promise<PortalState> {
  const c = await requireCustomer("/account/services");
  const serviceId = Number(field(form, "service"));
  if (!Number.isInteger(serviceId) || serviceId <= 0) return { error: "Service not found." };
  const type = field(form, "type") === "Immediate" ? "Immediate" : "End of Billing Period";
  const reason = field(form, "reason").slice(0, 500);
  try {
    await backend().cancelRequest(c.clientId, serviceId, type, reason);
  } catch (e) {
    return { error: friendly(e, "cancelRequest") };
  }
  return { ok: "Cancellation request submitted. Our team will confirm by email; nothing is removed until then." };
}
