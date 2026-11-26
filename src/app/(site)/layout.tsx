import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { getContent } from "@/lib/content";
import { servicesWith } from "@/lib/services";
import { BackToTop } from "@/components/fx";
import { Effects } from "@/components/Effects";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const content = await getContent();
  const announcement = content.announcement.enabled ? content.announcement : null;
  return (
    <>
      <Header announcement={announcement} services={servicesWith(content.services)} />
      <main>{children}</main>
      <Footer content={content} />
      <BackToTop />
      <Effects />
    </>
  );
}
