import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/AccountForms";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 pt-16 lg:pt-24">
      <h1 className="font-display text-3xl font-bold text-heading">Reset your password</h1>
      <p className="mt-2 text-ink-dim">Enter the email you signed up with and we will email you a link to choose a new password.</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <ForgotPasswordForm />
      </div>
      <p className="mt-6 text-center text-sm text-ink-dim">
        Remembered it?{" "}
        <Link href="/login" className="text-blue-400 hover:text-heading">
          Log in
        </Link>
      </p>
    </div>
  );
}
