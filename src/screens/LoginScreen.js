import React, { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogIn } from "lucide-react-native";
import { useAuth } from "../hooks/useAuth";
import { validateEmail, validatePassword } from "../utils/validation";
import BrandHeader from "../components/BrandHeader";
import AppInput from "../components/AppInput";
import AppButton from "../components/AppButton";
import AcademicFooter from "../components/AcademicFooter";

export default function LoginScreen({
  onBack,
  onGoToSignUp,
  onGoToForgotPassword,
}) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const passwordInputRef = useRef(null);

  const handleLogin = async () => {
    if (submitting) return;

    const emailErr = validateEmail(email);
    const passwordErr = validatePassword(password, { isSignUp: false });

    if (emailErr || passwordErr) {
      setFieldErrors({ email: emailErr, password: passwordErr });
      setSubmitError(null);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setSubmitting(true);

    try {
      const { error } = await signIn({ email, password });
      if (error) {
        setSubmitError(error);
      }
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
            title="Sign in to MyLIC"
            subtitle="Access your synthetic demo account"
            onBack={onBack}
            compact
          />

          <View className="flex-1 bg-[#f6f8fc] rounded-t-[32px] px-6 pt-6 pb-8 justify-between">
            <View className="bg-white rounded-3xl p-5 border border-slate-200/80">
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
                returnKeyType="next"
                onSubmitEditing={() => passwordInputRef.current?.focus()}
                error={fieldErrors.email}
                editable={!submitting}
              />

              <AppInput
                ref={passwordInputRef}
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                secureTextEntry
                autoComplete="password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                error={fieldErrors.password}
                editable={!submitting}
              />

              <View className="items-end mb-4">
                <Pressable
                  onPress={onGoToForgotPassword}
                  disabled={submitting}
                  accessibilityRole="button"
                  hitSlop={8}
                  className="min-h-[44px] justify-center px-1"
                >
                  <Text className="font-mukta-semibold text-xs text-lic-600">
                    Forgot password?
                  </Text>
                </Pressable>
              </View>

              <AppButton
                title="Sign In"
                onPress={handleLogin}
                loading={submitting}
                icon={<LogIn size={18} color="#ffffff" />}
              />

              <View className="mt-4 flex-row items-center justify-center gap-1">
                <Text className="font-mukta text-sm text-slate-600">
                  New to MyLIC?
                </Text>
                <Pressable
                  onPress={onGoToSignUp}
                  disabled={submitting}
                  accessibilityRole="button"
                  hitSlop={8}
                  className="min-h-[44px] justify-center px-1.5"
                >
                  <Text className="font-mukta-bold text-sm text-lic-700">
                    Create Account
                  </Text>
                </Pressable>
              </View>
            </View>

            <AcademicFooter />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
