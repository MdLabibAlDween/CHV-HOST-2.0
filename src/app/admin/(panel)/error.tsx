"use client";

/** Friendly fallback for an admin section that failed to render (instead of the generic error page). */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-xl space-y-4 rounded-2xl border border-bad/30 bg-surface p-6">
      <h1 className="text-xl font-bold text-heading">This admin page could not load</h1>
      <p className="text-sm text-ink-dim">
        Something went wrong while loading this section. Try again — if it still fails, reload the page (a new version may have just been deployed while this tab was open).
      </p>
      {error.digest ? <p className="font-mono text-xs text-ink-dim">Reference: {error.digest}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => reset()} className="btn btn-primary !px-4 !py-2 text-sm">
          Try again
        </button>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">
          Reload page
        </button>
      </div>
    </div>
  );
}
