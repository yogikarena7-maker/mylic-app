import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowLeft, ShieldCheck } from "lucide-react-native";
import { COLORS } from "../theme/colors";

export default function BrandHeader({
  title = "MyLIC",
  subtitle = "Your welfare is our responsibility",
  onBack = null,
  compact = false,
}) {
  return (
    <View className={`bg-lic-900 px-6 ${compact ? "pt-4 pb-6" : "pt-8 pb-8"}`}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          className="w-11 h-11 rounded-2xl bg-white/10 items-center justify-center mb-3"
        >
          <ArrowLeft size={20} color="#ffffff" />
        </Pressable>
      ) : null}

      <View className="items-center">
        <View
          className={`${
            compact ? "w-14 h-14 rounded-2xl" : "w-20 h-20 rounded-3xl"
          } bg-white items-center justify-center shadow-lg`}
        >
          <ShieldCheck
            size={compact ? 28 : 40}
            color={COLORS.lic[700]}
            strokeWidth={2.2}
          />
        </View>

        <Text
          className={`${
            compact ? "mt-3 text-2xl" : "mt-5 text-3xl"
          } font-mukta-extrabold tracking-tight text-white`}
        >
          {title}
        </Text>
        <Text
          style={{ includeFontPadding: true }}
          className="mt-0.5 px-2 font-mukta-bold text-sm text-gold-300 text-center"
        >
          योगक्षेमं वहाम्यहम्
        </Text>
        {subtitle ? (
          <Text className="mt-0.5 font-mukta text-xs text-white/75 text-center">
            {subtitle}
          </Text>
        ) : null}

        <View className="mt-5 h-1 w-32 rounded-full bg-gold-400" />
      </View>
    </View>
  );
}
