# WHMCS control from chvhost.com/admin

The site's admin panel now has a **WHMCS** section that does the day-to-day WHMCS
admin work from chvhost.com, using WHMCS's API. Everything is written straight
to WHMCS (billing.chvhost.com), so both places always show the same data.

## What is where

| Page | What you can do |
|---|---|
| `/admin/whmcs` | Overview: income today/month/year/all time, pending orders, unpaid invoices, active tickets, recent activity, quick actions, and the WHMCS API permission check. |
| `/admin/clients` | Search/filter all clients. |
| `/admin/clients/new` | Create a client in WHMCS (currency, group, password, welcome email). |
| `/admin/clients/[id]` | Client details and stats, services, domains, invoices, orders, tickets, credit history. Edit details, change status/currency/group/notes, add or remove credit, add client notes, send password reset email, close client, delete client. Shortcuts to create an invoice/order/ticket for that client. |
| `/admin/orders` | Filter orders by status, order # or client #. |
| `/admin/orders/new` | Create an order for a client: product lines (with billing cycle, domain, hostname/root password for servers), domain registrations/transfers, promo code. |
| `/admin/orders/[id]` | Order details and line items. Accept a pending order (with module setup / registrar / email options), cancel it, mark it fraud, set it back to pending, delete cancelled/fraud orders. |
| `/admin/invoices` | Filter invoices by status or client. |
| `/admin/invoices/new` | Create an invoice with line items, dates, payment method, notes, draft/email options. |
| `/admin/invoices/[id]` | Invoice details, line items and transactions. Record a payment (`AddInvoicePayment`), apply client credit, edit line items/status/dates/notes, publish and email a draft. |
| `/admin/services` | Filter all client services by service #, client # or domain. |
| `/admin/services/[id]` | Full service record. Edit domain, status, cycle, dates, amounts, username/password, custom fields and notes. Run module actions: create, suspend, unsuspend, terminate, change package, change password, custom function. Upgrade / change product (with calculate-only option). |
| `/admin/domains` | Filter all domains by domain, client # or domain #. |
| `/admin/domains/[id]` | Domain record and edit form. Nameservers (get + update at registrar), registrar lock/unlock, ID protection toggle, EPP code request (code shown for 3 minutes), renew, register/transfer/release. WHOIS contact editor for Registrant, Admin, Tech and Billing. |
| `/admin/tickets` | Filter tickets by status, department, subject or client. |
| `/admin/tickets/new` | Open a ticket for a client (or a guest with name/email). |
| `/admin/tickets/[id]` | Read the thread, reply as staff (optionally set status, optionally skip email), add internal staff notes, edit subject/status/priority/department, delete ticket. |
| `/admin/products` | Full WHMCS catalogue with prices per currency and cycle, group-to-page mapping. **Add a product** (`AddProduct`). Links to WHMCS for editing an existing product (see limitations below). |
| `/admin/promotions` | List promotions from WHMCS (`GetPromotions`). |
| `/admin/system` | WHMCS connection, version, API admin, health status, servers, automation cron log, staff online, full activity log, and the permission check. |

Existing pages stay as they were: website content (`/admin/content/*`), plan
visibility (`/admin/plans`), ZiniPay ledger (`/admin/payments`), payment gateway
settings including EPS credentials and the mirrored **Gateway fees** rules
(`/admin/gateways`) and leads (`/admin/leads`).

## Enable it in WHMCS (one-time)

The storefront API role ("Website storefront") was created with only the
customer-facing actions. The admin pages need more WHMCS API actions. You have
two options — **B is recommended**.

### Option A — quick: extend the existing role

1. WHMCS Admin → System Settings → API Roles → edit the role used by the
   site's API credential (Website storefront).
2. Tick every action in the list below and save.
3. Open `https://chvhost.com/admin/whmcs`. The permission card lists anything
   still missing (cached for 10 minutes).

### Option B — recommended: a separate admin credential

Keeps the customer-facing storefront credential limited to its smaller role.

1. WHMCS Admin → System Settings → API Roles → Create Role, name it
   **Website admin**, and tick every action in the list below.
2. System Settings → API Credentials → Generate New API Credential. Admin user:
   `api-website`. Role: **Website admin**. Copy the identifier and secret.
3. On the chvhost.com server, edit `/etc/chvhost/web.env` (never committed) and add:

   ```env
   WHMCS_ADMIN_IDENTIFIER=...
   WHMCS_ADMIN_SECRET=...
   # only if $api_access_key is set in WHMCS configuration.php
   WHMCS_ADMIN_ACCESS_KEY=
   ```

4. Restart the app (or let the next deploy restart it):

   ```bash
   pm2 restart chvhost --update-env
   ```

5. Open `https://chvhost.com/admin/system` or `/admin/whmcs`. The connection
   card should say "Dedicated WHMCS_ADMIN_* credential" and the permission
   check should be green.

If `WHMCS_ADMIN_IDENTIFIER` / `WHMCS_ADMIN_SECRET` are not set, the admin pages
fall back to the storefront credential (`WHMCS_IDENTIFIER` / `WHMCS_SECRET`) —
which only works if you did Option A.

### API actions the admin pages use

Tick these in the API role (**Website admin** for Option B, or the storefront
role for Option A):

| Section | Actions |
|---|---|
| Overview & system | `GetStats`, `GetActivityLog`, `GetAutomationLog`, `GetHealthStatus`, `GetServers`, `WhmcsDetails`, `GetAdminDetails`, `GetStaffOnline` |
| Clients | `GetClients`, `GetClientsDetails`, `AddClient`, `UpdateClient`, `AddCredit`, `GetCredits`, `AddClientNote`, `GetClientGroups`, `CloseClient`, `DeleteClient`, `ResetPassword`, `SendEmail`, `GetContacts`, `AddContact`, `UpdateContact`, `DeleteContact` |
| Orders | `GetOrders`, `GetOrderStatuses`, `AddOrder`, `AcceptOrder`, `CancelOrder`, `FraudOrder`, `PendingOrder`, `DeleteOrder` |
| Invoices & billing | `GetInvoices`, `GetInvoice`, `CreateInvoice`, `UpdateInvoice`, `AddInvoicePayment`, `ApplyCredit`, `GetTransactions`, `GetCurrencies`, `GetPaymentMethods`, `GetQuotes`, `AcceptQuote` |
| Services | `GetClientsProducts`, `UpdateClientProduct`, `ModuleCreate`, `ModuleSuspend`, `ModuleUnsuspend`, `ModuleTerminate`, `ModuleChangePw`, `ModuleChangePackage`, `ModuleCustom`, `UpgradeProduct`, `AddCancelRequest` |
| Domains | `GetClientsDomains`, `DomainRenew`, `UpdateClientDomain`, `DomainGetNameservers`, `DomainUpdateNameservers`, `DomainGetLockingStatus`, `DomainUpdateLockingStatus`, `DomainGetWhoisInfo`, `DomainUpdateWhoisInfo`, `DomainRequestEPP`, `DomainToggleIdProtect`, `DomainRegister`, `DomainTransfer`, `DomainRelease`, `GetRegistrars` |
| Tickets | `GetTickets`, `GetTicket`, `OpenTicket`, `AddTicketReply`, `AddTicketNote`, `UpdateTicket`, `DeleteTicket`, `GetSupportDepartments`, `GetSupportStatuses` |
| Products & promotions | `GetProducts`, `AddProduct`, `GetPromotions` |
| Client portal extras | `GetOrders`, `GetTransactions`, `GetQuotes`, `AcceptQuote`, `GetContacts`, `AddContact`, `UpdateContact`, `DeleteContact`, `GetAnnouncements`, `AddCancelRequest`, `CreateInvoice`, `AddCredit`, `GetCredits` |

The same credential powers the customer portal (see `docs/CLIENT-PORTAL.md`),
so the role needs the client-portal extras too.

Missing an action only disables the matching admin button/page section; the
rest keeps working. The permission card on `/admin/whmcs` and `/admin/system`
shows exactly which actions are still missing.

## WHMCS API limitations (what still needs the WHMCS admin area)

- **Editing an existing product's name, description, prices, module settings or
  custom fields** — WHMCS's API has `GetProducts` and `AddProduct` but no
  update/delete product action. `/admin/products` links to the WHMCS products
  page for these edits; changes show on chvhost.com within a minute (cached
  catalog) or immediately after **Sync now** on `/admin`.
- **Creating product groups, promotions, email templates, payment gateways,
  currencies, tax rules, general settings** — no WHMCS API actions exist for
  these. The promotions page is read-only and links to WHMCS.
- **Domain TLD pricing** — editable in WHMCS → System Settings → Domain
  Pricing; chvhost.com reads it live via `GetTLDPricing`.

Everything else in the tables above is handled from chvhost.com/admin.

## Safety notes

- Every page and server action calls `requireAdmin()` first; the existing
  `/admin` session cookie protects the whole section.
- Destructive actions (delete client / order / ticket, terminate service,
  cancel, fraud, release domain) ask for confirmation first.
- The EPP code is kept in a short-lived (3 min) httpOnly cookie instead of the
  URL.
- Admin actions appear in WHMCS's own activity log (`/admin/system`).
- Nothing new is required in git for deployment — see below.

## Deploying (git push → chvhost.com)

The existing auto-deploy is unchanged: push to `main` on GitHub and the server's
cron (`/etc/cron.d/chvhost-deploy`, every 2 minutes) runs `/root/deploy.sh`,
which builds a fresh release, switches `current`, restarts PM2 and health
checks `/api/ping` (rolling back on failure). Environment files and `data/`
survive deploys and are never in git.

So: commit + push to `main` → live on chvhost.com within ~2 minutes. Watch it
with `tail -f /var/log/chvhost/deploy.log` on the server.
