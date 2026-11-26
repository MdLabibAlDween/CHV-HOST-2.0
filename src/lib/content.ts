import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { seedGroupMap } from "./seed-catalog";

/**
 * Website content edited from /admin. Stored as JSON on the server for now;
 * the PRD's PostgreSQL store replaces this file without changing callers.
 */

export interface ProductOverlay {
  badge?: string;
  tagline?: string;
  hidden?: boolean;
}

export type HeroVisualKind = "server" | "network" | "vps" | "reseller";

export interface HeroSlide {
  id: string;
  /** label on the slider tab */
  tab: string;
  eyebrow: string;
  title: string;
  text: string;
  bullets: string[];
  cta: string;
  href: string;
  /** site page whose WHMCS groups give the "Starting at" price */
  page: string;
  /** built-in visual; replaced by `image` when an image URL is set */
  visual: HeroVisualKind;
  image: string;
}

export interface FaqItem {
  category: string;
  q: string;
  a: string;
  /** shown on the home page */
  home?: boolean;
}

export interface Review {
  id: string;
  name: string;
  service: string;
  rating: number;
  text: string;
  date: string;
  /** customer has a paid service with us */
  verified: boolean;
  approved: boolean;
}

/** FAQ categories about products the site no longer sells: kept in the admin, hidden on the public site */
export const RETIRED_FAQ_CATEGORIES = ["General hosting", "BDIX hosting"];
export const publicFaq = <T extends { category: string }>(items: T[]) => items.filter((f) => !RETIRED_FAQ_CATEGORIES.includes(f.category));

export const FAQ_CATEGORIES = [
  "General hosting",
  "Payments and billing",
  "Domains",
  "BDIX hosting",
  "VPS and RDP",
  "Security and backups",
  "Refunds and migration",
  "Customer support",
] as const;

export interface SiteContent {
  hero: { slides: HeroSlide[] };
  announcement: { enabled: boolean; text: string; href: string };
  contact: { phone: string; email: string; whatsapp: string; address: string };
  social: { facebook: string; x: string; linkedin: string; youtube: string };
  /** only verified figures; uptime is a target, not a measurement */
  stats: { customers: string; websites: string; uptime: string; support: string };
  support: { hours: string; response: string };
  migration: { enabled: boolean; eligible: string };
  /** home + support FAQ, grouped by category */
  faq: FaqItem[];
  /** shown only when at least one review is approved */
  reviews: Review[];
  /** site page slug -> WHMCS product group ids shown on it */
  groupMap: Record<string, number[]>;
  /** WHMCS pid -> marketing overlay */
  products: Record<string, ProductOverlay>;
  /**
   * WHMCS product ids not shown or sold on the website. WHMCS's own "Hidden" tick is not
   * visible through its API, so plans are hidden here (admin dashboard, Plans from WHMCS).
   */
  hiddenPids: number[];
  /** redirect WHMCS client-area pages to chvhost.com (applied on the WHMCS side) */
  whmcsRedirect: boolean;
  /** legal pages, plain text; blank lines separate paragraphs, lines starting with # are headings */
  legal: { terms: string; privacy: string; refund: string };
}

export const defaultContent: SiteContent = {
  hero: {
    slides: [
      {
        id: "web",
        tab: "Web Hosting",
        eyebrow: "BDIX VPS · Linux & Windows · 24/7 support",
        title: "Build faster.|Host smarter.",
        text: "Fast Linux and Windows VPS on the BDIX network with NVMe storage, full root access and friendly local support. Your server is ready minutes after payment.",
        bullets: ["Full root access", "Ready in minutes", "Pay in Taka"],
        cta: "View plans",
        href: "/pricing",
        page: "web-hosting",
        visual: "server",
        image: "",
      },
      {
        id: "bdix",
        tab: "BDIX Hosting",
        eyebrow: "Local network · Global uplink",
        title: "Local speed for visitors in Bangladesh",
        text: "BDIX routes keep traffic inside the country for lower latency, with an international uplink for everyone else.",
        bullets: ["BDIX + international uplink", "NVMe storage with LiteSpeed", "Priority restore on Business"],
        cta: "View BDIX plans",
        href: "/bdix-hosting",
        page: "bdix-hosting",
        visual: "network",
        image: "",
      },
      {
        id: "vps",
        tab: "VPS & RDP",
        eyebrow: "Root access · Linux or Windows",
        title: "Your own server, with full control",
        text: "BDIX VPS, managed VPS and Windows RDP with root or admin access and genuine licenses.",
        bullets: ["Full root or admin access", "Linux or genuine Windows Server", "DDoS protection included"],
        cta: "Explore VPS",
        href: "/bdix-vps",
        page: "bdix-vps",
        visual: "vps",
        image: "",
      },
      {
        id: "reseller",
        tab: "Reseller",
        eyebrow: "WHM · White-label",
        title: "Start your own hosting brand",
        text: "Create cPanel accounts for your clients under your own brand and nameservers, backed by our servers and support.",
        bullets: ["Full WHM control", "White-label branding", "Custom nameservers"],
        cta: "View reseller plans",
        href: "/reseller-hosting",
        page: "reseller-hosting",
        visual: "reseller",
        image: "",
      },
    ],
  },
  announcement: { enabled: false, text: "", href: "" },
  contact: {
    phone: "01650129500",
    email: "support@chvhost.com",
    whatsapp: "",
    address: "Faridpur, Dhaka, Bangladesh",
  },
  social: { facebook: "", x: "", linkedin: "", youtube: "" },
  stats: { customers: "500+", websites: "1,000+", uptime: "99.9%", support: "24/7" },
  support: { hours: "24/7, every day of the year", response: "Tickets are usually answered within a few hours" },
  migration: { enabled: true, eligible: "BDIX hosting and WordPress hosting plans" },
  faq: [
    { category: "Payments and billing", home: true, q: "Which payment methods can I use?", a: "bKash, Nagad, Rocket and Visa or Mastercard cards, paid securely through ZiniPay. Prices are in Taka (BDT)." },
    { category: "Refunds and migration", home: true, q: "Is there a money-back guarantee?", a: "VPS orders can be refunded pro-rata within the first 3 days. Open a support ticket from your account to request it." },
    { category: "BDIX hosting", home: true, q: "What is BDIX hosting and do I need it?", a: "BDIX is Bangladesh's local internet exchange. If most of your visitors are in Bangladesh, BDIX hosting keeps their traffic inside the country for lower latency. An international uplink serves everyone else." },
    { category: "Payments and billing", home: true, q: "Are there any setup fees?", a: "Any setup fee is shown on the plan and in your cart before you order. Most plans have none." },
    { category: "General hosting", home: true, q: "Which control panel do you use?", a: "Shared, WordPress, Turbo and BDIX hosting use cPanel with the LiteSpeed web server. Reseller plans include WHM." },
    { category: "VPS and RDP", home: false, q: "How do I manage my VPS?", a: "Every VPS comes with its own control panel where you can start, stop and reboot it, reinstall the operating system and watch its resource use." },
    { category: "Customer support", home: true, q: "How do I get help?", a: "Call, email or open a support ticket from your account, 24/7, in Bengali or English." },
  ],
  reviews: [],
  groupMap: seedGroupMap,
  products: {},
  // 23 Bdix Vps/Rdp Custom and 34 Proxy IP are hidden in WHMCS (price on request)
  hiddenPids: [23, 34],
  whmcsRedirect: true,
  legal: {
    terms: "",
    privacy: "",
    refund: "# Money-back guarantee\n\nShared and reseller hosting come with a 7-day money-back guarantee.\n\n# VPS\n\nVPS orders can be refunded pro-rata within the first 3 days.\n\nTo request a refund, open a support ticket from your account.",
  },
};

const DATA_DIR = path.join(process.cwd(), "data");
const CONTENT_FILE = path.join(DATA_DIR, "content.json");

function merge<T>(base: T, over: unknown): T {
  if (typeof base !== "object" || base === null || Array.isArray(base)) return (over ?? base) as T;
  if (typeof over !== "object" || over === null) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    const b = (base as Record<string, unknown>)[k];
    out[k] = b !== undefined && typeof b === "object" && b !== null && !Array.isArray(b) && k !== "groupMap" && k !== "products" && k !== "faq" && k !== "reviews" ? merge(b, v) : v;
  }
  return out as T;
}

/**
 * The site now sells VPS (and domains) only. Saved content that is still the old hosting
 * default wording is switched to the new default; anything the admin wrote stays as is.
 */
const OLD_COPY: [string, string][] = [
  ["Cheap Hosting And VPS · 24/7 support", "BDIX VPS · Linux & Windows · 24/7 support"],
  ["Reliable, fast hosting and VPS in Bangladesh, powered by NVMe storage, LiteSpeed servers and friendly local support, at prices that make sense.", "Fast Linux and Windows VPS on the BDIX network with NVMe storage, full root access and friendly local support. Your server is ready minutes after payment."],
  ["Yes. Shared and reseller hosting come with a 7-day money-back guarantee. VPS orders can be refunded pro-rata within the first 3 days.", "VPS orders can be refunded pro-rata within the first 3 days. Open a support ticket from your account to request it."],
];
const OLD_BULLETS = "Free SSL|Daily backups|7-day money-back";

function retireHostingCopy(c: SiteContent): SiteContent {
  const swap = (v: string) => OLD_COPY.find(([old]) => old === v)?.[1] ?? v;
  const slides = c.hero.slides.map((sl) => ({
    ...sl,
    eyebrow: swap(sl.eyebrow),
    text: swap(sl.text),
    bullets: sl.bullets.join("|") === OLD_BULLETS ? ["Full root access", "Ready in minutes", "Pay in Taka"] : sl.bullets,
  }));
  return { ...c, hero: { ...c.hero, slides }, faq: c.faq.map((q) => ({ ...q, a: swap(q.a) })) };
}

export async function getContent(): Promise<SiteContent> {
  try {
    const raw = await fs.readFile(CONTENT_FILE, "utf8");
    // Plans are managed in WHMCS: the page <-> product group map and product details
    // always come from code + WHMCS, never from an old saved admin setting.
    return retireHostingCopy({ ...merge(defaultContent, JSON.parse(raw)), groupMap: seedGroupMap, products: {} });
  } catch {
    return defaultContent;
  }
}

export async function saveContent(content: SiteContent): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${CONTENT_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(content, null, 2), "utf8");
  await fs.rename(tmp, CONTENT_FILE);
}

/* ---------- leads (contact form) ---------- */

export interface Lead {
  id: string;
  at: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  page?: string;
  department?: string;
  /** e.g. the domain to migrate */
  site?: string;
}

const LEADS_FILE = path.join(DATA_DIR, "leads.json");

export async function getLeads(): Promise<Lead[]> {
  try {
    return JSON.parse(await fs.readFile(LEADS_FILE, "utf8")) as Lead[];
  } catch {
    return [];
  }
}

/** one change to leads.json at a time, so a new message and a delete never overwrite each other */
let leadsQueue: Promise<unknown> = Promise.resolve();
function updateLeads(change: (all: Lead[]) => Lead[]): Promise<void> {
  const run = leadsQueue.then(async () => {
    const next = change(await getLeads()).slice(0, 5000);
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${LEADS_FILE}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(next, null, 2), "utf8");
    await fs.rename(tmp, LEADS_FILE);
  });
  leadsQueue = run.catch(() => undefined);
  return run;
}

export async function addLead(lead: Lead): Promise<void> {
  await updateLeads((all) => [lead, ...all]);
}

export async function deleteLead(id: string): Promise<void> {
  await updateLeads((all) => all.filter((l) => l.id !== id));
}
