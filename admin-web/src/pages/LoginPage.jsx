import React, { useState } from "react";
import { Navigate } from "react-router-dom";
import { AlertCircle, Lock, ShieldCheck } from "lucide-react";
import { useAdminAuth } from "../context/AdminAuthContext";

export default function LoginPage() {
  const {
    session,
    isAdmin,
    initializing,
    submitting,
    authError,
    clearAuthError,
    signInAdmin,
    isConfigured,
  } = useAdminAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (!initializing && session && isAdmin === true) {
    return <Navigate to="/overview" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !isConfigured) return;
    await signInAdmin({ email, password });
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-navy-900 px-6 py-6 text-white">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                <ShieldCheck size={22} className="text-gold-400" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-300">
                  MyLIC Academic Prototype
                </p>
                <h1 className="text-xl font-bold tracking-tight">
                  Administrator Console
                </h1>
              </div>
            </div>
            <p className="mt-3 text-xs text-white/75 leading-5">
              Restricted to database-provisioned administrators verified via
              server-side RBAC. Ordinary customer accounts are automatically
              rejected.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {authError ? (
              <div
                role="alert"
                className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5"
              >
                <AlertCircle size={17} className="text-rose-600 shrink-0 mt-0.5" />
                <p className="text-xs font-medium text-rose-800 leading-5">
                  {authError}
                </p>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  if (isConfigured) clearAuthError();
                  setEmail(e.target.value);
                }}
                placeholder="admin@example.com"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-700 focus:border-navy-700"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  if (isConfigured) clearAuthError();
                  setPassword(e.target.value);
                }}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-700 focus:border-navy-700"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isConfigured}
              className="w-full rounded-xl bg-navy-700 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold py-2.5 px-4 flex items-center justify-center gap-2 transition"
            >
              <Lock size={15} />
              <span>{submitting ? "Verifying Administrator…" : "Sign In"}</span>
            </button>

            <p className="text-[11px] text-center text-slate-500 pt-2">
              Independent academic project (BCA Semester 6) · Synthetic data
              only · Never affiliated with LIC of India.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
