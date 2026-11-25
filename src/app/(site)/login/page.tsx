import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AuthForms";
import { getCustomer, safeNext } from "@/lib/session";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCustomer()) redirect(next);
  return (
    <div className="mx-auto max-w-md px-4 pt-16 lg:pt-24">
      <h1 className="font-display text-3xl font-bold text-heading">Welcome back</h1>
      <p className="mt-2 text-ink-dim">Log in to manage your services, invoices and support tickets.</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <LoginForm next={next} />
      </div>
      <p className="mt-6 text-center text-sm text-ink-dim">
        New to CHV Host? <Link href={`/register?next=${encodeURIComponent(next)}`} className="text-blue-400 hover:text-heading">Create an account</Link>
      </p>
    </div>
  );
}
