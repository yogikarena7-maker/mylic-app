import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import AdminLayout from "../components/AdminLayout";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { formatDate, formatINR } from "../lib/formatters";
import { supabase } from "../lib/supabase";

const STATUS_FILTERS = ["All", "Due soon", "In force", "Paid up"];

export default function CustomersPoliciesPage() {
  const [profiles, setProfiles] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const [profRes, polRes] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "id, demo_customer_code, profile_badge_label, preferred_language, reminders_enabled, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(1000),
        supabase
          .from("policies")
          .select(
            "id, user_id, plan_id, plan_name, synthetic_policy_no, sum_assured, premium_amount, currency, payment_mode, next_due_date, premiums_paid, total_premiums, status, created_at"
          )
          .order("next_due_date", { ascending: true })
          .limit(1000),
      ]);

      if (profRes.error) {
        setError(profRes.error.message || "Unable to load synthetic profiles.");
        return;
      }
      if (polRes.error) {
        setError(polRes.error.message || "Unable to load synthetic policies.");
        return;
      }

      setProfiles(Array.isArray(profRes.data) ? profRes.data : []);
      setPolicies(Array.isArray(polRes.data) ? polRes.data : []);
    } catch {
      setError("Network error while loading customers & policies.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const codeByUserId = useMemo(() => {
    const map = {};
    for (const p of profiles) {
      map[p.id] = p.demo_customer_code;
    }
    return map;
  }, [profiles]);

  const query = search.trim().toLowerCase();

  const matchingPolicyUserIds = useMemo(() => {
    if (!query && statusFilter === "All") return null;
    const ids = new Set();
    for (const pol of policies) {
      if (statusFilter !== "All" && pol.status !== statusFilter) continue;
      if (!query) {
        ids.add(pol.user_id);
        continue;
      }
      const code = String(codeByUserId[pol.user_id] || "").toLowerCase();
      if (
        code.includes(query) ||
        String(pol.synthetic_policy_no || "").toLowerCase().includes(query) ||
        String(pol.plan_name || "").toLowerCase().includes(query)
      ) {
        ids.add(pol.user_id);
      }
    }
    return ids;
  }, [codeByUserId, policies, query, statusFilter]);

  const filteredProfiles = useMemo(() => {
    if (!query && statusFilter === "All") return profiles;
    return profiles.filter(
      (p) =>
        (statusFilter === "All" &&
          String(p.demo_customer_code || "").toLowerCase().includes(query)) ||
        Boolean(matchingPolicyUserIds?.has(p.id))
    );
  }, [matchingPolicyUserIds, profiles, query, statusFilter]);

  const filteredPolicies = useMemo(() => {
    return policies.filter((pol) => {
      if (statusFilter !== "All" && pol.status !== statusFilter) return false;
      if (!query) return true;
      const code = String(codeByUserId[pol.user_id] || "").toLowerCase();
      return (
        code.includes(query) ||
        String(pol.synthetic_policy_no || "").toLowerCase().includes(query) ||
        String(pol.plan_name || "").toLowerCase().includes(query)
      );
    });
  }, [codeByUserId, policies, query, statusFilter]);

  const profileColumns = [
    {
      key: "demo_customer_code",
      header: "Demo Customer Code",
      render: (r) => (
        <span className="font-mono font-semibold text-navy-800">
          {r.demo_customer_code}
        </span>
      ),
    },
    {
      key: "profile_badge_label",
      header: "Profile Type",
      render: (r) => (
        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
          {r.profile_badge_label}
        </span>
      ),
    },
    {
      key: "preferred_language",
      header: "Language",
      render: (r) => (r.preferred_language === "hi" ? "Hindi (hi)" : "English (en)"),
    },
    {
      key: "reminders_enabled",
      header: "Reminders",
      render: (r) =>
        r.reminders_enabled ? (
          <span className="text-emerald-700 font-semibold">Enabled</span>
        ) : (
          <span className="text-slate-500">Off</span>
        ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (r) => formatDate(r.created_at),
    },
  ];

  const policyColumns = [
    {
      key: "synthetic_policy_no",
      header: "Synthetic Policy No.",
      render: (r) => (
        <span className="font-mono font-semibold text-navy-800">
          {r.synthetic_policy_no}
        </span>
      ),
    },
    {
      key: "customer_code",
      header: "Customer Code",
      render: (r) => (
        <span className="font-mono text-xs text-slate-600">
          {codeByUserId[r.user_id] || "—"}
        </span>
      ),
    },
    {
      key: "plan_name",
      header: "Plan",
      render: (r) => (
        <span className="font-medium text-slate-900">
          {r.plan_name}{" "}
          <span className="text-slate-600 text-[11px]">({r.plan_id || "—"})</span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            r.status === "Due soon"
              ? "bg-amber-100 text-amber-800"
              : r.status === "Paid up"
                ? "bg-navy-50 text-navy-700"
                : "bg-emerald-100 text-emerald-700"
          }`}
        >
          {r.status}
        </span>
      ),
    },
    {
      key: "premium_amount",
      header: "Premium",
      render: (r) => `${formatINR(r.premium_amount)} (${r.payment_mode})`,
    },
    {
      key: "premiums_paid",
      header: "Installments",
      render: (r) => `${r.premiums_paid} / ${r.total_premiums}`,
    },
    {
      key: "next_due_date",
      header: "Next Due",
      render: (r) => formatDate(r.next_due_date),
    },
  ];

  return (
    <AdminLayout
      title="Customers & Policies"
      subtitle="Read-only monitoring of synthetic customer codes and demo policies (zero PII exposed)"
    >
      <div className="space-y-6">
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900 font-medium">
          Read-only view of synthetic customer codes and demo policies (zero PII or client balance overrides permitted).
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="customers-search" className="sr-only">
              Search by customer code, synthetic policy number, or plan name
            </label>
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              id="customers-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer code, policy no., or plan…"
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={statusFilter === st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  statusFilter === st
                    ? "bg-navy-700 text-white border-navy-700"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {st}
              </button>
            ))}

            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>

        {profiles.length >= 1000 || policies.length >= 1000 ? (
          <p className="text-xs text-slate-600 font-medium">
            Showing up to 1,000 records per table.
          </p>
        ) : null}

        {loading && profiles.length === 0 ? (
          <LoadingState message="Loading synthetic customers & policies…" />
        ) : error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : (
          <>
            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-slate-800">
                Synthetic Customers ({filteredProfiles.length})
              </h2>
              {filteredProfiles.length === 0 ? (
                <EmptyState
                  title="No matching synthetic customers"
                  description="No demo customer profiles matched your search."
                />
              ) : (
                <DataTable
                  columns={profileColumns}
                  rows={filteredProfiles}
                  ariaLabel="Synthetic customer profiles"
                />
              )}
            </section>

            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-slate-800">
                Synthetic Policies ({filteredPolicies.length})
              </h2>
              {filteredPolicies.length === 0 ? (
                <EmptyState
                  title="No matching synthetic policies"
                  description="No demo policies matched the selected status and search filters."
                />
              ) : (
                <DataTable
                  columns={policyColumns}
                  rows={filteredPolicies}
                  ariaLabel="Synthetic policies"
                />
              )}
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
