import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/AuthForms";
import { getCustomer, safeNext } from "@/lib/session";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCustomer()) redirect(next);
  return (
    <div className="mx-auto max-w-2xl px-4 pt-16 lg:pt-24">
      <h1 className="font-display text-3xl font-bold text-heading">Create your account</h1>
      <p className="mt-2 text-ink-dim">One account for ordering, billing and support.</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <RegisterForm next={next} />
      </div>
      <p className="mt-6 text-center text-sm text-ink-dim">
        Already a customer? <Link href={`/login?next=${encodeURIComponent(next)}`} className="text-blue-400 hover:text-heading">Log in</Link>
      </p>
    </div>
  );
}
