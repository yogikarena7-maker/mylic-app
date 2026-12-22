import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function ErrorState({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-rose-900">
            Unable to load data
          </h3>
          <p className="text-xs text-rose-700 mt-0.5">{message}</p>
        </div>
      </div>

      {typeof onRetry === "function" ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition shrink-0"
        >
          <RefreshCw size={13} />
          Retry
        </button>
      ) : null}
    </div>
  );
}
