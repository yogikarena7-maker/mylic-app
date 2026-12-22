import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Download, FileCheck2, Plus, Sparkles, Wallet } from "lucide-react-native";
import { useTranslation } from "../hooks/useTranslation";
import { AMBER_CARD_GRADIENT, COLORS } from "../theme/colors";
import {
  formatCompactINR,
  formatDueDate,
  formatINR,
  getPolicyVisualMeta,
} from "../utils/formatters";
import ScreenHeader from "../components/common/ScreenHeader";
import {
  EmptyStateCard,
  ErrorRetryCard,
  LoadingCard,
} from "../components/common/StateBanner";
import PolicyDetailSheet from "../components/policies/PolicyDetailSheet";
import SampleReceiptSheet from "../components/policies/SampleReceiptSheet";

const MONO_FONT = Platform.select({ android: "monospace", default: "Courier" });

function translateStatus(status, t) {
  if (status === "Due soon") return t("status_due_soon");
  if (status === "Paid up") return t("status_paid_up");
  return t("status_in_force");
}

function translatePaymentMode(mode, t) {
  if (mode === "Yearly") return t("mode_yearly");
  if (mode === "Monthly") return t("mode_monthly");
  if (mode === "Half-Yearly") return t("mode_half_yearly");
  if (mode === "Quarterly") return t("mode_quarterly");
  return mode;
}

export default function PoliciesScreen({
  plansData,
  policiesData,
  askMitra,
  openInfoModal,
  onPayPolicy,
  onOpenStatement,
  onOpenAddPolicy,
}) {
  const insets = useSafeAreaInsets();
  const { t, isHindi } = useTranslation();
  const dateLang = isHindi ? "hi" : "en";
  const plans = plansData?.plans || [];
  const {
    policies,
    payments,
    totalCover,
    activeCount,
    loading,
    error,
    refresh,
  } = policiesData;

  const [refreshing, setRefreshing] = useState(false);
  const [detailPolicy, setDetailPolicy] = useState(null);
  const [receiptPolicy, setReceiptPolicy] = useState(null);

  const paymentsByPolicy = useMemo(() => {
    const map = {};
    for (const pay of payments) {
      if (!map[pay.policy_id]) {
        map[pay.policy_id] = [];
      }
      map[pay.policy_id].push(pay);
    }
    return map;
  }, [payments]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handlePayPreview = (policy) => {
    if (typeof onPayPolicy === "function") {
      onPayPolicy(policy);
      return;
    }
    openInfoModal({
      title: t("policy_pay_title"),
      badge: t("pay_preview_badge"),
      description: t("policy_pay_desc", {
        plan: policy.plan_name,
        no: policy.synthetic_policy_no,
        amount: formatINR(policy.premium_amount),
        currency: policy.currency,
      }),
    });
  };

  const subtitle = loading
    ? t("policies_subtitle_loading")
    : t("policies_subtitle", {
        count: activeCount,
        cover: formatCompactINR(totalCover),
      });

  return (
    <>
      <View style={{ paddingTop: insets.top }} className="flex-1 bg-[#f6f8fc]">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingBottom: 120 + insets.bottom,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.lic[700]}
              colors={[COLORS.lic[700]]}
            />
          }
        >
        <ScreenHeader title={t("policies_title")} subtitle={subtitle} />

        <View className="px-5 gap-4">
          {loading ? (
            <LoadingCard label={t("policies_loading")} />
          ) : error ? (
            <ErrorRetryCard message={error} onRetry={refresh} />
          ) : policies.length === 0 ? (
            <EmptyStateCard
              title={t("policies_empty_title")}
              description={t("policies_empty_desc")}
            />
          ) : (
            policies.map((p, index) => {
              const pct =
                p.total_premiums > 0
                  ? Math.round((p.premiums_paid / p.total_premiums) * 100)
                  : 0;
              const isHighlighted =
                p.status === "Due soon" ||
                (index === 0 && p.status !== "Paid up");
              const { Icon: PolicyIcon, colors: iconColors } =
                getPolicyVisualMeta(p, plans);

              const cardTopContent = (
                <>
                  <View className="flex-row items-center justify-between gap-2">
                    <View
                      className={`px-2.5 py-0.5 rounded-full ${
                        p.status === "Due soon"
                          ? "bg-amber-100"
                          : p.status === "Paid up"
                            ? "bg-lic-50"
                            : "bg-emerald-100"
                      }`}
                    >
                      <Text
                        className={`font-mukta-semibold text-[10px] uppercase tracking-wider ${
                          p.status === "Due soon"
                            ? "text-amber-700"
                            : p.status === "Paid up"
                              ? "text-lic-700"
                              : "text-emerald-700"
                        }`}
                      >
                        {translateStatus(p.status, t)}
                      </Text>
                    </View>

                    <Text
                      style={{ fontFamily: MONO_FONT }}
                      className="text-xs text-slate-500"
                    >
                      {p.synthetic_policy_no}
                    </Text>
                  </View>

                  {/* Rounded Gradient Policy Emblem + Plan Name */}
                  <View className="flex-row items-center gap-3 mt-2.5">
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
                    <Text
                      style={isHindi ? { includeFontPadding: true } : undefined}
                      className="font-mukta-semibold text-base text-slate-900 flex-1 leading-tight"
                    >
                      {p.plan_name}
                    </Text>
                  </View>

                  <View className="flex-row gap-2 mt-3">
                    <View className="flex-1">
                      <Text className="font-mukta text-xs text-slate-500">
                        {t("sum_assured")}
                      </Text>
                      <Text className="font-mukta-semibold text-xs text-slate-800">
                        {formatINR(p.sum_assured)}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="font-mukta text-xs text-slate-500">
                        {translatePaymentMode(p.payment_mode, t)}
                      </Text>
                      <Text className="font-mukta-semibold text-xs text-slate-800">
                        {formatINR(p.premium_amount)}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="font-mukta text-xs text-slate-500">
                        {t("next_due")}
                      </Text>
                      <Text className="font-mukta-semibold text-xs text-slate-800">
                        {formatDueDate(p.next_due_date, dateLang)}
                      </Text>
                    </View>
                  </View>

                  <View className="mt-3">
                    <View className="flex-row justify-between gap-2 mb-1">
                      <Text className="font-mukta text-[11px] text-slate-600 flex-1">
                        {t("premiums_paid_progress", {
                          paid: p.premiums_paid,
                          total: p.total_premiums,
                        })}
                      </Text>
                      <Text className="font-mukta text-[11px] text-slate-600 shrink-0">
                        {pct}%
                      </Text>
                    </View>
                    <View className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <LinearGradient
                        colors={["#3d4a9a", "#eaa72c"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{
                          width: `${Math.min(100, Math.max(0, pct))}%`,
                          height: 8,
                          borderRadius: 999,
                        }}
                      />
                    </View>
                  </View>
                </>
              );

              return (
                <View
                  key={p.id}
                  style={{
                    elevation: 2,
                    shadowColor: "#1b2150",
                    shadowOpacity: 0.06,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 2 },
                  }}
                  className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden"
                >
                  <Pressable
                    onPress={() => setDetailPolicy(p)}
                    accessibilityRole="button"
                    accessibilityLabel={p.plan_name}
                  >
                    {isHighlighted ? (
                      <LinearGradient
                        colors={AMBER_CARD_GRADIENT}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        className="p-4"
                      >
                        {cardTopContent}
                      </LinearGradient>
                    ) : (
                      <View className="p-4">{cardTopContent}</View>
                    )}
                  </Pressable>

                  <View className="flex-row border-t border-slate-100">
                    <Pressable
                      onPress={() => handlePayPreview(p)}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: p.status === "Paid up" }}
                      className={`flex-1 py-3 min-h-[44px] flex-row items-center justify-center gap-1 ${
                        p.status === "Paid up"
                          ? "opacity-55 active:bg-slate-50"
                          : "active:bg-slate-50"
                      }`}
                    >
                      <Wallet
                        size={14}
                        color={p.status === "Paid up" ? "#64748b" : COLORS.lic[700]}
                      />
                      <Text
                        className={`font-mukta-medium text-xs ${
                          p.status === "Paid up" ? "text-slate-600" : "text-lic-700"
                        }`}
                      >
                        {t("action_pay")}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setReceiptPolicy(p)}
                      accessibilityRole="button"
                      className="flex-1 py-3 min-h-[44px] border-l border-r border-slate-100 flex-row items-center justify-center gap-1 active:bg-slate-50"
                    >
                      <Download size={14} color={COLORS.lic[700]} />
                      <Text className="font-mukta-medium text-xs text-lic-700">
                        {t("action_receipt")}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        askMitra(
                          t("mitra_prompt_explain_policy", { name: p.plan_name })
                        )
                      }
                      accessibilityRole="button"
                      className="flex-1 py-3 min-h-[44px] flex-row items-center justify-center gap-1 active:bg-slate-50"
                    >
                      <Sparkles size={14} color={COLORS.lic[700]} />
                      <Text className="font-mukta-medium text-xs text-lic-700">
                        {t("action_explain")}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}

          {/* Add Existing Policy & Consolidated Statement Actions */}
          <View className="gap-2.5">
            <Pressable
              onPress={() => {
                if (typeof onOpenAddPolicy === "function") {
                  onOpenAddPolicy();
                  return;
                }
                openInfoModal({
                  title: t("link_policy_title"),
                  badge: t("link_policy_badge"),
                  description: t("link_policy_desc"),
                });
              }}
              accessibilityRole="button"
              className="rounded-3xl border-2 border-dashed border-lic-100 py-4 min-h-[48px] flex-row items-center justify-center gap-2 active:bg-lic-50"
            >
              <Plus size={16} color={COLORS.lic[600]} />
              <Text className="font-mukta-semibold text-sm text-lic-600">
                {t("add_existing_policy")}
              </Text>
            </Pressable>

            {typeof onOpenStatement === "function" ? (
              <Pressable
                onPress={onOpenStatement}
                accessibilityRole="button"
                className="rounded-3xl border border-slate-200 bg-white py-3.5 min-h-[48px] flex-row items-center justify-center gap-2 active:bg-slate-50"
              >
                <FileCheck2 size={16} color={COLORS.lic[700]} />
                <Text className="font-mukta-semibold text-xs text-lic-700">
                  {t("statement_title")}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        </ScrollView>
      </View>

      <PolicyDetailSheet
        policy={detailPolicy}
        plans={plans}
        payments={detailPolicy ? paymentsByPolicy[detailPolicy.id] || [] : []}
        visible={Boolean(detailPolicy)}
        onClose={() => setDetailPolicy(null)}
        onPayPreview={handlePayPreview}
        onOpenReceipt={setReceiptPolicy}
        onAskMitra={askMitra}
      />

      <SampleReceiptSheet
        policy={receiptPolicy}
        payments={receiptPolicy ? paymentsByPolicy[receiptPolicy.id] || [] : []}
        visible={Boolean(receiptPolicy)}
        onClose={() => setReceiptPolicy(null)}
      />
    </>
  );
}
