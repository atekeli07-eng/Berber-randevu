import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "./theme-context";

export type TabItem = {
  key: string;
  label: string;
  icon: "discover" | "calendar" | "profile";
  active?: boolean;
  onPress: () => void;
};

export function AppTabBar({
  items,
  onShare,
  showShare = true,
}: {
  items: [TabItem, TabItem, TabItem];
  onShare?: () => void;
  showShare?: boolean;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [left, mid, right] = items;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        borderTopWidth: 1,
        borderTopColor: colors.line,
        backgroundColor: colors.card,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingTop: 10,
        paddingHorizontal: 8,
      }}
    >
      <TabButton item={left} />
      <TabButton item={mid} />
      {showShare ? (
        <Pressable
          onPress={onShare}
          accessibilityRole="button"
          accessibilityLabel="Paylaş"
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <View
            style={{
              width: 54,
              height: 54,
              borderRadius: 27,
              backgroundColor: colors.ink,
              alignItems: "center",
              justifyContent: "center",
              marginTop: -22,
              shadowColor: "#1C1916",
              shadowOpacity: 0.16,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 4,
            }}
          >
            <Text style={{ color: colors.onDark, fontSize: 30, fontWeight: "400", lineHeight: 32 }}>+</Text>
          </View>
        </Pressable>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <TabButton item={right} />
    </View>
  );
}

function TabButton({ item }: { item: TabItem }) {
  const colors = useColors();
  const color = item.active ? colors.ink : colors.muted;
  return (
    <Pressable onPress={item.onPress} style={{ flex: 1, alignItems: "center", gap: 4, paddingVertical: 2 }}>
      <TabGlyph name={item.icon} color={color} />
      <Text style={{ fontWeight: item.active ? "700" : "600", fontSize: 11, color }}>{item.label}</Text>
    </Pressable>
  );
}

function TabGlyph({ name, color }: { name: TabItem["icon"]; color: string }) {
  if (name === "discover") {
    return (
      <View style={{ width: 22, height: 22, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1.6, borderColor: color }} />
        <View style={{ position: "absolute", right: 2, bottom: 2, width: 7, height: 1.6, backgroundColor: color, transform: [{ rotate: "45deg" }] }} />
      </View>
    );
  }
  if (name === "calendar") {
    return (
      <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1.6, borderColor: color, paddingTop: 5 }}>
        <View style={{ height: 1.6, backgroundColor: color }} />
      </View>
    );
  }
  return (
    <View style={{ width: 22, height: 22, alignItems: "center", justifyContent: "flex-end" }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1.6, borderColor: color, marginBottom: 2 }} />
      <View style={{ width: 16, height: 8, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 1.6, borderBottomWidth: 0, borderColor: color }} />
    </View>
  );
}
