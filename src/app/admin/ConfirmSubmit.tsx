"use client";

import { useFormStatus } from "react-dom";

/** Submit button with an optional confirmation prompt and pending state. Must sit inside a <form>. */
export function ConfirmSubmit({
  label,
  message,
  className = "btn btn-ghost border border-white/10 !px-4 !py-1.5 text-sm",
  pendingLabel = "Working…",
}: {
  label: string;
  message?: string;
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (message && !confirm(message)) e.preventDefault();
      }}
      className={`${className} disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
