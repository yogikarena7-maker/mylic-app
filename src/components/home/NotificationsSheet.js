import React from "react";
import { Platform, Pressable, Text, View } from "react-native";
import {
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Receipt,
  Wallet,
  X,
} from "lucide-react-native";
import { useTranslation } from "../../hooks/useTranslation";
import { COLORS } from "../../theme/colors";
import {
  formatDueDate,
  formatINR,
  formatLocalDateFromTimestamp,
  getLocalizedDueLabel,
} from "../../utils/formatters";
import BottomSheetModal from "../common/BottomSheetModal";
import AppButton from "../AppButton";

const MONO_FONT = Platform.select({ android: "monospace", default: "Courier" });

export default function NotificationsSheet({
  feed,
  visible,
  onClose,
  onPayPolicy,
  onOpenReceipt,
  onOpenPolicies,
  onOpenReminderSettings,
}) {
  const { t, isHindi } = useTranslation();
  if (!feed) return null;
  const dateLang = isHindi ? "hi" : "en";

  const { dueAlerts = [], paymentAlerts = [], remindersEnabled } = feed;
  const hasAny = dueAlerts.length > 0 || paymentAlerts.length > 0;

  return (
    <BottomSheetModal visible={visible} onClose={onClose}>
      <View className="pb-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-row items-center gap-2.5 flex-1">
            <View className="w-11 h-11 rounded-full bg-lic-50 border border-lic-100 items-center justify-center">
              <Bell size={20} color={COLORS.lic[700]} />
            </View>
            <View className="flex-1">
              <Text className="font-mukta-semibold text-[11px] uppercase tracking-wider text-lic-600">
                {t("notifications_badge")}
              </Text>
              <Text className="font-mukta-bold text-lg text-lic-900">
                {t("notifications_title")}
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

        <View className="mt-3 rounded-2xl bg-lic-50 border border-lic-100 p-3 flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2 flex-1">
            <BellRing size={15} color={COLORS.lic[700]} />
            <Text className="font-mukta text-xs text-lic-800 flex-1">
              {remindersEnabled
                ? t("notif_reminders_on_note")
                : t("notif_reminders_off_note")}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              onClose?.();
              onOpenReminderSettings?.();
            }}
            accessibilityRole="button"
            hitSlop={6}
            className="px-3 py-2 min-h-[38px] justify-center rounded-full bg-white border border-lic-100"
          >
            <Text className="font-mukta-semibold text-[11px] text-lic-700">
              {t("notif_manage_reminders")}
            </Text>
          </Pressable>
        </View>

        {!hasAny ? (
          <View className="mt-4 rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <Text className="font-mukta-semibold text-sm text-lic-900">
              {t("notif_empty_title")}
            </Text>
            <Text className="font-mukta text-xs text-slate-600 mt-1 leading-5">
              {t("notifications_none")}
            </Text>
          </View>
        ) : null}

        {dueAlerts.length > 0 ? (
          <View className="mt-4">
            <Text className="font-mukta-semibold text-xs uppercase tracking-wider text-slate-500 mb-2">
              {t("notif_section_due")} ({dueAlerts.length})
            </Text>
            <View className="gap-2.5">
              {dueAlerts.map((item) => (
                <View
                  key={item.id}
                  className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3.5"
                >
                  <View className="flex-row items-start justify-between gap-2">
                    <View className="flex-1">
                      <View className="flex-row items-center gap-1">
                        <Clock size={12} color="#b45309" />
                        <Text className="font-mukta-semibold text-[11px] uppercase tracking-wider text-amber-700">
                          {getLocalizedDueLabel(item.dueDate, t)}
                        </Text>
                      </View>
                      <Text className="font-mukta-bold text-sm text-lic-900 mt-0.5">
                        {item.planName}
                      </Text>
                      <Text className="font-mukta text-xs text-slate-600">
                        {item.syntheticPolicyNo} ·{" "}
                        {formatDueDate(item.dueDate, dateLang)}
                      </Text>
                    </View>
                    <Text className="font-mukta-bold text-base text-lic-800">
                      {formatINR(item.amount)}
                    </Text>
                  </View>

                  <View className="mt-3 flex-row gap-2">
                    <Pressable
                      onPress={() => {
                        onClose?.();
                        onPayPolicy?.(item.policy);
                      }}
                      accessibilityRole="button"
                      className="flex-1 rounded-xl bg-lic-700 active:bg-lic-800 py-2.5 min-h-[44px] flex-row items-center justify-center gap-1.5"
                    >
                      <Wallet size={13} color="#ffffff" />
                      <Text className="font-mukta-semibold text-xs text-white">
                        {t("action_pay")}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        onClose?.();
                        onOpenPolicies?.();
                      }}
                      accessibilityRole="button"
                      className="px-3.5 rounded-xl bg-white border border-slate-200 py-2.5 min-h-[44px] items-center justify-center"
                    >
                      <Text className="font-mukta-semibold text-xs text-lic-700">
                        {t("go_to_policies")}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {paymentAlerts.length > 0 ? (
          <View className="mt-4">
            <Text className="font-mukta-semibold text-xs uppercase tracking-wider text-slate-500 mb-2">
              {t("notif_section_payments")} ({paymentAlerts.length})
            </Text>
            <View className="gap-2">
              {paymentAlerts.map((item) => (
                <View
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 flex-row items-center justify-between gap-2"
                >
                  <View className="flex-row items-start gap-2.5 flex-1">
                    <CheckCircle2
                      size={16}
                      color="#059669"
                      style={{ marginTop: 2 }}
                    />
                    <View className="flex-1">
                      <Text className="font-mukta-semibold text-sm text-lic-900">
                        {item.planName}
                      </Text>
                      <Text
                        style={{ fontFamily: MONO_FONT }}
                        className="text-[11px] text-slate-500 mt-0.5"
                      >
                        {item.referenceId}
                      </Text>
                      <Text className="font-mukta text-[11px] text-slate-600">
                        {formatLocalDateFromTimestamp(item.paidAt, dateLang)} ·{" "}
                        {formatINR(item.amount)}
                      </Text>
                    </View>
                  </View>

                  {item.policy ? (
                    <Pressable
                      onPress={() => {
                        onClose?.();
                        onOpenReceipt?.(item.policy, item.payment);
                      }}
                      accessibilityRole="button"
                      className="px-3 py-2 min-h-[40px] rounded-xl bg-lic-50 border border-lic-100 flex-row items-center gap-1"
                    >
                      <Receipt size={12} color={COLORS.lic[700]} />
                      <Text className="font-mukta-semibold text-[11px] text-lic-700">
                        {t("action_receipt")}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View className="mt-5">
          <AppButton title={t("close")} onPress={onClose} />
        </View>
      </View>
    </BottomSheetModal>
  );
}
