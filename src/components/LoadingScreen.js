import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ShieldCheck } from "lucide-react-native";
import { COLORS } from "../theme/colors";

export default function LoadingScreen({ message = "Restoring your session…" }) {
  return (
    <SafeAreaView className="flex-1 bg-lic-900 items-center justify-center px-6">
      <View className="w-20 h-20 rounded-3xl bg-white items-center justify-center shadow-lg">
        <ShieldCheck size={40} color={COLORS.lic[700]} strokeWidth={2.2} />
      </View>
      <Text className="mt-5 text-2xl font-bold text-white tracking-tight">
        MyLIC
      </Text>
      <Text
        style={{ includeFontPadding: true }}
        className="mt-1 px-2 text-sm font-mukta-bold text-gold-300 text-center"
      >
        योगक्षेमं वहाम्यहम्
      </Text>
      <ActivityIndicator
        size="large"
        color={COLORS.gold[400]}
        className="mt-8"
      />
      <Text className="mt-3 text-xs text-white/75 text-center">
        {message}
      </Text>
    </SafeAreaView>
  );
}
