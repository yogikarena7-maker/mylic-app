import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BellRing,
  Building2,
  Check,
  ChevronRight,
  FileBadge,
  Fingerprint,
  Headset,
  Languages,
  LogOut,
  QrCode,
  Users,
  X,
} from "lucide-react-native";
import { useAuth } from "../hooks/useAuth";
import { useTranslation } from "../hooks/useTranslation";
import {
  cancelAllLocalPolicyReminders,
  syncLocalPolicyReminders,
} from "../services/reminderService";
import { COLORS } from "../theme/colors";
import { getInitials } from "../utils/formatters";
import BottomSheetModal from "../components/common/BottomSheetModal";
import ScreenHeader from "../components/common/ScreenHeader";
import { ErrorRetryCard } from "../components/common/StateBanner";
import AppButton from "../components/AppButton";
import NomineesSheet from "../components/profile/NomineesSheet";

export default function ProfileScreen({
  nomineesData,
  policies = [],
  openInfoModal,
  showToast,
}) {
  const insets = useSafeAreaInsets();
  const {
    user,
    profile,
    profileLoading,
    profileError,
    refreshProfile,
    updateProfilePreferences,
    signOut,
  } = useAuth();
  const {
    language,
    isHindi,
    savingLanguage,
    languageError,
    clearLanguageError,
    setLanguagePreference,
    t,
  } = useTranslation();

  const {
    nominees,
    totalSharePercent,
    loading: nomineesLoading,
    error: nomineesError,
    refresh: refreshNominees,
    addNominee,
    updateNominee,
    deleteNominee,
  } = nomineesData;

  const [refreshing, setRefreshing] = useState(false);
  const [nomineesOpen, setNomineesOpen] = useState(false);
  const [langSheetOpen, setLangSheetOpen] = useState(false);
  const [savingReminders, setSavingReminders] = useState(false);
  const [updateError, setUpdateError] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshProfile(), refreshNominees()]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelectLanguage = async (nextLang) => {
    if (savingLanguage || !profile?.id) return;
    setUpdateError(null);
    clearLanguageError();
    const { error } = await setLanguagePreference(nextLang);
    if (error) {
      setUpdateError(error);
      return;
    }
    setLangSheetOpen(false);
    showToast?.(
      nextLang === "hi" ? t("mitra_lang_saved_hi") : t("mitra_lang_saved_en")
    );
  };

  const handleToggleReminders = async () => {
    if (savingReminders || !profile?.id) return;
    const nextVal = !profile?.reminders_enabled;
    setSavingReminders(true);
    setUpdateError(null);
    try {
      const { error } = await updateProfilePreferences({
        reminders_enabled: nextVal,
      });
      if (error) {
        setUpdateError(error);
        return;
      }

      const syncRes = await syncLocalPolicyReminders({
        policies,
        remindersEnabled: nextVal,
        language,
        requestPermissionsIfNeeded: nextVal,
      });

      if (!nextVal) {
        showToast?.(t("reminders_saved_off"));
      } else if (syncRes.permissionStatus === "denied") {
        showToast?.(t("reminders_perm_denied"));
      } else if (!syncRes.supported) {
        showToast?.(t("reminders_expo_go_note"));
      } else {
        showToast?.(
          t("reminders_scheduled_toast", { count: syncRes.scheduledCount })
        );
      }
    } finally {
      setSavingReminders(false);
    }
  };

  const handleLogout = () => {
    if (loggingOut) return;
    Alert.alert(t("logout_confirm_title"), t("logout_confirm_body"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("logout"),
        style: "destructive",
        onPress: async () => {
          setLoggingOut(true);
          try {
            await cancelAllLocalPolicyReminders();
            const { error } = await signOut();
            if (error) {
              setUpdateError(error);
            }
          } finally {
            setLoggingOut(false);
          }
        },
      },
    ]);
  };

  const rows = [
    {
      key: "nominees",
      Icon: Users,
      label: t("row_nominees"),
      value: nomineesLoading
        ? "…"
        : t("row_nominees_val", { count: nominees.length }),
      onPress: () => setNomineesOpen(true),
    },
    {
      key: "kyc",
      Icon: FileBadge,
      label: t("row_kyc"),
      value: isHindi
        ? t("demo_profile_badge")
        : profile?.profile_badge_label || t("demo_profile_badge"),
      onPress: () =>
        openInfoModal({
          title: t("kyc_title"),
          badge: t("academic_notice"),
          description: t("kyc_desc"),
        }),
    },
    {
      key: "language",
      Icon: Languages,
      label: t("row_language"),
      value: savingLanguage
        ? t("saving")
        : language === "hi"
          ? "हिंदी"
          : "English",
      onPress: () => {
        clearLanguageError();
        setLangSheetOpen(true);
      },
    },
    {
      key: "biometric",
      Icon: Fingerprint,
      label: t("row_biometric"),
      value: t("row_biometric_val"),
      onPress: () =>
        openInfoModal({
          title: t("biometric_title"),
          description: t("biometric_desc"),
        }),
    },
    {
      key: "reminders",
      Icon: BellRing,
      label: t("row_reminders"),
      value: savingReminders
        ? t("saving")
        : profile?.reminders_enabled
          ? t("row_reminders_on")
          : t("row_reminders_off"),
      onPress: handleToggleReminders,
    },
    {
      key: "help",
      Icon: Headset,
      label: t("row_help"),
      value: t("row_help_val"),
      onPress: () =>
        openInfoModal({
          title: t("help_title"),
          description: t("help_desc"),
        }),
    },
    {
      key: "branch",
      Icon: Building2,
      label: t("row_branch"),
      value: "",
      onPress: () =>
        openInfoModal({
          title: t("branch_title"),
          description: t("branch_desc"),
        }),
    },
  ];

  const fullName = profile?.full_name || user?.email || t("demo_customer");
  const activeError = updateError || languageError;

  return (
    <>
      <View style={{ paddingTop: insets.top }} className="flex-1 bg-[#f6f8fc]">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingBottom: 120 + insets.bottom,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.lic[700]}
              colors={[COLORS.lic[700]]}
            />
          }
        >
        <ScreenHeader
          title={t("profile_title")}
          subtitle={t("profile_subtitle")}
        />

        <View className="px-5">
          {profileError ? (
            <View className="mb-4">
              <ErrorRetryCard message={profileError} onRetry={refreshProfile} />
            </View>
          ) : null}

          {activeError ? (
            <View className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 p-3">
              <Text className="font-mukta text-xs text-rose-700">
                {activeError}
              </Text>
            </View>
          ) : null}

          {/* User Identity Card */}
          <View
            style={{
              elevation: 2,
              shadowColor: "#1b2150",
              shadowOpacity: 0.06,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
            }}
            className="bg-white rounded-3xl border border-slate-200/80 p-4 flex-row items-center gap-4"
          >
            <LinearGradient
              colors={["#323e86", "#3d4a9a"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              className="w-14 h-14 rounded-full items-center justify-center shrink-0 border border-lic-100"
            >
              {profileLoading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text className="font-mukta-bold text-lg text-white">
                  {getInitials(fullName)}
                </Text>
              )}
            </LinearGradient>

            <View className="flex-1 min-w-0">
              <Text
                style={isHindi ? { includeFontPadding: true } : undefined}
                numberOfLines={1}
                className="font-mukta-semibold text-base text-slate-900"
              >
                {fullName}
              </Text>
              <Text className="font-mukta text-xs text-slate-500">
                {user?.email || "—"} · {t("id_prefix")}{" "}
                {profile?.demo_customer_code || t("pending")}
              </Text>
            </View>

            <Pressable
              onPress={() =>
                openInfoModal({
                  title: t("qr_title"),
                  badge: isHindi
                    ? t("demo_profile_badge")
                    : profile?.profile_badge_label || t("demo_profile_badge"),
                  description: t("qr_desc", {
                    name: fullName,
                    email: user?.email || "—",
                    code: profile?.demo_customer_code || "—",
                  }),
                })
              }
              accessibilityRole="button"
              accessibilityLabel={t("qr_title")}
              hitSlop={6}
              className="w-11 h-11 rounded-full bg-lic-50 items-center justify-center"
            >
              <QrCode size={20} color={COLORS.lic[700]} />
            </Pressable>
          </View>

          {/* Settings Rows */}
          <View
            style={{
              elevation: 2,
              shadowColor: "#1b2150",
              shadowOpacity: 0.05,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
            }}
            className="mt-4 bg-white rounded-3xl border border-slate-200/80 overflow-hidden"
          >
            {rows.map((row, idx) => {
              const IconComponent = row.Icon;
              const isLast = idx === rows.length - 1;
              return (
                <Pressable
                  key={row.key}
                  onPress={row.onPress}
                  accessibilityRole="button"
                  className={`flex-row items-center gap-3 px-4 py-3.5 min-h-[54px] active:bg-slate-50 ${
                    isLast ? "" : "border-b border-slate-100"
                  }`}
                >
                  <View className="w-9 h-9 rounded-full bg-lic-50 border border-lic-100/70 items-center justify-center">
                    <IconComponent size={16} color={COLORS.lic[700]} />
                  </View>
                  <Text className="flex-1 font-mukta-medium text-sm text-slate-900">
                    {row.label}
                  </Text>
                  {row.value ? (
                    <Text className="font-mukta text-xs text-slate-500 mr-1">
                      {row.value}
                    </Text>
                  ) : null}
                  <ChevronRight size={16} color="#cbd5e1" />
                </Pressable>
              );
            })}
          </View>

          {/* Safe Logout Button */}
          <View className="mt-4">
            <AppButton
              title={t("logout")}
              variant="danger"
              onPress={handleLogout}
              loading={loggingOut}
              icon={<LogOut size={18} color="#be123c" />}
            />
          </View>

          {/* Academic Non-Affiliation Footer */}
          <View className="mt-6 px-2 gap-2 items-center">
            <Text className="font-mukta text-[10.5px] text-slate-500 text-center leading-4">
              {t("footer_solicitation")}
            </Text>
            <Text className="font-mukta text-[10.5px] text-slate-600 text-center leading-4">
              {t("footer_academic")}
            </Text>
          </View>
        </View>
        </ScrollView>
      </View>

      {/* Language Picker Bottom Sheet */}
      <BottomSheetModal
        visible={langSheetOpen}
        onClose={() => {
          if (!savingLanguage) setLangSheetOpen(false);
        }}
      >
        <View className="pb-4">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-row items-center gap-2.5 flex-1">
              <View className="w-11 h-11 rounded-full bg-lic-50 border border-lic-100 items-center justify-center">
                <Languages size={20} color={COLORS.lic[700]} />
              </View>
              <View className="flex-1">
                <Text className="font-mukta-bold text-lg text-lic-900">
                  {t("lang_sheet_title")}
                </Text>
                <Text className="font-mukta text-xs text-slate-500">
                  {t("lang_sheet_sub")}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                if (!savingLanguage) setLangSheetOpen(false);
              }}
              accessibilityRole="button"
              accessibilityLabel={t("close_language_picker")}
              hitSlop={8}
              className="w-11 h-11 rounded-full bg-slate-100 items-center justify-center"
            >
              <X size={18} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          {languageError ? (
            <View className="mt-3 rounded-2xl bg-rose-50 border border-rose-200 p-3">
              <Text className="font-mukta text-xs text-rose-700">
                {languageError}
              </Text>
            </View>
          ) : null}

          <View className="mt-4 gap-2.5">
            {[
              {
                code: "en",
                title: t("lang_en_label"),
                sub: t("lang_en_sub"),
              },
              {
                code: "hi",
                title: t("lang_hi_label"),
                sub: t("lang_hi_sub"),
              },
            ].map((opt) => {
              const selected = language === opt.code;
              return (
                <Pressable
                  key={opt.code}
                  onPress={() => handleSelectLanguage(opt.code)}
                  disabled={savingLanguage}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className={`rounded-2xl border p-4 flex-row items-center justify-between ${
                    selected
                      ? "bg-lic-50 border-lic-600"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <View className="flex-1">
                    <Text
                      style={{ includeFontPadding: true }}
                      className="font-mukta-bold text-base text-lic-900"
                    >
                      {opt.title}
                    </Text>
                    <Text className="font-mukta text-xs text-slate-500">
                      {opt.sub}
                    </Text>
                  </View>

                  {savingLanguage && !selected ? (
                    <ActivityIndicator size="small" color={COLORS.lic[700]} />
                  ) : selected ? (
                    <View className="w-7 h-7 rounded-full bg-lic-700 items-center justify-center">
                      <Check size={15} color="#ffffff" />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </BottomSheetModal>

      <NomineesSheet
        visible={nomineesOpen}
        onClose={() => setNomineesOpen(false)}
        nominees={nominees}
        totalSharePercent={totalSharePercent}
        loading={nomineesLoading}
        error={nomineesError}
        onRefresh={refreshNominees}
        onAddNominee={addNominee}
        onUpdateNominee={updateNominee}
        onDeleteNominee={deleteNominee}
      />
    </>
  );
}
