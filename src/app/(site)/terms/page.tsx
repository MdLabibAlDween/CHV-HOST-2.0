import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of service" };

export default function Page() {
  return <LegalPage title="Terms of service" field="terms" />;
}
