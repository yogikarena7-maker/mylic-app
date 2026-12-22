import React from "react";
import { Image, View } from "react-native";

const LOGO_MARK = require("../../../assets/logo-mark.png");
const LOGO_FULL = require("../../../assets/logo-full.png");

export function BrandLogoMark({ size = 40 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        elevation: 4,
        shadowColor: "#1b2150",
        shadowOpacity: 0.12,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
      }}
      className="rounded-xl overflow-hidden bg-white border border-black/5"
    >
      <Image
        source={LOGO_MARK}
        style={{ width: size, height: size }}
        resizeMode="cover"
        accessibilityLabel="MyLIC prototype emblem"
      />
    </View>
  );
}

export function BrandLogoFull({ height = 32, pill = true }) {
  const width = Math.round(height * (460 / 172));
  const img = (
    <Image
      source={LOGO_FULL}
      style={{ height, width }}
      resizeMode="contain"
      accessibilityLabel="MyLIC emblem"
    />
  );

  if (!pill) {
    return img;
  }

  return (
    <View
      style={{
        elevation: 4,
        shadowColor: "#1b2150",
        shadowOpacity: 0.14,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
      }}
      className="bg-white rounded-2xl px-2.5 py-1.5 border border-gold-300/40 self-start"
    >
      {img}
    </View>
  );
}
