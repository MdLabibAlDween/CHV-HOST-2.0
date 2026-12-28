# Payments on chvhost.com: ZiniPay + EPS

The site takes invoice payments with **two** gateways and records every verified
payment on the WHMCS invoice (`AddInvoicePayment`), so WHMCS activates the
service or adds account credit as usual.

| Gateway | Methods | WHMCS module | Credentials |
|---|---|---|---|
| ZiniPay | bKash (only bKash is offered on ZiniPay for now) | `zinipay` (or `ZINIPAY_WHMCS_GATEWAY`) | server env `ZINIPAY_API_KEY`, `ZINIPAY_BASE_URL` |
| EPS (Easy Payment System, eps.com.bd) | Cards, bank & mobile wallets (everything else) | `eps` (or `EPS_WHMCS_GATEWAY`) | saved on `/admin/gateways` (or `EPS_*` env vars) |

## Checkout

- `GetPaymentMethods` from WHMCS lists the active gateways. The checkout shows
  **ZiniPay (bKash)** — labelled "bKash only" — and **EPS** ("Cards, bank &
  mobile wallets"), with ZiniPay preselected. Only gateways the site can
  actually complete are offered: EPS appears once its credentials are saved;
  unknown WHMCS gateways are hidden.
- The chosen module (`zinipay` or `eps`) is stored on the new invoice through
  `AddOrder`, then the customer lands on `/account/invoices/{id}` on chvhost.com.

## Paying an invoice (EPS)

1. On `/account/invoices/{id}` the customer picks a gateway from a **Payment
   method** dropdown: **ZiniPay (bKash)** or **EPS — Cards, bank & mobile
   wallets**. The gateway chosen on the invoice (e.g. at checkout) comes first
   and is selected by default; only that gateway's single **Pay** button is
   shown. Choosing EPS posts to `/account/invoices/{id}/eps` and calls
   `startEpsPayment()`.
2. `src/lib/eps.ts` authenticates with EPS (`POST /v1/Auth/GetToken`, HMAC-SHA512
   `x-hash`), then calls `InitializeEPS` with the invoice amount in BDT, the
   customer's billing details and the return URL. Non-BDT invoices are converted
   to BDT with WHMCS's currency rates (same as ZiniPay).
3. The customer is redirected to the EPS hosted page (`pg.eps.com.bd` /
   `sandboxpgapi` in sandbox mode). The ledger row (`gateway: "eps"`,
   `merchantTxnId`, `epsTransactionId`) is stored in `data/payment-ledger.json`
   before redirecting.
4. EPS returns the customer to `/payment/eps/return/{ref}` (success, fail and
   cancel all go there). The route calls `settleEpsPayment()`: it verifies the
   transaction server-side with `CheckMerchantTransactionStatus`, checks the paid
   amount matches the BDT charge, records `AddInvoicePayment` (transid =
   EPS transaction id, gateway = `EPS_WHMCS_GATEWAY`), applies account-credit
   top-up if the invoice was an Add funds invoice, and marks the ledger row paid.
5. The customer lands back on `/account/invoices/{id}?paid=1` (or
   `?payment=failed|pending|error`). Redirects alone never mark an invoice paid.

Both gateways share the same locked ledger/settlement core in
`src/lib/payments.ts`, so a double return/webhook can never record a payment
twice, and a slow WHMCS call is retried instead of duplicated.

## Configuring EPS (one-time, no SSH needed)

1. Make sure the EPS gateway is active and **Show on Order Form** is ticked in
   WHMCS → System Settings → Payment Gateways.
2. Open **https://chvhost.com/admin/gateways** (signed in to `/admin`).
3. In **EPS credentials** enter the values from WHMCS → Payment Gateways → EPS
   Payment Gateway: Username, Password, Hash key, Merchant ID, Store ID.
   - WHMCS masks the password; use the password from your EPS merchant credentials.
   - Leave **Sandbox** off for live payments.
   - Tick **Enable EPS**, save, then press **Test EPS login** — EPS's answer
     (success or the exact error) is shown at the top of the page.
4. As soon as it is saved, EPS appears in checkout and on every unpaid invoice.

The settings are stored on the server in `data/gateway-settings.json` (inside the
persistent `shared/data` folder, never in git). `EPS_USERNAME`, `EPS_PASSWORD`,
`EPS_HASH_KEY`, `EPS_MERCHANT_ID`, `EPS_STORE_ID`, `EPS_SANDBOX`,
`EPS_WHMCS_GATEWAY` environment variables are used as fallback — saved admin
settings take priority.

## Footer

The payment strip image (`public/payments/pay-with-eps.png`, 1600×275: Pay with
EPS — Easy Payment System, Visa, Mastercard, American Express, Nagad, Rocket
+ others) is shown in the site footer and on the invoice payment box.

## Logs

EPS failures (login refused, InitializeEPS errors, refused redirect hosts,
amount mismatch) are written to the admin dashboard **Recent customer errors**
list (`data/error-log.json`) with no card data.
