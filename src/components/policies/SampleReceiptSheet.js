import React from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { AlertTriangle, FileCheck2, X } from "lucide-react-native";
import { useTranslation } from "../../hooks/useTranslation";
import { COLORS } from "../../theme/colors";
import {
  formatINR,
  formatLocalDateFromTimestamp,
  translatePaymentRecordStatus,
  translatePolicyPaymentMode,
} from "../../utils/formatters";
import BottomSheetModal from "../common/BottomSheetModal";
import AppButton from "../AppButton";
import { resolveReceiptPayment } from "../../utils/paymentResponse";

const MONO_FONT = Platform.select({ android: "monospace", default: "Courier" });

export default function SampleReceiptSheet({
  policy,
  payments = [],
  selectedPaymentId = null,
  fallbackPayment = null,
  visible,
  onClose,
}) {
  const { t, isHindi } = useTranslation();
  if (!policy) return null;
  const dateLang = isHindi ? "hi" : "en";
  const latestPayment = resolveReceiptPayment({
    payments,
    paymentId: selectedPaymentId,
    fallbackPayment,
  });

  return (
    <BottomSheetModal visible={visible} onClose={onClose}>
      <View className="pb-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-row items-center gap-2.5 flex-1">
            <View className="w-11 h-11 rounded-full bg-lic-50 border border-lic-100 items-center justify-center">
              <FileCheck2 size={20} color={COLORS.lic[700]} />
            </View>
            <View className="flex-1">
              <Text className="font-mukta-semibold text-[11px] uppercase tracking-wider text-lic-600">
                {t("sim_receipt_eyebrow")}
              </Text>
              <Text className="font-mukta-bold text-lg text-lic-900">
                {policy.plan_name}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("close_receipt")}
            hitSlop={8}
            className="w-11 h-11 rounded-full bg-slate-100 items-center justify-center"
          >
            <X size={18} color={COLORS.textSecondary} />
          </Pressable>
        </View>

        <View className="mt-3 rounded-2xl bg-amber-50 border border-amber-200 p-3 flex-row items-start gap-2">
          <AlertTriangle size={15} color="#b45309" style={{ marginTop: 2 }} />
          <Text className="font-mukta-bold text-[11px] text-amber-900 flex-1 leading-4">
            {t("receipt_watermark")}
          </Text>
        </View>

        {latestPayment ? (
          <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-4 gap-2.5">
            {[
              [t("receipt_ref_id"), latestPayment.reference_id, true],
              [t("receipt_policy_no"), policy.synthetic_policy_no, true],
              [
                t("receipt_paid_amt"),
                `${formatINR(latestPayment.amount)} (${latestPayment.currency})`,
                false,
              ],
              [
                t("receipt_mode"),
                translatePolicyPaymentMode(latestPayment.mode, t),
                false,
              ],
              [
                t("receipt_status"),
                translatePaymentRecordStatus(latestPayment.status, t),
                false,
              ],
              [
                t("receipt_date"),
                formatLocalDateFromTimestamp(latestPayment.paid_at, dateLang),
                false,
              ],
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
          </View>
        ) : (
          <View className="mt-4 rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <Text className="font-mukta-semibold text-sm text-lic-900">
              {t("receipt_none_title")}
            </Text>
            <Text className="font-mukta text-xs text-slate-600 mt-1 leading-5">
              {t("receipt_none_desc", { no: policy.synthetic_policy_no })}
            </Text>
          </View>
        )}

        <View className="mt-5">
          <AppButton title={t("close_receipt")} onPress={onClose} />
        </View>
      </View>
    </BottomSheetModal>
  );
}
