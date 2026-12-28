# Client portal on chvhost.com

The customer portal at `/account` now covers the WHMCS client-area features
customers use, without sending them to billing.chvhost.com.

## What customers get

| Page | What it does |
|---|---|
| `/account` | Dashboard: active services, domains, unpaid invoices, open tickets. |
| `/account/services` | Services list; each service has a detail page with cPanel, email, VPS controls, webmail, password and (new) **Request cancellation** (`AddCancelRequest`). |
| `/account/orders` | Order history with line items, status, total and a link to the invoice. |
| `/account/domains` | Domains with nameservers, lock, WHOIS contacts, EPP, auto-renew and ID protection. |
| `/account/invoices` | Invoices list with **Add funds** shortcut; every row opens the invoice on chvhost.com. |
| `/account/invoices/[id]` | Invoice with live **Payment method** dropdown (ZiniPay / EPS): changing it updates the WHMCS invoice and refreshes fee line/totals/balance live; **Print / PDF** link, notes, paid date, payment history for that invoice and related links. |
| `/print/invoice/[id]` | Clean white printable invoice (use the browser's Print → Save as PDF). |
| `/account/transactions` | All recorded payments with method, transaction ID, amount and invoice link. |
| `/account/add-funds` | Top up account credit: choose an amount → an invoice is created → pay it with ZiniPay → the amount is added to account credit automatically (idempotent per invoice). |
| `/account/quotes` | Quotes sent to the customer; a **Delivered** quote can be accepted online (`AcceptQuote`), which creates its invoice. |
| `/account/tickets` | Open tickets, read the thread, reply, close. |
| `/account/announcements` | Published WHMCS announcements (HTML sanitised before display). |
| `/account/users` | People who can sign in to the account (owner/invited users). |
| `/account/contacts` | Billing contacts: add, edit and remove (`GetContacts`, `AddContact`, `UpdateContact`, `DeleteContact`). |
| `/account/profile` | Profile, email change, password change, password reset email; two-step login section now points to support instead of an external WHMCS link. |

The account sidebar is grouped: **Services** (Services, Orders, Domains),
**Billing** (Invoices, Transactions, Add funds, Quotes), **Support**
(Support, Announcements), **Account** (Users, Contacts, Profile & security).

## Admin: "Log in as client"

From `/admin/clients` (row button **Log in**) or `/admin/clients/[id]`
(header button **Log in as client**) the owner can open the customer portal as
that client, like WHMCS's Login as Client.

- It creates the normal signed customer session for the client and sets an
  `httpOnly` `chv_acting` flag cookie (12 hours).
- The portal shows a yellow **Admin view** banner with the client name and a
  **Return to admin** button that ends the customer session and returns to
  `/admin/clients/[id]`.
- The admin session stays in its own cookie; both cookies coexist only while
  impersonating.
- Logging out from the portal while impersonating also clears the acting flag.

## WHMCS API actions added for the portal

The existing **Website storefront** API role also needs these actions (all
granted on the live site):

- Billing: `CreateInvoice`, `UpdateInvoice`, `AddCredit`, `GetCredits`,
  `GetOrders`, `GetTransactions`, `GetQuotes`, `AcceptQuote`
- Contacts: `GetContacts`, `AddContact`, `UpdateContact`, `DeleteContact`
- Services: `AddCancelRequest`
- Content: `GetAnnouncements`

## WHMCS email templates updated

Customer-facing WHMCS email templates now link back to chvhost.com instead of
billing.chvhost.com:

- Invoice emails (`Invoice Created`, `Invoice Payment Reminder`, overdue
  notices, payment confirmations, `Invoice Modified`, refund confirmations,
  credit-card/direct-debit invoice variants): the button now points to
  `https://chvhost.com/account/invoices/{$invoice_id}`.
- Order, service, domain, quote and ticket emails: buttons point to
  `/account/orders`, `/account/services`, `/account/domains`, `/account/quotes`
  and `/account/tickets/{$ticket_id}`.
- The "Client Area" footer link in those templates points to
  `https://chvhost.com/account`.

Still hosted on WHMCS (no API to replace them without a WHMCS-side hook file):
password-reset link emails (`ResetPassword` / `pwreset.php`), email address
verification, account-access invitation acceptance, and two-factor login
verification. Admin-facing WHMCS notification templates were left unchanged.

## Demo mode

`src/lib/backend/demo.ts` implements all new backend methods so the portal pages
work locally with `ALLOW_DEMO_BACKEND=true` and no WHMCS credentials.
