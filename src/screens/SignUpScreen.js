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
import { MailCheck, UserPlus } from "lucide-react-native";
import { useAuth } from "../hooks/useAuth";
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePassword,
} from "../utils/validation";
import BrandHeader from "../components/BrandHeader";
import AppInput from "../components/AppInput";
import AppButton from "../components/AppButton";
import AcademicFooter from "../components/AcademicFooter";

export default function SignUpScreen({ onBack, onGoToLogin }) {
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const handleSignUp = async () => {
    if (submitting) return;

    const nameErr = validateFullName(fullName);
    const emailErr = validateEmail(email);
    const passwordErr = validatePassword(password, { isSignUp: true });
    const confirmErr = validateConfirmPassword(password, confirmPassword);

    if (nameErr || emailErr || passwordErr || confirmErr) {
      setFieldErrors({
        fullName: nameErr,
        email: emailErr,
        password: passwordErr,
        confirmPassword: confirmErr,
      });
      setSubmitError(null);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setSubmitting(true);

    try {
      const { needsEmailConfirmation, error } = await signUp({
        fullName,
        email,
        password,
      });
      if (error) {
        setSubmitError(error);
        return;
      }
      if (needsEmailConfirmation) {
        setConfirmationSent(true);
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
            title="Create Demo Account"
            subtitle="Auto-seeds a synthetic profile & sample policies"
            onBack={onBack}
            compact
          />

          <View className="flex-1 bg-[#f6f8fc] rounded-t-[32px] px-6 pt-6 pb-8 justify-between">
            {confirmationSent ? (
              <View className="bg-white rounded-3xl p-6 border border-slate-200/80 items-center">
                <View className="w-14 h-14 rounded-2xl bg-emerald-50 items-center justify-center">
                  <MailCheck size={28} color="#059669" />
                </View>
                <Text className="mt-4 font-mukta-bold text-xl text-lic-900 text-center">
                  Confirm Your Email
                </Text>
                <Text className="mt-2 font-mukta text-sm leading-5 text-slate-600 text-center">
                  Your account was created. Check your inbox and confirm your
                  email address before signing in.
                </Text>
                <View className="w-full mt-5">
                  <AppButton title="Go to Login" onPress={onGoToLogin} />
                </View>
              </View>
            ) : (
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
                  label="Full Name"
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Demo Student Name"
                  autoCapitalize="words"
                  autoComplete="name"
                  returnKeyType="next"
                  onSubmitEditing={() => emailRef.current?.focus()}
                  error={fieldErrors.fullName}
                  editable={!submitting}
                />

                <AppInput
                  ref={emailRef}
                  label="Email Address"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="demo.student@example.com"
                  keyboardType="email-address"
                  autoComplete="email"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  error={fieldErrors.email}
                  editable={!submitting}
                />

                <AppInput
                  ref={passwordRef}
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 6 characters"
                  secureTextEntry
                  autoComplete="new-password"
                  returnKeyType="next"
                  onSubmitEditing={() => confirmRef.current?.focus()}
                  error={fieldErrors.password}
                  editable={!submitting}
                />

                <AppInput
                  ref={confirmRef}
                  label="Confirm Password"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Re-enter your password"
                  secureTextEntry
                  autoComplete="new-password"
                  returnKeyType="done"
                  onSubmitEditing={handleSignUp}
                  error={fieldErrors.confirmPassword}
                  editable={!submitting}
                />

                <AppButton
                  title="Create Account"
                  onPress={handleSignUp}
                  loading={submitting}
                  icon={<UserPlus size={18} color="#ffffff" />}
                />

                <View className="mt-4 flex-row items-center justify-center gap-1">
                  <Text className="font-mukta text-sm text-slate-600">
                    Already have an account?
                  </Text>
                  <Pressable
                    onPress={onGoToLogin}
                    disabled={submitting}
                    accessibilityRole="button"
                    hitSlop={8}
                    className="min-h-[44px] justify-center px-1.5"
                  >
                    <Text className="font-mukta-bold text-sm text-lic-700">
                      Sign In
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            <AcademicFooter />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
