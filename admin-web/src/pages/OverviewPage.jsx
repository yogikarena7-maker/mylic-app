import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CreditCard,
  Database,
  FileText,
  IndianRupee,
  RefreshCw,
  Users,
} from "lucide-react";
import AdminLayout from "../components/AdminLayout";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import StatCard from "../components/StatCard";
import { formatINR } from "../lib/formatters";
import { supabase } from "../lib/supabase";

export default function OverviewPage() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadMetrics = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: rpcError } = await supabase.rpc(
        "admin_get_overview_metrics"
      );
      if (rpcError) {
        setError(rpcError.message || "Unable to fetch overview metrics.");
        return;
      }
      const row = Array.isArray(data) ? data[0] : data;
      setMetrics(
        row || {
          total_customers: 0,
          total_policies: 0,
          total_payments_amount: 0,
          total_payments_count: 0,
          active_rag_documents: 0,
          total_rag_documents: 0,
          total_rag_chunks: 0,
        }
      );
    } catch {
      setError("Network error while loading overview statistics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  return (
    <AdminLayout
      title="Overview"
      subtitle="Live synthetic statistics from Supabase PostgreSQL & RAG corpus"
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900 font-medium">
            Academic Prototype Scope · Synthetic customer, policy, and payment
            records only
          </div>
          <button
            type="button"
            onClick={loadMetrics}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition shrink-0"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh Metrics
          </button>
        </div>

        {loading && !metrics ? (
          <LoadingState message="Loading live Supabase overview metrics…" />
        ) : error ? (
          <ErrorState message={error} onRetry={loadMetrics} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard
              title="Total Synthetic Customers"
              value={String(metrics?.total_customers ?? 0)}
              subtitle="Rows in public.profiles (demo accounts)"
              icon={Users}
              tone="navy"
            />
            <StatCard
              title="Total Synthetic Policies"
              value={String(metrics?.total_policies ?? 0)}
              subtitle="Demo policies across all accounts"
              icon={FileText}
              tone="navy"
            />
            <StatCard
              title="Simulated Payments (INR)"
              value={formatINR(metrics?.total_payments_amount ?? 0)}
              subtitle="Total demo & test-mode ledger value"
              icon={IndianRupee}
              tone="emerald"
            />
            <StatCard
              title="Simulated Transactions"
              value={String(metrics?.total_payments_count ?? 0)}
              subtitle="Immutable rows in public.payments"
              icon={CreditCard}
              tone="emerald"
            />
            <StatCard
              title="Active RAG Documents"
              value={`${metrics?.active_rag_documents ?? 0} / ${metrics?.total_rag_documents ?? 0}`}
              subtitle="Enabled knowledge documents for Mitra AI"
              icon={BookOpen}
              tone="amber"
            />
            <StatCard
              title="Total RAG Chunks"
              value={String(metrics?.total_rag_chunks ?? 0)}
              subtitle="768-dim pgvector indexed chunks"
              icon={Database}
              tone="amber"
            />
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
