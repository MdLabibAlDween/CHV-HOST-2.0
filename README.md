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
- Live catalog from WHMCS `GetProducts` / `GetCurrencies`, cached 15 minutes, "Sync now" in admin
- Domain search via WHMCS `DomainWhois`, real ping test, contact form saving leads
- Admin panel: login, dashboard and sync, site content editor, product badges/taglines/hide, page-to-group mapping, leads

## Next (per the PRD)

Native sign-up and login, cart, checkout with bKash/Nagad/ZiniPay, and the `/account` client portal. Until then, Order buttons and Client Area go to the WHMCS cart and client area.
