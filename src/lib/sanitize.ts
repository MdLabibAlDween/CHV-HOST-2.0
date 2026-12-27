/** Conservative cleanup for announcement HTML written by staff in WHMCS. */
export function sanitizeAnnouncementHtml(html: string): string {
  let out = html;
  out = out.replace(/<(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta|base|svg|math)[\w-]*\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  out = out.replace(/<(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta|base|svg|math)\b[^>]*\/?>/gi, "");
  out = out.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  out = out.replace(/(href|src)\s*=\s*(?:"\s*(?:javascript|data|vbscript):[^"]*"|'\s*(?:javascript|data|vbscript):[^']*')/gi, '$1="#"');
  return out;
}
