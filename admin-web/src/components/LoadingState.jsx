import React from "react";

export default function LoadingState({ message = "Loading data…" }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-slate-200 bg-white p-8 flex flex-col items-center justify-center text-center"
    >
      <div className="w-7 h-7 rounded-full border-2 border-navy-700 border-t-transparent animate-spin" />
      <p className="mt-3 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
