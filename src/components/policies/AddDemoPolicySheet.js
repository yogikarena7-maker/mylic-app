import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { AlertTriangle, PlusCircle, ShieldCheck, X } from "lucide-react-native";
import { useAuth } from "../../hooks/useAuth";
import { useTranslation } from "../../hooks/useTranslation";
import { supabase } from "../../lib/supabase";
import {
  ALLOWED_POLICY_MODES,
  POLICY_ADD_ERROR_CODES,
  createSyntheticDemoPolicy,
  estimateDemoPremium,
} from "../../services/policyService";
import { COLORS } from "../../theme/colors";
import { formatINR, translatePlanCategory } from "../../utils/formatters";
import BottomSheetModal from "../common/BottomSheetModal";
import AppButton from "../AppButton";

const COVER_PRESETS = [
  { label: "₹5L", amount: 500000 },
  { label: "₹10L", amount: 1000000 },
  { label: "₹25L", amount: 2500000 },
  { label: "₹50L", amount: 5000000 },
];

const AGE_PRESETS = [25, 30, 35, 42];

function translatePaymentMode(mode, t) {
  if (mode === "Yearly") return t("mode_yearly");
  if (mode === "Monthly") return t("mode_monthly");
  if (mode === "Half-Yearly") return t("mode_half_yearly");
  if (mode === "Quarterly") return t("mode_quarterly");
  return mode;
}

function getLocalizedAddError(errorCode, t) {
  switch (errorCode) {
    case POLICY_ADD_ERROR_CODES.UNAUTHENTICATED:
    case POLICY_ADD_ERROR_CODES.FORBIDDEN:
      return t("add_pol_err_auth");
    case POLICY_ADD_ERROR_CODES.LIMIT_REACHED:
      return t("add_pol_err_limit");
    case POLICY_ADD_ERROR_CODES.RPC_NOT_DEPLOYED:
      return t("add_pol_err_rpc_pending");
    case POLICY_ADD_ERROR_CODES.INVALID_INPUT:
      return t("add_pol_err_invalid");
    default:
      return t("add_pol_err_generic");
  }
}

export default function AddDemoPolicySheet({
  plans = [],
  visible,
  onClose,
  onCreated,
}) {
  const { session, isConfigured } = useAuth();
  const { t } = useTranslation();

  const [selectedPlanId, setSelectedPlanId] = useState(plans[0]?.id || "anand");
  const [sumAssured, setSumAssured] = useState(1000000);
  const [paymentMode, setPaymentMode] = useState("Yearly");
  const [entryAge, setEntryAge] = useState(30);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (visible) {
      setErrorMsg(null);
      if (plans.length > 0 && !plans.some((p) => p.id === selectedPlanId)) {
        setSelectedPlanId(plans[0].id);
      }
    }
  }, [plans, selectedPlanId, visible]);

  const selectedPlan =
    plans.find((p) => p.id === selectedPlanId) || plans[0] || null;
  const previewPremium = estimateDemoPremium({
    demoRate: selectedPlan?.demo_rate,
    sumAssured,
    paymentMode,
    entryAge,
  });

  const safeClose = () => {
    if (!submitting) {
      onClose?.();
    }
  };

  const handleSubmit = async () => {
    if (submitting || !selectedPlanId) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await createSyntheticDemoPolicy({
        planId: selectedPlanId,
        sumAssured,
        paymentMode,
        entryAge,
        session,
        supabaseClient: supabase,
        isConfigured,
      });

      if (!res.ok) {
        setErrorMsg(getLocalizedAddError(res.errorCode, t));
        return;
      }

      onCreated?.(res.policy);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheetModal visible={visible} onClose={safeClose}>
      <View className="pb-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-row items-center gap-2.5 flex-1">
            <View className="w-11 h-11 rounded-full bg-lic-50 border border-lic-100 items-center justify-center">
              <PlusCircle size={20} color={COLORS.lic[700]} />
            </View>
            <View className="flex-1">
              <Text className="font-mukta-semibold text-[11px] uppercase tracking-wider text-lic-600">
                {t("add_pol_eyebrow")}
              </Text>
              <Text className="font-mukta-bold text-lg text-lic-900">
                {t("add_pol_title")}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={safeClose}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel={t("close")}
            hitSlop={8}
            className="w-11 h-11 rounded-full bg-slate-100 items-center justify-center"
          >
            <X size={18} color={COLORS.textSecondary} />
          </Pressable>
        </View>

        <View className="mt-3 rounded-2xl bg-amber-50 border border-amber-200 p-3 flex-row items-start gap-2">
          <AlertTriangle size={15} color="#b45309" style={{ marginTop: 2 }} />
          <Text className="font-mukta-bold text-[11px] text-amber-900 flex-1 leading-4">
            {t("add_pol_synthetic_notice")}
          </Text>
        </View>

        {/* Plan Picker */}
        <Text className="font-mukta-semibold text-xs uppercase tracking-wider text-slate-500 mt-4 mb-2">
          {t("add_pol_select_plan")}
        </Text>
        {plans.length === 0 ? (
          <View className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <Text className="font-mukta text-xs text-slate-600 leading-5">
              {t("no_sample_plans_desc")}
            </Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {plans.map((pl) => {
              const active = pl.id === selectedPlanId;
              return (
                <Pressable
                  key={pl.id}
                  onPress={() => setSelectedPlanId(pl.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  className={`px-3.5 py-2.5 min-h-[48px] justify-center rounded-2xl border ${
                    active
                      ? "bg-lic-700 border-lic-700"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <Text
                    className={`font-mukta-semibold text-xs ${
                      active ? "text-white" : "text-lic-900"
                    }`}
                  >
                    {pl.name}
                  </Text>
                  <Text
                    className={`font-mukta text-[10px] ${
                      active ? "text-white/85" : "text-slate-600"
                    }`}
                  >
                    {translatePlanCategory(pl.category, t)} · #{pl.plan_number}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Sum Assured */}
        <Text className="font-mukta-semibold text-xs uppercase tracking-wider text-slate-600 mt-4 mb-2">
          {t("sum_assured")}
        </Text>
        <View className="flex-row gap-2">
          {COVER_PRESETS.map((preset) => {
            const active = sumAssured === preset.amount;
            return (
              <Pressable
                key={preset.amount}
                onPress={() => setSumAssured(preset.amount)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={`flex-1 py-2.5 min-h-[44px] rounded-xl border items-center justify-center ${
                  active
                    ? "bg-lic-700 border-lic-700"
                    : "bg-white border-slate-200"
                }`}
              >
                <Text
                  className={`font-mukta-semibold text-xs ${
                    active ? "text-white" : "text-lic-800"
                  }`}
                >
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Payment Mode */}
        <Text className="font-mukta-semibold text-xs uppercase tracking-wider text-slate-600 mt-4 mb-2">
          {t("receipt_mode")}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {ALLOWED_POLICY_MODES.map((m) => {
            const active = paymentMode === m;
            return (
              <Pressable
                key={m}
                onPress={() => setPaymentMode(m)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={`px-3.5 py-2.5 min-h-[44px] justify-center rounded-xl border ${
                  active
                    ? "bg-lic-700 border-lic-700"
                    : "bg-white border-slate-200"
                }`}
              >
                <Text
                  className={`font-mukta-semibold text-xs ${
                    active ? "text-white" : "text-lic-800"
                  }`}
                >
                  {translatePaymentMode(m, t)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Entry Age */}
        <Text className="font-mukta-semibold text-xs uppercase tracking-wider text-slate-600 mt-4 mb-2">
          {t("add_pol_entry_age")}
        </Text>
        <View className="flex-row gap-2">
          {AGE_PRESETS.map((ageVal) => {
            const active = entryAge === ageVal;
            return (
              <Pressable
                key={ageVal}
                onPress={() => setEntryAge(ageVal)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={`flex-1 py-2.5 min-h-[44px] rounded-xl border items-center justify-center ${
                  active
                    ? "bg-lic-700 border-lic-700"
                    : "bg-white border-slate-200"
                }`}
              >
                <Text
                  className={`font-mukta-semibold text-xs ${
                    active ? "text-white" : "text-lic-800"
                  }`}
                >
                  {ageVal} {t("yrs_short")}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Preview Summary */}
        <View className="mt-4 rounded-3xl border border-slate-200 bg-lic-50/50 p-4 flex-row items-center justify-between gap-2">
          <View className="flex-1">
            <Text className="font-mukta text-xs text-slate-600">
              {t("add_pol_est_premium")}
            </Text>
            <Text className="font-mukta-bold text-lg text-lic-900">
              {plans.length === 0
                ? "—"
                : `${formatINR(previewPremium)} / ${translatePaymentMode(paymentMode, t)}`}
            </Text>
          </View>
          <ShieldCheck size={20} color={COLORS.lic[700]} />
        </View>

        {errorMsg ? (
          <View
            accessibilityLiveRegion="polite"
            className="mt-3 rounded-2xl bg-rose-50 border border-rose-200 p-3"
          >
            <Text className="font-mukta-semibold text-xs text-rose-800 leading-5">
              {errorMsg}
            </Text>
          </View>
        ) : null}

        <View className="mt-5 gap-2.5">
          <AppButton
            title={
              submitting
                ? t("add_pol_submitting")
                : t("add_pol_submit_cta")
            }
            onPress={handleSubmit}
            loading={submitting}
            disabled={plans.length === 0}
          />
          <AppButton
            title={t("close")}
            variant="outline"
            onPress={safeClose}
            disabled={submitting}
          />
        </View>
      </View>
    </BottomSheetModal>
  );
}
