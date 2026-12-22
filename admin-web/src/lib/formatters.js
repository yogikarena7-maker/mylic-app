export function formatINR(amount) {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return "₹0";
  try {
    return `₹${Math.round(num).toLocaleString("en-IN")}`;
  } catch {
    return `₹${Math.round(num)}`;
  }
}

export function formatDate(value) {
  if (!value) return "—";
  return String(value).slice(0, 10);
}

export function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 19);
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}
