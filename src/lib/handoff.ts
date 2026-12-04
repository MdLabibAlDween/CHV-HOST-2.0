import "server-only";
import { NextResponse } from "next/server";

/** Escape values placed in the one-time handoff HTML (never build it with raw input). */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shell(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b1020; color: #e7ecf7; font: 15px/1.5 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
  main { width: min(460px, calc(100% - 40px)); background: #131a2d; border: 1px solid #26314d; border-radius: 18px; padding: 28px; box-shadow: 0 24px 70px rgba(0,0,0,.35); }
  h1 { margin: 0 0 8px; font-size: 21px; }
  p { margin: 0 0 18px; color: #aab6d0; }
  a { color: #8ab4ff; }
  button { appearance: none; border: 0; border-radius: 10px; background: #4f7cff; color: white; padding: 11px 18px; font: inherit; font-weight: 600; cursor: pointer; }
  .small { margin: 16px 0 0; font-size: 13px; }
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>`;
}

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Frame-Options": "DENY",
};

export function htmlResponse(html: string): NextResponse {
  return new NextResponse(html, { headers: HEADERS });
}

/** Auto-submitting form that hands the customer to cPanel/Webmail without putting secrets in the URL. */
export function autoPostPage(opts: {
  title: string;
  message: string;
  action: string;
  fields: Record<string, string>;
  backHref: string;
}): string {
  const inputs = Object.entries(opts.fields)
    .map(([name, value]) => `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`)
    .join("\n");
  return shell(
    opts.title,
    `<h1>${escapeHtml(opts.title)}</h1>
<p>${escapeHtml(opts.message)}</p>
<form id="handoff" method="post" action="${escapeHtml(opts.action)}" autocomplete="off">
${inputs}
<noscript><button type="submit">Continue</button></noscript>
</form>
<p class="small"><a href="${escapeHtml(opts.backHref)}">Cancel and go back</a></p>
<script>document.getElementById("handoff").submit();</script>`,
  );
}

export function messagePage(opts: { title: string; message: string; backHref: string }): string {
  return shell(
    opts.title,
    `<h1>${escapeHtml(opts.title)}</h1>
<p>${escapeHtml(opts.message)}</p>
<p class="small"><a href="${escapeHtml(opts.backHref)}">Go back to your service</a></p>`,
  );
}
