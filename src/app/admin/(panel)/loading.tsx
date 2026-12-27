/* Instant loading skeleton shown while an admin section is being fetched. */
export default function AdminLoading() {
  return (
    <div className="max-w-6xl animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
      <div className="border-b border-white/10 pb-6">
        <div className="h-8 w-56 max-w-full rounded-lg bg-white/10" />
        <div className="mt-3 h-4 w-[28rem] max-w-full rounded bg-white/5" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl border border-white/10 bg-surface" />
        ))}
      </div>
      <div className="h-72 rounded-2xl border border-white/10 bg-surface" />
    </div>
  );
}
