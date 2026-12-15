import { Image, View, type StyleProp, type ViewStyle } from "react-native";

const LOCKUP = require("../assets/brand-lockup.png");
const EMBLEM = require("../assets/brand-emblem.png");

const RATIO = {
  lockup: 960 / 598,
  emblem: 480 / 338,
} as const;

/** Founder's BK mark on a black plaque. The plaque keeps the black field of the artwork in both themes. */
export function BrandMark({
  variant,
  width,
  style,
}: {
  variant: keyof typeof RATIO;
  width: number;
  style?: StyleProp<ViewStyle>;
}) {
  const pad = variant === "lockup" ? 10 : 4;
  const inner = Math.max(1, width - pad * 2);
  return (
    <View
      style={[
        {
          width,
          backgroundColor: "#000000",
          borderRadius: variant === "lockup" ? 22 : 14,
          borderWidth: 1,
          borderColor: "rgba(198,164,104,0.7)",
          padding: pad,
        },
        style,
      ]}
    >
      <Image
        source={variant === "lockup" ? LOCKUP : EMBLEM}
        accessibilityIgnoresInvertColors
        accessibilityLabel={variant === "lockup" ? "BERBER & KUAFÖR ONLINE RANDEVU" : undefined}
        resizeMode="contain"
        style={{ width: inner, height: inner / RATIO[variant] }}
      />
    </View>
  );
}
