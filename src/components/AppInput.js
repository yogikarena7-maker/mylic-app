import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { COLORS } from "../theme/colors";

export default function AppInput({
  label,
  value,
  onChangeText,
  placeholder,
  error = null,
  secureTextEntry = false,
  keyboardType = "default",
  autoCapitalize = "none",
  autoComplete = "off",
  returnKeyType = "next",
  onSubmitEditing,
  editable = true,
}) {
  const [hidden, setHidden] = useState(secureTextEntry);

  return (
    <View className="mb-4">
      <Text className="font-mukta-semibold text-[13px] text-lic-900 mb-1.5">
        {label}
      </Text>
      <View
        className={`flex-row items-center bg-white rounded-2xl border px-4 min-h-[48px] ${
          error ? "border-rose-400" : "border-slate-200"
        }`}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          secureTextEntry={secureTextEntry ? hidden : false}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          editable={editable}
          accessibilityLabel={label}
          className="flex-1 font-mukta text-[15px] text-slate-900 py-2.5"
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? `Show ${label}` : `Hide ${label}`}
            hitSlop={10}
            className="p-2 -mr-2"
          >
            {hidden ? (
              <Eye size={18} color={COLORS.textSecondary} />
            ) : (
              <EyeOff size={18} color={COLORS.lic[700]} />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text className="font-mukta text-xs text-rose-600 mt-1">{error}</Text>
      ) : null}
    </View>
  );
}
