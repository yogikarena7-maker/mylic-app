import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, X } from "lucide-react";
import AdminLayout from "../components/AdminLayout";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { formatDateTime } from "../lib/formatters";
import { supabase } from "../lib/supabase";

export default function RagKnowledgePage() {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toggleError, setToggleError] = useState(null);
  const [pendingToggle, setPendingToggle] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadDocs = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    setToggleError(null);
    setNotice(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc("admin_list_rag_documents");
      if (rpcErr) {
        setError(rpcErr.message || "Unable to fetch RAG knowledge documents.");
        return;
      }
      setDocs(Array.isArray(data) ? data : []);
    } catch {
      setError("Network error while loading RAG knowledge base.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  useEffect(() => {
    if (!pendingToggle) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !toggling) {
        setPendingToggle(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingToggle, toggling]);

  const confirmToggle = async () => {
    if (!pendingToggle || toggling) return;
    setToggling(true);
    setToggleError(null);
    setNotice(null);
    const nextActive = !pendingToggle.is_active;

    try {
      const { error: rpcErr } = await supabase.rpc(
        "admin_toggle_rag_document_active",
        {
          p_document_id: pendingToggle.id,
          p_is_active: nextActive,
        }
      );

      if (rpcErr) {
        setToggleError(rpcErr.message || "Failed to toggle RAG document state.");
        setPendingToggle(null);
        return;
      }

      setNotice(
        `Document "${pendingToggle.slug}" is now ${
          nextActive ? "ACTIVE" : "INACTIVE"
        } (audit entry logged).`
      );
      setPendingToggle(null);
      await loadDocs();
      setNotice(
        `Document "${pendingToggle.slug}" is now ${
          nextActive ? "ACTIVE" : "INACTIVE"
        } (audit entry logged).`
      );
    } catch {
      setToggleError("Network error while toggling RAG document.");
      setPendingToggle(null);
    } finally {
      setToggling(false);
    }
  };

  const columns = [
    {
      key: "slug",
      header: "Slug",
      render: (r) => (
        <span className="font-mono font-semibold text-navy-800">{r.slug}</span>
      ),
    },
    {
      key: "title",
      header: "Document Title",
      nowrap: false,
      cellClassName: "min-w-[200px] max-w-xs",
      render: (r) => <span className="font-medium text-slate-900">{r.title}</span>,
    },
    { key: "category", header: "Category" },
    {
      key: "language",
      header: "Lang",
      render: (r) => (
        <span className="uppercase font-mono text-[11px]">{r.language}</span>
      ),
    },
    {
      key: "verification_status",
      header: "Verification",
      nowrap: false,
      render: (r) => (
        <span className="text-xs text-slate-600">
          {r.verification_status || "Prototype Sample"}
        </span>
      ),
    },
    {
      key: "chunk_count",
      header: "Chunks",
      render: (r) => <span className="font-semibold">{r.chunk_count ?? 0}</span>,
    },
    {
      key: "is_active",
      header: "Status",
      render: (r) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            r.is_active
              ? "bg-emerald-100 text-emerald-700"
              : "bg-slate-200 text-slate-600"
          }`}
        >
          {r.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "updated_at",
      header: "Updated",
      render: (r) => formatDateTime(r.updated_at),
    },
    {
      key: "actions",
      header: "Action",
      render: (r) => (
        <button
          type="button"
          onClick={() => setPendingToggle(r)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            r.is_active
              ? "bg-rose-50 hover:bg-rose-100 text-rose-700"
              : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
          }`}
        >
          {r.is_active ? "Deactivate" : "Activate"}
        </button>
      ),
    },
  ];

  return (
    <AdminLayout
      title="RAG Knowledge Base"
      subtitle="Curated Mitra AI documents accessed strictly via SECURITY DEFINER RPCs (no client table grants or Gemini keys)"
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900 font-medium">
            Read inventory & activation toggle only (via admin_toggle_rag_document_active RPC).
            Vector embeddings & ingestion stay restricted to server-side CLI scripts.
          </div>
          <button
            type="button"
            onClick={loadDocs}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition shrink-0"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {notice ? (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-emerald-800"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notice"
              className="p-1 rounded-lg hover:bg-emerald-100"
            >
              <X size={14} />
            </button>
          </div>
        ) : null}

        {toggleError ? (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-rose-800"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="shrink-0" />
              <span>{toggleError}</span>
            </div>
            <button
              type="button"
              onClick={() => setToggleError(null)}
              aria-label="Dismiss error"
              className="p-1 rounded-lg hover:bg-rose-100"
            >
              <X size={14} />
            </button>
          </div>
        ) : null}

        {loading && docs.length === 0 ? (
          <LoadingState message="Loading curated RAG knowledge inventory…" />
        ) : error ? (
          <ErrorState message={error} onRetry={loadDocs} />
        ) : docs.length === 0 ? (
          <EmptyState
            title="No RAG documents ingested"
            description="No rows returned by admin_list_rag_documents."
          />
        ) : (
          <DataTable
            columns={columns}
            rows={docs}
            ariaLabel="RAG knowledge documents"
          />
        )}
      </div>

      {pendingToggle ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rag-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle size={18} className="text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h2 id="rag-confirm-title" className="text-sm font-bold text-slate-900">
                  Confirm RAG Document Activation Change
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-5">
                  Change <strong>{pendingToggle.slug}</strong> from{" "}
                  <strong>{pendingToggle.is_active ? "Active" : "Inactive"}</strong> to{" "}
                  <strong>{!pendingToggle.is_active ? "Active" : "Inactive"}</strong>?
                  Mitra AI retrieval immediately excludes inactive documents, and this
                  action is recorded in the administrator audit log.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={toggling}
                onClick={() => setPendingToggle(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={toggling}
                onClick={confirmToggle}
                className="px-4 py-2 rounded-xl bg-navy-700 hover:bg-navy-800 text-white text-xs font-semibold"
              >
                {toggling ? "Updating…" : "Confirm Change"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AdminLayout>
  );
}
