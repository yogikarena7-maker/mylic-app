import React, { useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, Search, Star, X } from "lucide-react-native";
import { useTranslation } from "../hooks/useTranslation";
import { COLORS } from "../theme/colors";
import {
  getGradientColors,
  getPlanIconComponent,
  translatePlanCategory,
} from "../utils/formatters";
import ScreenHeader from "../components/common/ScreenHeader";
import {
  EmptyStateCard,
  ErrorRetryCard,
  LoadingCard,
} from "../components/common/StateBanner";
import AppButton from "../components/AppButton";

const CATEGORY_ITEMS = [
  { value: "All", key: "cat_all" },
  { value: "Endowment", key: "cat_endowment" },
  { value: "Whole Life", key: "cat_whole_life" },
  { value: "Term", key: "cat_term" },
  { value: "Child", key: "cat_child" },
  { value: "Pension", key: "cat_pension" },
  { value: "ULIP", key: "cat_ulip" },
];

export default function PlansScreen({
  plansData,
  query: controlledQuery,
  setQuery: setControlledQuery,
  selectedCategory: controlledCategory,
  setSelectedCategory: setControlledCategory,
  onSelectPlan,
  askMitra,
}) {
  const insets = useSafeAreaInsets();
  const { t, isHindi } = useTranslation();
  const { plans, loading, error, refresh } = plansData;
  const [localCategory, setLocalCategory] = useState("All");
  const [localQuery, setLocalQuery] = useState("");
  const query = controlledQuery !== undefined ? controlledQuery : localQuery;
  const setQuery = setControlledQuery || setLocalQuery;
  const selectedCategory =
    controlledCategory !== undefined ? controlledCategory : localCategory;
  const setSelectedCategory = setControlledCategory || setLocalCategory;
  const [refreshing, setRefreshing] = useState(false);

  const filteredPlans = useMemo(() => {
    const q = query.trim().toLowerCase();
    return plans.filter((p) => {
      const catMatches =
        selectedCategory === "All" || p.category === selectedCategory;
      if (!catMatches) return false;
      if (!q) return true;
      return (
        (p.name || "").toLowerCase().includes(q) ||
        (p.plan_number || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.summary || "").toLowerCase().includes(q)
      );
    });
  }, [plans, query, selectedCategory]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-[#f6f8fc]">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 120 + insets.bottom,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.lic[700]}
            colors={[COLORS.lic[700]]}
          />
        }
      >
        <ScreenHeader title={t("plans_title")} subtitle={t("plans_subtitle")} />

        {/* Search Bar */}
        <View className="px-5">
          <View className="flex-row items-center bg-white border border-slate-200 rounded-2xl px-4 min-h-[48px]">
            <Search size={16} color="#64748b" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("plans_search_ph")}
              placeholderTextColor="#64748b"
              accessibilityLabel={t("plans_title")}
              returnKeyType="search"
              className="flex-1 font-mukta text-sm text-slate-900 ml-2.5 py-2.5"
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => setQuery("")}
                accessibilityRole="button"
                accessibilityLabel={t("clear_search")}
                hitSlop={8}
                className="w-9 h-9 items-center justify-center rounded-full"
              >
                <X size={16} color="#64748b" />
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
          className="mt-4"
        >
          {CATEGORY_ITEMS.map((cat) => {
            const active = selectedCategory === cat.value;
            return (
              <Pressable
                key={cat.value}
                onPress={() => setSelectedCategory(cat.value)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                className={`px-4 py-2.5 min-h-[44px] justify-center rounded-full border ${
                  active
                    ? "bg-lic-700 border-lic-700"
                    : "bg-white border-slate-200"
                }`}
              >
                <Text
                  style={{ includeFontPadding: true }}
                  className={`font-mukta-medium text-sm ${
                    active ? "text-white" : "text-slate-700"
                  }`}
                >
                  {t(cat.key)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Plan Cards List */}
        <View className="px-5 mt-4 gap-3">
          {loading ? (
            <LoadingCard label={t("plans_loading")} />
          ) : error ? (
            <ErrorRetryCard message={error} onRetry={refresh} />
          ) : filteredPlans.length === 0 ? (
            <EmptyStateCard
              title={t("plans_empty_title")}
              description={t("plans_empty_desc")}
              action={
                <View className="gap-2">
                  <AppButton
                    title={t("ask_mitra_ai")}
                    onPress={() =>
                      askMitra(
                        query.trim()
                          ? t("mitra_prompt_compare_search", {
                              query: query.trim(),
                            })
                          : t("mitra_prompt_compare_default")
                      )
                    }
                  />
                <AppButton
                  title={t("reset_filters")}
                  variant="secondary"
                  onPress={() => {
                    setSelectedCategory("All");
                    setQuery("");
                  }}
                />
              </View>
            }
          />
        ) : (
          filteredPlans.map((plan) => {
            const IconComponent = getPlanIconComponent(plan.icon_name);
            const gradientColors = getGradientColors(plan.color_gradient);
            return (
              <Pressable
                key={plan.id}
                onPress={() => onSelectPlan(plan)}
                accessibilityRole="button"
                accessibilityLabel={`${plan.name}, Plan ${plan.plan_number}`}
                style={{
                  elevation: 2,
                  shadowColor: "#1b2150",
                  shadowOpacity: 0.06,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 2 },
                }}
                className="bg-white rounded-3xl p-4 border border-slate-200/80 flex-row items-start gap-4 active:bg-slate-50"
              >
                <View
                  style={{
                    elevation: 3,
                    shadowColor: "#1b2150",
                    shadowOpacity: 0.14,
                    shadowRadius: 6,
                    shadowOffset: { width: 0, height: 2 },
                  }}
                  className="w-12 h-12 rounded-2xl overflow-hidden border border-white/30 shrink-0"
                >
                  <LinearGradient
                    colors={gradientColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    className="w-12 h-12 items-center justify-center"
                  >
                    <IconComponent size={22} color="#ffffff" />
                  </LinearGradient>
                </View>

                <View className="flex-1 min-w-0">
                  <View className="flex-row items-center flex-wrap gap-2">
                    <Text className="font-mukta-semibold text-[10px] uppercase tracking-wider text-lic-600">
                      {translatePlanCategory(plan.category, t)}
                    </Text>
                    <Text className="font-mukta text-[10px] text-slate-500">
                      {t("plan_meta_number", { no: plan.plan_number })}
                    </Text>
                    {plan.tag ? (
                      <View className="px-2 py-0.5 rounded-full bg-lic-50">
                        <Text className="font-mukta-semibold text-[10px] text-lic-700">
                          {plan.tag}
                        </Text>
                      </View>
                    ) : null}
                    {plan.is_popular ? (
                      <View className="flex-row items-center gap-0.5">
                        <Star size={10} color={COLORS.gold[500]} />
                        <Text className="font-mukta-semibold text-[10px] text-amber-700">
                          {t("popular_badge")}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text
                    style={isHindi ? { includeFontPadding: true } : undefined}
                    className="font-mukta-semibold text-[15px] text-slate-900 leading-tight mt-0.5"
                  >
                    {plan.name}
                  </Text>
                  <Text
                    numberOfLines={2}
                    className="font-mukta text-xs text-slate-600 mt-1 leading-4"
                  >
                    {plan.summary}
                  </Text>
                </View>

                <View className="self-center">
                  <ChevronRight size={20} color="#64748b" />
                </View>
              </Pressable>
            );
          })
        )}

        <Text className="font-mukta text-[11px] text-slate-500 text-center mt-2 px-2">
          {t("plans_footer_note")}
        </Text>
      </View>
      </ScrollView>
    </View>
  );
}
