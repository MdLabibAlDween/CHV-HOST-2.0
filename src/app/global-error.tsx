"use client";

import { useEffect, type CSSProperties } from "react";

/**
 * Last-resort error screen. Most failures here happen right after a new version is deployed
 * while an old tab is still open (its server action ids / chunks no longer exist), so the page
 * reloads itself once to pick up the fresh build; if the error persists the buttons are shown.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    try {
      const KEY = "chv_err_reload_at";
      const last = Number(sessionStorage.getItem(KEY) || "0");
      if (Date.now() - last > 20_000) {
        sessionStorage.setItem(KEY, String(Date.now()));
        window.location.reload();
      }
    } catch {
      /* storage blocked: just show the screen */
    }
  }, [error]);

  return (
    <html lang="en">
      <body style={bodyStyle}>
        <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={cardStyle}>
            <h1 style={{ margin: 0, color: "#f1f5f9", fontSize: 22, fontWeight: 800 }}>Something went wrong</h1>
            <p style={{ margin: "10px 0 0", fontSize: 14, lineHeight: 1.6 }}>
              The page could not be loaded. Reloading usually fixes it — this also happens for a moment right after an update goes live.
            </p>
            {error?.digest ? <p style={refStyle}>Reference: {error.digest}</p> : null}
            <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
              <button type="button" onClick={() => window.location.reload()} style={primaryBtn}>
                Reload page
              </button>
              <button type="button" onClick={() => { window.location.href = "/"; }} style={ghostBtn}>
                Go to home
              </button>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}

const bodyStyle: CSSProperties = { margin: 0, minHeight: "100vh", background: "#0d1420", color: "#cbd5e1", fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif" };
const cardStyle: CSSProperties = { maxWidth: 460, width: "100%", background: "#141d2d", border: "1px solid rgba(255,255,255,.1)", borderRadius: 20, padding: 28 };
const refStyle: CSSProperties = { margin: "12px 0 0", fontSize: 12, opacity: 0.7, fontFamily: "ui-monospace, Menlo, Consolas, monospace" };
const baseBtn: CSSProperties = { borderRadius: 10, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer", border: "1px solid rgba(255,255,255,.14)" };
const primaryBtn: CSSProperties = { ...baseBtn, background: "#6047f5", borderColor: "#6047f5", color: "#fff" };
const ghostBtn: CSSProperties = { ...baseBtn, background: "transparent", color: "#e2e8f0" };
