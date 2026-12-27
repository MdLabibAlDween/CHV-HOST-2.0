# CHV Host 2.0 website

Next.js 15 storefront for chvhost.com with WHMCS (billing.chvhost.com) as the backend and an admin panel at `/admin`.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

## Connect WHMCS

1. WHMCS Admin → System Settings → API Credentials: create an API role and credential.
2. Add the website server's IP to the API IP allow list (General Settings → Security).
3. Put the identifier and secret in `WHMCS_IDENTIFIER` and `WHMCS_SECRET`.
4. In `/admin/products`, map each page (Web Hosting, BDIX Hosting, …) to its WHMCS product group IDs.

Without credentials the site shows sample prices copied from the old pricing page, and the admin dashboard says so.

## What is built so far

- 3D "living logo" hero (React Three Fiber) with a vector fallback for low-end devices and reduced motion
- Home, 11 service pages, pricing, domains, contact, 404
- Live catalog from WHMCS `GetProducts` / `GetCurrencies`, cached 1 minute, "Sync now" in admin
- Customer sign-up/login, cart, checkout (ZiniPay + EPS), `/account` client portal:
  - services (cPanel, email, VPS controls, cancellation request), orders, domains, invoices with pay/print/payment history, transactions, add funds (account credit top-up), quotes, tickets, announcements, users, billing contacts, profile
- Admin panel at `/admin`:
  - **WHMCS**: overview, clients (with **Log in as client**), orders, invoices, services, domains, tickets, products, promotions and system tools — all reading and writing WHMCS through its API
  - **Website**: content, FAQ, reviews, legal pages, site settings, plan visibility, ZiniPay ledger and leads

See `docs/WHMCS-ADMIN-CONTROL.md` for the WHMCS API actions the admin pages need, `docs/CLIENT-PORTAL.md` for the customer portal features and `docs/PAYMENTS-EPS.md` for the ZiniPay + EPS payment setup.

## Deploy

Push to `main` on GitHub; the server cron pulls, builds and switches the live release automatically (about 2 minutes). See `deploy/README.md`.
