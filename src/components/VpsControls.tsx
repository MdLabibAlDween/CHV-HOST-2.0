"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { vpsPowerAction } from "@/app/actions/vps";

const BUTTONS = [
  { action: "start", label: "Start", when: "stopped", confirm: null, d: "M7 5l12 7-12 7z" },
  { action: "restart", label: "Restart", when: "running", confirm: "Restart the server? Anything running on it will be interrupted for a minute.", d: "M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" },
  { action: "stop", label: "Shut down", when: "running", confirm: "Shut down the server? Your websites and apps on it will go offline until you start it again.", d: "M6 6h12v12H6z" },
  { action: "poweroff", label: "Power off", when: "running", confirm: "Force power off? This is like pulling the plug, so unsaved data can be lost. Use Shut down if you can.", d: "M12 3v8M6.4 6.4a8 8 0 1 0 11.2 0" },
] as const;

/** Power buttons for one VPS. Dangerous actions ask first; the page refreshes its status afterwards. */
export function VpsControls({ serviceId, running, disabled }: { serviceId: number; running: boolean; disabled?: boolean }) {
  const [state, action, pending] = useActionState(vpsPowerAction, null);
  const [last, setLast] = useState<string>("");
  const router = useRouter();

  // power changes take a few seconds to show; refresh the status a couple of times
  useEffect(() => {
    if (!state?.ok) return;
    const t = [4000, 12000].map((ms) => window.setTimeout(() => router.refresh(), ms));
    return () => t.forEach(clearTimeout);
  }, [state, router]);

  return (
    <div>
      <form action={action} className="flex flex-wrap gap-2">
        <input type="hidden" name="serviceId" value={serviceId} />
        {BUTTONS.map((b) => {
          const relevant = b.when === (running ? "running" : "stopped");
          return (
            <button
              key={b.action}
              name="action"
              value={b.action}
              disabled={disabled || pending || !relevant}
              onClick={(e) => {
                if (b.confirm && !confirm(b.confirm)) e.preventDefault();
                else setLast(b.action);
              }}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                b.action === "poweroff"
                  ? "border-bad/30 text-bad hover:bg-bad/10"
                  : b.action === "start"
                    ? "border-good/40 bg-good/10 text-good hover:bg-good/20"
                    : "border-white/10 text-heading hover:border-white/25 hover:bg-white/5"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={b.d} />
              </svg>
              {pending && last === b.action ? "Sending..." : b.label}
            </button>
          );
        })}
      </form>
      <div aria-live="polite" className="mt-3 min-h-5 text-sm">
        {state?.ok ? <p className="text-good">{state.ok}</p> : null}
        {state?.error ? <p className="text-bad">{state.error}</p> : null}
      </div>
    </div>
  );
}
