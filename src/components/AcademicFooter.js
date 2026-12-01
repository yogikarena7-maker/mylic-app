import React from "react";
import { Text, View } from "react-native";

export default function AcademicFooter() {
  return (
    <View className="mt-6 rounded-2xl bg-lic-50 border border-lic-100 p-4">
      <Text className="font-mukta-bold text-xs text-lic-800 text-center">
        Independent Academic Prototype · BCA Semester 6
      </Text>
      <Text className="mt-1 font-mukta text-[11px] leading-4 text-slate-600 text-center">
        Not affiliated with or endorsed by Life Insurance Corporation of India
        (LIC). Uses synthetic demonstration data only.
      </Text>
    </View>
  );
}
