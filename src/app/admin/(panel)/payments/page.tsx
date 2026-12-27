import { listPayments } from "@/lib/payments";
import { requireAdmin } from "@/lib/admin-auth";
import { zinipayConfigured } from "@/lib/zinipay";
import { Notice, PageHead } from "../../ui";

const dhaka = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" }) : "-");

const BADGE: Record<string, string> = {
  paid: "bg-good/15 text-good",
  created: "bg-white/10 text-ink-dim",
  failed: "bg-bad/15 text-bad",
};

export default async function PaymentsAdmin() {
  // the layout's check runs in parallel with this page, so check here before loading any data
  await requireAdmin();
  const payments = await listPayments(300);
  return (
    <div className="max-w-6xl space-y-8">
      <PageHead title="Payments" sub="Every ZiniPay and EPS checkout started on the site. Paid ones are already recorded on the WHMCS invoice; refunds are handled in the gateway and WHMCS." />
      {!zinipayConfigured() ? <Notice tone="warn">ZiniPay is not set up yet.</Notice> : null}

      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-surface">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-white/10 text-xs tracking-wider text-ink-dim uppercase">
            <tr>
              <th className="p-4">Started</th>
              <th className="p-4">Gateway</th>
              <th className="p-4">Invoice</th>
              <th className="p-4">Client</th>
              <th className="p-4">Amount</th>
              <th className="p-4">Method</th>
              <th className="p-4">Transaction</th>
              <th className="p-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-ink-dim">No payments yet.</td>
              </tr>
            ) : null}
            {payments.map((p) => (
              <tr key={p.ref} className="border-b border-white/5 last:border-0">
                <td className="p-4 text-ink-dim">{dhaka(p.createdAt)}</td>
                <td className="p-4">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.gateway === "eps" ? "bg-primary/15 text-accent" : "bg-good/15 text-good"}`}>
                    {p.gateway === "eps" ? "EPS" : "ZiniPay"}
                  </span>
                </td>
                <td className="p-4 font-mono text-heading">#{p.invoiceId}</td>
                <td className="p-4 font-mono text-ink-dim">{p.clientId}</td>
                <td className="p-4 font-mono text-heading">৳{p.amount.toLocaleString("en-US")}</td>
                <td className="p-4 text-ink-dim capitalize">{p.method ?? "-"}</td>
                <td className="p-4 font-mono text-xs text-ink-dim">{p.transactionId ?? p.epsTransactionId ?? p.merchantTxnId ?? "-"}</td>
                <td className="p-4">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${BADGE[p.status]}`}>{p.status === "created" ? "Not completed" : p.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
