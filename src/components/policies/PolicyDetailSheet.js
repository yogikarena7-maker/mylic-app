import React from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { AlertCircle, Receipt, Sparkles, Wallet, X } from "lucide-react-native";
import { useTranslation } from "../../hooks/useTranslation";
import { COLORS } from "../../theme/colors";
import {
  formatDueDate,
  formatINR,
  formatLocalDateFromTimestamp,
  getPolicyVisualMeta,
  translatePaymentRecordStatus,
  translatePolicyPaymentMode,
  translatePolicyStatus,
} from "../../utils/formatters";
import BottomSheetModal from "../common/BottomSheetModal";

const MONO_FONT = Platform.select({ android: "monospace", default: "Courier" });

export default function PolicyDetailSheet({
  policy,
  plans = [],
  payments = [],
  visible,
  onClose,
  onPayPreview,
  onOpenReceipt,
  onAskMitra,
}) {
  const { t, isHindi } = useTranslation();
  if (!policy) return null;
  const dateLang = isHindi ? "hi" : "en";

  const pct =
    policy.total_premiums > 0
      ? Math.round((policy.premiums_paid / policy.total_premiums) * 100)
      : 0;
  const { Icon: PolicyIcon, colors: iconColors } = getPolicyVisualMeta(
    policy,
    plans
  );

  const statusLabel = translatePolicyStatus(policy.status, t);
  const isPaidUp =
    policy.status === "Paid up" ||
    (Number(policy.total_premiums) > 0 &&
      Number(policy.premiums_paid) >= Number(policy.total_premiums));

  return (
    <BottomSheetModal visible={visible} onClose={onClose}>
      <View className="pb-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-row items-center gap-3 flex-1">
            <View
              style={{
                elevation: 3,
                shadowColor: "#1b2150",
                shadowOpacity: 0.14,
                shadowRadius: 5,
                shadowOffset: { width: 0, height: 2 },
              }}
              className="w-11 h-11 rounded-2xl overflow-hidden border border-white/40 shrink-0"
            >
              <LinearGradient
                colors={iconColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                className="w-11 h-11 items-center justify-center"
              >
                <PolicyIcon size={20} color="#ffffff" />
              </LinearGradient>
            </View>

            <View className="flex-1">
              <View className="flex-row items-center gap-2 flex-wrap">
                <View
                  className={`px-2 py-0.5 rounded-full ${
                    policy.status === "Due soon"
                      ? "bg-amber-100"
                      : policy.status === "Paid up"
                        ? "bg-lic-50"
                        : "bg-emerald-100"
                  }`}
                >
                  <Text
                    className={`font-mukta-semibold text-[10px] uppercase tracking-wider ${
                      policy.status === "Due soon"
                        ? "text-amber-700"
                        : policy.status === "Paid up"
                          ? "text-lic-700"
                          : "text-emerald-700"
                    }`}
                  >
                    {statusLabel}
                  </Text>
                </View>
                <Text
                  style={{ fontFamily: MONO_FONT }}
                  className="text-xs text-slate-500"
                >
                  {policy.synthetic_policy_no}
                </Text>
              </View>
              <Text className="font-mukta-bold text-xl text-lic-900 mt-1">
                {policy.plan_name}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("close_policy_details")}
            hitSlop={8}
            className="w-11 h-11 rounded-full bg-slate-100 items-center justify-center"
          >
            <X size={18} color={COLORS.textSecondary} />
          </Pressable>
        </View>

        <View className="mt-3 rounded-2xl bg-amber-50 border border-amber-200 p-3 flex-row items-start gap-2">
          <AlertCircle size={15} color="#b45309" style={{ marginTop: 2 }} />
          <Text className="font-mukta text-xs text-amber-900 flex-1 leading-4">
            {t("policy_detail_notice")}
          </Text>
        </View>

        <View className="mt-4 bg-slate-50 rounded-3xl border border-slate-200 p-4 gap-2.5">
          {[
            [t("sum_assured"), formatINR(policy.sum_assured)],
            [
              t("policy_premium_label", {
                mode: translatePolicyPaymentMode(policy.payment_mode, t),
              }),
              `${formatINR(policy.premium_amount)} (${policy.currency})`,
            ],
            [t("next_due_date"), formatDueDate(policy.next_due_date, dateLang)],
            [
              t("installments_paid"),
              `${policy.premiums_paid} / ${policy.total_premiums} (${pct}%)`,
            ],
          ].map(([k, v]) => (
            <View key={k} className="flex-row items-center justify-between gap-2">
              <Text className="font-mukta text-xs text-slate-600 shrink-0">
                {k}
              </Text>
              <Text className="font-mukta-semibold text-sm text-slate-900 text-right flex-1">
                {v}
              </Text>
            </View>
          ))}
        </View>

        <Text className="font-mukta-semibold text-base text-lic-900 mt-5 mb-2">
          {t("payment_history_demo")}
        </Text>
        {payments.length === 0 ? (
          <View className="rounded-2xl border border-slate-200/80 p-4 bg-white">
            <Text className="font-mukta text-xs text-slate-500 leading-5">
              {t("no_payments_policy")}
            </Text>
          </View>
        ) : (
          <View className="gap-2">
            {payments.map((pay) => (
              <View
                key={pay.id}
                className="rounded-2xl border border-slate-200/80 p-3.5 bg-white flex-row items-center justify-between gap-2"
              >
                <View className="flex-1">
                  <Text
                    style={{ fontFamily: MONO_FONT }}
                    className="text-xs text-lic-800 font-semibold"
                  >
                    {pay.reference_id}
                  </Text>
                  <Text className="font-mukta text-[11px] text-slate-600 mt-0.5">
                    {translatePolicyPaymentMode(pay.mode, t)} ·{" "}
                    {translatePaymentRecordStatus(pay.status, t)} ·{" "}
                    {formatLocalDateFromTimestamp(pay.paid_at, dateLang)}
                  </Text>
                </View>
                <Text className="font-mukta-bold text-sm text-emerald-700">
                  {formatINR(pay.amount)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View className="flex-row gap-2 mt-5">
          <Pressable
            onPress={() => {
              onClose();
              onPayPreview?.(policy);
            }}
            accessibilityRole="button"
            accessibilityState={{ disabled: isPaidUp }}
            className={`flex-1 rounded-2xl py-3 min-h-[44px] flex-row items-center justify-center gap-1.5 ${
              isPaidUp
                ? "bg-slate-200 active:bg-slate-300"
                : "bg-lic-700 active:bg-lic-800"
            }`}
          >
            <Wallet size={15} color={isPaidUp ? "#475569" : "#ffffff"} />
            <Text
              className={`font-mukta-semibold text-xs ${
                isPaidUp ? "text-slate-700" : "text-white"
              }`}
            >
              {t("action_pay")}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onClose();
              onOpenReceipt?.(policy);
            }}
            accessibilityRole="button"
            className="flex-1 rounded-2xl py-3 min-h-[44px] bg-lic-50 active:bg-lic-100 flex-row items-center justify-center gap-1.5"
          >
            <Receipt size={15} color={COLORS.lic[700]} />
            <Text className="font-mukta-semibold text-xs text-lic-700">
              {t("action_receipt")}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onClose();
              onAskMitra?.(
                t("mitra_prompt_explain_policy", { name: policy.plan_name })
              );
            }}
            accessibilityRole="button"
            className="flex-1 rounded-2xl py-3 min-h-[44px] bg-lic-50 active:bg-lic-100 flex-row items-center justify-center gap-1.5"
          >
            <Sparkles size={15} color={COLORS.lic[700]} />
            <Text className="font-mukta-semibold text-xs text-lic-700">
              {t("action_explain")}
            </Text>
          </Pressable>
        </View>
      </View>
    </BottomSheetModal>
  );
}
