import { Ionicons } from "@expo/vector-icons";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, type StyleProp, type ViewStyle } from "react-native";
import type { ReactElement, ReactNode } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { headingFont, headingFontBold } from "./fonts";
import { BRAND_MARK_SIZE, LIGHT_BACKGROUND } from "./theme";
import { useColors, useTheme } from "./theme-context";

export function ScreenTitle({ kicker, title }: { kicker?: string; title: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 2, marginBottom: 18 }}>
      {kicker ? (
        <Text style={{ color: colors.gold, fontSize: 11, fontWeight: "700", letterSpacing: 1.6 }}>{kicker}</Text>
      ) : null}
      <Text style={{ color: colors.ink, fontSize: 32, fontFamily: headingFont }}>{title}</Text>
    </View>
  );
}

/** Tema anahtarı kalkmıştır. Açık ton sabittir; çağıran ekranlar boş yer tutar. */
export function ThemeSwitch() {
  return null;
}

/** Yerel açılış görseliyle aynı plaka. Gölge yalnızca ekran içi markada durur. */
export function BrandPlate({ shadow = true }: { shadow?: boolean }) {
  const colors = useColors();
  return (
    <View
      style={{
        width: BRAND_MARK_SIZE,
        height: BRAND_MARK_SIZE,
        borderRadius: 32,
        overflow: "hidden",
        backgroundColor: "#020203",
        borderWidth: 1,
        borderColor: colors.line,
        ...(shadow
          ? {
              shadowColor: "#1C1916",
              shadowOpacity: 0.16,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 6,
            }
          : null),
      }}
    >
      <Image
        source={require("../assets/icon.png")}
        style={{ width: BRAND_MARK_SIZE, height: BRAND_MARK_SIZE }}
        accessibilityLabel="Berberimrandevu logosu"
      />
    </View>
  );
}

export function BrandMark() {
  const colors = useColors();
  return (
    <View style={{ alignItems: "center", gap: 14 }}>
      <BrandPlate />
      <Text
        style={{
          color: colors.ink,
          fontFamily: headingFontBold,
          fontSize: 40,
          lineHeight: 46,
          textAlign: "center",
        }}
      >
        Berberimrandevu
      </Text>
    </View>
  );
}

export function FormScroll({
  children,
  contentContainerStyle,
  refreshControl,
  center,
}: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: ReactElement;
  center?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: LIGHT_BACKGROUND }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        refreshControl={refreshControl}
        contentContainerStyle={[
          { flexGrow: 1, paddingBottom: 96 + insets.bottom },
          center ? { justifyContent: "center" } : null,
          contentContainerStyle,
        ]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const CHECKBOX_BORDER = "#64748B";
const CHECKBOX_FILL = "#1C1916";

export function ConsentCheckbox({
  checked,
  invalid,
  onChange,
  label,
  extra,
}: {
  checked: boolean;
  invalid?: boolean;
  onChange: (value: boolean) => void;
  label: ReactNode;
  extra?: ReactNode;
}) {
  const colors = useColors();
  const borderColor = invalid && !checked ? colors.bad : checked ? CHECKBOX_FILL : CHECKBOX_BORDER;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          onPress={() => onChange(!checked)}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
        >
          <View
            style={{
              width: 22,
              height: 22,
              marginTop: 2,
              flexShrink: 0,
              borderRadius: 6,
              borderWidth: 2,
              borderColor,
              backgroundColor: checked ? CHECKBOX_FILL : "#FFFFFF",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {checked ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
          </View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            onPress={() => onChange(!checked)}
          >
            {label}
          </Pressable>
          {extra}
        </View>
      </View>
      {invalid && !checked ? (
        <Text style={{ color: colors.bad, fontWeight: "600" }}>Devam etmek için KVKK onayını işaretleyin.</Text>
      ) : null}
    </View>
  );
}

export function RememberToggle({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginTop: 4,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          borderWidth: 1,
          borderColor: checked ? colors.metalDeep : colors.line,
          backgroundColor: checked ? colors.metal : colors.card,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {checked ? <Text style={{ color: colors.onMetal, fontWeight: "800" }}>✓</Text> : null}
      </View>
      <Text style={{ color: colors.ink, fontWeight: "600" }}>Beni hatırla</Text>
    </Pressable>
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
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingVertical: 13,
        alignItems: "center",
        borderWidth: tone === "ghost" ? 1 : 0,
        borderColor: colors.line,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={{ color: textColor, fontWeight: "700", textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
}
