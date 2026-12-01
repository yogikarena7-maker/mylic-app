import React from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { COLORS } from "../theme/colors";

const VARIANTS = {
  primary: {
    container: "bg-lic-700 active:bg-lic-800",
    text: "text-white",
    spinner: "#ffffff",
  },
  secondary: {
    container: "bg-lic-50 active:bg-lic-100 border border-lic-100",
    text: "text-lic-700",
    spinner: COLORS.lic[700],
  },
  outline: {
    container: "bg-white active:bg-slate-50 border border-slate-200",
    text: "text-lic-800",
    spinner: COLORS.lic[800],
  },
  danger: {
    container: "bg-rose-50 active:bg-rose-100 border border-rose-200",
    text: "text-rose-700",
    spinner: "#be123c",
  },
};

export default function AppButton({
  title,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon = null,
  accessibilityLabel,
}) {
  const style = VARIANTS[variant] || VARIANTS.primary;
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={`min-h-[48px] rounded-2xl px-5 py-3 flex-row items-center justify-center gap-2 ${
        style.container
      } ${isDisabled ? "opacity-60" : ""}`}
    >
      {loading ? (
        <ActivityIndicator size="small" color={style.spinner} />
      ) : (
        <>
          {icon}
          <Text
            className={`font-mukta-semibold text-[15px] ${style.text}`}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}
