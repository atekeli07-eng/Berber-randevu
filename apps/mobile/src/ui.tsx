import { Pressable, Text, View } from "react-native";
import { headingFont } from "./fonts";
import { useTheme } from "./theme-context";

export function ScreenTitle({ kicker, title }: { kicker?: string; title: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4, marginBottom: 16 }}>
      {kicker ? (
        <Text style={{ color: colors.gold, fontSize: 12, fontWeight: "700", letterSpacing: 1.4 }}>{kicker}</Text>
      ) : null}
      <Text style={{ color: colors.ink, fontSize: 36, fontFamily: headingFont }}>{title}</Text>
    </View>
  );
}

export function ThemeSwitch() {
  const { theme, setTheme, colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
      <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "700", letterSpacing: 1.4 }}>TEMA</Text>
      <View
        accessibilityRole="radiogroup"
        style={{
          flexDirection: "row",
          borderWidth: 1,
          borderColor: colors.line,
          backgroundColor: colors.card,
          borderRadius: 999,
          padding: 2,
        }}
      >
        {(
          [
            ["light", "Açık"],
            ["dark", "Koyu"],
          ] as const
        ).map(([value, label]) => {
          const selected = theme === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={value === "light" ? "Açık tema" : "Koyu tema"}
              accessibilityState={{ selected }}
              onPress={() => setTheme(value)}
              style={{
                borderRadius: 999,
                paddingHorizontal: 14,
                paddingVertical: 8,
                backgroundColor: selected ? colors.metal : "transparent",
              }}
            >
              <Text style={{ color: selected ? colors.onMetal : colors.muted, fontWeight: "700", fontSize: 13 }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ActionButton({
  label,
  onPress,
  tone = "primary",
  disabled,
}: {
  label: string;
  onPress: () => void;
  tone?: "primary" | "ghost" | "danger";
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const background = tone === "ghost" ? colors.card : tone === "danger" ? colors.badSolid : colors.metal;
  const textColor = tone === "ghost" ? colors.ink : tone === "danger" ? colors.onDark : colors.onMetal;
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={{
        backgroundColor: background,
        borderRadius: 999,
        paddingHorizontal: 16,
        paddingVertical: 12,
        alignItems: "center",
        borderWidth: tone === "ghost" ? 1 : 0,
        borderColor: colors.line,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={{ color: textColor, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}
