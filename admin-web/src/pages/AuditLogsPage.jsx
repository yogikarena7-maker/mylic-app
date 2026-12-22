import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, ShieldAlert } from "lucide-react";
import AdminLayout from "../components/AdminLayout";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { formatDateTime } from "../lib/formatters";
import { supabase } from "../lib/supabase";

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");

  const loadLogs = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: queryErr } = await supabase
        .from("admin_audit_logs")
        .select("id, admin_user_id, action, target_table, target_id, details, created_at")
        .order("created_at", { ascending: false })
        .limit(100);

      if (queryErr) {
        setError(queryErr.message || "Unable to load administrator audit logs.");
        return;
      }
      setLogs(Array.isArray(data) ? data : []);
    } catch {
      setError("Network error while loading audit logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (row) =>
        String(row.action || "").toLowerCase().includes(q) ||
        String(row.target_table || "").toLowerCase().includes(q) ||
        String(row.target_id || "").toLowerCase().includes(q) ||
        String(row.admin_user_id || "").toLowerCase().includes(q) ||
        JSON.stringify(row.details || {}).toLowerCase().includes(q)
    );
  }, [logs, search]);

  const columns = [
    {
      key: "created_at",
      header: "Timestamp",
      render: (r) => formatDateTime(r.created_at),
    },
    {
      key: "action",
      header: "Action",
      render: (r) => (
        <span className="px-2 py-0.5 rounded-full bg-navy-50 text-navy-800 font-mono text-[11px] font-semibold">
          {r.action}
        </span>
      ),
    },
    {
      key: "target",
      header: "Target",
      render: (r) => (
        <span className="font-mono text-xs text-slate-700">
          {r.target_table} · {r.target_id || "—"}
        </span>
      ),
    },
    {
      key: "details",
      header: "Details",
      nowrap: false,
      cellClassName: "max-w-md",
      render: (r) => (
        <span className="font-mono text-[11px] text-slate-600 break-words">
          {JSON.stringify(r.details || {})}
        </span>
      ),
    },
    {
      key: "admin_user_id",
      header: "Admin ID",
      render: (r) => (
        <span className="font-mono text-[11px] text-slate-500">
          {String(r.admin_user_id || "").slice(0, 8)}…
        </span>
      ),
    },
  ];

  return (
    <AdminLayout
      title="Audit Logs"
      subtitle="Append-only security trail recorded inside SECURITY DEFINER admin RPCs"
    >
      <div className="space-y-6">
        <div className="rounded-2xl bg-slate-100 border border-slate-200 p-3.5 flex items-start gap-2.5">
          <ShieldAlert size={16} className="text-navy-700 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-700 leading-5">
            Immutable Audit Trail: Direct client inserts, updates, and deletes are
            blocked by PostgreSQL table privileges and RLS. Entries are created
            exclusively when administrators run audited RPCs.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="audit-search" className="sr-only">
              Filter audit logs by action, table, target ID, details, or admin ID
            </label>
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              id="audit-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by action, table, target ID, or details…"
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>

          <button
            type="button"
            onClick={loadLogs}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition shrink-0"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {logs.length >= 100 ? (
          <p className="text-xs text-slate-600 font-medium">
            Showing the 100 most recent audit log entries.
          </p>
        ) : null}

        {loading && logs.length === 0 ? (
          <LoadingState message="Loading administrator audit logs…" />
        ) : error ? (
          <ErrorState message={error} onRetry={loadLogs} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={
              logs.length === 0
                ? "No audit log entries yet"
                : "No matching audit log entries"
            }
            description={
              logs.length === 0
                ? "Audit rows appear automatically whenever an administrator updates plan metadata or toggles RAG document activation."
                : "No audit entries within the latest 100 rows matched your filter."
            }
          />
        ) : (
          <DataTable
            columns={columns}
            rows={filtered}
            ariaLabel="Administrator audit logs"
          />
        )}
      </div>
    </AdminLayout>
  );
}
