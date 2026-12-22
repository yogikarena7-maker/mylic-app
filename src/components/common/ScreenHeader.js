import React from "react";
import { Text, View } from "react-native";
import { useTranslation } from "../../hooks/useTranslation";
import { BrandLogoMark } from "./BrandLogo";

export default function ScreenHeader({ title, subtitle }) {
  const { isHindi } = useTranslation();

  return (
    <View className="pt-4 px-5 pb-3 flex-row items-center justify-between gap-2">
      <View className="flex-1 pr-2">
        <Text className="font-mukta text-xs text-slate-500">{subtitle}</Text>
        <Text
          style={isHindi ? { includeFontPadding: true } : undefined}
          className={`font-mukta-bold text-2xl text-lic-900 ${
            isHindi ? "" : "tracking-tight"
          }`}
        >
          {title}
        </Text>
      </View>
      <BrandLogoMark size={40} />
    </View>
  );
}
