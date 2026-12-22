import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KeyRound, Mail } from "lucide-react-native";
import { useAuth } from "../hooks/useAuth";
import { validateEmail } from "../utils/validation";
import BrandHeader from "../components/BrandHeader";
import AppInput from "../components/AppInput";
import AppButton from "../components/AppButton";
import AcademicFooter from "../components/AcademicFooter";

export default function ForgotPasswordScreen({ onBack, onGoToLogin }) {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleReset = async () => {
    if (submitting) return;

    const err = validateEmail(email);
    if (err) {
      setEmailError(err);
      setSubmitError(null);
      return;
    }

    setEmailError(null);
    setSubmitError(null);
    setSubmitting(true);

    try {
      const { error } = await resetPassword({ email });
      if (error) {
        setSubmitError(error);
        return;
      }
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-lic-900">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <BrandHeader
            title="Reset Password"
            subtitle="Request a password reset email"
            onBack={onBack}
            compact
          />

          <View className="flex-1 bg-[#f6f8fc] rounded-t-[32px] px-6 pt-6 pb-8 justify-between">
            <View className="bg-white rounded-3xl p-5 border border-slate-200/80">
              {submitted ? (
                <View className="items-center py-2">
                  <View className="w-14 h-14 rounded-2xl bg-lic-50 items-center justify-center">
                    <Mail size={26} color="#323e86" />
                  </View>
                  <Text className="mt-4 font-mukta-bold text-lg text-lic-900 text-center">
                    Reset Request Submitted
                  </Text>
                  <Text className="mt-2 font-mukta text-sm leading-5 text-slate-600 text-center">
                    If an account exists for that email address, Supabase will
                    send password reset instructions.
                  </Text>
                  <Text className="mt-2 font-mukta text-xs leading-4 text-slate-500 text-center">
                    Note: Completing reset links directly inside the mobile app
                    requires configuring a native deep-link redirect URL in
                    Supabase Auth settings.
                  </Text>
                  <View className="w-full mt-5">
                    <AppButton title="Back to Login" onPress={onGoToLogin} />
                  </View>
                </View>
              ) : (
                <>
                  {submitError ? (
                    <View
                      accessibilityLiveRegion="polite"
                      className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 p-3"
                    >
                      <Text className="font-mukta text-xs text-rose-700">
                        {submitError}
                      </Text>
                    </View>
                  ) : null}

                  <AppInput
                    label="Email Address"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="demo.student@example.com"
                    keyboardType="email-address"
                    autoComplete="email"
                    returnKeyType="done"
                    onSubmitEditing={handleReset}
                    error={emailError}
                    editable={!submitting}
                  />

                  <AppButton
                    title="Send Reset Link"
                    onPress={handleReset}
                    loading={submitting}
                    icon={<KeyRound size={18} color="#ffffff" />}
                  />
                </>
              )}
            </View>

            <AcademicFooter />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
