import { Redirect, Slot, usePathname, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { useAuth } from "@/src/auth";
import { registerCustomerPush } from "@/src/reminders";
import { ShowcaseComposer } from "@/src/showcase-composer";
import { AppTabBar } from "@/src/tab-bar";
import { useColors } from "@/src/theme-context";

export default function CustomerLayout() {
  const { ready, session } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const colors = useColors();
  const [composerOpen, setComposerOpen] = useState(false);
  const bare = path.endsWith("/kayit") || path.endsWith("/giris");
  useEffect(() => {
    if (session && !bare) void registerCustomerPush();
  }, [session, bare]);
  if (!ready) return null;
  if (!session && !bare) return <Redirect href="/baslangic" />;
  if (bare) return <Slot />;
  const showTabs =
    !path.includes("/randevu/") &&
    !path.includes("/salon/") &&
    !path.includes("/reel") &&
    !path.includes("/paylas") &&
    !path.includes("/hesap");
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 0 }}>
      <View style={{ flex: 1 }}>
        <Slot />
      </View>
      {showTabs ? (
        <AppTabBar
          onShare={() => {
            if (!session) {
              Alert.alert("Giriş gerekli", "Paylaşmak için müşteri hesabınızla giriş yapın.", [
                { text: "Vazgeç", style: "cancel" },
                { text: "Giriş yap", onPress: () => router.push("/musteri/giris") },
              ]);
              return;
            }
            setComposerOpen(true);
          }}
          items={[
            {
              key: "kesfet",
              label: "Keşfet",
              icon: "discover",
              active: path === "/musteri" || path === "/musteri/",
              onPress: () => router.push("/musteri"),
            },
            {
              key: "randevular",
              label: "Randevularım",
              icon: "calendar",
              active: path === "/musteri/randevular",
              onPress: () => router.push("/musteri/randevular"),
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
      <ShowcaseComposer
        visible={composerOpen}
        mode="customer"
        onClose={() => setComposerOpen(false)}
        onPublished={() => {
          setComposerOpen(false);
          router.push("/musteri/profil");
        }}
      />
    </View>
  );
}
