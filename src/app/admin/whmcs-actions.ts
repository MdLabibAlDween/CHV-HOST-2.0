"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { currentAdmin, requireAdmin } from "@/lib/admin-auth";
import { isUnknownOutcome } from "@/lib/whmcs";
import { endCustomerSession, startImpersonationSession } from "@/lib/session";
import {
  awhmcs,
  adminApiError,
  addDays,
  clearAdminCache,
  dhakaDate,
  dhakaNow,
  getClientDetails,
  list,
  num,
  phpSerializeB64,
  s,
  whoisXml,
  type WhoisType,
} from "@/lib/admin-whmcs";
import { CYCLES, type Cycle } from "@/lib/types";

type Param = string | number | boolean | undefined | null;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => str(f, k) || undefined;
const checked = (f: FormData, k: string) => {
  const v = f.get(k);
  return v === "on" || v === "1" || v === "true";
};
const intOf = (f: FormData, k: string, fallback = 0) => {
  const n = Number(str(f, k));
  return Number.isInteger(n) ? n : fallback;
};
const numberOrNaN = (v: string) => {
  if (v.trim() === "") return NaN;
  return Number(v);
};

function safeBack(raw: string, fallback: string) {
  const v = raw.trim();
  if (!v.startsWith("/admin")) return fallback;
  if (v.startsWith("/admin//") || v.includes("://") || v.includes("\\")) return fallback;
  return v;
}

function flashURL(path: string, key: "ok" | "err", message: string) {
  const [base, query = ""] = path.split("?");
  const p = new URLSearchParams(query);
  p.delete("ok");
  p.delete("err");
  p.set(key, message.slice(0, 700));
  return `${base}?${p.toString()}`;
}

/** Check admin, run the WHMCS work, then redirect back with ?ok= or ?err=. */
async function run(
  backRaw: string,
  fallback: string,
  fn: () => Promise<{ message: string; to?: string } | string | void>,
): Promise<void> {
  await requireAdmin();
  const from = safeBack(backRaw, fallback);
  let to = from;
  let key: "ok" | "err" = "ok";
  let msg = "Saved";
  try {
    const r = await fn();
    if (typeof r === "string") msg = r;
    else if (r) {
      msg = r.message;
      if (r.to) to = safeBack(r.to, fallback);
    }
    // WHMCS changed: drop cached reads so the redirected page shows fresh data
    clearAdminCache();
    revalidatePath("/admin", "layout");
  } catch (e) {
    key = "err";
    msg = adminApiError(e);
  }
  redirect(flashURL(to, key, msg));
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function req(v: string, label: string) {
  if (!v) throw new Error(`${label} is required.`);
  return v;
}

/* ------------------------------------------------------------------ */
/* Clients                                                             */
/* ------------------------------------------------------------------ */

export async function createClientAction(f: FormData) {
  return run(str(f, "back"), "/admin/clients", async () => {
    const required: [string, string][] = [
      ["firstname", "First name"],
      ["lastname", "Last name"],
      ["email", "Email"],
      ["address1", "Address line 1"],
      ["city", "City"],
      ["state", "State / Division"],
      ["postcode", "Postcode"],
      ["country", "Country code"],
      ["phonenumber", "Phone number"],
      ["password", "Password"],
    ];
    const missing = required.filter(([k]) => !str(f, k)).map(([, label]) => label);
    if (missing.length) throw new Error(`Please fill in: ${missing.join(", ")}.`);
    const email = str(f, "email");
    if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
    const password = String(f.get("password") ?? "");
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");
    const country = str(f, "country").toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) throw new Error("Country must be a two-letter code such as BD or US.");
    const currency = intOf(f, "currency");
    const params: Record<string, Param> = {
      firstname: str(f, "firstname"),
      lastname: str(f, "lastname"),
      companyname: opt(f, "companyname"),
      email,
      address1: str(f, "address1"),
      address2: opt(f, "address2"),
      city: str(f, "city"),
      state: str(f, "state"),
      postcode: str(f, "postcode"),
      country,
      phonenumber: str(f, "phonenumber"),
      password2: password,
      language: str(f, "language") || "english",
      currency: currency > 0 ? currency : undefined,
      notes: opt(f, "notes"),
      noemail: checked(f, "sendemail") ? undefined : 1,
    };
    const r = await awhmcs<{ clientid?: number | string }>("AddClient", params, { timeoutMs: 45_000 });
    const id = num(r.clientid);
    if (!id) throw new Error("WHMCS created the client but did not return its ID. Check the client list.");
    return { message: `Client #${id} created.`, to: `/admin/clients/${id}` };
  });
}

export async function updateClientAction(f: FormData) {
  const id = intOf(f, "clientid");
  return run(str(f, "back"), `/admin/clients/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid client ID.");
    const email = str(f, "email");
    if (email && !EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
    const params: Record<string, Param> = {
      clientid: id,
      firstname: opt(f, "firstname"),
      lastname: opt(f, "lastname"),
      companyname: str(f, "companyname"),
      email: opt(f, "email"),
      phonenumber: opt(f, "phonenumber"),
      address1: opt(f, "address1"),
      address2: str(f, "address2"),
      city: opt(f, "city"),
      state: opt(f, "state"),
      postcode: opt(f, "postcode"),
      country: opt(f, "country")?.toUpperCase(),
      tax_id: str(f, "tax_id"),
      currency: intOf(f, "currency") > 0 ? intOf(f, "currency") : undefined,
      groupid: f.has("groupid") ? intOf(f, "groupid") : undefined,
      status: opt(f, "status"),
      language: opt(f, "language"),
      paymentmethod: opt(f, "paymentmethod"),
      notes: str(f, "notes"),
    };
    await awhmcs("UpdateClient", params, { timeoutMs: 45_000 });
    return "Client updated.";
  });
}

export async function addCreditAction(f: FormData) {
  const id = intOf(f, "clientid");
  return run(str(f, "back"), `/admin/clients/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid client ID.");
    const amount = numberOrNaN(str(f, "amount"));
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount greater than zero.");
    const description = req(str(f, "description"), "Description");
    const type = str(f, "type") === "remove" ? "remove" : "add";
    const r = await awhmcs<{ newbalance?: number | string }>("AddCredit", {
      clientid: id,
      description,
      amount,
      type,
      date: dhakaDate(),
    });
    return `Credit ${type === "remove" ? "removed" : "added"}. New credit balance: ${s(r.newbalance) || "updated"}.`;
  });
}

export async function addClientNoteAction(f: FormData) {
  const id = intOf(f, "clientid");
  return run(str(f, "back"), `/admin/clients/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid client ID.");
    const notes = req(str(f, "notes"), "Note");
    await awhmcs("AddClientNote", { userid: id, notes, sticky: checked(f, "sticky") ? 1 : undefined });
    return "Note added to the client.";
  });
}

export async function resetClientPasswordAction(f: FormData) {
  const id = intOf(f, "clientid");
  return run(str(f, "back"), `/admin/clients/${id}`, async () => {
    const email = req(str(f, "email"), "Client email");
    await awhmcs("ResetPassword", { email }, { timeoutMs: 45_000 });
    return `Password reset email sent to ${email}.`;
  });
}

export async function closeClientAction(f: FormData) {
  const id = intOf(f, "clientid");
  return run(str(f, "back"), `/admin/clients/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid client ID.");
    await awhmcs("CloseClient", { clientid: id });
    return `Client #${id} closed.`;
  });
}

export async function deleteClientAction(f: FormData) {
  const id = intOf(f, "clientid");
  return run(str(f, "back"), `/admin/clients/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid client ID.");
    await awhmcs("DeleteClient", {
      clientid: id,
      deleteusers: checked(f, "deleteusers") ? 1 : undefined,
      deletetransactions: checked(f, "deletetransactions") ? 1 : undefined,
    });
    return { message: `Client #${id} deleted.`, to: "/admin/clients" };
  });
}

/** Admin "Log in as client": opens the customer portal as this client (same idea as WHMCS's login-as-client). */
export async function impersonateClientAction(f: FormData): Promise<void> {
  await requireAdmin();
  const id = intOf(f, "clientid");
  const back = safeBack(str(f, "back"), id > 0 ? `/admin/clients/${id}` : "/admin/clients");
  if (id <= 0) redirect(flashURL(back, "err", "Invalid client ID."));
  let error = "";
  try {
    const c = await getClientDetails(id);
    const name = c.fullname || `${c.firstname} ${c.lastname}`.trim() || c.email;
    await startImpersonationSession({ clientId: c.id, email: c.email, name });
  } catch (e) {
    error = adminApiError(e);
  }
  if (error) redirect(flashURL(back, "err", `Could not log in as the client: ${error}`));
  redirect("/account");
}

/** Ends an admin "Log in as client" session and goes back to the client's admin page. */
export async function exitImpersonationAction(f: FormData): Promise<void> {
  const clientId = intOf(f, "clientid");
  await endCustomerSession();
  const admin = await currentAdmin();
  if (admin) redirect(clientId > 0 ? `/admin/clients/${clientId}` : "/admin");
  redirect("/");
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export async function addOrderAction(f: FormData) {
  return run(str(f, "back"), "/admin/orders/new", async () => {
    const clientId = intOf(f, "clientid");
    if (clientId <= 0) throw new Error("Enter a valid client ID.");
    const paymentMethod = req(str(f, "paymentmethod"), "Payment method");

    const products: { pid: number; cycle: string; domain?: string; hostname?: string; rootpw?: string }[] = [];
    const pCount = Math.max(0, Math.min(20, intOf(f, "p_count")));
    for (let i = 0; i < pCount; i++) {
      const pid = intOf(f, `p_pid_${i}`);
      if (pid <= 0) continue;
      const cycle = str(f, `p_cycle_${i}`) || "monthly";
      products.push({
        pid,
        cycle,
        domain: opt(f, `p_domain_${i}`),
        hostname: opt(f, `p_hostname_${i}`),
        rootpw: opt(f, `p_rootpw_${i}`),
      });
    }
    const domains: { domain: string; type: "register" | "transfer"; years: number; epp?: string }[] = [];
    const dCount = Math.max(0, Math.min(20, intOf(f, "d_count")));
    for (let i = 0; i < dCount; i++) {
      const domain = str(f, `d_domain_${i}`).toLowerCase();
      if (!domain) continue;
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) throw new Error(`"${domain}" does not look like a domain name.`);
      const type = str(f, `d_type_${i}`) === "transfer" ? "transfer" : "register";
      const years = Math.max(1, Math.min(10, intOf(f, `d_years_${i}`, 1)));
      domains.push({ domain, type, years, epp: opt(f, `d_epp_${i}`) });
    }
    if (!products.length && !domains.length) throw new Error("Add at least one product or domain.");

    const noEmails = checked(f, "noemails");
    const params: Record<string, Param> = {
      clientid: clientId,
      paymentmethod: paymentMethod,
      promocode: opt(f, "promocode"),
      noemail: noEmails ? 1 : undefined,
      noinvoiceemail: noEmails ? 1 : undefined,
    };
    products.forEach((p, i) => {
      params[`pid[${i}]`] = p.pid;
      params[`billingcycle[${i}]`] = p.cycle;
      if (p.domain) params[`domain[${i}]`] = p.domain;
      if (p.hostname) params[`hostname[${i}]`] = p.hostname;
      if (p.rootpw) params[`rootpw[${i}]`] = p.rootpw;
    });
    const offset = products.length;
    domains.forEach((d, j) => {
      const i = offset + j;
      params[`domain[${i}]`] = d.domain;
      params[`domaintype[${i}]`] = d.type;
      params[`regperiod[${i}]`] = d.years;
      if (d.epp) params[`eppcode[${i}]`] = d.epp;
    });

    // If WHMCS is slow and the call times out, the order may still have been created.
    const latestOrder = async () => {
      const r = await awhmcs<{ orders?: unknown }>("GetOrders", { userid: clientId, limitnum: 1 }).catch(() => null);
      return r ? num(list<Record<string, unknown>>(r.orders, "order")[0]?.id) : 0;
    };
    const before = await latestOrder();
    try {
      const r = await awhmcs<{ orderid?: number | string; invoiceid?: number | string }>("AddOrder", params, { timeoutMs: 50_000 });
      const orderId = num(r.orderid);
      const invoiceId = num(r.invoiceid);
      return {
        message: `Order #${orderId} created${invoiceId ? ` with invoice #${invoiceId}` : ""}.`,
        to: `/admin/orders/${orderId}`,
      };
    } catch (e) {
      if (isUnknownOutcome(e)) {
        for (let i = 0; i < 4; i++) {
          const latest = await latestOrder();
          if (latest > before) {
            return { message: `Order #${latest} was created (WHMCS answered slowly).`, to: `/admin/orders/${latest}` };
          }
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
      throw e;
    }
  });
}

export async function acceptOrderAction(f: FormData) {
  const id = intOf(f, "orderid");
  return run(str(f, "back"), `/admin/orders/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid order ID.");
    const params: Record<string, Param> = {
      orderid: id,
      sendemail: checked(f, "sendemail") ? 1 : 0,
      autosetup: checked(f, "autosetup") ? 1 : 0,
      sendregistrar: checked(f, "sendregistrar") ? 1 : 0,
      serverid: intOf(f, "serverid") > 0 ? intOf(f, "serverid") : undefined,
      serviceusername: opt(f, "serviceusername"),
      servicepassword: opt(f, "servicepassword"),
    };
    await awhmcs("AcceptOrder", params, { timeoutMs: 50_000 });
    return `Order #${id} accepted.`;
  });
}

export async function cancelOrderAction(f: FormData) {
  const id = intOf(f, "orderid");
  return run(str(f, "back"), `/admin/orders/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid order ID.");
    await awhmcs("CancelOrder", {
      orderid: id,
      cancelsub: checked(f, "cancelsub") ? 1 : 0,
      noemail: checked(f, "noemail") ? 1 : undefined,
    });
    return `Order #${id} cancelled.`;
  });
}

export async function fraudOrderAction(f: FormData) {
  const id = intOf(f, "orderid");
  return run(str(f, "back"), `/admin/orders/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid order ID.");
    await awhmcs("FraudOrder", { orderid: id, cancelsub: checked(f, "cancelsub") ? 1 : 0 });
    return `Order #${id} marked as fraud.`;
  });
}

export async function pendingOrderAction(f: FormData) {
  const id = intOf(f, "orderid");
  return run(str(f, "back"), `/admin/orders/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid order ID.");
    await awhmcs("PendingOrder", { orderid: id });
    return `Order #${id} set back to Pending.`;
  });
}

export async function deleteOrderAction(f: FormData) {
  const id = intOf(f, "orderid");
  return run(str(f, "back"), `/admin/orders/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid order ID.");
    await awhmcs("DeleteOrder", { orderid: id });
    return { message: `Order #${id} deleted.`, to: "/admin/orders" };
  });
}

/* ------------------------------------------------------------------ */
/* Invoices                                                            */
/* ------------------------------------------------------------------ */

export async function createInvoiceAction(f: FormData) {
  return run(str(f, "back"), "/admin/invoices/new", async () => {
    const userId = intOf(f, "userid");
    if (userId <= 0) throw new Error("Enter a valid client ID.");
    const draft = checked(f, "draft");
    const date = str(f, "date") || dhakaDate();
    if (!DATE_RE.test(date)) throw new Error("Date must be YYYY-MM-DD.");
    const duedate = str(f, "duedate") || addDays(date, 7);
    if (!DATE_RE.test(duedate)) throw new Error("Due date must be YYYY-MM-DD.");

    const params: Record<string, Param> = {
      userid: userId,
      draft: draft ? 1 : undefined,
      status: draft ? undefined : "Unpaid",
      sendinvoice: !draft && checked(f, "sendinvoice") ? 1 : undefined,
      paymentmethod: opt(f, "paymentmethod"),
      date,
      duedate,
      notes: str(f, "notes") || undefined,
      autoapplycredit: checked(f, "autoapplycredit") ? 1 : 0,
    };

    const count = Math.max(0, Math.min(50, intOf(f, "item_count")));
    let n = 0;
    for (let i = 0; i < count; i++) {
      const desc = str(f, `item_desc_${i}`);
      const amountRaw = str(f, `item_amount_${i}`);
      if (!desc && !amountRaw) continue;
      if (!desc) throw new Error(`Line item ${i + 1} needs a description.`);
      const amount = numberOrNaN(amountRaw);
      if (!Number.isFinite(amount)) throw new Error(`Line item ${i + 1} needs a numeric amount.`);
      n++;
      params[`itemdescription${n}`] = desc;
      params[`itemamount${n}`] = amount;
      params[`itemtaxed${n}`] = checked(f, `item_taxed_${i}`) ? 1 : 0;
    }
    if (n === 0) throw new Error("Add at least one invoice line item.");

    const r = await awhmcs<{ invoiceid?: number | string }>("CreateInvoice", params, { timeoutMs: 45_000 });
    const id = num(r.invoiceid);
    if (!id) throw new Error("WHMCS created the invoice but did not return its ID.");
    return { message: `Invoice #${id} created.`, to: `/admin/invoices/${id}` };
  });
}

export async function updateInvoiceAction(f: FormData) {
  const id = intOf(f, "invoiceid");
  return run(str(f, "back"), `/admin/invoices/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid invoice ID.");
    const params: Record<string, Param> = {
      invoiceid: id,
      status: opt(f, "status"),
      paymentmethod: opt(f, "paymentmethod"),
      date: DATE_RE.test(str(f, "date")) ? str(f, "date") : undefined,
      duedate: DATE_RE.test(str(f, "duedate")) ? str(f, "duedate") : undefined,
      notes: str(f, "notes"),
    };

    const exCount = Math.max(0, Math.min(100, intOf(f, "ex_count")));
    let del = 0;
    let newN = 0;
    for (let i = 0; i < exCount; i++) {
      const itemId = intOf(f, `ex_id_${i}`);
      if (itemId <= 0) continue;
      if (checked(f, `ex_del_${i}`)) {
        params[`deletelineids[${del++}]`] = itemId;
        continue;
      }
      const desc = str(f, `ex_desc_${i}`);
      if (!desc) throw new Error("Every line item needs a description.");
      const amount = numberOrNaN(str(f, `ex_amount_${i}`));
      if (!Number.isFinite(amount)) throw new Error("Every line item needs a numeric amount.");
      params[`itemdescription[${itemId}]`] = desc;
      params[`itemamount[${itemId}]`] = amount;
      params[`itemtaxed[${itemId}]`] = checked(f, `ex_taxed_${i}`) ? 1 : 0;
    }
    const newCount = Math.max(0, Math.min(50, intOf(f, "new_count")));
    for (let i = 0; i < newCount; i++) {
      const desc = str(f, `new_desc_${i}`);
      const amountRaw = str(f, `new_amount_${i}`);
      if (!desc && !amountRaw) continue;
      if (!desc) throw new Error("A new line item needs a description.");
      const amount = numberOrNaN(amountRaw);
      if (!Number.isFinite(amount)) throw new Error("A new line item needs a numeric amount.");
      params[`newitemdescription[${newN}]`] = desc;
      params[`newitemamount[${newN}]`] = amount;
      params[`newitemtaxed[${newN}]`] = checked(f, `new_taxed_${i}`) ? 1 : 0;
      newN++;
    }
    await awhmcs("UpdateInvoice", params, { timeoutMs: 45_000 });
    return `Invoice #${id} updated.`;
  });
}

export async function addInvoicePaymentAction(f: FormData) {
  const id = intOf(f, "invoiceid");
  return run(str(f, "back"), `/admin/invoices/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid invoice ID.");
    const gateway = req(str(f, "gateway"), "Payment gateway");
    const amountRaw = str(f, "amount");
    const amount = amountRaw === "" ? undefined : Number(amountRaw);
    if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) throw new Error("Enter a payment amount greater than zero.");
    const date = str(f, "date") || dhakaNow();
    if (!DATE_TIME_RE.test(date)) throw new Error("Payment date must look like YYYY-MM-DD HH:MM:SS.");
    const feesRaw = str(f, "fees");
    const fees = feesRaw === "" ? undefined : Number(feesRaw);
    if (fees !== undefined && !Number.isFinite(fees)) throw new Error("Fees must be a number.");
    const transid = str(f, "transid") || `ADMIN-${id}-${Date.now()}`;
    await awhmcs(
      "AddInvoicePayment",
      {
        invoiceid: id,
        transid,
        gateway,
        date,
        amount,
        fees,
        noemail: checked(f, "sendemail") ? undefined : 1,
      },
      { timeoutMs: 90_000 },
    );
    return `Payment recorded on invoice #${id} (transaction ${transid}).`;
  });
}

export async function applyCreditAction(f: FormData) {
  const id = intOf(f, "invoiceid");
  return run(str(f, "back"), `/admin/invoices/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid invoice ID.");
    const amount = numberOrNaN(str(f, "amount"));
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount greater than zero.");
    const r = await awhmcs<{ invoicepaid?: string | boolean; amount?: number | string }>("ApplyCredit", {
      invoiceid: id,
      amount,
      noemail: checked(f, "noemail") ? 1 : undefined,
    });
    const paid = r.invoicepaid === true || r.invoicepaid === "true" || r.invoicepaid === "1";
    return `Credit applied to invoice #${id}${paid ? " â€” the invoice is now paid" : ""}.`;
  });
}

export async function publishInvoiceAction(f: FormData) {
  const id = intOf(f, "invoiceid");
  return run(str(f, "back"), `/admin/invoices/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid invoice ID.");
    await awhmcs("UpdateInvoice", { invoiceid: id, publishandsendemail: 1 }, { timeoutMs: 45_000 });
    return `Invoice #${id} published and emailed.`;
  });
}

/* ------------------------------------------------------------------ */
/* Services                                                            */
/* ------------------------------------------------------------------ */

export async function updateServiceAction(f: FormData) {
  const id = intOf(f, "serviceid");
  return run(str(f, "back"), `/admin/services/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid service ID.");
    const params: Record<string, Param> = { serviceid: id };
    if (f.has("domain")) params.domain = str(f, "domain");
    if (opt(f, "status")) params.status = opt(f, "status");
    if (opt(f, "billingcycle")) params.billingcycle = opt(f, "billingcycle");
    if (DATE_RE.test(str(f, "nextduedate"))) params.nextduedate = str(f, "nextduedate");
    if (DATE_RE.test(str(f, "terminationdate"))) params.terminationdate = str(f, "terminationdate");
    if (str(f, "recurringamount") !== "") {
      const v = Number(str(f, "recurringamount"));
      if (!Number.isFinite(v)) throw new Error("Recurring amount must be a number.");
      params.recurringamount = v;
    }
    if (str(f, "firstpaymentamount") !== "") {
      const v = Number(str(f, "firstpaymentamount"));
      if (!Number.isFinite(v)) throw new Error("First payment amount must be a number.");
      params.firstpaymentamount = v;
    }
    if (opt(f, "paymentmethod")) params.paymentmethod = opt(f, "paymentmethod");
    if (f.has("serviceusername") && str(f, "serviceusername")) params.serviceusername = str(f, "serviceusername");
    if (str(f, "servicepassword")) params.servicepassword = str(f, "servicepassword");
    params.notes = str(f, "notes");

    const cf: Record<string, string> = {};
    for (const [k, v] of f.entries()) {
      if (k.startsWith("cf_") && typeof v === "string") {
        const fid = Number(k.slice(3));
        if (Number.isInteger(fid) && fid > 0) cf[fid] = v;
      }
    }
    if (Object.keys(cf).length) params.customfields = phpSerializeB64(cf);

    await awhmcs("UpdateClientProduct", params, { timeoutMs: 45_000 });
    return `Service #${id} updated.`;
  });
}

export async function serviceModuleAction(f: FormData) {
  const id = intOf(f, "serviceid");
  return run(str(f, "back"), `/admin/services/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid service ID.");
    const op = str(f, "op");
    const opts = { timeoutMs: 50_000 };
    switch (op) {
      case "create":
        await awhmcs("ModuleCreate", { serviceid: id }, opts);
        return "ModuleCreate ran on the server.";
      case "suspend":
        await awhmcs("ModuleSuspend", { serviceid: id, suspendreason: str(f, "reason") || "Suspended by admin" }, opts);
        return "ModuleSuspend ran on the server.";
      case "unsuspend":
        await awhmcs("ModuleUnsuspend", { serviceid: id }, opts);
        return "ModuleUnsuspend ran on the server.";
      case "terminate":
        await awhmcs("ModuleTerminate", { serviceid: id }, opts);
        return "ModuleTerminate ran on the server.";
      case "changepackage":
        await awhmcs("ModuleChangePackage", { serviceid: id }, opts);
        return "ModuleChangePackage ran on the server.";
      case "changepw": {
        const pw = req(str(f, "password"), "New password");
        if (pw.length < 8) throw new Error("Password must be at least 8 characters.");
        await awhmcs("ModuleChangePw", { serviceid: id, servicepassword: pw }, opts);
        await awhmcs("UpdateClientProduct", { serviceid: id, servicepassword: pw }).catch(() => undefined);
        return "Password changed on the server and saved in WHMCS.";
      }
      case "custom": {
        const fn = req(str(f, "func_name"), "Custom function name");
        if (!/^[A-Za-z0-9_]+$/.test(fn)) throw new Error("Custom function name may only contain letters, numbers and underscores.");
        await awhmcs("ModuleCustom", { serviceid: id, func_name: fn }, opts);
        return `ModuleCustom ran "${fn}" on the server.`;
      }
      default:
        throw new Error("Unknown module action.");
    }
  });
}

export async function upgradeServiceAction(f: FormData) {
  const id = intOf(f, "serviceid");
  return run(str(f, "back"), `/admin/services/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid service ID.");
    const newProductId = intOf(f, "newproductid");
    if (newProductId <= 0) throw new Error("Choose the new product.");
    const cycle = str(f, "newproductbillingcycle");
    if (!(CYCLES as readonly string[]).includes(cycle)) throw new Error("Choose the new billing cycle.");
    const paymentMethod = req(str(f, "paymentmethod"), "Payment method");
    const calcOnly = checked(f, "calconly");
    const r = await awhmcs<Record<string, unknown>>(
      "UpgradeProduct",
      {
        serviceid: id,
        type: "product",
        newproductid: newProductId,
        newproductbillingcycle: cycle as Cycle,
        paymentmethod: paymentMethod,
        promocode: opt(f, "promocode"),
        calconly: calcOnly ? 1 : undefined,
      },
      { timeoutMs: 50_000 },
    );
    if (calcOnly) {
      const price = s(r.price);
      const days = r.daysuntilrenewal !== undefined ? `${s(r.daysuntilrenewal)} of ${s(r.totaldays)} days left in the cycle` : "";
      return `Upgrade quote${price ? `: ${price}` : ""}${days ? `, ${days}` : ""}. Nothing was charged.`;
    }
    if (r.orderid || r.invoiceid) {
      return `Upgrade order #${s(r.orderid) || "?"}${r.invoiceid ? ` created (invoice #${s(r.invoiceid)})` : " created"}.`;
    }
    return "Upgrade processed.";
  });
}

/* ------------------------------------------------------------------ */
/* Domains                                                             */
/* ------------------------------------------------------------------ */

export async function updateDomainAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    const params: Record<string, Param> = {
      domainid: id,
      status: opt(f, "status"),
      regperiod: intOf(f, "regperiod") > 0 ? intOf(f, "regperiod") : undefined,
      regdate: DATE_RE.test(str(f, "regdate")) ? str(f, "regdate") : undefined,
      nextduedate: DATE_RE.test(str(f, "nextduedate")) ? str(f, "nextduedate") : undefined,
      expirydate: DATE_RE.test(str(f, "expirydate")) ? str(f, "expirydate") : undefined,
      registrar: opt(f, "registrar"),
      paymentmethod: opt(f, "paymentmethod"),
      notes: str(f, "notes"),
      donotrenew: checked(f, "donotrenew") ? 1 : 0,
      dnsmanagement: checked(f, "dnsmanagement") ? 1 : 0,
      emailforwarding: checked(f, "emailforwarding") ? 1 : 0,
    };
    if (str(f, "recurringamount") !== "") {
      const v = Number(str(f, "recurringamount"));
      if (!Number.isFinite(v)) throw new Error("Recurring amount must be a number.");
      params.recurringamount = v;
    }
    if (str(f, "firstpaymentamount") !== "") {
      const v = Number(str(f, "firstpaymentamount"));
      if (!Number.isFinite(v)) throw new Error("First payment amount must be a number.");
      params.firstpaymentamount = v;
    }
    await awhmcs("UpdateClientDomain", params, { timeoutMs: 45_000 });
    return `Domain #${id} updated.`;
  });
}

export async function domainNameserversAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    const ns1 = req(str(f, "ns1"), "Nameserver 1");
    const ns2 = req(str(f, "ns2"), "Nameserver 2");
    await awhmcs(
      "DomainUpdateNameservers",
      { domainid: id, ns1, ns2, ns3: opt(f, "ns3"), ns4: opt(f, "ns4"), ns5: opt(f, "ns5") },
      { timeoutMs: 50_000 },
    );
    return "Nameservers updated at the registrar.";
  });
}

export async function domainLockAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    const locked = str(f, "locked") === "1";
    await awhmcs("DomainUpdateLockingStatus", { domainid: id, lockstatus: locked ? 1 : 0 }, { timeoutMs: 50_000 });
    return locked ? "Domain registrar lock turned ON." : "Domain registrar lock turned OFF.";
  });
}

export async function domainEppAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    const r = await awhmcs<{ eppcode?: unknown }>("DomainRequestEPP", { domainid: id }, { timeoutMs: 50_000 });
    const code = s(r.eppcode);
    if (code) {
      (await cookies()).set("chv_admin_epp", code.slice(0, 300), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/admin/domains",
        maxAge: 180,
      });
      return "EPP code retrieved. It is shown at the top of this page for 3 minutes.";
    }
    return "EPP code requested. The registrar emailed it to the client.";
  });
}

export async function domainIdProtectAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    const on = str(f, "enabled") === "1";
    await awhmcs("DomainToggleIdProtect", { domainid: id, idprotect: on ? 1 : 0 }, { timeoutMs: 50_000 });
    return `ID protection turned ${on ? "ON" : "OFF"}.`;
  });
}

export async function domainRenewAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    const years = Math.max(1, Math.min(10, intOf(f, "regperiod", 1)));
    await awhmcs("DomainRenew", { domainid: id, regperiod: years }, { timeoutMs: 50_000 });
    return `Renewal requested for ${years} year${years === 1 ? "" : "s"}.`;
  });
}

export async function domainRegisterAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    await awhmcs("DomainRegister", { domainid: id }, { timeoutMs: 50_000 });
    return "Registration request sent to the registrar.";
  });
}

export async function domainTransferAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    await awhmcs("DomainTransfer", { domainid: id, eppcode: opt(f, "eppcode") }, { timeoutMs: 50_000 });
    return "Transfer request sent to the registrar.";
  });
}

export async function domainReleaseAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    const newtag = req(str(f, "newtag"), "New registrar tag");
    await awhmcs("DomainRelease", { domainid: id, newtag }, { timeoutMs: 50_000 });
    return `Domain release requested to tag ${newtag}.`;
  });
}

const WHOIS_FIELDS: [string, string][] = [
  ["first_name", "First_Name"],
  ["last_name", "Last_Name"],
  ["company_name", "Company_Name"],
  ["email", "Email_Address"],
  ["address1", "Address_1"],
  ["address2", "Address_2"],
  ["city", "City"],
  ["state", "State"],
  ["postcode", "Postcode"],
  ["country", "Country"],
  ["phone", "Phone_Number"],
];
const WHOIS_TYPES: WhoisType[] = ["Registrant", "Admin", "Tech", "Billing"];

export async function domainWhoisAction(f: FormData) {
  const id = intOf(f, "domainid");
  return run(str(f, "back"), `/admin/domains/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid domain ID.");
    const type = str(f, "type") as WhoisType;
    if (!WHOIS_TYPES.includes(type)) throw new Error("Invalid WHOIS contact type.");
    const fields: Record<string, string> = {};
    for (const [formName, xmlName] of WHOIS_FIELDS) fields[xmlName] = str(f, `whois_${formName}`);
    await awhmcs("DomainUpdateWhoisInfo", { domainid: id, xml: whoisXml(type, fields) }, { timeoutMs: 50_000 });
    return `${type} WHOIS contact updated.`;
  });
}

/* ------------------------------------------------------------------ */
/* Tickets                                                             */
/* ------------------------------------------------------------------ */

export async function openTicketAction(f: FormData) {
  return run(str(f, "back"), "/admin/tickets/new", async () => {
    const deptId = intOf(f, "deptid");
    if (deptId <= 0) throw new Error("Choose a support department.");
    const subject = req(str(f, "subject"), "Subject");
    const message = req(str(f, "message"), "Message");
    const priority = ["Low", "Medium", "High"].includes(str(f, "priority")) ? str(f, "priority") : "Medium";
    const clientId = intOf(f, "clientid");
    const params: Record<string, Param> = {
      deptid: deptId,
      subject,
      message,
      priority,
      noemail: checked(f, "noemail") ? 1 : undefined,
      markdown: 1,
    };
    if (clientId > 0) {
      params.clientid = clientId;
    } else {
      const name = req(str(f, "name"), "Name (or enter a client ID)");
      const email = req(str(f, "email"), "Email (or enter a client ID)");
      if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
      params.name = name;
      params.email = email;
    }
    const r = await awhmcs<{ id?: number | string; tid?: string }>("OpenTicket", params, { timeoutMs: 50_000 });
    const id = num(r.id);
    if (!id) throw new Error("WHMCS opened the ticket but did not return its ID.");
    return { message: `Ticket #${s(r.tid) || id} opened.`, to: `/admin/tickets/${id}` };
  });
}

export async function replyTicketAction(f: FormData) {
  const id = intOf(f, "ticketid");
  return run(str(f, "back"), `/admin/tickets/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid ticket ID.");
    const message = req(str(f, "message"), "Reply message");
    const status = opt(f, "status");
    await awhmcs(
      "AddTicketReply",
      { ticketid: id, message, status, noemail: checked(f, "noemail") ? 1 : undefined, markdown: 1 },
      { timeoutMs: 50_000 },
    );
    return status ? `Reply sent and ticket status set to ${status}.` : "Reply sent.";
  });
}

export async function addTicketNoteAction(f: FormData) {
  const id = intOf(f, "ticketid");
  return run(str(f, "back"), `/admin/tickets/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid ticket ID.");
    const message = req(str(f, "message"), "Note");
    await awhmcs("AddTicketNote", { ticketid: id, message, markdown: 1 });
    return "Staff note added.";
  });
}

export async function updateTicketAction(f: FormData) {
  const id = intOf(f, "ticketid");
  return run(str(f, "back"), `/admin/tickets/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid ticket ID.");
    const params: Record<string, Param> = {
      ticketid: id,
      subject: opt(f, "subject"),
      status: opt(f, "status"),
      priority: opt(f, "priority"),
      deptid: intOf(f, "deptid") > 0 ? intOf(f, "deptid") : undefined,
    };
    await awhmcs("UpdateTicket", params);
    return "Ticket updated.";
  });
}

export async function deleteTicketAction(f: FormData) {
  const id = intOf(f, "ticketid");
  return run(str(f, "back"), `/admin/tickets/${id}`, async () => {
    if (id <= 0) throw new Error("Invalid ticket ID.");
    await awhmcs("DeleteTicket", { ticketid: id });
    return { message: `Ticket #${id} deleted.`, to: "/admin/tickets" };
  });
}

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

const SETUP_KEYS: Record<Cycle, string> = {
  monthly: "msetupfee",
  quarterly: "qsetupfee",
  semiannually: "ssetupfee",
  annually: "asetupfee",
  biennially: "bsetupfee",
  triennially: "tsetupfee",
};

export async function addProductAction(f: FormData) {
  return run(str(f, "back"), "/admin/products", async () => {
    const name = req(str(f, "name"), "Product name");
    const gid = intOf(f, "gid") || intOf(f, "gid_other");
    if (gid <= 0) throw new Error("Choose a product group (or enter its group ID).");
    const type = ["hostingaccount", "reselleraccount", "server", "other"].includes(str(f, "type")) ? str(f, "type") : "other";
    const paytype = ["free", "onetime", "recurring"].includes(str(f, "paytype")) ? str(f, "paytype") : "recurring";
    const autosetup = ["", "on", "order", "payment"].includes(str(f, "autosetup")) ? str(f, "autosetup") : "";
    const stockcontrol = checked(f, "stockcontrol");
    const params: Record<string, Param> = {
      name,
      gid,
      type,
      paytype,
      module: opt(f, "module"),
      description: str(f, "description") || undefined,
      shortdescription: opt(f, "shortdescription"),
      hidden: checked(f, "hidden") ? 1 : 0,
      stockcontrol: stockcontrol ? 1 : undefined,
      qty: stockcontrol ? intOf(f, "qty") : undefined,
      autosetup: autosetup || undefined,
    };
    for (const [k, v] of f.entries()) {
      if (typeof v !== "string") continue;
      const m = /^price_(\d+)_(monthly|quarterly|semiannually|annually|biennially|triennially)$/.exec(k);
      if (m && v.trim() !== "") {
        const amount = Number(v);
        if (!Number.isFinite(amount) || amount < 0) throw new Error("Prices must be zero or a positive number.");
        params[`pricing[${m[1]}][${m[2]}]`] = amount;
      }
      const sm = /^setup_(\d+)_(monthly|quarterly|semiannually|annually|biennially|triennially)$/.exec(k);
      if (sm && v.trim() !== "") {
        const amount = Number(v);
        if (!Number.isFinite(amount) || amount < 0) throw new Error("Setup fees must be zero or a positive number.");
        params[`pricing[${sm[1]}][${SETUP_KEYS[sm[2] as Cycle]}]`] = amount;
      }
    }
    const r = await awhmcs<{ pid?: number | string }>("AddProduct", params, { timeoutMs: 45_000 });
    revalidateTag("catalog");
    const pid = num(r.pid);
    return { message: pid ? `Product #${pid} created in WHMCS.` : "Product created in WHMCS.", to: "/admin/products" };
  });
}
