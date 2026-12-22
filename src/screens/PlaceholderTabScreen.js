import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Clock, LogOut } from "lucide-react-native";
import { useAuth } from "../hooks/useAuth";
import ScreenHeader from "../components/common/ScreenHeader";
import AppButton from "../components/AppButton";

/**
 * Temporary placeholder rendered only for tabs scheduled in Batch 2 (Missions 3.4–3.6).
 */
export default function PlaceholderTabScreen({
  title,
  subtitle,
  missionLabel,
  description,
  queuedPrompt = null,
  showSignOut = false,
}) {
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-[#f6f8fc]"
      contentContainerStyle={{
        paddingTop: insets.top,
        paddingBottom: 120 + insets.bottom,
      }}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title={title} subtitle={subtitle} />

      <View className="px-5 mt-2 gap-4">
        <View className="bg-white rounded-3xl p-5 border border-slate-200/80">
          <View className="flex-row items-center gap-2 mb-2">
            <View className="px-2.5 py-1 rounded-full bg-lic-50 flex-row items-center gap-1.5">
              <Clock size={12} color="#323e86" />
              <Text className="font-mukta-semibold text-[11px] text-lic-700">
                {missionLabel}
              </Text>
            </View>
          </View>

          <Text className="font-mukta-bold text-lg text-lic-900">
            {title} — Batch 2 Placeholder
          </Text>
          <Text className="font-mukta text-sm text-slate-600 mt-1.5 leading-5">
            {description}
          </Text>

          {queuedPrompt ? (
            <View className="mt-4 rounded-2xl bg-lic-50 border border-lic-100 p-3">
              <Text className="font-mukta-semibold text-[11px] text-lic-700 uppercase tracking-wider">
                Handoff Prompt Ready
              </Text>
              <Text className="font-mukta text-xs text-slate-700 mt-1">
                "{queuedPrompt}"
              </Text>
            </View>
          ) : null}
        </View>

        {showSignOut ? (
          <AppButton
            title="Log out"
            variant="danger"
            onPress={handleSignOut}
            loading={signingOut}
            icon={<LogOut size={18} color="#be123c" />}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}
