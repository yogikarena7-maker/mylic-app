import React from "react";
import { Pressable, Text, View } from "react-native";
import { Info, X } from "lucide-react-native";
import { COLORS } from "../../theme/colors";
import { useTranslation } from "../../hooks/useTranslation";
import BottomSheetModal from "./BottomSheetModal";
import AppButton from "../AppButton";

export default function DemoInfoModal({
  visible,
  onClose,
  title,
  badge,
  description,
  primaryAction = null,
}) {
  const { t } = useTranslation();
  const resolvedBadge = badge || t("academic_notice");

  return (
    <BottomSheetModal visible={visible} onClose={onClose}>
      <View className="pt-1 pb-2">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-row items-center gap-3 flex-1">
            <View className="w-11 h-11 rounded-full bg-lic-50 border border-lic-100 items-center justify-center">
              <Info size={22} color={COLORS.lic[700]} />
            </View>
            <View className="flex-1">
              <Text className="font-mukta-semibold text-[11px] uppercase tracking-wider text-lic-600">
                {resolvedBadge}
              </Text>
              <Text className="font-mukta-bold text-xl text-lic-900 leading-tight mt-0.5">
                {title}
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

        <View className="mt-4 rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
          <Text className="font-mukta text-sm text-slate-700 leading-6">
            {description}
          </Text>
        </View>

        <View className="mt-5 gap-2.5">
          {primaryAction ? (
            <AppButton
              title={primaryAction.label}
              onPress={() => {
                onClose();
                primaryAction.onPress?.();
              }}
            />
          ) : null}
          <AppButton
            title={primaryAction ? t("dismiss") : t("got_it")}
            variant={primaryAction ? "secondary" : "primary"}
            onPress={onClose}
          />
        </View>
      </View>
    </BottomSheetModal>
  );
}
