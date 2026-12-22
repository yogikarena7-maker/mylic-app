import React from "react";
import { Text, View } from "react-native";

export default function ToastBanner({ message, bottomOffset = 104 }) {
  if (!message) return null;

  return (
    <View
      pointerEvents="none"
      style={{ bottom: bottomOffset }}
      className="absolute inset-x-6 items-center z-50"
    >
      <View
        style={{
          elevation: 8,
          shadowColor: "#000000",
          shadowOpacity: 0.2,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
        }}
        className="bg-slate-900 px-4 py-2.5 rounded-full"
      >
        <Text className="font-mukta-medium text-sm text-white text-center">
          {message}
        </Text>
      </View>
    </View>
  );
}
