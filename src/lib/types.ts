export const CYCLES = ["monthly", "quarterly", "semiannually", "annually", "biennially", "triennially"] as const;
export type Cycle = (typeof CYCLES)[number];

export const CYCLE_LABEL: Record<Cycle, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  semiannually: "6 months",
  annually: "Yearly",
  biennially: "2 years",
  triennially: "3 years",
};

export const CYCLE_MONTHS: Record<Cycle, number> = {
  monthly: 1,
  quarterly: 3,
  semiannually: 6,
  annually: 12,
  biennially: 24,
  triennially: 36,
};

export interface Price {
  amount: number;
  setup: number;
}

export interface Currency {
  id: number;
  code: string;
  prefix: string;
  suffix: string;
  /** WHMCS exchange rate against the base currency (base = 1) */
  rate?: number;
}

export interface Product {
  pid: number;
  gid: number;
  name: string;
  tagline?: string;
  features: string[];
  /** currency code -> cycle -> price */
  pricing: Record<string, Partial<Record<Cycle, Price>>>;
  badge?: string;
  hidden?: boolean;
  outOfStock?: boolean;
  /** WHMCS product custom fields the customer fills in when ordering (e.g. "OS") */
  fields?: ProductField[];
  /** WHMCS product type: hostingaccount, reselleraccount, server, other */
  type?: string;
  /** WHMCS provisioning module, e.g. cpanel or virtualizor ("" = set up by hand) */
  module?: string;
}

/** VPS, RDP and dedicated servers: hostname + root password instead of a domain. */
export const isServerProduct = (p: Pick<Product, "type" | "module">) => p.type === "server" || p.module === "virtualizor";

export interface ProductField {
  id: number;
  name: string;
  required: boolean;
}

export interface Catalog {
  source: "whmcs" | "seed";
  fetchedAt: string;
  currencies: Currency[];
  products: Product[];
  error?: string;
}
