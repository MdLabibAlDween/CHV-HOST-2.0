"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { checkCredentials, endSession, requireAdmin, startSession } from "@/lib/admin-auth";
import { deleteLead, FAQ_CATEGORIES, getContent, saveContent, type SiteContent } from "@/lib/content";
import { SERVICES, type ServiceOverride } from "@/lib/services";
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

type Section = "home" | "settings" | "faq" | "reviews" | "legal" | "services";
const SECTIONS: Section[] = ["home", "settings", "faq", "reviews", "legal", "services"];
const lines = (v: string, max: number) => v.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, max);
const safeHref = (href: string, fallback: string) => (/^\/(?!\/)/.test(href) || /^https:\/\//.test(href) ? href : fallback);

/** Each admin content page saves only its own part of the site content. */
function applySection(section: Section, c: SiteContent, form: FormData): SiteContent {
  switch (section) {
    case "home":
      return {
        ...c,
        // the home page shows one static hero: the first slide
        hero: {
          slides: c.hero.slides.map((s, i) =>
            i !== 0
              ? s
              : {
                  ...s,
                  eyebrow: str(form, "hero.eyebrow"),
                  title: str(form, "hero.title") || s.title,
                  text: str(form, "hero.text"),
                  bullets: lines(str(form, "hero.bullets"), 5),
                  cta: str(form, "hero.cta") || s.cta,
                  href: safeHref(str(form, "hero.href"), s.href),
                },
          ),
        },
        stats: {
          customers: str(form, "stats.customers"),
          websites: str(form, "stats.websites"),
          uptime: str(form, "stats.uptime"),
          support: str(form, "stats.support"),
        },
        homeText: {
          plansTitle: str(form, "homeText.plansTitle") || c.homeText.plansTitle,
          plansSub: str(form, "homeText.plansSub"),
          ctaTitle: str(form, "homeText.ctaTitle") || c.homeText.ctaTitle,
          ctaText: str(form, "homeText.ctaText"),
        },
      };
    case "settings":
      return {
        ...c,
        announcement: { enabled: form.get("announcement.enabled") === "on", text: str(form, "announcement.text"), href: str(form, "announcement.href") },
        contact: { phone: str(form, "contact.phone"), email: str(form, "contact.email"), whatsapp: str(form, "contact.whatsapp"), address: str(form, "contact.address") },
        social: { facebook: str(form, "social.facebook"), x: str(form, "social.x"), linkedin: str(form, "social.linkedin"), youtube: str(form, "social.youtube") },
        support: { hours: str(form, "support.hours"), response: str(form, "support.response") },
        migration: { enabled: form.get("migration.enabled") === "on", eligible: str(form, "migration.eligible") || c.migration.eligible },
      };
    case "faq":
      return {
        ...c,
        faq: form
          .getAll("faq.q")
          .map((q, i) => ({
            q: String(q).trim().slice(0, 300),
            a: String(form.getAll("faq.a")[i] ?? "").trim().slice(0, 4000),
            category: (FAQ_CATEGORIES as readonly string[]).includes(String(form.getAll("faq.category")[i])) ? String(form.getAll("faq.category")[i]) : FAQ_CATEGORIES[0],
            home: form.getAll("faq.home").map(String).includes(String(i)),
          }))
          .filter((x) => x.q && x.a),
      };
    case "reviews":
      return {
        ...c,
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
      };
    case "legal": {
      // one legal page per form: keep the other two as they are
      const legal = { ...c.legal };
      for (const k of ["terms", "privacy", "refund"] as const) if (form.has(`legal.${k}`)) legal[k] = String(form.get(`legal.${k}`) ?? "").slice(0, 100_000);
      return { ...c, legal };
    }
    case "services": {
      // store only what differs from the built-in text, so improvements to the defaults still show
      const services = { ...c.services };
      for (const sv of SERVICES) {
        if (!form.has(`svc.${sv.slug}.title`)) continue;
        const v = (k: string) => str(form, `svc.${sv.slug}.${k}`);
        const points = lines(v("points"), 10);
        const o: ServiceOverride = {};
        if (v("title") && v("title") !== sv.title) o.title = v("title").slice(0, 60);
        if (v("short") && v("short") !== sv.short) o.short = v("short").slice(0, 80);
        if (v("headline") && v("headline") !== sv.headline) o.headline = v("headline").slice(0, 120);
        if (v("intro") && v("intro") !== sv.intro) o.intro = v("intro").slice(0, 600);
        if (points.length && points.join("|") !== sv.points.join("|")) o.points = points.map((p) => p.slice(0, 80));
        if (Object.keys(o).length) services[sv.slug] = o;
        else delete services[sv.slug];
      }
      return { ...c, services };
    }
  }
}

export async function saveSectionAction(form: FormData) {
  await requireAdmin();
  const section = str(form, "section") as Section;
  if (!SECTIONS.includes(section)) redirect("/admin/content");
  const c = await getContent();
  await saveContent(applySection(section, c, form));
  revalidatePath("/", "layout");
  const back = str(form, "back");
  const target = /^\/admin\/content(\/[a-z-]+)?(\?page=[a-z]+)?$/.test(back) ? back : "/admin/content/" + section;
  redirect(`${target}${target.includes("?") ? "&" : "?"}saved=1`);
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
  // drop cached plan lists and pages so a shown plan is back on the site straight away
  revalidateTag("catalog");
  revalidatePath("/", "layout");
}
