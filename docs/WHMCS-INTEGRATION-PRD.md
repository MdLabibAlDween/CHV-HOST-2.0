# CHV Host: WHMCS, ZiniPay and Virtualizor go-live PRD

Version 1.0, 25 Nov 2026. Audience: the site owner (Part A, done by hand in admin panels) and a coding agent such as opencode (Part B, done in this repository).

The goal is to connect the website at chvhost.com to the real billing system at billing.chvhost.com, the ZiniPay payment gateway and the Virtualizor VPS panel. Customers must be able to sign up, order, pay and manage services entirely on chvhost.com, with no redirect to WHMCS. WHMCS stays the system of record for clients, orders, invoices, services and tickets.

---

## 0. Ground rules (read first, both parts)

1. **No admin passwords anywhere.** Not in chat, code, commits or `.env`. The website only uses API credentials. Change the WHMCS `root` password now, because it was shared in plain text, and turn on two-factor login for every WHMCS admin.
2. **Never delete or overwrite existing WHMCS data.** The website may only read, create (clients, orders, tickets, payments) and record payments. No delete, cancel, terminate or bulk-update API calls are added unless the owner asks for that specific feature.
3. **Secrets only live in `web/.env.local` on the server.** `.env*` is git-ignored; only `web/.env.example` (names, no values) is committed.
4. **Test with a test client first.** Create a client such as `test+web@chvhost.com` in WHMCS and use it for every end-to-end test. Use a cheap product and a ৳1 test payment where ZiniPay allows.
5. **Production never fakes data.** With no WHMCS credentials the site falls back to a local demo store. That fallback is refused in production unless `ALLOW_DEMO_BACKEND=true`, which must stay unset on the live server.

---

## Part A: done by the owner inside the admin panels

### A1. WHMCS security

| Step | Where in WHMCS admin | What to do |
|---|---|---|
| A1.1 | My Account → Change Password | Change the `root` password. |
| A1.2 | My Account → Two-Factor Authentication | Turn it on for `root` and every other admin. |
| A1.3 | System Settings → Administrator Users | Create a dedicated admin user, for example `api-website`. Give it a strong random password that nobody needs to know. API credentials are tied to an admin user, so this keeps the website separate from people. |

### A2. WHMCS API access

| Step | Where | What to do |
|---|---|---|
| A2.1 | System Settings → API Roles → Create | Create the role **"Website storefront"**. Allow **only** the actions in the list below. |
| A2.2 | System Settings → API Credentials → Generate New API Credential | Admin user: `api-website`. Role: "Website storefront". Copy the **Identifier** and **Secret** immediately, because the secret is shown once. |
| A2.3 | System Settings → General Settings → Security → API IP Access Restriction | Add the **public IP of the server that runs chvhost.com**. Without this, every API call fails. |
| A2.4 | (optional) `configuration.php` on the WHMCS server | If `$api_access_key` is set there, its value goes into `WHMCS_ACCESS_KEY`. |

**API actions the website uses (allow exactly these):**

| Area | Actions |
|---|---|
| Catalog | `GetProducts`, `GetCurrencies`, `GetTLDPricing`, `GetPaymentMethods` |
| Clients | `AddClient`, `ValidateLogin`, `GetClients`, `GetClientsDetails` |
| Orders and billing | `AddOrder`, `GetInvoices`, `GetInvoice`, `AddInvoicePayment` |
| Services | `GetClientsProducts`, `GetClientsDomains` |
| Support | `GetTickets`, `GetSupportDepartments`, `OpenTicket` |
| Domains | `DomainWhois` |

Part B adds the actions marked "(new)" in B3. Grant those only when that feature ships.

### A3. Payment gateway for ZiniPay

| Step | Where | What to do |
|---|---|---|
| A3.1 | Apps & Integrations → Payment Gateways (or Setup → Payments → Payment Gateways) | Activate the ZiniPay WHMCS module if you have it. If not, activate any gateway you can rename, and set its display name to "ZiniPay (bKash, Nagad, Rocket, Card)". |
| A3.2 | Same page | Note the gateway's **system (module) name**, for example `zinipay`. It goes into `ZINIPAY_WHMCS_GATEWAY`. The website records payments under this name with `AddInvoicePayment`, so it must match an active gateway. |
| A3.3 | ZiniPay merchant dashboard | Copy the **API key** into `ZINIPAY_API_KEY`. If the dashboard asks for a webhook URL, use `https://chvhost.com/api/payment/webhook`. |
| A3.4 | Setup → Payments → Currencies | Make sure **BDT** exists with prefix `৳`. Online payment on the site is BDT only. |

### A4. Products and product groups

| Step | Where | What to do |
|---|---|---|
| A4.1 | Products/Services → Product Groups | Note each group's **gid** (it is in the URL when you edit a group). The site's default page mapping is in B2.2. Change it in chvhost.com/admin → Products & pages if your gids differ. |
| A4.2 | Each product → Details | Fill the **Product Description** with one feature per line. The site shows these lines as the plan's feature list. |
| A4.3 | Each product → Pricing | Set BDT prices for every billing cycle you sell. Cycles with no price are hidden on the site. |
| A4.4 | Each product → Module Settings | Pick **"Automatically setup the product as soon as the first payment is received"**, so a site payment provisions the service. |
| A4.5 | Products you don't sell yet | Tick **Hidden**. The site respects WHMCS hidden products. |

### A5. VPS products with Virtualizor

| Step | Where | What to do |
|---|---|---|
| A5.1 | Each VPS product → Module Settings | Module: **Virtualizor**. Select the server and plan. |
| A5.2 | Each VPS product → Custom Fields | Make sure a custom field named exactly **`vpsid`** exists (type Text box, **Admin Only** ticked). The Virtualizor module stores the VPS id here, and the website uses it to find the customer's server. |
| A5.3 | Existing VPS clients | Open a few VPS services and check `vpsid` has a number. If it is empty, fill it from Virtualizor → List VPS, or the controls won't show for that customer. |
| A5.4 | Virtualizor admin panel → Configuration → API Credentials | Create an **API pair**. Copy the **API Key** to `VIRTUALIZOR_API_KEY` and the **API Pass** to `VIRTUALIZOR_API_PASS`. |
| A5.5 | Virtualizor → API / Security settings | If there is an API IP allow list, add the chvhost.com server IP. |
| A5.6 | Your notes | The Admin API address is `https://<panel-host>:4085` (put it in `VIRTUALIZOR_URL`). The customer panel is `https://<panel-host>:4083`, which the site uses by default. |

### A6. Domains

| Step | Where | What to do |
|---|---|---|
| A6.1 | System Settings → Domain Registrars | Activate your registrar module(s) and enter their credentials. |
| A6.2 | System Settings → Domain Pricing | Set register, transfer and renew prices in BDT for every TLD you sell (`.com`, `.net`, `.org`, `.xyz`, `.info`, `.com.bd` ...). TLDs without pricing are not offered. |
| A6.3 | System Settings → Domain Pricing → Lookup Provider | Use your registrar or WHMCS WHOIS. The site's domain search calls `DomainWhois`. |

### A7. Automation, emails and the WHMCS client area

| Step | Where | What to do |
|---|---|---|
| A7.1 | System Settings → Automation Settings | Confirm the **cron** runs (System Health shows the last run). Without the cron, renewals and auto-suspend don't happen. |
| A7.2 | System Settings → Email Templates → Invoice Created, Invoice Payment Reminder, Order Confirmation | Change any "pay / view invoice" link to `https://chvhost.com/account/invoices/{$invoice_id}`, so customers pay on the main site. **Do not change the WHMCS System URL.** |
| A7.3 | Support → Support Departments | Make sure the departments you want customers to use are **not hidden**. The site lists them in the ticket form. |
| A7.4 | Leave as is | The WHMCS client area stays reachable. Orders placed there are the same orders in the same system, so nothing breaks. Redirecting it is optional and comes later (B3.9). |

### A8. Hand-off to the coding agent

Give the agent **only these values**, through the server's `.env.local` and never in chat:

```
WHMCS_URL=https://billing.chvhost.com
WHMCS_IDENTIFIER=...
WHMCS_SECRET=...
WHMCS_ACCESS_KEY=              # only if A2.4 applies
APP_BASE_URL=https://chvhost.com
ZINIPAY_API_KEY=...
ZINIPAY_BASE_URL=https://api.zinipay.com
ZINIPAY_WHMCS_GATEWAY=zinipay  # exact system name from A3.2
VIRTUALIZOR_URL=https://<panel-host>:4085
VIRTUALIZOR_API_KEY=...
VIRTUALIZOR_API_PASS=...
VIRTUALIZOR_INSECURE_TLS=false # true only while Virtualizor uses its self-signed certificate
ADMIN_EMAIL=...                # login for chvhost.com/admin (website content only)
ADMIN_PASSWORD=...
ADMIN_SECRET=...               # random, 32+ characters
SESSION_SECRET=...             # random, 32+ characters
```

---

## Part B: done by the coding agent in this repository

### B1. Current state (already built; do not rebuild)

Stack: Next.js 15 App Router, TypeScript, Tailwind v4, server actions. The code lives in `web/`.

| Piece | Where | Status |
|---|---|---|
| WHMCS API client (server only) | `src/lib/whmcs.ts` | Done. POST to `/includes/api.php` with identifier/secret, 15 s timeout, throws `WhmcsError` when `result !== "success"`. |
| Backend adapter | `src/lib/backend/{types,whmcs,demo,index}.ts` | Done. `backend()` returns WHMCS when credentials are set, otherwise the demo store (refused in production). |
| Catalog sync | `src/lib/catalog.ts` | Done. `GetProducts` + `GetCurrencies`, cached 15 min under the tag `catalog`, with a seed fallback. Admin overlays (badge, tagline, hide) are applied on top. |
| Page ↔ group map | `src/lib/seed-catalog.ts` (`seedGroupMap`), editable at `/admin/products` | Done. |
| Sign-up / login | `src/app/actions/customer.ts`, `src/lib/session.ts` | Done. `AddClient` / `ValidateLogin`; HMAC-signed httpOnly cookie holding the WHMCS client id. |
| Cart and checkout | `src/lib/cart.ts`, `/cart`, `/checkout` | Done. Cart cookie, repriced on the server; `AddOrder`; redirects to `/account/invoices/{id}`. |
| On-site payment | `src/lib/zinipay.ts`, `src/lib/payments.ts`, `/account/invoices/[id]/pay`, `/payment/return`, `/api/payment/webhook` | Done. The amount comes from WHMCS, payments are verified server-side with ZiniPay, credited exactly once through a ledger, and recorded with `AddInvoicePayment`. |
| Client portal | `/account/*` | Done: dashboard, services, service detail, domains, invoices, tickets (list + open), profile. |
| VPS controls | `src/lib/virtualizor.ts`, `src/app/actions/vps.ts`, `/account/services/[id]` | Done. Start, stop, restart and power off; ownership is checked through the WHMCS `vpsid` custom field. |
| Admin (website content only) | `/admin/*` | Done: content, FAQ, reviews, products & pages, payments, leads. |

Tested only in demo mode and against local mock ZiniPay and Virtualizor servers. **Nothing has been run against the real WHMCS yet.** That is the main job of this PRD.

### B2. Go-live verification (do first, in this order)

**B2.1 Connectivity.** With `.env.local` filled in, run `npm run dev` and open `/admin`. The WHMCS card must show "API credentials set" and "Catalog synced". If it fails, read the error text:

| Error | Fix |
|---|---|
| "Invalid IP" | Part A2.3 |
| "Authentication Failed" | Identifier/secret wrong or role missing an action |
| HTTP 403 | Cloudflare or WAF blocking `/includes/api.php`; allow the server IP |

**B2.2 Group mapping.** Compare the gids returned by `GetProducts` with `seedGroupMap` in `src/lib/seed-catalog.ts`:

```
web-hosting: [901]          bdix-hosting: [1, 3, 11, 902]   turbo-hosting: [903]
wordpress-hosting: [5]      reseller-hosting: [2, 12, 904]   bdix-vps: [4, 13, 14, 18]
managed-vps: [6, 16]        windows-rdp: [9, 15]             dedicated-server: [8, 20]
license: [10, 19]           ivac: [7, 17]
```

Gids 901–904 are the demo catalog. Replace them with the real gids for Web Hosting and Turbo Hosting once the owner confirms them. Check that `/admin/products` warns about no unplaced groups.

**B2.3 Field mapping check.** Log one raw response of each action below (redacting personal data) and confirm the parser in `src/lib/backend/whmcs.ts` / `src/lib/catalog.ts` reads the right keys. Fix the mapping, not the data.

| Action | Keys to check |
|---|---|
| `GetProducts` | `pid`, `gid`, `name`, `description`, `pricing.BDT.{monthly,...}`, `hidden`, `stockcontrol`/`qty` |
| `GetClientsProducts` | `customfields.customfield[].name === "vpsid"`, `status`, `recurringamount`, `billingcycle` |
| `GetInvoice` | `userid`, `status`, `balance`, `total`, `items.item[]` |
| `GetPaymentMethods` | `paymentmethod[].module` includes the ZiniPay gateway |

**B2.4 End-to-end with the test client.** Every step must pass, with screenshots in the PR:

1. Register a new client from `/checkout`. The client appears in WHMCS → Clients.
2. Log out, then log in on `/login` with the same details.
3. Add a hosting plan plus a domain registration to the cart, change the cycle, and place the order. An order and invoice appear in WHMCS with the same total.
4. Pay the invoice on the site through ZiniPay (smallest real amount or sandbox). The ZiniPay page opens, the return lands on `/account/invoices/{id}?paid=1`, the WHMCS invoice is **Paid**, the transaction id matches, and the service is set up by WHMCS.
5. Replay the webhook (`POST /api/payment/webhook {"invoice_id":"<zinipay id>"}`) twice. There must be no second payment in WHMCS.
6. Open a ticket from `/account/tickets`. It appears in WHMCS → Support Tickets.
7. On a test VPS whose service has `vpsid`: open `/account/services/{id}` and run Restart. Virtualizor's logs show the action, and the status updates.
8. Try to open another client's service, invoice and VPS id by changing the URL or form. Every attempt must be refused.

**B2.5 Production build.** Run `npm run build`; `npx tsc --noEmit` and `npx eslint src` must be clean. Confirm `ALLOW_DEMO_BACKEND` is **not** set on the live server.

### B3. Remaining features (build after B2 passes, each as its own PR)

Grant new API actions in the WHMCS role (A2.1) only when the matching item ships.

| # | Feature | WHMCS / API work | Notes |
|---|---|---|---|
| B3.1 | **Ticket conversation** | `GetTicket`, `AddTicketReply` (new) | `/account/tickets/[id]`: show the thread and a reply box. Check the ticket's `userid` matches the session before showing it. |
| B3.2 | **Change password** | `UpdateClient` with `password2` (new) | On `/account/profile`. Require the current password (`ValidateLogin` first). Rate-limit it. |
| B3.3 | **Update profile** | `UpdateClient` (new) | Name, phone and address only. The email change needs re-login. |
| B3.4 | **Domain management** | `DomainGetNameservers`, `DomainUpdateNameservers`, `DomainGetLockingStatus`, `DomainUpdateLockingStatus`, `DomainRequestEPP`, `DomainToggleIdProtect` (new) | `/account/domains/[id]`. Show only actions the registrar supports, and handle "not supported" errors cleanly. |
| B3.5 | **Domain transfer with EPP** | Already passes `eppcode` in `AddOrder` | Add the EPP input in the cart for transfer lines; check `DomainWhois` says the domain is registered. |
| B3.6 | **VPS configurable options** | `GetProducts` `configoptions`, `AddOrder` `configoptions[i]` (base64 serialized) | Product page shows CPU/RAM/OS/location selectors from WHMCS config options with a live price. Never offer options WHMCS doesn't return. |
| B3.7 | **Cancellation request** | `AddCancelRequest` (new) | Customer can *request* cancellation ("end of billing period" or "immediate"). It creates a request; nothing is deleted. |
| B3.8 | **Upgrade / downgrade** | `GetUpgradeProducts`... or `UpgradeProduct` with `calconly=true` first (new) | Show the price difference, then create the upgrade order and invoice. |
| B3.9 | **Optional WHMCS client-area redirect** | WHMCS hook file `includes/hooks/chv_redirect.php` | Redirect `clientarea.php`, `cart.php` and `viewinvoice.php` for **logged-out visitors** to chvhost.com. Never redirect `/admin`, `dl.php`, the payment-gateway callbacks or API URLs. Ship behind an on/off setting. |
| B3.10 | **Promo code check** | `GetPromotions` (new) | Validate the code in the cart and show the discount. WHMCS still applies it in `AddOrder`. |
| B3.11 | **Invoice PDF** | No WHMCS API returns the PDF | Build a printable invoice page from `GetInvoice` (print-to-PDF), plus company details from admin settings. |
| B3.12 | **Payment ledger to a database** | none | `src/lib/payments.ts` uses a JSON file, which is fine on one server. Move it to Postgres/SQLite with a unique index on the ZiniPay invoice id before running more than one instance. |
| B3.13 | **Two-factor clients** | `ValidateLogin` returns `twoFactorEnabled` | Currently those clients are told to use billing.chvhost.com. Decide later whether to support 2FA on the site. |

### B4. Non-negotiables for every change

- Every WHMCS/Virtualizor/ZiniPay call runs on the server only (`import "server-only"`). No keys are exposed through `NEXT_PUBLIC_*`.
- Every customer action re-reads ownership from WHMCS using the session's client id. Never trust ids, amounts or prices from the browser.
- Payments are only credited after server-side ZiniPay verification, an amount match and the ledger check. A redirect or callback alone never marks an invoice paid.
- Add no destructive WHMCS actions (`DeleteClient`, `DeleteOrder`, `ModuleTerminate`, `UpdateInvoice` status changes, etc.).
- Error messages shown to customers are friendly. Detailed errors go to the server log with personal data redacted.
- Rate limits stay on login, register, contact, pay and VPS actions (`src/lib/rate-limit.ts`).
- Mobile: no horizontal scroll at 320–1920 px. Run `npx tsc --noEmit` and `npx eslint src` before every PR.

### B5. Acceptance criteria

1. `/admin` shows WHMCS, ZiniPay and Virtualizor as connected on the live server.
2. Every product shown on the site is a real WHMCS product with its real BDT price, on the right page.
3. All B2.4 steps pass on production with the test client, with screenshots attached.
4. A paid invoice provisions automatically, and no double payment is possible.
5. No customer page links to billing.chvhost.com, except the 2FA login message (until B3.13).
6. No WHMCS data was deleted or overwritten during the work.
