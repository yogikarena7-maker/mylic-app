import React from "react";

export default function DataTable({
  columns = [],
  rows = [],
  rowKey = "id",
  ariaLabel = "Data table",
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table
          aria-label={ariaLabel}
          className="min-w-full divide-y divide-slate-200 text-left text-sm"
        >
          <thead className="bg-slate-50">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600 whitespace-nowrap"
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {rows.map((row, idx) => (
              <tr
                key={row[rowKey] ?? idx}
                className="hover:bg-slate-50/80 transition-colors"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 text-xs text-slate-700 align-top ${
                      col.nowrap !== false ? "whitespace-nowrap" : "whitespace-normal break-words"
                    } ${col.cellClassName || ""}`}
                  >
                    {col.render ? col.render(row) : row[col.key] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
