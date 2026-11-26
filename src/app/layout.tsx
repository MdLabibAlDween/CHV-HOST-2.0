import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  metadataBase: new URL("https://chvhost.com"),
  title: {
    default: "CHV Host | BDIX VPS, Windows VPS and Managed VPS in Bangladesh",
    template: "%s | CHV Host",
  },
  description:
    "Linux and Windows VPS on the BDIX network with NVMe storage and full root access, set up automatically after payment. Domains too. Pay with bKash, Nagad, Rocket or card.",
  openGraph: { images: ["/brand/logo.png"], siteName: "CHV Host" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: browser extensions (e.g. ColorZilla adds cz-shortcut-listen)
    // modify <html>/<body> before React loads; this only silences attribute mismatches on these two tags.
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} data-theme="midnight" suppressHydrationWarning>
      <head>
        {/* apply the saved colour theme before first paint, so there is no flash. Default: midnight (set on <html>). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var d=document.documentElement,t=localStorage.getItem("chv-theme");if(t==="indigo")delete d.dataset.theme;else if(t)d.dataset.theme=t;if(localStorage.getItem("chv-fx")==="off")d.dataset.fx="off"}catch(e){}`,
          }}
        />
        {/* Bengali face; next/font cannot self-host this family's files */}
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
