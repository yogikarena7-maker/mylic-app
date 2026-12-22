import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Pencil, RefreshCw, Star, X } from "lucide-react";
import AdminLayout from "../components/AdminLayout";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { formatDate } from "../lib/formatters";
import { supabase } from "../lib/supabase";

export default function PlansPage() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingPlan, setEditingPlan] = useState(null);
  const [formState, setFormState] = useState({
    tag: "",
    summary: "",
    is_popular: false,
    verification_status: "",
    source_url: "",
  });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [notice, setNotice] = useState(null);

  const loadPlans = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const { data, error: queryErr } = await supabase
        .from("plans")
        .select(
          "id, plan_number, name, category, tag, summary, demo_rate, is_popular, verification_status, source_url, updated_at"
        )
        .order("sort_order", { ascending: true });

      if (queryErr) {
        setError(queryErr.message || "Unable to fetch prototype plans.");
        return;
      }
      setPlans(Array.isArray(data) ? data : []);
    } catch {
      setError("Network error while loading plans catalog.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  useEffect(() => {
    if (!editingPlan) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !saving) {
        setEditingPlan(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingPlan, saving]);

  const updateFormField = (field, value) => {
    setSaveError(null);
    setFormState((s) => ({ ...s, [field]: value }));
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (saving) return;
    const tag = formState.tag.trim();
    const summary = formState.summary.trim();
    const verificationStatus = formState.verification_status.trim();
    const sourceUrl = formState.source_url.trim();

    if (!tag || tag.length > 60) {
      setSaveError("Badge tag is required (1–60 characters).");
      return;
    }
    if (!summary || summary.length > 1000) {
      setSaveError("Plan summary is required (1–1000 characters).");
      return;
    }
    if (!verificationStatus || verificationStatus.length > 120) {
      setSaveError("Verification status is required (1–120 characters).");
      return;
    }
    if (sourceUrl) {
      try {
        const parsed = new URL(sourceUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          setSaveError("Official reference URL must use http:// or https://.");
          return;
        }
      } catch {
        setSaveError("Enter a valid reference URL starting with https:// or http://.");
        return;
      }
    }
    setSaveError(null);
    setConfirmOpen(true);
  };

  const openEdit = (plan) => {
    setNotice(null);
    setSaveError(null);
    setConfirmOpen(false);
    setEditingPlan(plan);
    setFormState({
      tag: plan.tag || "",
      summary: plan.summary || "",
      is_popular: Boolean(plan.is_popular),
      verification_status: plan.verification_status || "",
      source_url: plan.source_url || "",
    });
  };

  const handleConfirmSave = async () => {
    if (!editingPlan || saving) return;
    setSaving(true);
    setSaveError(null);

    try {
      const { error: rpcErr } = await supabase.rpc("admin_update_plan_metadata", {
        p_plan_id: editingPlan.id,
        p_tag: formState.tag.trim(),
        p_summary: formState.summary.trim(),
        p_is_popular: Boolean(formState.is_popular),
        p_verification_status: formState.verification_status.trim(),
        p_source_url: formState.source_url.trim() || null,
      });

      if (rpcErr) {
        setSaveError(rpcErr.message || "Failed to update plan metadata.");
        setConfirmOpen(false);
        return;
      }

      setConfirmOpen(false);
      setEditingPlan(null);
      await loadPlans();
      setNotice(`Updated metadata for ${editingPlan.name} (audit entry logged).`);
    } catch {
      setSaveError("Network error while saving plan metadata.");
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: "plan_number",
      header: "Plan #",
      render: (r) => (
        <span className="font-mono font-semibold text-navy-800">
          {r.plan_number} ({r.id})
        </span>
      ),
    },
    {
      key: "name",
      header: "Plan Name",
      render: (r) => <span className="font-semibold text-slate-900">{r.name}</span>,
    },
    { key: "category", header: "Category" },
    {
      key: "tag",
      header: "Tag",
      render: (r) => (
        <span className="px-2 py-0.5 rounded-full bg-navy-50 text-navy-700 text-[11px] font-semibold">
          {r.tag}
        </span>
      ),
    },
    {
      key: "is_popular",
      header: "Popular",
      render: (r) =>
        r.is_popular ? (
          <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
            <Star size={12} className="fill-amber-400 text-amber-500" /> Yes
          </span>
        ) : (
          <span className="text-slate-600">No</span>
        ),
    },
    {
      key: "verification_status",
      header: "Verification",
      nowrap: false,
      cellClassName: "max-w-[220px]",
      render: (r) => (
        <span className="text-xs text-slate-600">{r.verification_status}</span>
      ),
    },
    {
      key: "updated_at",
      header: "Updated",
      render: (r) => formatDate(r.updated_at),
    },
    {
      key: "actions",
      header: "Actions",
      render: (r) => (
        <button
          type="button"
          onClick={() => openEdit(r)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-navy-50 hover:bg-navy-100 text-xs font-semibold text-navy-700 transition"
        >
          <Pencil size={12} />
          Edit Metadata
        </button>
      ),
    },
  ];

  return (
    <AdminLayout
      title="Plans Catalog"
      subtitle="Scoped metadata management via admin_update_plan_metadata (rates & IDs locked)"
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900 font-medium">
            Only approved metadata (tag, summary, popular toggle, verification status,
            and reference URL) may be updated. Plan IDs, demo rates, policies, and
            payments cannot be altered here.
          </div>
          <button
            type="button"
            onClick={loadPlans}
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

        {loading && plans.length === 0 ? (
          <LoadingState message="Loading sample LIC plans catalog…" />
        ) : error ? (
          <ErrorState message={error} onRetry={loadPlans} />
        ) : plans.length === 0 ? (
          <EmptyState title="No plans found" description="No rows exist in public.plans." />
        ) : (
          <DataTable columns={columns} rows={plans} ariaLabel="Plans catalog" />
        )}
      </div>

      {editingPlan ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-plan-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 sticky top-0 bg-white z-10">
              <div>
                <h2 id="edit-plan-title" className="text-base font-bold text-slate-900">
                  Edit Plan Metadata — {editingPlan.name}
                </h2>
                <p className="text-xs text-slate-600">
                  Plan #{editingPlan.plan_number} · ID: {editingPlan.id} (logged to audit trail)
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                aria-label="Close plan metadata modal"
                onClick={() => !saving && setEditingPlan(null)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} noValidate className="p-5 space-y-3.5">
              {saveError ? (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 font-medium"
                >
                  {saveError}
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="plan-meta-tag"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Badge Tag (max 60 chars)
                </label>
                <input
                  id="plan-meta-tag"
                  type="text"
                  required
                  maxLength={60}
                  value={formState.tag}
                  onChange={(e) => updateFormField("tag", e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-meta-summary"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Summary (max 1000 chars)
                </label>
                <textarea
                  id="plan-meta-summary"
                  rows={3}
                  required
                  maxLength={1000}
                  value={formState.summary}
                  onChange={(e) => updateFormField("summary", e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-meta-verification"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Verification Status (max 120 chars)
                </label>
                <input
                  id="plan-meta-verification"
                  type="text"
                  required
                  maxLength={120}
                  value={formState.verification_status}
                  onChange={(e) =>
                    updateFormField("verification_status", e.target.value)
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <div>
                <label
                  htmlFor="plan-meta-url"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Official Reference URL (optional, must start with http:// or https://)
                </label>
                <input
                  id="plan-meta-url"
                  type="url"
                  value={formState.source_url}
                  onChange={(e) => updateFormField("source_url", e.target.value)}
                  placeholder="https://licindia.in/..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>

              <label
                htmlFor="plan-meta-popular"
                className="flex items-center gap-2 pt-1 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <input
                  id="plan-meta-popular"
                  type="checkbox"
                  checked={formState.is_popular}
                  onChange={(e) =>
                    updateFormField("is_popular", e.target.checked)
                  }
                  className="rounded border-slate-300 text-navy-700"
                />
                Featured as Popular Plan on Home Screen
              </label>

              {confirmOpen ? (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={15} className="text-amber-700 shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-900 font-medium">
                      Confirm metadata update for <strong>{editingPlan.name}</strong>? This
                      action will immediately reflect in the mobile app and append an
                      immutable entry to the administrator audit log.
                    </p>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmOpen(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleConfirmSave}
                      className="px-3.5 py-1.5 rounded-lg bg-navy-700 text-white text-xs font-semibold disabled:opacity-60"
                    >
                      {saving ? "Saving…" : "Confirm Save"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPlan(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-navy-700 hover:bg-navy-800 text-white text-xs font-semibold"
                  >
                    Review & Save
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      ) : null}
    </AdminLayout>
  );
}
