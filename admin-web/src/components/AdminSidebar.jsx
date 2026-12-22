import React, { useEffect } from "react";
import { NavLink } from "react-router-dom";
import {
  BookOpen,
  ClipboardList,
  CreditCard,
  Layers,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/overview", label: "Overview", icon: LayoutDashboard },
  { to: "/customers-policies", label: "Customers & Policies", icon: Users },
  { to: "/payments", label: "Payments", icon: CreditCard },
  { to: "/plans", label: "Plans Catalog", icon: Layers },
  { to: "/rag-knowledge", label: "RAG Knowledge", icon: BookOpen },
  { to: "/audit-logs", label: "Audit Logs", icon: ClipboardList },
];

export default function AdminSidebar({
  mobileOpen = false,
  onCloseMobile,
  onLogout,
}) {
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        onCloseMobile?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const content = (
    <div className="flex flex-col h-full bg-navy-900 text-white w-64 overflow-y-auto">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
            <ShieldCheck size={18} className="text-gold-400" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight leading-tight">
              MyLIC Admin
            </p>
            <p className="text-[11px] text-navy-100/70">
              Academic Console · 5.4
            </p>
          </div>
        </div>

        {mobileOpen ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="lg:hidden p-2.5 rounded-lg bg-white/10 hover:bg-white/20"
          >
            <X size={16} />
          </button>
        ) : null}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => onCloseMobile?.()}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? "bg-white/15 text-white border border-white/15"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <Icon size={17} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10">
        <div className="mb-3 px-3 py-2 rounded-xl bg-amber-400/10 border border-amber-300/20">
          <p className="text-[11px] text-gold-300 font-medium leading-4">
            Synthetic Academic Data Only · Admin Console
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-200 hover:bg-rose-500/15 hover:text-white transition"
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {content}
      </aside>

      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      ) : null}
    </>
  );
}
