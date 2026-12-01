import "./global.css";
import React, { useEffect, useRef, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  Mukta_400Regular,
  Mukta_500Medium,
  Mukta_600SemiBold,
  Mukta_700Bold,
  Mukta_800ExtraBold,
} from "@expo-google-fonts/mukta";
import { AuthProvider } from "./src/context/AuthContext";
import { useAuth } from "./src/hooks/useAuth";
import LoadingScreen from "./src/components/LoadingScreen";
import WelcomeScreen from "./src/screens/WelcomeScreen";
import LoginScreen from "./src/screens/LoginScreen";
import SignUpScreen from "./src/screens/SignUpScreen";
import ForgotPasswordScreen from "./src/screens/ForgotPasswordScreen";
import AuthenticatedHomeScreen from "./src/screens/AuthenticatedHomeScreen";

function AppNavigator() {
  const { session, initializing } = useAuth();
  const [authRoute, setAuthRoute] = useState("welcome");
  const wasAuthenticated = useRef(false);

  useEffect(() => {
    if (session) {
      wasAuthenticated.current = true;
    } else if (wasAuthenticated.current) {
      wasAuthenticated.current = false;
      setAuthRoute("welcome");
    }
  }, [session]);

  if (initializing) {
    return <LoadingScreen message="Restoring your session…" />;
  }

  if (session) {
    return <AuthenticatedHomeScreen />;
  }

  if (authRoute === "login") {
    return (
      <LoginScreen
        onBack={() => setAuthRoute("welcome")}
        onGoToSignUp={() => setAuthRoute("signup")}
        onGoToForgotPassword={() => setAuthRoute("forgot")}
      />
    );
  }

  if (authRoute === "signup") {
    return (
      <SignUpScreen
        onBack={() => setAuthRoute("welcome")}
        onGoToLogin={() => setAuthRoute("login")}
      />
    );
  }

  if (authRoute === "forgot") {
    return (
      <ForgotPasswordScreen
        onBack={() => setAuthRoute("login")}
        onGoToLogin={() => setAuthRoute("login")}
      />
    );
  }

  return (
    <WelcomeScreen
      onLogin={() => setAuthRoute("login")}
      onSignUp={() => setAuthRoute("signup")}
    />
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Mukta_400Regular,
    Mukta_500Medium,
    Mukta_600SemiBold,
    Mukta_700Bold,
    Mukta_800ExtraBold,
  });

  if (!fontsLoaded) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <LoadingScreen message="Loading MyLIC…" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
