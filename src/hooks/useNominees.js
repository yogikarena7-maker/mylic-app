import { useCallback, useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const NOMINEE_COLUMNS = [
  "id",
  "user_id",
  "full_name",
  "relationship",
  "share_percent",
  "is_demo_data",
  "created_at",
].join(", ");

export const NOMINEE_RELATIONSHIPS = [
  "Spouse",
  "Child",
  "Parent",
  "Sibling",
  "Other",
];

function mapNomineeError(err, fallback) {
  const code = String(err?.code || "");
  const msg = String(err?.message || "");
  if (code === "23514" || msg.toLowerCase().includes("cannot exceed 100%")) {
    return "Total nominee share across all nominees cannot exceed 100%.";
  }
  return err?.message || fallback;
}

export function useNominees(userId) {
  const [nominees, setNominees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchNominees = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !userId) {
      setNominees([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: queryError } = await supabase
        .from("nominees")
        .select(NOMINEE_COLUMNS)
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

      if (queryError) {
        setError("Unable to load synthetic nominees. Please retry.");
        return;
      }

      setNominees(Array.isArray(data) ? data : []);
    } catch (_err) {
      setError("Network error while loading nominees. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchNominees();
  }, [fetchNominees]);

  const addNominee = useCallback(
    async ({ fullName, relationship, sharePercent }) => {
      if (!supabase || !userId) {
        return { error: "Session unavailable." };
      }
      const { error: insErr } = await supabase.from("nominees").insert({
        user_id: userId,
        full_name: fullName.trim(),
        relationship,
        share_percent: Number(sharePercent),
        is_demo_data: true,
      });
      if (insErr) {
        return { error: mapNomineeError(insErr, "Failed to add nominee.") };
      }
      await fetchNominees();
      return { error: null };
    },
    [fetchNominees, userId]
  );

  const updateNominee = useCallback(
    async (nomineeId, { fullName, relationship, sharePercent }) => {
      if (!supabase || !userId) {
        return { error: "Session unavailable." };
      }
      const { error: updErr } = await supabase
        .from("nominees")
        .update({
          full_name: fullName.trim(),
          relationship,
          share_percent: Number(sharePercent),
        })
        .eq("id", nomineeId)
        .eq("user_id", userId);
      if (updErr) {
        return { error: mapNomineeError(updErr, "Failed to update nominee.") };
      }
      await fetchNominees();
      return { error: null };
    },
    [fetchNominees, userId]
  );

  const deleteNominee = useCallback(
    async (nomineeId) => {
      if (!supabase || !userId) {
        return { error: "Session unavailable." };
      }
      const { error: delErr } = await supabase
        .from("nominees")
        .delete()
        .eq("id", nomineeId)
        .eq("user_id", userId);
      if (delErr) {
        return { error: mapNomineeError(delErr, "Failed to remove nominee.") };
      }
      await fetchNominees();
      return { error: null };
    },
    [fetchNominees, userId]
  );

  const totalSharePercent = useMemo(
    () => nominees.reduce((sum, n) => sum + Number(n.share_percent || 0), 0),
    [nominees]
  );

  return {
    nominees,
    totalSharePercent,
    loading,
    error,
    refresh: fetchNominees,
    addNominee,
    updateNominee,
    deleteNominee,
  };
}
