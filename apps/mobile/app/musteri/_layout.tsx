import { Redirect, Slot, usePathname, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useAuth } from "@/src/auth";
import { loadCustomer } from "@/src/customer";
import { resolveAvatarUri } from "@/src/social";
import { registerCustomerPush } from "@/src/reminders";
import { AppTabBar, type TabProfile } from "@/src/tab-bar";
import { useColors } from "@/src/theme-context";

export default function CustomerLayout() {
  const { ready, session } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const colors = useColors();
  const [profile, setProfile] = useState<TabProfile>({ initial: "M" });
  const bare = path.endsWith("/kayit") || path.endsWith("/giris");
  useEffect(() => {
    if (session && !bare) void registerCustomerPush();
  }, [session, bare]);
  useEffect(() => {
    if (!session || bare) return;
    void loadCustomer()
      .then((person) =>
        setProfile({
          initial: (person?.name || "M").slice(0, 1),
          uri: resolveAvatarUri(person?.avatar_url),
        }),
      )
      .catch(() => undefined);
  }, [bare, path, session]);
  if (!ready) return null;
  if (!session && !bare) return <Redirect href="/baslangic" />;
  if (bare) return <Slot />;
  const showTabs =
    path === "/musteri" ||
    path === "/musteri/" ||
    path === "/musteri/reels" ||
    path === "/musteri/randevular" ||
    path === "/musteri/ara" ||
    path === "/musteri/profil";
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 0 }}>
      <View style={{ flex: 1 }}>
        <Slot />
      </View>
      {showTabs ? (
        <AppTabBar
          profile={profile}
          items={[
            {
              key: "kesfet",
              label: "Ana Sayfa",
              icon: "home",
              active: path === "/musteri" || path === "/musteri/",
              onPress: () => router.push("/musteri"),
            },
            {
              key: "reels",
              label: "Reels",
              icon: "reels",
              active: path === "/musteri/reels",
              onPress: () => router.push("/musteri/reels"),
            },
            {
              key: "randevu",
              label: "Randevu",
              icon: "calendar",
              active: path === "/musteri/randevular",
              onPress: () => router.push("/musteri/randevular"),
            },
            {
              key: "ara",
              label: "Ara",
              icon: "search",
              active: path === "/musteri/ara",
              onPress: () => router.push("/musteri/ara"),
            },
            {
              key: "profil",
              label: "Profil",
              icon: "profile",
              active: path === "/musteri/profil",
              onPress: () => router.push("/musteri/profil"),
            },
          ]}
        />
      ) : null}
    </View>
  );
}
