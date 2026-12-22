import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react-native";
import { COLORS } from "../../theme/colors";
import { useTranslation } from "../../hooks/useTranslation";
import AppButton from "../AppButton";

export function LoadingCard({ label }) {
  const { t } = useTranslation();
  return (
    <View className="bg-white rounded-3xl p-5 border border-slate-200/80 items-center gap-2">
      <ActivityIndicator size="small" color={COLORS.lic[700]} />
      <Text className="font-mukta text-xs text-slate-500">
        {label || t("loading_data")}
      </Text>
    </View>
  );
}

export function ErrorRetryCard({ message, onRetry }) {
  const { t } = useTranslation();
  return (
    <View className="bg-amber-50 rounded-3xl p-4 border border-amber-200 gap-3">
      <View className="flex-row items-start gap-2.5">
        <AlertCircle size={18} color="#d97706" />
        <Text className="font-mukta text-xs text-amber-900 flex-1 leading-5">
          {message}
        </Text>
      </View>
      {onRetry ? (
        <AppButton
          title={t("retry")}
          variant="outline"
          onPress={onRetry}
          icon={<RefreshCw size={16} color={COLORS.lic[800]} />}
        />
      ) : null}
    </View>
  );
}

export function EmptyStateCard({ title, description, action = null }) {
  return (
    <View className="bg-white rounded-3xl p-5 border border-slate-200/80 items-center">
      <View className="w-11 h-11 rounded-2xl bg-lic-50 items-center justify-center mb-2">
        <Inbox size={20} color={COLORS.lic[700]} />
      </View>
      <Text className="font-mukta-bold text-base text-lic-900 text-center">
        {title}
      </Text>
      {description ? (
        <Text className="font-mukta text-xs text-slate-500 text-center mt-1 leading-5">
          {description}
        </Text>
      ) : null}
      {action ? <View className="w-full mt-4">{action}</View> : null}
    </View>
  );
}
