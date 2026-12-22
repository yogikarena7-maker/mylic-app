import React from "react";
import { Platform, Pressable, Share, Text, View } from "react-native";
import { AlertTriangle, FileCheck2, Share2, X } from "lucide-react-native";
import { useTranslation } from "../../hooks/useTranslation";
import { COLORS } from "../../theme/colors";
import {
  formatDueDate,
  formatINR,
  formatLocalDateFromTimestamp,
  translatePolicyPaymentMode,
  translatePolicyStatus,
} from "../../utils/formatters";
import { formatPolicyStatementShareText } from "../../utils/policyStatement";
import BottomSheetModal from "../common/BottomSheetModal";
import AppButton from "../AppButton";

const MONO_FONT = Platform.select({ android: "monospace", default: "Courier" });

export default function PolicyStatementSheet({
  statement,
  visible,
  onClose,
  onOpenReceipt,
}) {
  const { t, language } = useTranslation();
  if (!statement) return null;
  const dateLang = language === "hi" ? "hi" : "en";

  const handleShare = async () => {
    try {
      await Share.share({
        title: t("statement_title"),
        message: formatPolicyStatementShareText(statement, language),
      });
    } catch {
      // Share cancelled or unavailable
    }
  };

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
                {t("statement_eyebrow")}
              </Text>
              <Text className="font-mukta-bold text-lg text-lic-900">
                {t("statement_title")}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onClose}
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
            {t("statement_watermark")}
          </Text>
        </View>

        {/* Customer & Totals */}
        <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-4">
          <View className="flex-row items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <View className="flex-1">
              <Text className="font-mukta-bold text-sm text-lic-900">
                {statement.customerName}
              </Text>
              <Text
                style={{ fontFamily: MONO_FONT }}
                className="text-[11px] text-slate-500"
              >
                {statement.customerCode}
              </Text>
            </View>
            <Text className="font-mukta text-[11px] text-slate-600">
              {formatDueDate(statement.generatedDate, dateLang)}
            </Text>
          </View>

          <View className="flex-row mt-3 gap-2">
            <View className="flex-1 rounded-2xl bg-lic-50/60 p-3">
              <Text className="font-mukta text-[11px] text-slate-500">
                {t("statement_total_cover")}
              </Text>
              <Text className="font-mukta-bold text-sm text-lic-900 mt-0.5">
                {formatINR(statement.totalCoverINR)}
              </Text>
              <Text className="font-mukta text-[10px] text-slate-500">
                {t("statement_policies_count", { count: statement.policyCount })}
              </Text>
            </View>
            <View className="flex-1 rounded-2xl bg-emerald-50/70 p-3">
              <Text className="font-mukta text-[11px] text-slate-500">
                {t("statement_total_paid")}
              </Text>
              <Text className="font-mukta-bold text-sm text-emerald-800 mt-0.5">
                {formatINR(statement.totalRecordedDemoPaidINR)}
              </Text>
              <Text className="font-mukta text-[10px] text-slate-500">
                {t("statement_receipts_count", {
                  count: statement.totalPaymentsCount,
                })}
              </Text>
            </View>
          </View>
        </View>

        {/* Policies Summary */}
        <Text className="font-mukta-semibold text-xs uppercase tracking-wider text-slate-500 mt-4 mb-2">
          {t("statement_policies_section")}
        </Text>
        {statement.policyRows.length === 0 ? (
          <View className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <Text className="font-mukta text-xs text-slate-500">
              {t("no_policies_found")}
            </Text>
          </View>
        ) : (
          <View className="gap-2">
            {statement.policyRows.map((row) => (
              <View
                key={row.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="font-mukta-bold text-sm text-lic-900 flex-1">
                    {row.planName}
                  </Text>
                  <Text className="font-mukta-semibold text-xs text-lic-700">
                    {formatINR(row.premiumAmount)} (
                    {translatePolicyPaymentMode(row.paymentMode, t)})
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-2 mt-1">
                  <Text
                    style={{ fontFamily: MONO_FONT }}
                    className="text-[11px] text-slate-600"
                  >
                    {row.syntheticPolicyNo}
                  </Text>
                  <Text className="font-mukta text-[11px] text-slate-600">
                    {t("premiums_paid_progress", {
                      paid: row.premiumsPaid,
                      total: row.totalPremiums,
                    })}
                  </Text>
                </View>
                <Text className="font-mukta text-[11px] text-slate-600 mt-0.5">
                  {t("next_due")}: {formatDueDate(row.nextDueDate, dateLang)} ·{" "}
                  {translatePolicyStatus(row.status, t)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Ledger */}
        <Text className="font-mukta-semibold text-xs uppercase tracking-wider text-slate-500 mt-4 mb-2">
          {t("statement_ledger_section")}
        </Text>
        {statement.ledgerRows.length === 0 ? (
          <View className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <Text className="font-mukta text-xs text-slate-500">
              {t("statement_ledger_empty")}
            </Text>
          </View>
        ) : (
          <View className="gap-2">
            {statement.ledgerRows.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  if (item.policy && onOpenReceipt) {
                    onClose?.();
                    onOpenReceipt(item.policy, item.payment);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel={`${item.referenceId} ${item.planName}`}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 min-h-[52px] flex-row items-center justify-between gap-2 active:bg-slate-50"
              >
                <View className="flex-1">
                  <Text
                    style={{ fontFamily: MONO_FONT }}
                    className="text-xs font-semibold text-lic-800"
                  >
                    {item.referenceId}
                  </Text>
                  <Text className="font-mukta text-[11px] text-slate-600">
                    {item.planName} ·{" "}
                    {formatLocalDateFromTimestamp(
                      item.payment?.paid_at || item.paidAt,
                      dateLang
                    )}
                  </Text>
                </View>
                <Text className="font-mukta-bold text-sm text-emerald-700">
                  {formatINR(item.amount)}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <View className="mt-5 gap-2.5">
          <AppButton
            title={t("statement_share_cta")}
            variant="secondary"
            icon={<Share2 size={16} color={COLORS.lic[700]} />}
            onPress={handleShare}
          />
          <AppButton title={t("close")} onPress={onClose} />
        </View>
      </View>
    </BottomSheetModal>
  );
}
