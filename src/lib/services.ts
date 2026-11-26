export interface ServicePage {
  slug: string;
  menu: "VPS & RDP";
  title: string;
  short: string;
  headline: string;
  intro: string;
  points: string[];
  /** true when the product is sold by quote rather than fixed plans */
  quote?: boolean;
}

/**
 * What the website sells: three kinds of VPS (plus domains on /domains).
 * Slugs stay the same as before so existing links and orders keep working.
 * Pages for products that are no longer sold redirect to the home page (next.config.ts).
 */
export const SERVICES: ServicePage[] = [
  {
    slug: "bdix-vps",
    menu: "VPS & RDP",
    title: "VPS & RDP",
    short: "Linux or Windows, full root access",
    headline: "Root access, local latency.",
    intro: "Virtual servers on the BDIX network with full root access, NVMe storage and the operating system of your choice. Ready minutes after payment.",
    points: ["Full root / admin access", "BDIX connectivity", "NVMe storage", "Linux or Windows", "DDoS protection", "Automatic setup after payment"],
  },
  {
    slug: "windows-rdp",
    menu: "VPS & RDP",
    title: "Windows VPS",
    short: "Windows Server with Remote Desktop",
    headline: "Windows in the cloud, ready for RDP.",
    intro: "Windows Server VPS with Remote Desktop access, ready for trading, automation and remote work.",
    points: ["Windows Server", "Remote Desktop (RDP)", "Full administrator access", "NVMe storage", "BDIX connectivity", "Automatic setup after payment"],
  },
  {
    slug: "managed-vps",
    menu: "VPS & RDP",
    title: "Managed VPS",
    short: "We run the server for you",
    headline: "A VPS without the sysadmin work.",
    intro: "Our team handles updates, security and monitoring so you can focus on your application.",
    points: ["OS and security updates", "Monitoring", "Backups", "Control panel on request", "Expert support", "BDIX connectivity"],
  },
];

/** pages of products the site no longer sells (redirected to the home page) */
export const RETIRED_SLUGS = ["web-hosting", "bdix-hosting", "turbo-hosting", "wordpress-hosting", "reseller-hosting", "dedicated-server", "license", "ivac"];

export const serviceBySlug = (slug: string) => SERVICES.find((s) => s.slug === slug);
