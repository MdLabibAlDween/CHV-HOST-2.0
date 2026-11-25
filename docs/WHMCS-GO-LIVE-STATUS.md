# WHMCS go-live status (25 Nov 2026)

Work done against the live WHMCS at billing.chvhost.com and the local site in `web/`.

## WHMCS configuration completed

| Item | Result |
|---|---|
| Dedicated admin user | `api-website` created (random password, not stored) |
| API role | **Website storefront** with exactly the PRD action list (catalog, clients, orders/invoices/payment, services, tickets, whois) |
| API credential | Created for `api-website` + Website storefront; identifier/secret are in `web/.env.local` only |
| API IP allow list | Added `144.79.249.250` (site server), `103.124.227.65` (observed API source) and `202.181.16.236` (dev) |
| Currencies | BDT (`৳`, rate 100) and USD present; new site clients are created in BDT |
| ZiniPay gateway | Active as `zinipay`; display name set to "ZiniPay (bKash, Nagad, Rocket, Card)"; converting to BDT |
| Products | 43 live products; BDT prices present; auto-setup = "on first payment" |
| Product groups mapped | 1 BDIX, 2 Reseller, 4 BDIX VPS, 5 WordPress, 6 Managed VPS, 7 IVAC, 8 Dedicated, 9 Windows RDP, 10 Licenses |
| Web/Turbo hosting | No such WHMCS groups exist; those pages intentionally show "Contact us" |
| Support department | **Support** created (id 2), visible, `api-website` assigned so tickets are readable |
| Domain pricing / WHOIS | Live (`GetTLDPricing`, `DomainWhois` verified) |
| Automation cron | Healthy |

## Code/config changes in `web/`

- Real group map written to `src/lib/seed-catalog.ts` and `data/content.json`.
- New clients are created with currency **BDT** (`src/lib/backend/whmcs.ts`); orders are refused if the client currency is not BDT.
- Invoice pages get the currency prefix from the live catalog (WHMCS `GetInvoice` has no prefix field).
- `AddInvoicePayment` now sends the required `date`.
- Production never falls back to the sample catalog unless `ALLOW_DEMO_BACKEND=true` (`src/lib/catalog.ts`).
- `.env.example` documents `ALLOW_DEMO_BACKEND`.
- Admin dashboard/products wording adjusted for the no-live-catalog state.

## Verified end-to-end (local production build against live WHMCS)

1. Registration through `/checkout` created WHMCS client 512 with BDT currency.
2. Login through `/login` works.
3. Cart with Cheap Bdix (৳100) + `.com` domain (৳1,299) produced WHMCS invoice **#256**, total **৳1,399 BDT**, with both line items.
4. `/account/invoices/256` shows ৳1,399.00 and the Pay button.
5. Ticket opened from `/account/tickets` appears in WHMCS as `#UEB-614417`.
6. Another client's invoice (`/account/invoices/255`) and service (`/account/services/146`) return 404.
7. Domain search returns live availability.
8. `npm run build`, `npx tsc --noEmit`, `npx eslint src` are clean.

Test data left in WHMCS: clients 511/512, orders 140+, invoices 255/256, tickets 1-3 (all labelled E2E).

## Deployment

- GitHub (private): `https://github.com/MdLabibAlDween/CHV-HOST-2.0`
- Live site: `https://chvhost.com` (nginx -> Next.js on 127.0.0.1:3000)
- App root: `/var/www/chvhost`, current release symlink: `/var/www/chvhost/current`
- Deploy script: `/root/deploy.sh`; cron runs it every 2 minutes (`/etc/cron.d/chvhost-deploy`).
  A push to `main` is built and switched automatically; failed builds roll back.
- Environment: `/etc/chvhost/web.env` (600), symlinked as `.env.local` in each release.
  It is never committed and the deploy script never overwrites it.
- Persistent data: `/var/www/chvhost/shared/data` (content.json, leads, payment ledger).
- Old site kept for rollback at `/root/CHV-HOST-WEBSITE`.
- Admin: `https://chvhost.com/admin` with `ADMIN_EMAIL=admin@chvhost.com`; the password is
  the `ADMIN_PASSWORD` value in `web/.env.local`.

## Blockers / not done

- **Virtualizor**: `VIRTUALIZOR_URL`, `VIRTUALIZOR_API_KEY` are set but `VIRTUALIZOR_API_PASS`
  is empty (owner will supply). Panel `160.25.7.150:4085` is not reachable from the dev
  machine. One active VPS service (service 15, client 12) has no `vpsid`.
- **ZiniPay**: the API key from WHMCS returns `401 Service is not active`; the merchant
  service must be activated in the ZiniPay dashboard. No real payment could be tested.
  Webhook URL to configure there: `https://chvhost.com/api/payment/webhook`.
- **WHMCS root password/2FA**: owner will handle it; the password was shared in chat.
- **VPS root password**: shared in chat; change it and use the SSH key instead.

