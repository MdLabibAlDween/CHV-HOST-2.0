import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { getContent } from "@/lib/content";
import { servicesWith } from "@/lib/services";
import { BackToTop } from "@/components/fx";
import { Effects } from "@/components/Effects";
import Script from "next/script";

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
      <Script id="tawk" strategy="lazyOnload">{`var Tawk_API=Tawk_API||{},Tawk_LoadStart=new Date();var lockedY=null;var lockScroll=function(on){var b=document.body,h=document.documentElement;if(on&&lockedY===null){lockedY=window.scrollY;h.style.overflow="hidden";b.style.position="fixed";b.style.top=-lockedY+"px";b.style.left="0";b.style.right="0";b.style.width="100%";}else if(!on&&lockedY!==null){h.style.overflow="";b.style.position="";b.style.top="";b.style.left="";b.style.right="";b.style.width="";window.scrollTo(0,lockedY);lockedY=null;}};Tawk_API.onChatMaximized=function(){lockScroll(true);};Tawk_API.onChatMinimized=function(){lockScroll(false);};Tawk_API.onChatHidden=function(){lockScroll(false);};(function(){var s1=document.createElement("script"),s0=document.getElementsByTagName("script")[0];s1.async=true;s1.src="https://embed.tawk.to/67eb013beb0591190d9dbd6c/default";s1.charset="UTF-8";s1.setAttribute("crossorigin","*");s0.parentNode.insertBefore(s1,s0);})();`}</Script>
    </>
  );
}
