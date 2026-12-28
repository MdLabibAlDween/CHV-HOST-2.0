import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { zinipayConfigured } from "@/lib/zinipay";
import { epsConfigured } from "@/lib/eps";
import { readEpsSettingsFile, resolveEpsSettings, resolveGatewayFees } from "@/lib/gateway-settings";
import { Card, Notice, PageHead, Status, field } from "../../ui";
import { Flash, one, type SP } from "../../whmcs-ui";
import { saveEpsSettingsAction, saveGatewayFeesAction, testEpsGatewayAction } from "../../gateway-actions";

export const dynamic = "force-dynamic";

export default async function GatewaysAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [zp, epsOn, resolved, saved, fees] = await Promise.all([
    Promise.resolve(zinipayConfigured()),
    epsConfigured(),
    resolveEpsSettings(),
    readEpsSettingsFile(),
    resolveGatewayFees(),
  ]);
  const s = resolved.settings;
  const sourceLabel = resolved.source === "admin" ? "saved on this page" : resolved.source === "env" ? "EPS_* environment variables (server)" : "not configured";
  const hasSecret = Boolean(s.password || saved?.password);
  const hasHash = Boolean(s.hashKey || saved?.hashKey);

  return (
    <div className="max-w-4xl space-y-6">
      <PageHead title="Payment gateways" sub="How customers pay invoices on chvhost.com. ZiniPay and EPS both record payments back into WHMCS (AddInvoicePayment) so services are activated automatically." />

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="ZiniPay" sub="bKash">
          <div className="flex flex-wrap items-center gap-2">
            <Status ok={zp} label={zp ? "Configured (API key set)" : "Not configured"} />
          </div>
          <p className="mt-3 text-sm text-ink-dim">
            ZiniPay credentials live in the server environment: <span className="font-mono text-xs">ZINIPAY_API_KEY</span>, <span className="font-mono text-xs">ZINIPAY_BASE_URL</span>,{" "}
            <span className="font-mono text-xs">ZINIPAY_WHMCS_GATEWAY</span> (default <span className="font-mono text-xs">zinipay</span>). Payments are recorded on the WHMCS invoice under that gateway name.
          </p>
          <Link href="/admin/payments" className="mt-4 inline-block text-sm font-semibold text-accent hover:underline">
            View ZiniPay ledger →
          </Link>
        </Card>

        <Card title="EPS" sub="Cards, bank and mobile wallets (EPS — eps.com.bd)">
          <div className="flex flex-wrap items-center gap-2">
            <Status ok={epsOn} label={epsOn ? `Ready — credentials ${sourceLabel}` : resolved.source === "none" ? "Not configured yet" : "Saved but turned off / incomplete"} />
          </div>
          <p className="mt-3 text-sm text-ink-dim">
            {resolved.source === "none"
              ? "EPS is hidden at checkout until its credentials are saved below, so customers cannot pick a payment method that is not wired up."
              : "EPS is offered at checkout and as a pay button on every unpaid invoice. Each payment is verified with EPS on the server before it is recorded in WHMCS."}
          </p>
          <p className="mt-2 text-xs text-ink-dim">
            WHMCS gateway module name used for payments: <span className="font-mono">eps</span> (change with <span className="font-mono">EPS_WHMCS_GATEWAY</span>).
          </p>
        </Card>
      </div>

      <Card title="EPS credentials" sub="Stored in data/gateway-settings.json on the server — never committed to git. EPS_* environment variables are used as fallback.">
        <form action={saveEpsSettingsAction} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Username (EPS merchant login)</span>
              <input name="username" defaultValue={s.username} placeholder="merchant@example.com" autoComplete="off" className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Password</span>
              <input name="password" type="password" placeholder={hasSecret ? "Saved — leave blank to keep" : "EPS account password"} autoComplete="new-password" className={field} />
              <span className="mt-1 block text-xs text-ink-dim">WHMCS hides this as ••••; use the password from your EPS merchant credentials.</span>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Hash key</span>
              <input name="hashKey" type="password" placeholder={hasHash ? "Saved — leave blank to keep" : "Hash key from EPS"} autoComplete="off" className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Merchant ID</span>
              <input name="merchantId" defaultValue={s.merchantId} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" autoComplete="off" className={field} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1.5 block font-medium text-ink">Store ID</span>
              <input name="storeId" defaultValue={s.storeId} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" autoComplete="off" className={field} />
            </label>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="h-4 w-4 accent-[var(--brand-primary)]" />
              Enable EPS at checkout and on invoices
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="sandbox" defaultChecked={s.sandbox} className="h-4 w-4 accent-[var(--brand-primary)]" />
              Sandbox / test mode (leave off for live payments)
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-dim">
              Find these in WHMCS → System Settings → Payment Gateways → EPS Payment Gateway. Current source: <span className="font-medium text-ink">{sourceLabel}</span>.
            </p>
            <button className="btn btn-primary !px-6 !py-2.5 text-sm">Save EPS settings</button>
          </div>
        </form>
      </Card>

      <Card
        title="Gateway fees"
        sub="Mirrors WHMCS → Addons → Gateway Fees. Checkout uses these rules for live fee estimates; invoice totals and the fee line always come from WHMCS itself."
      >
        <form action={saveGatewayFeesAction} className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-2">
            {(
              [
                ["eps", "EPS", fees.eps],
                ["zinipay", "ZiniPay (bKash)", fees.zinipay],
              ] as const
            ).map(([key, label, rule]) => (
              <div key={key} className="rounded-xl border border-white/10 bg-surface-2 p-4">
                <label className="flex items-center gap-2 text-sm font-medium text-ink">
                  <input type="checkbox" name={`${key}_enabled`} defaultChecked={rule.enabled} className="h-4 w-4 accent-[var(--brand-primary)]" />
                  Enable {label} fee
                </label>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <label className="block text-xs">
                    <span className="mb-1 block text-ink-dim">Fixed fee (invoice currency)</span>
                    <input name={`${key}_fixed`} type="number" step="0.01" defaultValue={rule.fixed} className={field} />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block text-ink-dim">Percentage (%)</span>
                    <input name={`${key}_percent`} type="number" step="0.0001" defaultValue={rule.percent} className={field} />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block text-ink-dim">Min. amount (0 = always)</span>
                    <input name={`${key}_minAmount`} type="number" min="0" step="0.01" defaultValue={rule.minAmount} className={field} />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block text-ink-dim">Max. fee (0 = no cap)</span>
                    <input name={`${key}_maxFee`} type="number" min="0" step="0.01" defaultValue={rule.maxFee} className={field} />
                  </label>
                </div>
                <p className="mt-3 text-xs text-ink-dim">
                  {rule.enabled
                    ? `Currently ${rule.percent}%${rule.fixed ? ` + ${rule.fixed}` : ""} on invoices paid through ${label}.`
                    : `${label} currently adds no gateway fee.`}
                </p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-dim">
              Live WHMCS addon: EPS is enabled at 3% and ZiniPay is off. If you change the fee in WHMCS, update it here too; the invoice itself is always recalculated by the WHMCS addon.
            </p>
            <button className="btn btn-primary !px-6 !py-2.5 text-sm">Save gateway fees</button>
          </div>
        </form>
      </Card>

      <Card title="Test EPS connection" sub="Calls EPS GetToken with the saved credentials. No money moves.">
        <div className="flex flex-wrap items-center gap-3">
          <form action={testEpsGatewayAction}>
            <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Test EPS login</button>
          </form>
          <span className="text-xs text-ink-dim">If EPS refuses the login, the exact EPS message appears at the top of this page and on the admin dashboard error list.</span>
        </div>
        {resolved.source === "env" ? (
          <div className="mt-4">
            <Notice tone="warn">EPS credentials are currently coming from the server environment (EPS_*). Saving this form stores them here and takes priority.</Notice>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
