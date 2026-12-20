import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "./theme-context";

export type TabItem = {
  key: string;
  label: string;
  icon: string;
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
        paddingBottom: Math.max(insets.bottom, 8),
        paddingTop: 8,
        paddingHorizontal: 6,
      }}
    >
      <TabButton item={left} />
      <TabButton item={mid} />
      {showShare ? (
        <Pressable
          onPress={onShare}
          accessibilityRole="button"
          accessibilityLabel="Paylaş"
          style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 4 }}
        >
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: colors.metal,
              alignItems: "center",
              justifyContent: "center",
              marginTop: -18,
              borderWidth: 3,
              borderColor: colors.card,
            }}
          >
            <Text style={{ color: colors.onMetal, fontSize: 28, fontWeight: "700", lineHeight: 32 }}>+</Text>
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
  return (
    <Pressable onPress={item.onPress} style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 4 }}>
      <Text style={{ fontSize: 18, color: item.active ? colors.clay : colors.muted }}>{item.icon}</Text>
      <Text style={{ fontWeight: "700", fontSize: 11, color: item.active ? colors.clay : colors.muted }}>{item.label}</Text>
    </Pressable>
  );
}
