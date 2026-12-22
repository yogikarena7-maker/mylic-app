import React from "react";
import { Inbox } from "lucide-react";

export default function EmptyState({
  title = "No records found",
  description = "Nothing matched the current filter.",
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 flex flex-col items-center justify-center text-center">
      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
        <Inbox size={18} />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 text-xs text-slate-500 max-w-sm">{description}</p>
    </div>
  );
}
