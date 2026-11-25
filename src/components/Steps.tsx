export function Steps({ step }: { step: 1 | 2 | 3 }) {
  const steps = ["Cart", "Checkout", "Pay"];
  return (
    <ol className="flex items-center gap-3 text-sm" aria-label="Checkout progress">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-3">
          <span className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs ${i + 1 <= step ? "bg-blue-600 text-white" : "border border-line text-ink-dim"}`}>
            {i + 1}
          </span>
          <span className={i + 1 === step ? "font-semibold text-heading" : "text-ink-dim"}>{s}</span>
          {i < steps.length - 1 ? <span className="h-px w-8 bg-white/15" aria-hidden /> : null}
        </li>
      ))}
    </ol>
  );
}
