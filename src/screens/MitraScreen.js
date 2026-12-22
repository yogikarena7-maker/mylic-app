import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowUp, Mic, Trash2 } from "lucide-react-native";
import { useTranslation } from "../hooks/useTranslation";
import { COLORS, MITRA_HEADER_GRADIENT } from "../theme/colors";
import { sanitizeSourceUrl } from "../utils/mitraResponse";
import MitraOrb from "../components/common/MitraOrb";
import ChatBubble from "../components/mitra/ChatBubble";

const SUGGESTION_KEYS = [
  "mitra_sugg_1",
  "mitra_sugg_2",
  "mitra_sugg_3",
  "mitra_sugg_4",
];

export default function MitraScreen({
  messages,
  isResponding = false,
  onSendMessage,
  onRetryMessage,
  queuedPrompt,
  onConsumeQueuedPrompt,
  onSelectPlan,
  onClearChat,
  goToTab,
  showToast,
}) {
  const insets = useSafeAreaInsets();
  const {
    language,
    savingLanguage,
    setLanguagePreference,
    t,
  } = useTranslation();

  const [input, setInput] = useState("");
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const scrollRef = useRef(null);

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

  const bubbleLabels = useMemo(
    () => ({
      loadingLabel: t("mitra_loading_label"),
      groundedBadge: t("mitra_grounded_badge"),
      previewBadge: t("mitra_preview_badge"),
      sourcesLabel: t("mitra_sources_label"),
      retryLabel: t("retry"),
    }),
    [t]
  );

  const sendMessage = useCallback(
    (rawText) => {
      if (isResponding) return;
      const sent = onSendMessage?.(rawText);
      if (sent) {
        setInput("");
      }
    },
    [isResponding, onSendMessage]
  );

  const handleRetryPress = useCallback(
    (errorItem) => {
      if (!errorItem?.retryQuestion || isResponding) {
        return;
      }
      onRetryMessage?.(errorItem);
    },
    [isResponding, onRetryMessage]
  );

  useEffect(() => {
    if (queuedPrompt) {
      const prompt = queuedPrompt;
      onConsumeQueuedPrompt?.();
      sendMessage(prompt);
    }
  }, [queuedPrompt, onConsumeQueuedPrompt, sendMessage]);

  useEffect(() => {
    const tmr = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(tmr);
  }, [messages]);

  const handleActionPress = (action) => {
    if (!action) return;
    if (action.type === "openPlan" && action.plan) {
      onSelectPlan?.(action.plan);
      return;
    }
    if (action.type === "goTab" && action.tab) {
      goToTab?.(action.tab);
    }
  };

  const handleSourcePress = async (source) => {
    const safeUrl = sanitizeSourceUrl(source?.source_url);
    if (!safeUrl) return;
    try {
      await Linking.openURL(safeUrl);
    } catch {
      showToast?.(t("mitra_source_open_failed"));
    }
  };

  const handleLanguagePillPress = async () => {
    if (savingLanguage) return;
    const next = language === "en" ? "hi" : "en";
    const { error } = await setLanguagePreference(next);
    if (error) {
      showToast?.(error);
      return;
    }
    showToast?.(
      next === "hi" ? t("mitra_lang_saved_hi") : t("mitra_lang_saved_en")
    );
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-[#f6f8fc]"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Rounded Dark Header */}
      <LinearGradient
        colors={MITRA_HEADER_GRADIENT}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{
          paddingTop: insets.top + 8,
          paddingBottom: 12,
          paddingHorizontal: 20,
        }}
        className="rounded-b-[28px]"
      >
        <View className="flex-row items-center gap-3">
          <MitraOrb
            size={44}
            ringWidth={2}
            iconSize={20}
            coreColor={COLORS.lic[900]}
          />
          <View className="flex-1">
            <Text className="font-mukta-bold text-lg text-white leading-tight">
              {t("mitra_title")}
            </Text>
            <View className="flex-row items-center gap-1.5">
              <View className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <Text className="font-mukta text-xs text-emerald-300">
                {t("mitra_status")}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-2">
            {messages.length > 1 && typeof onClearChat === "function" ? (
              <Pressable
                onPress={() => {
                  if (isResponding) return;
                  Alert.alert(t("mitra_clear_title"), t("mitra_clear_body"), [
                    { text: t("cancel"), style: "cancel" },
                    {
                      text: t("mitra_clear_confirm"),
                      style: "destructive",
                      onPress: () => onClearChat(),
                    },
                  ]);
                }}
                disabled={isResponding}
                accessibilityRole="button"
                accessibilityLabel={t("mitra_clear_label")}
                hitSlop={8}
                className="bg-white/10 active:bg-white/20 w-10 h-10 rounded-full items-center justify-center"
              >
                <Trash2 size={16} color="#ffffff" />
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleLanguagePillPress}
              disabled={savingLanguage}
              accessibilityRole="button"
              accessibilityLabel={t("switch_language")}
              className="bg-white/10 active:bg-white/20 px-3 min-h-[40px] rounded-full items-center justify-center"
            >
              <Text className="font-mukta-medium text-xs text-white">
                {savingLanguage
                  ? "…"
                  : language === "hi"
                    ? "हिं · EN"
                    : "EN · हिं"}
              </Text>
            </Pressable>
          </View>
        </View>
      </LinearGradient>

      {/* Transcript */}
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: 24,
          gap: 12,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {messages.map((item) => (
          <ChatBubble
            key={item.id}
            item={item}
            onActionPress={handleActionPress}
            onSourcePress={handleSourcePress}
            onRetryPress={handleRetryPress}
            isResponding={isResponding}
            labels={bubbleLabels}
          />
        ))}
      </ScrollView>

      {/* Suggestion Chips + Composer */}
      <View
        style={{
          paddingBottom: keyboardVisible ? 8 : 96 + insets.bottom,
        }}
        className="bg-[#f6f8fc]"
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
          className="pt-2"
        >
          {SUGGESTION_KEYS.map((key) => {
            const label = t(key);
            return (
              <Pressable
                key={key}
                onPress={() => sendMessage(label)}
                disabled={isResponding}
                accessibilityRole="button"
                className="bg-white border border-lic-100 active:bg-lic-50 px-3.5 py-2.5 min-h-[44px] rounded-full justify-center"
              >
                <Text className="font-mukta-medium text-xs text-lic-700">
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View className="mx-4 mt-2.5 mb-1 flex-row items-center gap-2 bg-white rounded-2xl border border-slate-200 p-1.5 pl-4">
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t("mitra_input_ph")}
            placeholderTextColor="#64748b"
            accessibilityLabel={t("mitra_title")}
            returnKeyType="send"
            onSubmitEditing={() => sendMessage(input)}
            editable={!isResponding}
            className="flex-1 font-mukta text-sm text-slate-900 py-2"
          />

          <Pressable
            onPress={() => showToast?.(t("mitra_voice_unavailable"))}
            accessibilityRole="button"
            accessibilityLabel={t("voice_input_label")}
            accessibilityHint={t("mitra_voice_unavailable")}
            className="w-11 h-11 rounded-xl items-center justify-center active:bg-slate-100"
          >
            <Mic size={17} color={COLORS.textSecondary} />
          </Pressable>

          <Pressable
            onPress={() => sendMessage(input)}
            disabled={!input.trim() || isResponding}
            accessibilityRole="button"
            accessibilityLabel={t("mitra_send_label")}
            className={`w-11 h-11 rounded-xl items-center justify-center ${
              !input.trim() || isResponding
                ? "bg-lic-700/40"
                : "bg-lic-700 active:bg-lic-800"
            }`}
          >
            <ArrowUp size={17} color="#ffffff" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
