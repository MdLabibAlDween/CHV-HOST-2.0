"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { checkCredentials, endSession, requireAdmin, startSession } from "@/lib/admin-auth";
import { deleteLead, FAQ_CATEGORIES, getContent, saveContent, type SiteContent } from "@/lib/content";
import { allow, clientIp } from "@/lib/rate-limit";
import { clearErrors } from "@/lib/error-log";

export async function loginAction(_prev: string | null, form: FormData): Promise<string | null> {
  const ip = clientIp(await headers());
  if (!allow(`admin-login:${ip}`, 5, 15 * 60_000)) return "Too many attempts. Try again in 15 minutes.";
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (!checkCredentials(email, password)) return "Wrong email or password.";
  await startSession(email);
  redirect("/admin");
}

export async function logoutAction() {
  await endSession();
  redirect("/admin/login");
}

export async function syncNowAction() {
  await requireAdmin();
  revalidateTag("catalog");
  revalidatePath("/", "layout");
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function saveContentAction(form: FormData) {
  await requireAdmin();
  const c = await getContent();
  const next: SiteContent = {
    ...c,
    // the home page shows one static hero: the first slide
    hero: {
      slides: c.hero.slides.map((s, i) => {
        if (i !== 0) return s;
        const href = str(form, "hero.href");
        return {
          ...s,
          eyebrow: str(form, "hero.eyebrow"),
          title: str(form, "hero.title") || s.title,
          text: str(form, "hero.text"),
          bullets: str(form, "hero.bullets").split(/\r?\n/).map((b) => b.trim()).filter(Boolean).slice(0, 5),
          cta: str(form, "hero.cta") || s.cta,
          // only site-relative links or https URLs
          href: /^\/(?!\/)/.test(href) || /^https:\/\//.test(href) ? href : s.href,
        };
      }),
    },
    announcement: {
      enabled: form.get("announcement.enabled") === "on",
      text: str(form, "announcement.text"),
      href: str(form, "announcement.href"),
    },
    contact: {
      phone: str(form, "contact.phone"),
      email: str(form, "contact.email"),
      whatsapp: str(form, "contact.whatsapp"),
      address: str(form, "contact.address"),
    },
    social: {
      facebook: str(form, "social.facebook"),
      x: str(form, "social.x"),
      linkedin: str(form, "social.linkedin"),
      youtube: str(form, "social.youtube"),
    },
    stats: {
      customers: str(form, "stats.customers"),
      websites: str(form, "stats.websites"),
      uptime: str(form, "stats.uptime"),
      support: str(form, "stats.support"),
    },
    support: {
      hours: str(form, "support.hours"),
      response: str(form, "support.response"),
    },
    migration: {
      enabled: form.get("migration.enabled") === "on",
      eligible: str(form, "migration.eligible") || c.migration.eligible,
    },
    faq: form
      .getAll("faq.q")
      .map((q, i) => ({
        q: String(q).trim().slice(0, 300),
        a: String(form.getAll("faq.a")[i] ?? "").trim().slice(0, 4000),
        category: (FAQ_CATEGORIES as readonly string[]).includes(String(form.getAll("faq.category")[i])) ? String(form.getAll("faq.category")[i]) : FAQ_CATEGORIES[0],
        home: form.getAll("faq.home").map(String).includes(String(i)),
      }))
      .filter((f) => f.q && f.a),
    reviews: form
      .getAll("review.name")
      .map((name, i) => {
        const at = (k: string) => String(form.getAll(`review.${k}`)[i] ?? "").trim();
        const idx = String(i);
        return {
          id: at("id") || crypto.randomUUID(),
          name: String(name).trim().slice(0, 80),
          service: at("service").slice(0, 80),
          rating: Math.max(1, Math.min(5, Number(at("rating")) || 5)),
          text: at("text").slice(0, 1500),
          date: at("date").slice(0, 40),
          verified: form.getAll("review.verified").map(String).includes(idx),
          approved: form.getAll("review.approved").map(String).includes(idx),
        };
      })
      .filter((r) => r.name && r.text),
    legal: {
      terms: String(form.get("legal.terms") ?? "").slice(0, 100_000),
      privacy: String(form.get("legal.privacy") ?? "").slice(0, 100_000),
      refund: String(form.get("legal.refund") ?? "").slice(0, 100_000),
    },
  };
  await saveContent(next);
  revalidatePath("/", "layout");
  redirect("/admin/content?saved=1");
}

export async function deleteLeadAction(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  if (/^[A-Za-z0-9-]{1,64}$/.test(id)) await deleteLead(id);
  revalidatePath("/admin/leads");
  revalidatePath("/admin");
}

export async function clearErrorsAction() {
  await requireAdmin();
  await clearErrors();
  revalidatePath("/admin");
}

/** "Show on website" ticks from the dashboard's Plans from WHMCS card. */
export async function saveVisiblePlansAction(form: FormData) {
  await requireAdmin();
  const listed = form.getAll("pid").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const shown = new Set(form.getAll("show").map(Number));
  const c = await getContent();
  // keep hidden ids of products not listed right now (e.g. temporarily missing from WHMCS)
  const keep = (c.hiddenPids ?? []).filter((id) => !listed.includes(id));
  await saveContent({ ...c, hiddenPids: [...keep, ...listed.filter((id) => !shown.has(id))].sort((a, b) => a - b) });
  revalidatePath("/", "layout");
}
