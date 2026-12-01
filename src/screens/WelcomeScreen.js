import React from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ShieldCheck, Sparkles, CheckCircle2, Info } from "lucide-react-native";
import { COLORS } from "../theme/colors";
import { isSupabaseConfigured } from "../lib/supabase";

export default function WelcomeScreen() {
  return (
    <SafeAreaView className="flex-1 bg-lic-900">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Navy Header matching DESIGN.html Splash / Hero */}
        <View className="bg-lic-900 px-6 pt-10 pb-8 items-center">
          <View className="w-20 h-20 rounded-3xl bg-white items-center justify-center shadow-lg">
            <ShieldCheck size={40} color={COLORS.lic[700]} strokeWidth={2.2} />
          </View>

          <Text className="mt-5 text-3xl font-extrabold tracking-tight text-white">
            MyLIC
          </Text>
          <Text className="mt-1 text-base font-bold text-gold-300">
            योगक्षेमं वहाम्यहम्
          </Text>
          <Text className="mt-0.5 text-xs text-white/75">
            Your welfare is our responsibility
          </Text>

          {/* Gold accent divider */}
          <View className="mt-6 h-1 w-40 rounded-full bg-gold-400" />
        </View>

        {/* Rounded Content Card */}
        <View className="flex-1 bg-[#f6f8fc] rounded-t-[32px] px-6 pt-7 pb-10 justify-between">
          <View>
            <View className="bg-white rounded-3xl p-5 border border-slate-200/80">
              <View className="flex-row items-center gap-2">
                <Sparkles size={18} color={COLORS.gold[500]} />
                <Text className="text-xs font-bold uppercase tracking-wider text-lic-600">
                  Phase 2 · Milestone 1
                </Text>
              </View>

              <Text className="mt-2 text-xl font-bold text-lic-900">
                Environment Ready on Android
              </Text>
              <Text className="mt-2 text-sm leading-5 text-slate-600">
                React Native, Expo SDK 58, NativeWind, and the MyLIC visual
                theme are running cleanly in Expo Go.
              </Text>

              <View className="mt-4 pt-4 border-t border-slate-100 gap-2.5">
                <View className="flex-row items-center gap-2.5">
                  <CheckCircle2 size={16} color="#10b981" />
                  <Text className="text-sm text-slate-700 flex-1">
                    Navy &amp; Gold visual tokens configured
                  </Text>
                </View>
                <View className="flex-row items-center gap-2.5">
                  <Info
                    size={16}
                    color={isSupabaseConfigured ? "#10b981" : COLORS.gold[500]}
                  />
                  <Text className="text-sm text-slate-700 flex-1">
                    Supabase client:{" "}
                    {isSupabaseConfigured
                      ? "Configured (public keys)"
                      : "Placeholder (.env pending keys)"}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Explicit Academic Non-Affiliation Footer */}
          <View className="mt-8 rounded-2xl bg-lic-50 border border-lic-100 p-4">
            <Text className="text-xs font-bold text-lic-800 text-center">
              Independent Academic Prototype · BCA Semester 6
            </Text>
            <Text className="mt-1 text-[11px] leading-4 text-slate-600 text-center">
              Not affiliated with or endorsed by Life Insurance Corporation of
              India (LIC). Uses synthetic demo data only.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
