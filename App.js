import "./global.css";
import React, { useEffect, useRef, useState } from "react";
import { BackHandler } from "react-native";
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
import { LanguageProvider } from "./src/context/LanguageContext";
import { useAuth } from "./src/hooks/useAuth";
import LoadingScreen from "./src/components/LoadingScreen";
import WelcomeScreen from "./src/screens/WelcomeScreen";
import LoginScreen from "./src/screens/LoginScreen";
import SignUpScreen from "./src/screens/SignUpScreen";
import ForgotPasswordScreen from "./src/screens/ForgotPasswordScreen";
import MainAppShell from "./src/navigation/MainAppShell";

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

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (session) return false;
      if (authRoute === "forgot") {
        setAuthRoute("login");
        return true;
      }
      if (authRoute === "login" || authRoute === "signup") {
        setAuthRoute("welcome");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [authRoute, session]);

  if (initializing) {
    return <LoadingScreen message="Restoring your session…" />;
  }

  if (session) {
    return <MainAppShell />;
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
  const [fontsLoaded, fontError] = useFonts({
    Mukta_400Regular,
    Mukta_500Medium,
    Mukta_600SemiBold,
    Mukta_700Bold,
    Mukta_800ExtraBold,
  });

  if (!fontsLoaded && !fontError) {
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
        <LanguageProvider>
          <AppNavigator />
        </LanguageProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
