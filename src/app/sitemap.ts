import type { MetadataRoute } from "next";
import { SERVICES } from "@/lib/services";

const BASE = "https://chvhost.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: [string, number][] = [
    ["/", 1],
    ["/pricing", 0.9],
    ["/domains", 0.9],
    ...SERVICES.map((s) => [`/${s.slug}`, 0.8] as [string, number]),
    ["/faq", 0.6],
    ["/contact", 0.6],
    ["/terms", 0.2],
    ["/privacy", 0.2],
    ["/refund-policy", 0.2],
  ];
  return pages.map(([path, priority]) => ({ url: `${BASE}${path}`, changeFrequency: "weekly", priority }));
}
