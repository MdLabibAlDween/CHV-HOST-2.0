import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { getContent } from "@/lib/content";

export const metadata: Metadata = { title: "Contact and support", description: "Call, email or message CHV Host. 24/7 sales, billing and support." };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  const [{ subject }, content] = await Promise.all([searchParams, getContent()]);
  return (
    <div className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:pt-24">
      <p className="section-label">Support</p>
      <h1 className="mt-6 font-display text-4xl font-extrabold text-heading sm:text-6xl">We are one message away.</h1>
      <div className="mt-12 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-4">
          {[
            ["Call", content.contact.phone, `tel:${content.contact.phone}`],
            ["Email", content.contact.email, `mailto:${content.contact.email}`],
            ...(content.contact.whatsapp ? [["WhatsApp", content.contact.whatsapp, `https://wa.me/${content.contact.whatsapp.replace(/\D/g, "")}`]] : []),
            ["Support ticket", "Open a ticket", "/account/tickets"],
          ].map(([label, value, href]) => (
            <a key={label} href={href} className="chamfer-frame chamfer block">
              <span className="chamfer-inner chamfer flex items-center justify-between p-5">
                <span>
                  <span className="block font-mono text-xs tracking-widest text-ink-dim uppercase">{label}</span>
                  <span className="mt-1 block text-lg font-semibold text-heading">{value}</span>
                </span>
                <span className="led led-blink" aria-hidden />
              </span>
            </a>
          ))}
          <p className="pt-2 text-sm text-ink-dim">{content.contact.address}</p>
        </div>
        <div className="chamfer-frame chamfer">
          <div className="chamfer-inner chamfer p-6 sm:p-8">
            <ContactForm defaultSubject={subject ?? ""} />
          </div>
        </div>
      </div>
    </div>
  );
}
