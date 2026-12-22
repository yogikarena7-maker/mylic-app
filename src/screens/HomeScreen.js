import React, { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BadgeCheck,
  BadgePercent,
  Bell,
  CalendarDays,
  Clock,
  FileCheck2,
  FileSearch,
  HandCoins,
  HeartHandshake,
  MapPin,
  MessageSquareWarning,
  RotateCcw,
  Sparkles,
  Stethoscope,
  UserSearch,
  Wallet,
  Zap,
} from "lucide-react-native";
import { useAuth } from "../hooks/useAuth";
import { useTranslation } from "../hooks/useTranslation";
import {
  COLORS,
  GOLD_STRIP_GRADIENT,
  HERITAGE_GRADIENT,
  HERO_GRADIENT,
  INSIGHT_GRADIENT,
} from "../theme/colors";
import {
  formatDueDate,
  formatINR,
  getGradientColors,
  getLocalizedDueLabel,
  getPlanIconComponent,
  translatePlanCategory,
} from "../utils/formatters";
import { BrandLogoFull } from "../components/common/BrandLogo";
import {
  EmptyStateCard,
  ErrorRetryCard,
  LoadingCard,
} from "../components/common/StateBanner";

const E_SERVICES = [
  { key: "pay", labelKey: "svc_pay", descKey: "svc_pay_desc", Icon: Wallet },
  {
    key: "policies",
    labelKey: "svc_policies",
    Icon: FileSearch,
    route: "policies",
  },
  {
    key: "loan",
    labelKey: "svc_loan",
    descKey: "svc_loan_desc",
    Icon: HandCoins,
  },
  {
    key: "revival",
    labelKey: "svc_revival",
    descKey: "svc_revival_desc",
    Icon: RotateCcw,
  },
  {
    key: "claim",
    labelKey: "svc_claim",
    descKey: "svc_claim_desc",
    Icon: HeartHandshake,
  },
  {
    key: "bonus",
    labelKey: "svc_bonus",
    descKey: "svc_bonus_desc",
    Icon: BadgePercent,
  },
  {
    key: "cal",
    labelKey: "svc_cal",
    descKey: "svc_cal_desc",
    Icon: CalendarDays,
  },
  {
    key: "cert",
    labelKey: "svc_cert",
    descKey: "svc_cert_desc",
    Icon: FileCheck2,
  },
  {
    key: "agent",
    labelKey: "svc_agent",
    descKey: "svc_agent_desc",
    Icon: UserSearch,
  },
  {
    key: "branch",
    labelKey: "svc_branch",
    descKey: "svc_branch_desc",
    Icon: MapPin,
  },
  {
    key: "doc",
    labelKey: "svc_doc",
    descKey: "svc_doc_desc",
    Icon: Stethoscope,
  },
  {
    key: "complaint",
    labelKey: "svc_complaint",
    descKey: "svc_complaint_desc",
    Icon: MessageSquareWarning,
  },
];

export default function HomeScreen({
  plansData,
  policiesData,
  goToTab,
  askMitra,
  openInfoModal,
  onSelectPlan,
  onPayPolicy,
  unreadAlertCount = 0,
  onOpenNotifications,
  onOpenStatement,
}) {
  const insets = useSafeAreaInsets();
  const { user, profile, profileLoading, refreshProfile } = useAuth();
  const { t, isHindi } = useTranslation();
  const {
    popularPlans,
    loading: plansLoading,
    error: plansError,
    refresh: refreshPlans,
  } = plansData;
  const {
    totalCover,
    activeCount,
    nextDuePolicy,
    loading: policiesLoading,
    error: policiesError,
    refresh: refreshPolicies,
  } = policiesData;

  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refreshProfile(),
        refreshPolicies(),
        refreshPlans(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [refreshPlans, refreshPolicies, refreshProfile]);

  const dueLabel = nextDuePolicy
    ? getLocalizedDueLabel(nextDuePolicy.next_due_date, t)
    : null;

  const openPayPreview = () => {
    if (!nextDuePolicy) {
      openInfoModal({
        title: t("no_due_title"),
        description: t("no_due_desc"),
      });
      return;
    }

    if (typeof onPayPolicy === "function") {
      onPayPolicy(nextDuePolicy);
      return;
    }

    openInfoModal({
      title: t("pay_preview_title"),
      badge: t("pay_preview_badge"),
      description: t("pay_preview_desc", {
        plan: nextDuePolicy.plan_name,
        no: nextDuePolicy.synthetic_policy_no,
        amount: formatINR(nextDuePolicy.premium_amount),
      }),
      primaryAction: {
        label: t("view_my_policies"),
        onPress: () => goToTab("policies"),
      },
    });
  };

  const handleOpenNotifications = () => {
    if (typeof onOpenNotifications === "function") {
      onOpenNotifications();
      return;
    }

    const dueLine = nextDuePolicy
      ? t("notifications_due_line", {
          plan: nextDuePolicy.plan_name,
          amount: formatINR(nextDuePolicy.premium_amount),
          date: formatDueDate(nextDuePolicy.next_due_date),
        })
      : t("notifications_none");

    const badge = isHindi
      ? t("demo_profile_badge")
      : profile?.profile_badge_label || t("demo_profile_badge");

    openInfoModal({
      title: t("notifications_title"),
      badge: t("notifications_badge"),
      description: `${dueLine}\n\n${t("notifications_account_note", { badge })}`,
    });
  };

  const handleServicePress = (item) => {
    if (item.route) {
      goToTab(item.route);
      return;
    }
    if (item.key === "pay") {
      openPayPreview();
      return;
    }
    if (item.key === "cert" && typeof onOpenStatement === "function") {
      onOpenStatement();
      return;
    }
    openInfoModal({
      title: t(item.labelKey),
      description: t(item.descKey),
      primaryAction:
        item.key === "cal" || item.key === "cert"
          ? { label: t("go_to_policies"), onPress: () => goToTab("policies") }
          : null,
    });
  };

  const handlePopularPlanPress = (plan) => {
    if (typeof onSelectPlan === "function") {
      onSelectPlan(plan);
    }
  };

  const displayName =
    profile?.full_name ||
    (profileLoading ? t("loading_short") : user?.email || t("demo_customer"));

  const activePolicyText =
    activeCount === 1
      ? t("active_policy_one", { count: activeCount })
      : t("active_policy_many", { count: activeCount });

  return (
    <ScrollView
      className="flex-1 bg-[#f6f8fc]"
      contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}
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
      {/* Hero Section */}
      <LinearGradient
        colors={HERO_GRADIENT}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: insets.top + 14,
          paddingBottom: 96,
          paddingHorizontal: 20,
        }}
        className="rounded-b-[32px] overflow-hidden relative"
      >
        <View
          pointerEvents="none"
          style={{ position: "absolute", right: -64, top: -40 }}
        >
          <Svg width={224} height={224}>
            <Defs>
              <RadialGradient id="goldGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#eaa72c" stopOpacity="0.24" />
                <Stop offset="100%" stopColor="#eaa72c" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={112} cy={112} r={112} fill="url(#goldGlow)" />
          </Svg>
        </View>

        <View
          pointerEvents="none"
          style={{ position: "absolute", left: -40, bottom: 0 }}
        >
          <Svg width={160} height={160}>
            <Defs>
              <RadialGradient id="skyGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.14" />
                <Stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={80} cy={80} r={80} fill="url(#skyGlow)" />
          </Svg>
        </View>

        {/* Hero Top Brand Bar */}
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-3 flex-1 pr-2">
            <BrandLogoFull height={32} pill />
            <View className="flex-1">
              <Text className="font-mukta-bold text-[15px] text-white leading-tight">
                MyLIC
              </Text>
              <Text
                style={{ includeFontPadding: true }}
                className="font-mukta-bold text-[12px] text-gold-300 pr-2"
              >
                योगक्षेमं वहाम्यहम्
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleOpenNotifications}
            accessibilityRole="button"
            accessibilityLabel={t("notifications_title")}
            hitSlop={8}
            className="w-11 h-11 rounded-full bg-white/10 active:bg-white/20 items-center justify-center relative"
          >
            <Bell size={20} color="#ffffff" />
            {unreadAlertCount > 0 ? (
              <View className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-gold-400" />
            ) : null}
          </Pressable>
        </View>

        {/* Customer Greeting & Cover Sum */}
        <View className="mt-7">
          <Text
            style={{ includeFontPadding: true }}
            className="font-mukta text-sm text-white/70"
          >
            {t("namaste")}
          </Text>
          <Text
            style={isHindi ? { includeFontPadding: true } : undefined}
            className="font-mukta-bold text-[28px] text-white leading-tight"
          >
            {displayName}
          </Text>
          <Text className="font-mukta text-xs text-white/80 mt-1">
            {t("family_protected")}
          </Text>
          <Text
            className={`font-mukta-bold text-4xl text-white mt-1 ${
              isHindi ? "" : "tracking-tight"
            }`}
          >
            {policiesLoading ? "…" : formatINR(totalCover)}
          </Text>

          <View className="flex-row flex-wrap gap-2 mt-3">
            <View className="px-2.5 py-1 rounded-full bg-white/10">
              <Text className="font-mukta-medium text-[11px] text-white">
                {policiesLoading ? t("loading_policies_short") : activePolicyText}
              </Text>
            </View>

            <View className="px-2.5 py-1 rounded-full bg-emerald-400/20 flex-row items-center gap-1">
              <BadgeCheck size={12} color="#a7f3d0" />
              <Text className="font-mukta-medium text-[11px] text-emerald-200">
                {isHindi
                  ? t("demo_profile_badge")
                  : profile?.profile_badge_label || t("demo_profile_badge")}
              </Text>
            </View>
          </View>
        </View>

        <LinearGradient
          colors={GOLD_STRIP_GRADIENT}
          locations={[0, 0.6, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 6,
          }}
        />
      </LinearGradient>

      {/* Overlapping Premium Due Card */}
      <View className="px-5 -mt-16">
        {policiesLoading ? (
          <LoadingCard label={t("loading_policy_summary")} />
        ) : policiesError ? (
          <ErrorRetryCard message={policiesError} onRetry={refreshPolicies} />
        ) : !nextDuePolicy ? (
          <EmptyStateCard
            title={t("no_upcoming_premiums")}
            description={
              activeCount > 0 ? t("all_policies_paid_desc") : t("no_policies_found")
            }
          />
        ) : (
          <View
            style={{
              elevation: 8,
              shadowColor: "#1b2150",
              shadowOpacity: 0.12,
              shadowRadius: 15,
              shadowOffset: { width: 0, height: 8 },
            }}
            className="bg-white rounded-3xl p-4 border border-slate-100"
          >
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1">
                <View className="flex-row items-center gap-1">
                  <Clock size={12} color="#b45309" />
                  <Text className="font-mukta-semibold text-[11px] uppercase tracking-wider text-amber-700">
                    {dueLabel}
                  </Text>
                </View>
                <Text
                  style={isHindi ? { includeFontPadding: true } : undefined}
                  className="font-mukta-semibold text-[15px] text-slate-900 mt-1"
                >
                  {nextDuePolicy.plan_name}
                </Text>
                <Text className="font-mukta text-xs text-slate-500">
                  {t("policy_due_line", {
                    no: nextDuePolicy.synthetic_policy_no,
                    date: formatDueDate(nextDuePolicy.next_due_date, isHindi ? "hi" : "en"),
                  })}
                </Text>
              </View>

              <Text className="font-mukta-bold text-xl text-lic-800">
                {formatINR(nextDuePolicy.premium_amount)}
              </Text>
            </View>

            <View className="mt-3 flex-row gap-2">
              <Pressable
                onPress={openPayPreview}
                accessibilityRole="button"
                className="flex-1 bg-lic-700 active:bg-lic-800 rounded-2xl py-3 min-h-[44px] flex-row items-center justify-center gap-2"
              >
                <Zap size={16} color={COLORS.gold[400]} />
                <Text className="font-mukta-semibold text-sm text-white">
                  {t("pay_demo")}
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  openInfoModal({
                    title: t("autopay_title"),
                    description: t("autopay_desc"),
                  })
                }
                accessibilityRole="button"
                className="px-4 rounded-2xl bg-lic-50 active:bg-lic-100 min-h-[44px] items-center justify-center"
              >
                <Text className="font-mukta-semibold text-sm text-lic-700">
                  {t("auto_pay")}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>

      {/* e-Services 4x3 Grid */}
      <View className="px-5 mt-6">
        <Text className="font-mukta-semibold text-base text-lic-900 mb-3">
          {t("e_services")}
        </Text>
        <View className="flex-row flex-wrap -mx-1">
          {E_SERVICES.map((item) => {
            const IconComponent = item.Icon;
            const label = t(item.labelKey);
            return (
              <View key={item.key} className="w-1/4 px-1 mb-4 items-center">
                <Pressable
                  onPress={() => handleServicePress(item)}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  className="items-center active:opacity-80"
                >
                  <View
                    style={{
                      elevation: 2,
                      shadowColor: "#1b2150",
                      shadowOpacity: 0.06,
                      shadowRadius: 5,
                      shadowOffset: { width: 0, height: 2 },
                    }}
                    className="w-14 h-14 rounded-[18px] bg-white border border-lic-100/80 items-center justify-center"
                  >
                    <View className="w-10 h-10 rounded-full bg-lic-50/70 items-center justify-center">
                      <IconComponent size={20} color={COLORS.lic[700]} />
                    </View>
                  </View>
                  <Text
                    style={{ includeFontPadding: true }}
                    className="mt-1.5 font-mukta-medium text-[11px] text-slate-600 text-center leading-tight px-0.5"
                  >
                    {label}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>

      {/* Mitra AI Insight Card */}
      <View className="px-5 mt-2">
        <Pressable
          onPress={() => askMitra(t("mitra_prompt_cover_check"))}
          accessibilityRole="button"
          className="rounded-3xl overflow-hidden active:opacity-95"
        >
          <LinearGradient
            colors={INSIGHT_GRADIENT}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            className="p-4 relative overflow-hidden"
          >
            <View
              pointerEvents="none"
              style={{ position: "absolute", right: 6, top: 6 }}
            >
              <Svg width={72} height={72}>
                <Defs>
                  <RadialGradient id="mitraGlow" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#eaa72c" stopOpacity="0.45" />
                    <Stop offset="100%" stopColor="#3d4a9a" stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Circle cx={36} cy={36} r={36} fill="url(#mitraGlow)" />
              </Svg>
            </View>

            <View className="flex-row items-center gap-1">
              <Sparkles size={14} color={COLORS.gold[300]} />
              <Text className="font-mukta-semibold text-[11px] uppercase tracking-widest text-gold-300">
                {t("mitra_insight_eyebrow")}
              </Text>
            </View>

            <Text className="mt-1.5 font-mukta-semibold text-[15px] text-white leading-snug pr-10">
              {t("mitra_insight_body")}
            </Text>
            <Text className="font-mukta text-xs text-white/70 mt-1">
              {t("mitra_insight_cta")}
            </Text>
          </LinearGradient>
        </Pressable>
      </View>

      {/* Popular Plans Horizontal Carousel */}
      <View className="mt-6">
        <View className="px-5 flex-row items-center justify-between mb-3">
          <Text className="font-mukta-semibold text-base text-lic-900">
            {t("popular_plans")}
          </Text>
          <Pressable
            onPress={() => goToTab("plans")}
            accessibilityRole="button"
            hitSlop={8}
            className="min-h-[44px] justify-center px-1"
          >
            <Text className="font-mukta-medium text-sm text-lic-600">
              {t("see_all")}
            </Text>
          </Pressable>
        </View>

        {plansLoading ? (
          <View className="px-5">
            <LoadingCard label={t("loading_sample_plans")} />
          </View>
        ) : plansError ? (
          <View className="px-5">
            <ErrorRetryCard message={plansError} onRetry={refreshPlans} />
          </View>
        ) : popularPlans.length === 0 ? (
          <View className="px-5">
            <EmptyStateCard
              title={t("no_sample_plans")}
              description={t("no_sample_plans_desc")}
            />
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
          >
            {popularPlans.map((plan) => {
              const IconComponent = getPlanIconComponent(plan.icon_name);
              const gradientColors = getGradientColors(plan.color_gradient);
              return (
                <Pressable
                  key={plan.id}
                  onPress={() => handlePopularPlanPress(plan)}
                  accessibilityRole="button"
                  accessibilityLabel={plan.name}
                  style={{
                    elevation: 4,
                    shadowColor: "#1b2150",
                    shadowOpacity: 0.12,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 4 },
                  }}
                  className="w-56 rounded-3xl overflow-hidden active:opacity-95"
                >
                  <LinearGradient
                    colors={gradientColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    className="p-4"
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="w-10 h-10 rounded-xl bg-white/20 border border-white/30 items-center justify-center">
                        <IconComponent size={20} color="#ffffff" />
                      </View>
                      <View className="bg-white/20 px-2.5 py-0.5 rounded-full">
                        <Text className="font-mukta-semibold text-[10px] text-white">
                          {plan.tag}
                        </Text>
                      </View>
                    </View>

                    <Text className="mt-6 font-mukta text-[11px] text-white/85">
                      {t("plan_card_meta", {
                        no: plan.plan_number,
                        cat: translatePlanCategory(plan.category, t),
                      })}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-mukta-bold text-[15px] text-white leading-tight"
                    >
                      {plan.name}
                    </Text>
                  </LinearGradient>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Heritage & Academic Disclaimer Card */}
      <View className="px-5 mt-7">
        <View
          style={{
            elevation: 2,
            shadowColor: "#1b2150",
            shadowOpacity: 0.06,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 3 },
          }}
          className="rounded-3xl border border-gold-400/40 overflow-hidden bg-white"
        >
          <LinearGradient
            colors={HERITAGE_GRADIENT}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            className="p-5 items-center"
          >
            <BrandLogoFull height={28} pill={false} />
            <Text
              style={{ includeFontPadding: true }}
              className="font-mukta-bold text-[17px] text-lic-700 mt-3 px-2 text-center"
            >
              योगक्षेमं वहाम्यहम्
            </Text>
            <Text className="font-mukta text-[11px] text-slate-500 mb-3 text-center">
              {t("motto_en")}
            </Text>

            <View className="h-px bg-gold-400/40 w-4/5" />

            <Text
              style={{ includeFontPadding: true }}
              className="font-mukta-bold text-lg text-lic-800 leading-snug mt-3 text-center px-2"
            >
              {"ज़िंदगी के साथ भी,\nज़िंदगी के बाद भी"}
            </Text>
            <Text className="font-mukta text-xs text-slate-500 mt-1 text-center">
              {t("heritage_hi_sub")}
            </Text>
            <Text className="font-mukta text-[11px] text-slate-500 mt-3 text-center">
              {t("academic_tagline")}
            </Text>
          </LinearGradient>
        </View>
      </View>
    </ScrollView>
  );
}
