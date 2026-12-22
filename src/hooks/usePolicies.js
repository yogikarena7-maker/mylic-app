import { useCallback, useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const POLICY_COLUMNS = [
  "id",
  "user_id",
  "plan_id",
  "plan_name",
  "synthetic_policy_no",
  "sum_assured",
  "premium_amount",
  "currency",
  "payment_mode",
  "next_due_date",
  "premiums_paid",
  "total_premiums",
  "status",
  "is_demo_data",
].join(", ");

const PAYMENT_COLUMNS = [
  "id",
  "user_id",
  "policy_id",
  "amount",
  "currency",
  "mode",
  "idempotency_key",
  "reference_id",
  "status",
  "is_demo_data",
  "paid_at",
].join(", ");

export function usePolicies(userId) {
  const [policies, setPolicies] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchPolicies = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !userId) {
      setPolicies([]);
      setPayments([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [polRes, payRes] = await Promise.all([
        supabase
          .from("policies")
          .select(POLICY_COLUMNS)
          .eq("user_id", userId)
          .order("next_due_date", { ascending: true }),
        supabase
          .from("payments")
          .select(PAYMENT_COLUMNS)
          .eq("user_id", userId)
          .order("paid_at", { ascending: false }),
      ]);

      if (polRes.error) {
        setError("Unable to load your synthetic demo policies. Please retry.");
        return;
      }

      setPolicies(Array.isArray(polRes.data) ? polRes.data : []);
      if (payRes.error) {
        setError(
          "Your policies loaded, but payment receipts could not be fetched. Please retry."
        );
      } else {
        setPayments(Array.isArray(payRes.data) ? payRes.data : []);
      }
    } catch (_err) {
      setError(
        "Network error while loading your policies. Check your connection."
      );
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchPolicies();
  }, [fetchPolicies]);

  const summary = useMemo(() => {
    const totalCover = policies.reduce(
      (sum, p) => sum + Number(p.sum_assured || 0),
      0
    );
    const activeCount = policies.length;
    const nextDuePolicy =
      policies.find((p) => p.status !== "Paid up") || null;

    return { totalCover, activeCount, nextDuePolicy };
  }, [policies]);

  return {
    policies,
    payments,
    totalCover: summary.totalCover,
    activeCount: summary.activeCount,
    nextDuePolicy: summary.nextDuePolicy,
    loading,
    error,
    refresh: fetchPolicies,
  };
}
