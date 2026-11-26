export interface ServicePage {
  slug: string;
  menu: "Hosting" | "VPS & RDP" | "Servers";
  title: string;
  short: string;
  headline: string;
  intro: string;
  points: string[];
  /** true when the product is sold by quote rather than fixed plans */
  quote?: boolean;
}

export const SERVICES: ServicePage[] = [
  {
    slug: "web-hosting",
    menu: "Hosting",
    title: "Web Hosting",
    short: "cPanel + LiteSpeed on NVMe",
    headline: "Fast cPanel hosting on NVMe.",
    intro: "LiteSpeed web server, CloudLinux isolation and daily backups on every plan. Start small and upgrade any time.",
    points: ["NVMe SSD storage", "LiteSpeed + LSCache", "CloudLinux isolation", "Free SSL on every site", "Daily backups", "Cloudflare CDN + DDoS protection"],
  },
  {
    slug: "bdix-hosting",
    menu: "Hosting",
    title: "BDIX Hosting",
    short: "Local routes, lower ping in BD",
    headline: "Your site, one hop from your visitors.",
    intro: "BDIX connectivity keeps traffic inside Bangladesh for low latency, with an international uplink for everyone else.",
    points: ["BDIX + international uplink", "NVMe SSD storage", "LiteSpeed web server", "Free SSL", "Daily backups", "Priority restore on Business"],
  },
  {
    slug: "turbo-hosting",
    menu: "Hosting",
    title: "Turbo Hosting",
    short: "More CPU, LSCache tuned",
    headline: "Turbo plans for busy sites.",
    intro: "Up to 6x CPU with priority scheduling, tuned LiteSpeed cache and more NVMe space for WooCommerce and high-traffic sites.",
    points: ["Up to 6x CPU", "Priority CPU scheduling", "LiteSpeed + LSCache", "NVMe SSD storage", "Advanced backups on Max", "Dedicated IP on Max"],
  },
  {
    slug: "wordpress-hosting",
    menu: "Hosting",
    title: "WordPress Hosting",
    short: "One-click WordPress, cached",
    headline: "WordPress, already tuned.",
    intro: "One-click WordPress on LiteSpeed with LSCache, free SSL and daily backups.",
    points: ["One-click WordPress", "LiteSpeed + LSCache", "Free SSL", "Daily backups", "Malware scanning", "Staging-friendly cPanel"],
  },
  {
    slug: "reseller-hosting",
    menu: "Hosting",
    title: "Reseller Hosting",
    short: "WHM, white-label, your brand",
    headline: "Start your own hosting brand.",
    intro: "Full WHM access, white-label branding and custom nameservers. Create cPanel accounts for your clients in minutes.",
    points: ["Full WHM control", "White-label branding", "Custom nameservers", "cPanel for every client", "LiteSpeed + NVMe", "24/7 support"],
  },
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
  {
    slug: "dedicated-server",
    menu: "Servers",
    title: "Dedicated Server",
    short: "Whole machine, custom build",
    headline: "A whole server, built for you.",
    intro: "Tell us your workload and we will quote the right hardware, network and support level.",
    points: ["Custom CPU, RAM and disks", "Dedicated bandwidth", "Hardware monitoring", "Remote hands", "OS of your choice", "Managed option"],
    quote: true,
  },
  {
    slug: "license",
    menu: "Servers",
    title: "Licenses",
    short: "Genuine cPanel and Windows",
    headline: "Genuine licenses, local billing.",
    intro: "cPanel and Windows licenses billed in BDT and activated by our team.",
    points: ["cPanel licenses", "Windows Server licenses", "Pay in BDT", "Fast activation", "Renewal reminders", "Support included"],
  },
  {
    slug: "ivac",
    menu: "Servers",
    title: "IVAC Service",
    short: "Voice automation infrastructure",
    headline: "Infrastructure for voice automation.",
    intro: "Secure, reliable infrastructure for voice automation workloads. Talk to our sales team about your requirements.",
    points: ["Secure infrastructure", "High availability", "Local connectivity", "Custom setup", "Dedicated support", "Monthly billing"],
    quote: true,
  },
];

export const serviceBySlug = (slug: string) => SERVICES.find((s) => s.slug === slug);

/** Text an admin can change per service page (admin: Content, Service pages). */
export interface ServiceOverride {
  title?: string;
  short?: string;
  headline?: string;
  intro?: string;
  points?: string[];
}

/** The service list with the admin's text applied; anything left empty keeps the built-in copy. */
export function servicesWith(overrides: Record<string, ServiceOverride> = {}): ServicePage[] {
  return SERVICES.map((s) => {
    const o = overrides[s.slug] ?? {};
    const points = (o.points ?? []).map((p) => p.trim()).filter(Boolean);
    return {
      ...s,
      title: o.title?.trim() || s.title,
      short: o.short?.trim() || s.short,
      headline: o.headline?.trim() || s.headline,
      intro: o.intro?.trim() || s.intro,
      points: points.length ? points : s.points,
    };
  });
}
