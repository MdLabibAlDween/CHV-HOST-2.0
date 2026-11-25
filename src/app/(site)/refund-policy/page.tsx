import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Refund policy" };

export default function Page() {
  return <LegalPage title="Refund policy" field="refund" />;
}
