import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminConfigured, currentAdmin } from "@/lib/admin-auth";
import { LoginForm } from "./LoginForm";
import { BrandLogo } from "@/components/LogoMark";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLogin() {
  if (await currentAdmin()) redirect("/admin");
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-page px-4">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="glow-brand pointer-events-none absolute -top-40 left-1/3 h-96 w-96 max-w-[80vw]" aria-hidden />
      <div className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-surface p-8 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
        <BrandLogo onDark className="h-12 w-auto" priority />
        <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-heading">Admin panel</h1>
        <p className="mt-1 text-sm text-ink-dim">Sign in to manage the website and WHMCS.</p>
        {adminConfigured() ? (
          <LoginForm />
        ) : (
          <p className="mt-6 rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm text-ink">
            Admin login is disabled. Set ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_SECRET (32+ characters) in the server environment.
          </p>
        )}
      </div>
    </div>
  );
}
