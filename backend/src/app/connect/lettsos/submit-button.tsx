"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  plain = false,
}: {
  children: React.ReactNode;
  plain?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`w-full rounded-lg py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${
        plain
          ? "border border-gray-200 text-gray-800 hover:bg-gray-50"
          : "bg-indigo-600 text-white hover:bg-indigo-700"
      }`}
    >
      {pending ? "Working…" : children}
    </button>
  );
}
