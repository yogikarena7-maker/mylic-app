import React, { useEffect, useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { ExternalLink, RotateCcw, ShieldCheck, Sparkles } from "lucide-react-native";
import { COLORS } from "../../theme/colors";
import { parseMarkdownBlocks } from "../../utils/markdownParser";

function TypingDot({ delay }) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(opacity);
      opacity.value = 0.65;
      return undefined;
    }
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 400 }),
          withTiming(0.25, { duration: 800 })
        ),
        -1,
        false
      )
    );
    return () => cancelAnimation(opacity);
  }, [delay, opacity, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={animStyle}
      className="w-1.5 h-1.5 rounded-full bg-slate-500"
    />
  );
}

function renderInlineSpans(spans, { heading = false } = {}) {
  return spans.map((span, idx) => {
    const key = `${span.type}-${idx}`;
    if (span.type === "bold") {
      return (
        <Text
          key={key}
          className={heading ? "font-mukta-bold text-lic-900" : "font-mukta-bold text-slate-900"}
        >
          {span.text}
        </Text>
      );
    }
    if (span.type === "italic") {
      return (
        <Text key={key} style={{ fontStyle: "italic" }}>
          {span.text}
        </Text>
      );
    }
    if (span.type === "code") {
      return (
        <Text
          key={key}
          className="font-mukta-medium text-[12.5px] text-lic-800 bg-lic-50"
        >
          {span.text}
        </Text>
      );
    }
    return span.text;
  });
}

function MarkdownMessage({ text }) {
  const blocks = useMemo(() => parseMarkdownBlocks(text), [text]);

  if (blocks.length === 0) {
    return (
      <Text
        style={{ flexShrink: 1 }}
        className="font-mukta text-[14px] text-slate-700 leading-[22px]"
      >
        {text}
      </Text>
    );
  }

  return (
    <View style={{ gap: 8, minWidth: 0 }}>
      {blocks.map((block, bIdx) => {
        const key = `${block.type}-${bIdx}`;

        if (block.type === "heading") {
          const isMajor = block.level <= 2;
          return (
            <Text
              key={key}
              style={{ flexShrink: 1 }}
              className={
                isMajor
                  ? "font-mukta-bold text-[15.5px] text-lic-900 leading-[22px] mt-0.5"
                  : "font-mukta-bold text-[14px] text-lic-800 leading-[21px] mt-0.5"
              }
            >
              {renderInlineSpans(block.spans, { heading: true })}
            </Text>
          );
        }

        if (block.type === "blockquote") {
          return (
            <View
              key={key}
              style={{ minWidth: 0 }}
              className="border-l-2 border-gold-500 bg-lic-50/70 rounded-r-lg px-3 py-2"
            >
              <Text
                style={{ flexShrink: 1 }}
                className="font-mukta text-[13px] text-lic-900 leading-[20px]"
              >
                {renderInlineSpans(block.spans)}
              </Text>
            </View>
          );
        }

        if (block.type === "bulletList") {
          return (
            <View key={key} style={{ gap: 5, minWidth: 0 }}>
              {block.items.map((item, iIdx) => (
                <View
                  key={`${key}-item-${iIdx}`}
                  className="flex-row items-start"
                  style={{
                    gap: 8,
                    paddingLeft: Math.min(item.indent || 0, 2) * 10 + 2,
                    minWidth: 0,
                  }}
                >
                  <View
                    className="w-1.5 h-1.5 rounded-full bg-gold-500 shrink-0"
                    style={{ marginTop: 9 }}
                  />
                  <Text
                    style={{ flex: 1, flexShrink: 1, minWidth: 0 }}
                    className="font-mukta text-[14px] text-slate-700 leading-[22px]"
                  >
                    {renderInlineSpans(item.spans)}
                  </Text>
                </View>
              ))}
            </View>
          );
        }

        if (block.type === "numberedList") {
          return (
            <View key={key} style={{ gap: 6, minWidth: 0 }}>
              {block.items.map((item, iIdx) => (
                <View
                  key={`${key}-num-${iIdx}`}
                  className="flex-row items-start"
                  style={{
                    gap: 6,
                    paddingLeft: Math.min(item.indent || 0, 2) * 10 + 2,
                    minWidth: 0,
                  }}
                >
                  <Text
                    className="font-mukta-bold text-[13px] text-lic-800 leading-[22px] shrink-0"
                    style={{ minWidth: 18 }}
                  >
                    {item.number}.
                  </Text>
                  <Text
                    style={{ flex: 1, flexShrink: 1, minWidth: 0 }}
                    className="font-mukta text-[14px] text-slate-700 leading-[22px]"
                  >
                    {renderInlineSpans(item.spans)}
                  </Text>
                </View>
              ))}
            </View>
          );
        }

        if (block.type === "divider") {
          return <View key={key} className="h-[1px] bg-slate-200 my-0.5" />;
        }

        return (
          <Text
            key={key}
            style={{ flexShrink: 1 }}
            className="font-mukta text-[14px] text-slate-700 leading-[22px]"
          >
            {renderInlineSpans(block.spans)}
          </Text>
        );
      })}
    </View>
  );
}

export default function ChatBubble({
  item,
  onActionPress,
  onSourcePress,
  onRetryPress,
  isResponding = false,
  labels = {},
}) {
  if (item.typing) {
    return (
      <View
        className="w-full flex-row items-start"
        style={{ gap: 8 }}
        accessibilityLabel={labels.loadingLabel || "Mitra is thinking"}
      >
        <View className="w-7 h-7 rounded-full bg-lic-800 items-center justify-center shrink-0">
          <Sparkles size={14} color={COLORS.gold[400]} />
        </View>
        <View className="bg-white border border-slate-200 rounded-2xl rounded-tl-md px-4 py-3 flex-row gap-1.5 items-center">
          <TypingDot delay={0} />
          <TypingDot delay={200} />
          <TypingDot delay={400} />
        </View>
      </View>
    );
  }

  if (item.from === "me") {
    return (
      <View className="w-full items-end">
        <View
          style={{ maxWidth: "80%", flexShrink: 1, minWidth: 0 }}
          className="bg-lic-700 rounded-2xl rounded-tr-md px-4 py-2.5"
        >
          <Text
            style={{ flexShrink: 1 }}
            className="font-mukta text-[14px] text-white leading-[21px]"
          >
            {item.text}
          </Text>
        </View>
      </View>
    );
  }

  const hasSources = Array.isArray(item.sources) && item.sources.length > 0;
  const bubbleBorderClass = item.isError
    ? "bg-amber-50/70 border-amber-200"
    : "bg-white border-slate-200";

  return (
    <View className="w-full flex-row items-start" style={{ gap: 8 }}>
      <View className="w-7 h-7 rounded-full bg-lic-800 items-center justify-center shrink-0 mt-0.5">
        <Sparkles size={14} color={COLORS.gold[400]} />
      </View>

      <View
        style={{ maxWidth: "85%", flexShrink: 1, minWidth: 0 }}
        className={`border rounded-2xl rounded-tl-md px-4 py-3 ${bubbleBorderClass}`}
      >
        {item.isPreview ? (
          <View className="self-start mb-2 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200">
            <Text className="font-mukta-medium text-[10px] text-amber-800">
              {labels.previewBadge || "Local preview · not connected to Gemini"}
            </Text>
          </View>
        ) : null}

        {item.isError ? (
          <Text
            style={{ flexShrink: 1 }}
            className="font-mukta text-[14px] text-slate-700 leading-[21px]"
          >
            {item.text}
          </Text>
        ) : (
          <MarkdownMessage text={item.text} />
        )}

        {item.grounded && hasSources ? (
          <View
            className="mt-2.5 flex-row items-center gap-1"
            style={{ flexShrink: 1, minWidth: 0 }}
          >
            <ShieldCheck size={12} color="#059669" className="shrink-0" />
            <Text
              style={{ flexShrink: 1 }}
              className="font-mukta-medium text-[11px] text-emerald-700"
            >
              {labels.groundedBadge || "Grounded in curated references"}
            </Text>
          </View>
        ) : null}

        {hasSources ? (
          <View
            className="mt-2.5 pt-2.5 border-t border-slate-100"
            style={{ minWidth: 0 }}
          >
            <Text className="font-mukta-semibold text-[11px] text-slate-500 mb-1.5">
              {labels.sourcesLabel || "Sources"}
            </Text>
            <View className="flex-row flex-wrap gap-1.5" style={{ minWidth: 0 }}>
              {item.sources.map((src) => {
                const chipContent = (
                  <View
                    className="flex-row items-center gap-1.5"
                    style={{ flexShrink: 1, minWidth: 0 }}
                  >
                    <Text
                      style={{ flexShrink: 1, minWidth: 0 }}
                      className="font-mukta-medium text-[11px] text-lic-700 leading-4"
                    >
                      {src.title}
                    </Text>
                    {src.source_url ? (
                      <ExternalLink
                        size={10}
                        color={COLORS.lic[700]}
                        className="shrink-0"
                      />
                    ) : null}
                  </View>
                );

                if (src.source_url) {
                  return (
                    <Pressable
                      key={src.id}
                      onPress={() => onSourcePress?.(src)}
                      accessibilityRole="link"
                      hitSlop={6}
                      style={{ maxWidth: "100%", flexShrink: 1, minWidth: 0 }}
                      className="bg-lic-50 border border-lic-100 active:bg-lic-100 px-3 py-2 min-h-[38px] justify-center rounded-lg"
                    >
                      {chipContent}
                    </Pressable>
                  );
                }

                return (
                  <View
                    key={src.id}
                    style={{ maxWidth: "100%", flexShrink: 1, minWidth: 0 }}
                    className="bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg"
                  >
                    {chipContent}
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {Array.isArray(item.comparison) ? (
          <View className="mt-2.5 flex-row gap-2" style={{ minWidth: 0 }}>
            {item.comparison.map((col) => (
              <View
                key={col.title}
                style={{ minWidth: 0 }}
                className={`flex-1 rounded-xl p-2.5 ${
                  col.tone === "emerald" ? "bg-emerald-50" : "bg-lic-50"
                }`}
              >
                <Text
                  className={`font-mukta-semibold text-xs ${
                    col.tone === "emerald"
                      ? "text-emerald-800"
                      : "text-lic-800"
                  }`}
                >
                  {col.title}
                </Text>
                {col.lines.map((line) => (
                  <Text
                    key={line}
                    className="font-mukta text-[11px] text-slate-600 mt-0.5 leading-4"
                  >
                    {line}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        ) : null}

        {item.isError && item.retryQuestion ? (
          <Pressable
            onPress={() => onRetryPress?.(item)}
            disabled={isResponding}
            accessibilityRole="button"
            hitSlop={6}
            className={`mt-2.5 self-start flex-row items-center gap-1.5 rounded-xl px-3.5 py-2 min-h-[40px] ${
              isResponding ? "bg-lic-700/40" : "bg-lic-700 active:bg-lic-800"
            }`}
          >
            <RotateCcw size={12} color="#ffffff" />
            <Text className="font-mukta-semibold text-xs text-white">
              {labels.retryLabel || "Retry"}
            </Text>
          </Pressable>
        ) : null}

        {item.action ? (
          <Pressable
            onPress={() => onActionPress?.(item.action)}
            accessibilityRole="button"
            hitSlop={6}
            className="mt-2.5 rounded-xl bg-lic-50 active:bg-lic-100 px-3.5 py-2.5 min-h-[40px] justify-center self-start"
          >
            <Text className="font-mukta-semibold text-xs text-lic-700">
              {item.action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
