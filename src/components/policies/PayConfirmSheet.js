import React from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { AlertTriangle, ShieldCheck, Wallet, X } from "lucide-react-native";
import { useTranslation } from "../../hooks/useTranslation";
import { COLORS } from "../../theme/colors";
import { formatDueDate, formatINR } from "../../utils/formatters";
import { PAYMENT_ERROR_CODES } from "../../utils/paymentResponse";
import BottomSheetModal from "../common/BottomSheetModal";
import AppButton from "../AppButton";

const MONO_FONT = Platform.select({ android: "monospace", default: "Courier" });

export default function PayConfirmSheet({
  policy,
  visible,
  idempotencyKey = "",
  submitting = false,
  errorCode = null,
  errorMessage = null,
  onConfirm,
  onClose,
}) {
  const { t } = useTranslation();
  if (!policy) return null;

  const isPaidUp =
    policy.status === "Paid up" ||
    (Number(policy.total_premiums) > 0 &&
      Number(policy.premiums_paid) >= Number(policy.total_premiums));

  const safeClose = () => {
    if (!submitting) {
      onClose?.();
    }
  };

  return (
    <BottomSheetModal visible={visible} onClose={safeClose}>
      <View className="pb-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-row items-center gap-2.5 flex-1">
            <View className="w-11 h-11 rounded-full bg-lic-50 border border-lic-100 items-center justify-center">
              <Wallet size={20} color={COLORS.lic[700]} />
            </View>
            <View className="flex-1">
              <Text className="font-mukta-semibold text-[11px] uppercase tracking-wider text-lic-600">
                {t("pay_confirm_eyebrow")}
              </Text>
              <Text className="font-mukta-bold text-lg text-lic-900">
                {policy.plan_name}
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
            {t("pay_simulated_notice")}
          </Text>
        </View>

        <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-4 gap-2.5">
          {[
            [t("receipt_policy_no"), policy.synthetic_policy_no, true],
            [t("next_due_date"), formatDueDate(policy.next_due_date), false],
            [
              t("installments_paid"),
              t("premiums_paid_progress", {
                paid: policy.premiums_paid,
                total: policy.total_premiums,
              }),
              false,
            ],
            [t("receipt_mode"), t("pay_mode_simulated_label"), false],
          ].map(([label, val, mono]) => (
            <View
              key={label}
              className="flex-row items-center justify-between gap-2"
            >
              <Text className="font-mukta text-xs text-slate-600 shrink-0">
                {label}
              </Text>
              <Text
                style={mono ? { fontFamily: MONO_FONT } : undefined}
                className="font-mukta-semibold text-xs text-slate-900 text-right flex-1"
              >
                {val}
              </Text>
            </View>
          ))}

          <View className="mt-1 pt-3 border-t border-slate-100 flex-row items-center justify-between gap-2">
            <Text className="font-mukta-semibold text-sm text-lic-900 shrink-0">
              {t("pay_amount_due")}
            </Text>
            <Text className="font-mukta-bold text-xl text-lic-800 text-right flex-1">
              {formatINR(policy.premium_amount)} ({policy.currency || "INR"})
            </Text>
          </View>
        </View>

        <View className="mt-3 flex-row items-center gap-2 px-1">
          <ShieldCheck size={14} color={COLORS.lic[600]} />
          <Text className="font-mukta text-[11px] text-slate-600 flex-1 leading-4">
            {t("pay_server_authority_note")}
          </Text>
        </View>

        {idempotencyKey ? (
          <Text
            style={{ fontFamily: MONO_FONT }}
            className="mt-1 px-1 text-[10px] text-slate-500"
            numberOfLines={1}
          >
            {t("pay_attempt_key_label")}: {idempotencyKey}
          </Text>
        ) : null}

        {errorMessage ? (
          <View
            accessibilityLiveRegion="polite"
            className="mt-3 rounded-2xl bg-rose-50 border border-rose-200 p-3"
          >
            <Text className="font-mukta-semibold text-xs text-rose-800 leading-5">
              {errorMessage}
            </Text>
          </View>
        ) : null}

        <View className="mt-5 gap-2.5">
          <AppButton
            title={
              submitting
                ? t("pay_confirm_processing")
                : errorCode === PAYMENT_ERROR_CODES.IDEMPOTENCY_CONFLICT
                  ? t("pay_conflict_reset_cta")
                  : errorMessage
                    ? t("pay_retry_cta")
                    : t("pay_confirm_cta", {
                        amount: formatINR(policy.premium_amount),
                      })
            }
            onPress={onConfirm}
            loading={submitting}
            disabled={isPaidUp}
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
