"use client";

import { useFormStatus } from "react-dom";

/** Delete button that asks first; it must sit inside a <form>. */
export function ConfirmButton({ message, label = "Delete" }: { message: string; label?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
      className="rounded-lg border border-bad/40 px-2.5 py-1 text-xs font-semibold text-bad transition hover:bg-bad/10 disabled:opacity-50"
    >
      {pending ? "Deleting…" : label}
    </button>
  );
}
