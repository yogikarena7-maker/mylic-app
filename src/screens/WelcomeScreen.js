import React from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogIn, Sparkles, UserPlus, AlertTriangle } from "lucide-react-native";
import { COLORS } from "../theme/colors";
import { useAuth } from "../hooks/useAuth";
import BrandHeader from "../components/BrandHeader";
import AppButton from "../components/AppButton";
import AcademicFooter from "../components/AcademicFooter";

export default function WelcomeScreen({ onLogin, onSignUp }) {
  const { isConfigured, authError } = useAuth();

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-lic-900">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <BrandHeader
          title="MyLIC"
          subtitle="Your welfare is our responsibility"
        />

        <View className="flex-1 bg-[#f6f8fc] rounded-t-[32px] px-6 pt-7 pb-8 justify-between">
          <View>
            <View className="bg-white rounded-3xl p-5 border border-slate-200/80">
              <View className="flex-row items-center gap-2">
                <Sparkles size={18} color={COLORS.gold[500]} />
                <Text className="font-mukta-bold text-xs uppercase tracking-wider text-lic-600">
                  Academic Insurance Prototype
                </Text>
              </View>

              <Text className="mt-2 font-mukta-bold text-xl text-lic-900">
                Welcome to MyLIC
              </Text>
              <Text className="mt-1.5 font-mukta text-sm leading-5 text-slate-600">
                Explore sample life insurance plans, manage synthetic demo
                policies, and learn policy concepts in a secure academic
                environment.
              </Text>

              {!isConfigured || authError ? (
                <View className="mt-4 rounded-2xl bg-amber-50 border border-amber-200 p-3 flex-row items-start gap-2.5">
                  <AlertTriangle size={18} color="#d97706" />
                  <Text className="font-mukta text-xs text-amber-800 flex-1">
                    {authError ||
                      "Supabase configuration is missing. Check your local .env file."}
                  </Text>
                </View>
              ) : null}

              <View className="mt-5 gap-3">
                <AppButton
                  title="Login"
                  onPress={onLogin}
                  disabled={!isConfigured}
                  icon={<LogIn size={18} color="#ffffff" />}
                />
                <AppButton
                  title="Create Account"
                  variant="secondary"
                  onPress={onSignUp}
                  disabled={!isConfigured}
                  icon={<UserPlus size={18} color={COLORS.lic[700]} />}
                />
              </View>
            </View>
          </View>

          <AcademicFooter />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
