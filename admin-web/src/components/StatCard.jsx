import React from "react";

export default function StatCard({ title, value, subtitle, icon: Icon, tone = "navy" }) {
  const toneStyles =
    tone === "emerald"
      ? "bg-emerald-50 text-emerald-700 border-emerald-100"
      : tone === "amber"
        ? "bg-amber-50 text-amber-700 border-amber-100"
        : "bg-navy-50 text-navy-700 border-navy-100";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tracking-tight">
            {value}
          </p>
          {subtitle ? (
            <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        {Icon ? (
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${toneStyles}`}>
            <Icon size={18} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
