import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Slider from "@react-native-community/slider";
import {
  AlertCircle,
  Calculator,
  CircleCheck,
  Sparkles,
  X,
} from "lucide-react-native";
import { useTranslation } from "../../hooks/useTranslation";
import { COLORS } from "../../theme/colors";
import {
  formatINR,
  getGradientColors,
  getPlanIconComponent,
  translatePlanCategory,
} from "../../utils/formatters";
import BottomSheetModal from "../common/BottomSheetModal";

export default function PlanDetailSheet({
  plan,
  visible,
  onClose,
  onAskMitra,
  onBuyDemo,
}) {
  const { t, isHindi } = useTranslation();
  const defaultSa = plan?.category === "Term" ? 100 : 10;
  const maxSa = plan?.category === "Term" ? 200 : 50;

  const [age, setAge] = useState(30);
  const [saLakhs, setSaLakhs] = useState(defaultSa);

  useEffect(() => {
    if (plan) {
      setAge(30);
      setSaLakhs(plan.category === "Term" ? 100 : 10);
    }
  }, [plan]);

  if (!plan) {
    return null;
  }

  const demoRate = Number(plan.demo_rate || 0);
  const showEstimator = Number.isFinite(demoRate) && demoRate > 0;
  const safeAge = Math.min(55, Math.max(18, Math.round(age)));
  const safeSaLakhs = Math.min(maxSa, Math.max(2, Math.round(saLakhs)));
  const sumAssured = safeSaLakhs * 100000;
  const estimatedPremium = showEstimator
    ? (sumAssured / 1000) * demoRate * (1 + (safeAge - 25) * 0.035)
    : 0;

  const IconComponent = getPlanIconComponent(plan.icon_name);
  const gradientColors = getGradientColors(plan.color_gradient);
  const perks = Array.isArray(plan.perks) ? plan.perks : [];

  return (
    <BottomSheetModal visible={visible} onClose={onClose}>
      <View className="pb-4">
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="rounded-3xl p-5 relative overflow-hidden"
        >
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("close_plan_details")}
            hitSlop={8}
            className="absolute top-3 right-3 w-11 h-11 rounded-full bg-white/20 items-center justify-center z-10"
          >
            <X size={18} color="#ffffff" />
          </Pressable>

          <View className="w-11 h-11 rounded-xl bg-white/20 border border-white/30 items-center justify-center">
            <IconComponent size={24} color="#ffffff" />
          </View>

          <Text className="mt-4 font-mukta text-xs text-white/85">
            {t("plan_meta_number", { no: plan.plan_number })} ·{" "}
            {translatePlanCategory(plan.category, t)} · {plan.tag}
          </Text>
          <Text
            style={isHindi ? { includeFontPadding: true } : undefined}
            className="font-mukta-bold text-2xl text-white leading-tight pr-10"
          >
            {plan.name}
          </Text>
          <Text className="font-mukta text-sm text-white/85 mt-1 leading-5">
            {plan.summary}
          </Text>
        </LinearGradient>

        {/* 3-Column Spec Grid */}
        <View className="flex-row gap-2 mt-4">
          {[
            [t("min_age"), plan.min_age],
            [t("max_age"), plan.max_age],
            [t("term_label"), plan.term_label],
          ].map(([label, value]) => (
            <View
              key={label}
              className="flex-1 rounded-2xl bg-slate-50 p-3 items-center"
            >
              <Text className="font-mukta text-[10px] uppercase tracking-wider text-slate-500 text-center">
                {label}
              </Text>
              <Text className="font-mukta-semibold text-sm text-slate-900 mt-0.5 text-center">
                {value}
              </Text>
            </View>
          ))}
        </View>

        {/* Honest Sample Verification Notice */}
        <View className="mt-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 px-3.5 py-2.5 flex-row items-start gap-2">
          <AlertCircle size={15} color="#b45309" style={{ marginTop: 2 }} />
          <Text className="font-mukta text-xs text-amber-900 flex-1 leading-4">
            {plan.verification_status === "Prototype Sample — Unverified" ||
            !plan.verification_status
              ? t("verification_sample_unverified")
              : plan.verification_status}
            {plan.last_verified_at
              ? ` (${t("checked_on", { date: plan.last_verified_at })})`
              : ` · ${t("unverified_sample_note")}`}
          </Text>
        </View>

        {/* Key Benefits */}
        <Text className="font-mukta-semibold text-base text-lic-900 mt-5 mb-2">
          {t("key_benefits_sample")}
        </Text>
        <View className="gap-2">
          {perks.map((perk, idx) => (
            <View key={`${plan.id}-perk-${idx}`} className="flex-row gap-2">
              <CircleCheck
                size={16}
                color="#10b981"
                style={{ marginTop: 2 }}
              />
              <Text className="font-mukta text-sm text-slate-600 flex-1 leading-5">
                {String(perk)}
              </Text>
            </View>
          ))}
        </View>

        {/* Illustrative Premium Estimator */}
        {showEstimator ? (
          <View className="mt-5 rounded-3xl border border-slate-200 p-4">
            <View className="flex-row items-center gap-2">
              <Calculator size={16} color={COLORS.lic[600]} />
              <Text className="font-mukta-semibold text-base text-lic-900">
                {t("premium_estimator")}
              </Text>
            </View>

            <View className="mt-3">
              <Text className="font-mukta text-xs text-slate-500">
                {t("your_age")}{" "}
                <Text className="font-mukta-bold text-slate-900">
                  {safeAge}
                </Text>{" "}
                {t("yrs")}
              </Text>
              <Slider
                key={`${plan.id}-age`}
                minimumValue={18}
                maximumValue={55}
                step={1}
                value={30}
                onValueChange={(v) => setAge(Math.round(v))}
                minimumTrackTintColor={COLORS.lic[600]}
                maximumTrackTintColor="#e2e8f0"
                thumbTintColor={COLORS.lic[600]}
                style={{ height: 44 }}
                accessibilityLabel={t("your_age")}
              />
            </View>

            <View className="mt-1">
              <Text className="font-mukta text-xs text-slate-500">
                {t("sum_assured_label")}{" "}
                <Text className="font-mukta-bold text-slate-900">
                  {formatINR(sumAssured)}
                </Text>
              </Text>
              <Slider
                key={`${plan.id}-sa`}
                minimumValue={2}
                maximumValue={maxSa}
                step={1}
                value={defaultSa}
                onValueChange={(v) => setSaLakhs(Math.round(v))}
                minimumTrackTintColor={COLORS.lic[600]}
                maximumTrackTintColor="#e2e8f0"
                thumbTintColor={COLORS.lic[600]}
                style={{ height: 44 }}
                accessibilityLabel={t("sum_assured_label")}
              />
            </View>

            <View className="mt-2 rounded-2xl bg-lic-50 p-3 flex-row items-end justify-between gap-2">
              <View className="flex-1">
                <Text className="font-mukta text-[11px] text-slate-500">
                  {t("illustrative_yearly")}
                </Text>
                <Text className="font-mukta-bold text-2xl text-lic-800">
                  {formatINR(estimatedPremium)}
                </Text>
              </View>
              <Text className="font-mukta text-[10px] text-slate-500 text-right">
                {t("indicative_not_official")}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Footer Actions */}
        <View className="flex-row gap-2 mt-5">
          <Pressable
            onPress={() => {
              onClose();
              onAskMitra?.(t("mitra_prompt_about_plan", { name: plan.name }));
            }}
            accessibilityRole="button"
            className="flex-1 rounded-2xl py-3.5 min-h-[48px] bg-lic-50 active:bg-lic-100 flex-row items-center justify-center gap-2"
          >
            <Sparkles size={16} color={COLORS.lic[700]} />
            <Text className="font-mukta-semibold text-sm text-lic-700">
              {t("ask_mitra")}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onClose();
              onBuyDemo?.(plan);
            }}
            accessibilityRole="button"
            className="flex-1 rounded-2xl py-3.5 min-h-[48px] bg-lic-700 active:bg-lic-800 items-center justify-center"
          >
            <Text className="font-mukta-semibold text-sm text-white">
              {t("buy_now_demo")}
            </Text>
          </Pressable>
        </View>
      </View>
    </BottomSheetModal>
  );
}
