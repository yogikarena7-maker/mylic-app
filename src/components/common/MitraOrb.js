import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { Sparkles } from "lucide-react-native";
import { COLORS } from "../../theme/colors";

/**
 * Closest RN visual equivalent to DESIGN.html's 6s spinning conic-gradient `.orb`.
 * Keeps the inner dark navy disc and gold Sparkles icon stationary while the ring spins.
 */
export default function MitraOrb({
  size = 56,
  ringWidth = 3,
  iconSize = 24,
  coreColor = COLORS.lic[800],
}) {
  const reducedMotion = useReducedMotion();
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(rotation);
      rotation.value = 0;
      return undefined;
    }
    rotation.value = withRepeat(
      withTiming(360, { duration: 6000, easing: Easing.linear }),
      -1,
      false
    );
    return () => {
      cancelAnimation(rotation);
    };
  }, [reducedMotion, rotation]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const innerSize = size - ringWidth * 2;
  const center = size / 2;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        elevation: 6,
        shadowColor: "#1b2150",
        shadowOpacity: 0.25,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
      }}
      className="items-center justify-center"
    >
      <Animated.View
        style={[
          {
            position: "absolute",
            width: size,
            height: size,
          },
          spinStyle,
        ]}
      >
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id="orbGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#eaa72c" />
              <Stop offset="45%" stopColor="#3d4a9a" />
              <Stop offset="75%" stopColor="#8e9be0" />
              <Stop offset="100%" stopColor="#eaa72c" />
            </LinearGradient>
          </Defs>
          <Circle cx={center} cy={center} r={center} fill="url(#orbGrad)" />
        </Svg>
      </Animated.View>

      <View
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: innerSize / 2,
          backgroundColor: coreColor,
        }}
        className="items-center justify-center"
      >
        <Sparkles size={iconSize} color={COLORS.gold[400]} />
      </View>
    </View>
  );
}
