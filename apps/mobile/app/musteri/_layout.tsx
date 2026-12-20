import { Redirect, Slot, usePathname, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect } from "react";
import { useAuth } from "@/src/auth";
import { registerCustomerPush } from "@/src/reminders";
import { useColors } from "@/src/theme-context";

const TABS = [
  { href: "/musteri", label: "Keşfet" },
  { href: "/musteri/randevu-al", label: "Randevu" },
  { href: "/musteri/randevular", label: "Randevularım" },
  { href: "/musteri/hesap", label: "Hesap" },
] as const;

export default function CustomerLayout() {
  const { ready, session } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bare = path.endsWith("/kayit") || path.endsWith("/giris");
  useEffect(() => {
    if (session && !bare) void registerCustomerPush();
  }, [session, bare]);
  if (!ready) return null;
  if (!session && !bare) return <Redirect href="/baslangic" />;
  if (bare) return <Slot />;
  const showTabs = !path.includes("/randevu/") && !path.includes("/salon/") && !path.includes("/reel") && !path.includes("/paylas");
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ flex: 1 }}>
        <Slot />
      </View>
      {showTabs ? <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.card, paddingBottom: Math.max(insets.bottom, 8) }}>
        {TABS.map((tab) => (
          <Pressable key={tab.href} style={{ flex: 1, alignItems: "center", paddingVertical: 12 }} onPress={() => router.push(tab.href)}>
            <Text style={{ fontWeight: "700", fontSize: 12, color: path === tab.href ? colors.clay : colors.muted }}>{tab.label}</Text>
          </Pressable>
        ))}
      </View> : null}
    </View>
  );
}
