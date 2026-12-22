import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, RefreshCw, Search } from "lucide-react";
import AdminLayout from "../components/AdminLayout";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { formatDateTime, formatINR } from "../lib/formatters";
import { supabase } from "../lib/supabase";

const MODE_FILTERS = ["All", "simulated_demo", "razorpay_test"];

export default function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [policiesById, setPoliciesById] = useState({});
  const [policiesWarning, setPoliciesWarning] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("All");

  const loadPayments = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    setPoliciesWarning(null);
    try {
      const [payRes, polRes] = await Promise.all([
        supabase
          .from("payments")
          .select(
            "id, user_id, policy_id, amount, currency, mode, reference_id, status, is_demo_data, paid_at"
          )
          .order("paid_at", { ascending: false })
          .limit(1000),
        supabase
          .from("policies")
          .select("id, synthetic_policy_no, plan_name")
          .limit(1000),
      ]);

      if (payRes.error) {
        setError(payRes.error.message || "Unable to fetch simulated payments.");
        return;
      }

      const map = {};
      if (polRes.error) {
        setPoliciesWarning(
          "Policy lookup failed; synthetic policy numbers could not be joined."
        );
      } else if (Array.isArray(polRes.data)) {
        for (const p of polRes.data) {
          map[p.id] = p;
        }
      }

      setPoliciesById(map);
      setPayments(Array.isArray(payRes.data) ? payRes.data : []);
    } catch {
      setError("Network error while loading payments ledger.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((pay) => {
      if (modeFilter !== "All" && pay.mode !== modeFilter) return false;
      if (!q) return true;
      const pol = policiesById[pay.policy_id];
      return (
        String(pay.reference_id || "").toLowerCase().includes(q) ||
        String(pay.status || "").toLowerCase().includes(q) ||
        String(pol?.synthetic_policy_no || "").toLowerCase().includes(q) ||
        String(pol?.plan_name || "").toLowerCase().includes(q)
      );
    });
  }, [modeFilter, payments, policiesById, search]);

  const columns = [
    {
      key: "reference_id",
      header: "Reference ID",
      render: (r) => (
        <span className="font-mono font-semibold text-navy-800">
          {r.reference_id}
        </span>
      ),
    },
    {
      key: "policy",
      header: "Synthetic Policy",
      render: (r) => {
        const pol = policiesById[r.policy_id];
        return pol ? (
          <span>
            <span className="font-mono text-xs text-slate-700">
              {pol.synthetic_policy_no}
            </span>{" "}
            <span className="text-slate-600">· {pol.plan_name}</span>
          </span>
        ) : (
          "—"
        );
      },
    },
    {
      key: "mode",
      header: "Mode",
      render: (r) => (
        <span className="px-2 py-0.5 rounded-full bg-navy-50 text-navy-700 text-[11px] font-semibold">
          {r.mode}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            r.status === "failed"
              ? "bg-rose-100 text-rose-700"
              : "bg-emerald-100 text-emerald-700"
          }`}
        >
          {r.status}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount (Demo)",
      render: (r) => (
        <span className="font-semibold text-slate-900">
          {formatINR(r.amount)} ({r.currency})
        </span>
      ),
    },
    {
      key: "paid_at",
      header: "Paid At",
      render: (r) => formatDateTime(r.paid_at),
    },
  ];

  return (
    <AdminLayout
      title="Payments Ledger"
      subtitle="Immutable read-only audit view of simulated demonstration payments"
    >
      <div className="space-y-6">
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5">
          <AlertTriangle size={16} className="text-amber-700 shrink-0 mt-0.5" />
          <p className="text-xs font-medium text-amber-900 leading-5">
            Simulated Demo Payments Only — Read-Only Academic Ledger. No
            real-money transactions exist, and modification, deletion, refund,
            or override actions are permanently disabled.
          </p>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="payments-search" className="sr-only">
              Search payments by reference ID, status, policy number, or plan
            </label>
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              id="payments-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference ID, status, policy no., or plan…"
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {MODE_FILTERS.map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={modeFilter === mode}
                onClick={() => setModeFilter(mode)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  modeFilter === mode
                    ? "bg-navy-700 text-white border-navy-700"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {mode}
              </button>
            ))}

            <button
              type="button"
              onClick={loadPayments}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>

        {policiesWarning ? (
          <div
            role="alert"
            className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900 font-medium"
          >
            {policiesWarning}
          </div>
        ) : null}

        {payments.length >= 1000 ? (
          <p className="text-xs text-slate-600 font-medium">
            Showing the 1,000 most recent payment rows.
          </p>
        ) : null}

        {loading && payments.length === 0 ? (
          <LoadingState message="Loading simulated payments ledger…" />
        ) : error ? (
          <ErrorState message={error} onRetry={loadPayments} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={
              payments.length === 0
                ? "No simulated payments recorded yet"
                : "No simulated payments found"
            }
            description={
              payments.length === 0
                ? "Recorded demo payments from the mobile app appear here automatically."
                : "No rows in public.payments matched your current search or mode filter."
            }
          />
        ) : (
          <DataTable
            columns={columns}
            rows={filtered}
            ariaLabel="Simulated payments ledger"
          />
        )}
      </div>
    </AdminLayout>
  );
}
