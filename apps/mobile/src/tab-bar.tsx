import { Ionicons } from "@expo/vector-icons";
import { Image, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type TabIcon = "home" | "reels" | "calendar" | "search" | "profile";

export type TabItem = {
  key: string;
  label: string;
  icon: TabIcon;
  active?: boolean;
  onPress: () => void;
};

export type TabProfile = {
  uri?: string | null;
  initial: string;
};

const ACTIVE = "#111111";
const INACTIVE = "#181818";

export function AppTabBar({
  items,
  profile,
}: {
  items: [TabItem, TabItem, TabItem, TabItem, TabItem];
  profile?: TabProfile;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 18,
        right: 18,
        bottom: Math.max(insets.bottom, 12),
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          height: 64,
          borderRadius: 999,
          backgroundColor: "rgba(255, 255, 255, 0.94)",
          borderWidth: 1,
          borderColor: "rgba(0,0,0,0.06)",
          paddingHorizontal: 10,
          shadowColor: "#111111",
          shadowOpacity: 0.12,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        }}
      >
        {items.map((item) => (
          <TabButton key={item.key} item={item} profile={profile} />
        ))}
      </View>
    </View>
  );
}

function TabButton({ item, profile }: { item: TabItem; profile?: TabProfile }) {
  const active = Boolean(item.active);
  return (
    <Pressable
      onPress={item.onPress}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: active }}
      style={{ flex: 1, alignItems: "center", justifyContent: "center", height: 64 }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 999,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: active ? "rgba(0,0,0,0.06)" : "transparent",
        }}
      >
        {item.icon === "profile" ? (
          <ProfileGlyph active={active} profile={profile} />
        ) : (
          <TabGlyph name={item.icon} active={active} />
        )}
      </View>
    </Pressable>
  );
}

function TabGlyph({ name, active }: { name: Exclude<TabIcon, "profile">; active: boolean }) {
  const color = active ? ACTIVE : INACTIVE;
  if (name === "home") {
    return <Ionicons name={active ? "home" : "home-outline"} size={24} color={color} />;
  }
  if (name === "reels") {
    return (
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 7,
          borderWidth: active ? 0 : 1.7,
          borderColor: color,
          backgroundColor: active ? color : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="play" size={12} color={active ? "#FFFFFF" : color} style={{ marginLeft: 1 }} />
      </View>
    );
  }
  if (name === "calendar") {
    return <Ionicons name={active ? "calendar" : "calendar-outline"} size={23} color={color} />;
  }
  return <Ionicons name={active ? "search" : "search-outline"} size={24} color={color} />;
}

function ProfileGlyph({ active, profile }: { active: boolean; profile?: TabProfile }) {
  const initial = (profile?.initial || "P").slice(0, 1).toLocaleUpperCase("tr");
  return (
    <View
      style={{
        width: 30,
        height: 30,
        borderRadius: 15,
        borderWidth: active ? 1.6 : 1,
        borderColor: active ? ACTIVE : "rgba(0,0,0,0.18)",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#F3F1EC",
      }}
    >
      {profile?.uri ? (
        <Image source={{ uri: profile.uri }} style={{ width: 30, height: 30 }} />
      ) : (
        <Text style={{ color: ACTIVE, fontWeight: "700", fontSize: 13 }}>{initial}</Text>
      )}
    </View>
  );
}
