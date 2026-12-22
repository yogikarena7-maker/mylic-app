import React from "react";
import { Menu, Shield } from "lucide-react";

export default function AdminHeader({ title, subtitle, adminEmail, onOpenMobileMenu }) {
  return (
    <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          <Menu size={18} />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-slate-900 truncate">{title}</h1>
          {subtitle ? (
            <p className="text-xs text-slate-500 truncate">{subtitle}</p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-navy-50 border border-navy-100 text-xs font-semibold text-navy-800">
          <Shield size={13} className="text-navy-700" />
          <span className="hidden sm:inline">{adminEmail || "Admin"}</span>
          <span className="sm:hidden">Admin</span>
        </span>
      </div>
    </header>
  );
}
