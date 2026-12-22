import { useCallback, useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const PLAN_COLUMNS = [
  "id",
  "plan_number",
  "name",
  "category",
  "tag",
  "summary",
  "color_gradient",
  "icon_name",
  "demo_rate",
  "min_age",
  "max_age",
  "term_label",
  "perks",
  "is_popular",
  "sort_order",
  "is_demo_sample",
  "verification_status",
  "source_url",
  "last_verified_at",
].join(", ");

export function usePlans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchPlans = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setPlans([]);
      setError("Supabase is not configured. Unable to load sample plans.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: queryError } = await supabase
        .from("plans")
        .select(PLAN_COLUMNS)
        .order("sort_order", { ascending: true });

      if (queryError) {
        setError("Unable to load prototype sample plans. Please retry.");
        return;
      }

      setPlans(Array.isArray(data) ? data : []);
    } catch (_err) {
      setError("Network error while loading sample plans. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const popularPlans = plans.filter((p) => p.is_popular).slice(0, 5);
  const featuredPlans =
    popularPlans.length > 0 ? popularPlans : plans.slice(0, 5);

  return {
    plans,
    popularPlans: featuredPlans,
    loading,
    error,
    refresh: fetchPlans,
  };
}
