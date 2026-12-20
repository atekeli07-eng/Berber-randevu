import { salonAcceptsBookings } from "@berber/shared";
import { Redirect, Slot, usePathname, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { resolveSalonImage } from "@berber/shared";
import { useAuth } from "@/src/auth";
import { loadAccess } from "@/src/data";
import { signOutAndClearPush } from "@/src/reminders";
import { getSupabase } from "@/src/supabase";
import { AppTabBar, type TabProfile } from "@/src/tab-bar";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, ThemeSwitch } from "@/src/ui";

export default function PanelLayout() {
  const { ready, session } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const path = usePathname();
  const [gate, setGate] = useState<"loading" | "open" | "closed">("loading");
  const [profile, setProfile] = useState<TabProfile>({ initial: "S" });

  useEffect(() => {
    if (!session) return;
    void loadAccess()
      .then((access) => {
        setProfile({
          initial: access.salon.name.slice(0, 1),
          uri: resolveSalonImage(process.env.EXPO_PUBLIC_SUPABASE_URL, access.salon.logo_path, access.salon.updated_at),
        });
        setGate(
          salonAcceptsBookings({
            trialEndsAt: access.salon.trial_ends_at,
            paidUntil: access.salon.paid_until,
            suspended: access.salon.suspended,
          })
            ? "open"
            : "closed",
        );
      })
      .catch(async (caught) => {
        const message = caught instanceof Error ? caught.message : "";
        if (message.includes("bağlı salon yok") && session) {
          const { data } = await getSupabase().from("customers").select("id").eq("id", session.user.id).maybeSingle();
          if (data) {
            router.replace("/musteri");
            return;
          }
        }
        setGate("open");
      });
  }, [session]);

  if (!ready || (session && gate === "loading")) return null;
  if (!session) return <Redirect href="/baslangic" />;
  if (gate === "closed") {
    return (
      <View style={[styles.root, styles.closed, { paddingTop: insets.top }]}>
        <ThemeSwitch />
        <Text style={styles.closedTitle}>Bu salonun randevu hizmeti şu anda kapalı. Ayrıntı için destek ile iletişime geçin.</Text>
        <ActionButton
          label="Çıkış yap"
          tone="ghost"
          onPress={() => {
            void signOutAndClearPush();
          }}
        />
      </View>
    );
  }

  const showTabs =
    path === "/panel" ||
    path === "/panel/" ||
    path === "/panel/reels" ||
    path === "/panel/randevu" ||
    path === "/panel/ara" ||
    path === "/panel/profil";

  return (
    <View style={styles.root}>
      <View style={styles.content}>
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
              active: path === "/panel" || path === "/panel/",
              onPress: () => router.push("/panel"),
            },
            {
              key: "reels",
              label: "Reels",
              icon: "reels",
              active: path === "/panel/reels",
              onPress: () => router.push("/panel/reels"),
            },
            {
              key: "randevu",
              label: "Randevu",
              icon: "calendar",
              active: path === "/panel/randevu" || path.startsWith("/panel/randevular"),
              onPress: () => router.push("/panel/randevu"),
            },
            {
              key: "ara",
              label: "Ara",
              icon: "search",
              active: path === "/panel/ara",
              onPress: () => router.push("/panel/ara"),
            },
            {
              key: "profil",
              label: "Profil",
              icon: "profile",
              active: path === "/panel/profil",
              onPress: () => router.push("/panel/profil"),
            },
          ]}
        />
      ) : null}
    </View>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.paper },
    content: { flex: 1 },
    closed: { justifyContent: "center", padding: 28, gap: 16 },
    closedTitle: { fontSize: 22, fontWeight: "700", color: colors.ink, lineHeight: 30 },
  });
}
