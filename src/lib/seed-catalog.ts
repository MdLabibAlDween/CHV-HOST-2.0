import type { Catalog, Product } from "./types";

/**
 * Fallback catalog shown only while WHMCS API credentials are not configured.
 * Monthly BDT prices are copied from the public chvhost.com/pricing page (Nov 2026).
 * Once WHMCS is connected, every price comes from WHMCS instead.
 */
const p = (pid: number, gid: number, name: string, bdt: number, features: string[], badge?: string): Product => ({
  pid,
  gid,
  name,
  features,
  badge,
  pricing: { BDT: { monthly: { amount: bdt, setup: 0 } } },
});

const base = ["Free SSL", "Daily backups", "cPanel + LiteSpeed"];

export const seedCatalog: Catalog = {
  source: "seed",
  fetchedAt: new Date(0).toISOString(),
  currencies: [{ id: 1, code: "BDT", prefix: "৳", suffix: "" }],
  products: [
    p(101, 901, "Starter", 49, ["1 website", "10 GB NVMe", "50 GB bandwidth", "5 email accounts", ...base]),
    p(102, 901, "Business", 99, ["Unlimited websites", "50 GB NVMe", "Unlimited bandwidth", "Free .com domain", ...base], "Most popular"),
    p(103, 901, "Professional", 199, ["Unlimited websites", "100 GB NVMe", "Unlimited bandwidth", "Priority support", ...base]),
    p(104, 901, "Enterprise", 399, ["Unlimited websites", "200 GB NVMe", "Dedicated IP", "Priority support", ...base]),
    p(201, 902, "BDIX Basic", 69, ["1 website", "15 GB NVMe", "100 GB bandwidth", "BDIX + international uplink", ...base]),
    p(202, 902, "BDIX Standard", 129, ["Unlimited websites", "40 GB NVMe", "Unlimited bandwidth", "BDIX + international uplink", ...base], "Most popular"),
    p(203, 902, "BDIX Business", 249, ["Unlimited websites", "80 GB NVMe", "Priority BDIX bandwidth", "Priority restore", ...base]),
    p(301, 903, "Turbo Start", 129, ["1 website", "20 GB NVMe", "2x CPU", "LiteSpeed + LSCache", ...base]),
    p(302, 903, "Turbo Pro", 249, ["Unlimited websites", "60 GB NVMe", "4x CPU", "LiteSpeed + LSCache", ...base], "Most popular"),
    p(303, 903, "Turbo Max", 449, ["Unlimited websites", "150 GB NVMe", "6x CPU", "Dedicated IP", ...base]),
    p(401, 904, "Reseller Silver", 299, ["20 cPanel accounts", "40 GB NVMe", "400 GB bandwidth", "White-label + WHM"]),
    p(402, 904, "Reseller Gold", 599, ["50 cPanel accounts", "100 GB NVMe", "1 TB bandwidth", "White-label + WHM"], "Most popular"),
    p(403, 904, "Reseller Platinum", 1199, ["Unlimited cPanel accounts", "250 GB NVMe", "3 TB bandwidth", "White-label + WHM"]),
  ],
};

/**
 * Website page -> WHMCS product group ids (gid). These are the live groups in
 * billing.chvhost.com as of Nov 2026 (verified with GetProducts + the admin
 * Products/Services page). Editable from /admin when groups change in WHMCS.
 * Groups 901-904 only exist in the sample catalog above.
 */
export const seedGroupMap: Record<string, number[]> = {
  "web-hosting": [],
  "bdix-hosting": [1],
  "turbo-hosting": [],
  "wordpress-hosting": [5],
  "reseller-hosting": [2],
  "bdix-vps": [4],
  "managed-vps": [6],
  "windows-rdp": [9],
  "dedicated-server": [8],
  license: [10],
  ivac: [7],
};