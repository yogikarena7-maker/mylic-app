import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "../../hooks/useTranslation";

export default function BottomSheetModal({
  visible,
  onClose,
  children,
  scrollable = true,
}) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("close")}
          className="absolute inset-0 bg-lic-900/50"
        />

        <View
          style={{
            maxHeight: "88%",
            paddingBottom: Math.max(insets.bottom, 16),
          }}
          className="bg-white rounded-t-[28px] overflow-hidden"
        >
          <View className="pt-3 pb-2 items-center bg-white">
            <View className="w-10 h-1.5 rounded-full bg-slate-200" />
          </View>

          {scrollable ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}
            >
              {children}
            </ScrollView>
          ) : (
            <View className="px-5 pb-4">{children}</View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
