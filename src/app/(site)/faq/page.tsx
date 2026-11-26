import type { Metadata } from "next";
import Link from "next/link";
import { FAQ_CATEGORIES, publicFaq, RETIRED_FAQ_CATEGORIES, getContent } from "@/lib/content";
import { FaqBrowser } from "@/components/FaqBrowser";
import { CtaBand } from "@/components/CtaBand";

export const metadata: Metadata = {
  title: "Help and FAQ",
  description: "Answers about hosting, BDIX, VPS, domains, payments with bKash and Nagad, refunds and support at CHV Host.",
};

export default async function FaqPage() {
  const content = await getContent();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: publicFaq(content.faq).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="glow-brand pointer-events-none absolute -top-32 left-1/3 h-72 w-96 max-w-[75vw]" aria-hidden />
        <div className="relative mx-auto max-w-3xl px-4 py-14 text-center sm:px-6 lg:py-20">
          <nav className="text-xs text-ink-dim" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-heading">Home</Link> <span aria-hidden>/</span> Help
          </nav>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-heading sm:text-5xl">How can we help?</h1>
          <p className="mt-4 text-ink-dim">Search our answers, or open a ticket and our team will reply. {content.support.hours}.</p>
        </div>
      </section>
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <FaqBrowser items={publicFaq(content.faq)} categories={FAQ_CATEGORIES.filter((c) => !RETIRED_FAQ_CATEGORIES.includes(c))} />
      </div>
      <CtaBand phone={content.contact.phone} title="Still need help?" text="Open a ticket from your account or send us a message. Real people reply, in Bengali or English." />
    </>
  );
}
