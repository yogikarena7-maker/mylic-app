import React, { useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BadgeCheck,
  LogOut,
  RefreshCw,
  AlertCircle,
} from "lucide-react-native";
import { useAuth } from "../hooks/useAuth";
import { COLORS } from "../theme/colors";
import BrandHeader from "../components/BrandHeader";
import AppButton from "../components/AppButton";
import AcademicFooter from "../components/AcademicFooter";

export default function AuthenticatedHomeScreen() {
  const {
    user,
    profile,
    profileLoading,
    profileError,
    refreshProfile,
    signOut,
  } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(null);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLogoutError(null);
    setLoggingOut(true);
    try {
      const { error } = await signOut();
      if (error) {
        setLogoutError(error);
      }
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-lic-900">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <BrandHeader
          title="MyLIC"
          subtitle="Authenticated Session Ready"
          compact
        />

        <View className="flex-1 bg-[#f6f8fc] rounded-t-[32px] px-6 pt-6 pb-8 justify-between">
          <View className="gap-4">
            <View className="bg-white rounded-3xl p-5 border border-slate-200/80">
              <View className="flex-row flex-wrap items-center gap-2 mb-3">
                <View className="px-3 py-1 rounded-full bg-emerald-100 flex-row items-center gap-1.5">
                  <BadgeCheck size={14} color="#047857" />
                  <Text className="font-mukta-semibold text-xs text-emerald-800">
                    {profile?.profile_badge_label || "Demo Profile"}
                  </Text>
                </View>
                <View className="px-3 py-1 rounded-full bg-lic-50">
                  <Text className="font-mukta-semibold text-xs text-lic-700">
                    Academic Prototype
                  </Text>
                </View>
              </View>

              {profileLoading ? (
                <View className="py-4 items-center gap-2">
                  <ActivityIndicator size="small" color={COLORS.lic[700]} />
                  <Text className="font-mukta text-xs text-slate-500">
                    Loading your profile from Supabase…
                  </Text>
                </View>
              ) : profileError ? (
                <View className="rounded-2xl bg-amber-50 border border-amber-200 p-4 gap-3">
                  <View className="flex-row items-start gap-2">
                    <AlertCircle size={18} color="#d97706" />
                    <Text className="font-mukta text-xs text-amber-900 flex-1">
                      {profileError}
                    </Text>
                  </View>
                  <AppButton
                    title="Retry Loading Profile"
                    variant="outline"
                    onPress={refreshProfile}
                    icon={<RefreshCw size={16} color={COLORS.lic[800]} />}
                  />
                </View>
              ) : (
                <>
                  <Text className="font-mukta text-xs text-slate-500">
                    Namaste,
                  </Text>
                  <Text className="font-mukta-bold text-2xl text-lic-900">
                    {profile?.full_name || user?.email}
                  </Text>
                  {profile?.demo_customer_code ? (
                    <Text className="font-mukta text-xs text-slate-500 mt-1">
                      Synthetic ID: {profile.demo_customer_code}
                    </Text>
                  ) : null}
                  <Text className="font-mukta text-sm text-slate-600 mt-3 leading-5">
                    Authentication succeeded and your Supabase session is active.
                    The five-tab customer experience will be built in the next
                    milestones.
                  </Text>
                </>
              )}
            </View>

            {logoutError ? (
              <View className="rounded-2xl bg-rose-50 border border-rose-200 p-3">
                <Text className="font-mukta text-xs text-rose-700">
                  {logoutError}
                </Text>
              </View>
            ) : null}

            <AppButton
              title="Log out"
              variant="danger"
              onPress={handleLogout}
              loading={loggingOut}
              icon={<LogOut size={18} color="#be123c" />}
            />
          </View>

          <AcademicFooter />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
