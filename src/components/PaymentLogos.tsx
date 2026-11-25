import fs from "node:fs";
import path from "node:path";

/**
 * Payment acceptance marks.
 * Visa: official mark (simple-icons, CC0). Mastercard: the official two-circle mark.
 * bKash, Nagad, Rocket: drop the official logo files from each provider's merchant
 * kit into /public/payments/ as bkash.svg|png, nagad.svg|png, rocket.svg|png.
 * Until a file is present, a neutral text chip is shown (no imitation logos).
 */

const WALLETS = [
  { id: "bkash", name: "bKash" },
  { id: "nagad", name: "Nagad" },
  { id: "rocket", name: "Rocket" },
] as const;

function walletFile(id: string): string | null {
  for (const ext of ["svg", "png", "webp"]) {
    if (fs.existsSync(path.join(process.cwd(), "public", "payments", `${id}.${ext}`))) return `/payments/${id}.${ext}`;
  }
  return null;
}

const card = "flex h-9 w-[58px] shrink-0 items-center justify-center rounded-md bg-white px-1.5 shadow-sm ring-1 ring-black/5";

function Visa() {
  return (
    <span className={card} title="Visa">
      <svg viewBox="0 0 24 24" className="h-6 w-10" role="img" aria-label="Visa">
        <path
          fill="#1A1F71"
          d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"
        />
      </svg>
    </span>
  );
}

function Mastercard() {
  return (
    <span className={card} title="Mastercard">
      <svg viewBox="0 0 38 24" className="h-6 w-9" role="img" aria-label="Mastercard">
        <circle cx="13" cy="12" r="9" fill="#EB001B" />
        <circle cx="25" cy="12" r="9" fill="#F79E1B" />
        <path d="M19 5.3a9 9 0 0 1 0 13.4 9 9 0 0 1 0-13.4z" fill="#FF5F00" />
      </svg>
    </span>
  );
}

export function PaymentLogos({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap items-center gap-2 ${className}`} aria-label="Accepted payment methods">
      {WALLETS.map((w) => {
        const src = walletFile(w.id);
        return (
          <li key={w.id} className={card} title={w.name}>
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt={w.name} className="max-h-6 max-w-full object-contain" />
            ) : (
              <span className="text-[11px] font-bold text-slate-800">{w.name}</span>
            )}
          </li>
        );
      })}
      <li><Visa /></li>
      <li><Mastercard /></li>
    </ul>
  );
}
