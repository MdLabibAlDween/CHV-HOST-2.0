import Link from "next/link";
import { BrandLogo } from "@/components/LogoMark";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <BrandLogo className="h-24 w-auto opacity-70" />
      <p className="mt-8 font-mono text-sm tracking-widest text-bad uppercase">Error 404 · cable unplugged</p>
      <h1 className="mt-4 font-display text-4xl font-extrabold text-heading sm:text-5xl">This page is not on our servers.</h1>
      <Link href="/" className="btn btn-primary mt-8">Reconnect to home</Link>
    </div>
  );
}
