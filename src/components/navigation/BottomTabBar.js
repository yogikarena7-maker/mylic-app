import React, { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CircleUserRound,
  FileText,
  House,
  ShieldCheck,
} from "lucide-react-native";
import { COLORS } from "../../theme/colors";
import { useTranslation } from "../../hooks/useTranslation";
import MitraOrb from "../common/MitraOrb";

const TABS = [
  { id: "home", labelKey: "tab_home", Icon: House },
  { id: "plans", labelKey: "tab_plans", Icon: ShieldCheck },
  { id: "mitra", labelKey: "tab_mitra", isOrb: true },
  { id: "policies", labelKey: "tab_policies", Icon: FileText },
  { id: "profile", labelKey: "tab_profile", Icon: CircleUserRound },
];

export default function BottomTabBar({ activeTab, onSelectTab }) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvt =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const s1 = Keyboard.addListener(showEvt, () => setKeyboardVisible(true));
    const s2 = Keyboard.addListener(hideEvt, () => setKeyboardVisible(false));
    return () => {
      s1.remove();
      s2.remove();
    };
  }, []);

  if (keyboardVisible) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      className="absolute bottom-0 inset-x-0 z-30 px-3 pt-2"
    >
      <View
        style={{
          elevation: 12,
          shadowColor: "#1b2150",
          shadowOpacity: 0.12,
          shadowRadius: 15,
          shadowOffset: { width: 0, height: 8 },
        }}
        className="bg-white/[0.97] rounded-[26px] border border-slate-200/70 flex-row items-end justify-between px-2 py-2"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const label = t(tab.labelKey);

          if (tab.isOrb) {
            return (
              <Pressable
                key={tab.id}
                onPress={() => onSelectTab(tab.id)}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: isActive }}
                className="flex-1 items-center -mt-7"
              >
                <MitraOrb
                  size={56}
                  ringWidth={3}
                  iconSize={24}
                  coreColor={isActive ? COLORS.lic[900] : COLORS.lic[800]}
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  style={{ includeFontPadding: true }}
                  className={`text-[11px] font-mukta-semibold mt-1 px-0.5 ${
                    isActive ? "text-lic-900" : "text-lic-700"
                  }`}
                >
                  {label}
                </Text>
              </Pressable>
            );
          }

          const IconComponent = tab.Icon;
          return (
            <Pressable
              key={tab.id}
              onPress={() => onSelectTab(tab.id)}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: isActive }}
              className={`flex-1 items-center justify-center gap-0.5 py-1.5 min-h-[44px] rounded-2xl ${
                isActive ? "bg-lic-50" : "bg-transparent"
              }`}
            >
              <IconComponent
                size={20}
                color={isActive ? COLORS.lic[700] : "#64748b"}
                strokeWidth={isActive ? 2.2 : 1.9}
              />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                style={{ includeFontPadding: true }}
                className={`text-[11px] px-0.5 ${
                  isActive
                    ? "font-mukta-semibold text-lic-700"
                    : "font-mukta-medium text-slate-600"
                }`}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
