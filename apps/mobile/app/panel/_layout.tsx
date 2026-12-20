import { salonAcceptsBookings } from "@berber/shared";
import { Redirect, Slot, usePathname, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { loadAccess } from "@/src/data";
import { getSupabase } from "@/src/supabase";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, ThemeSwitch } from "@/src/ui";

const TABS = [
  { href: "/panel", label: "Bugün" },
  { href: "/panel/randevular", label: "Randevu" },
  { href: "/panel/personel", label: "Ekip" },
  { href: "/panel/musteriler", label: "Müşteri" },
  { href: "/panel/hizmetler", label: "Hizmet" },
  { href: "/panel/vitrin", label: "Vitrin" },
  { href: "/panel/ayarlar", label: "Ayar" },
] as const;

const OWNER_ONLY = new Set<string>(["/panel/personel", "/panel/musteriler", "/panel/hizmetler", "/panel/vitrin"]);

export default function PanelLayout() {
  const { ready, session } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const path = usePathname();
  const [role, setRole] = useState<"owner" | "staff" | null>(null);
  const [gate, setGate] = useState<"loading" | "open" | "closed">("loading");
  useEffect(() => {
    if (!session) return;
    void loadAccess()
      .then((access) => {
        setRole(access.role);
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
        setRole("owner");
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
            void getSupabase().auth.signOut();
          }}
        />
      </View>
    );
  }
  const tabs = TABS.filter((tab) => role !== "staff" || !OWNER_ONLY.has(tab.href));
  const showTabs = !path.includes("/randevu/") && !path.includes("/personel/") && !/\/musteriler\/.+/.test(path);

  return (
    <View style={styles.root}>
      <View style={styles.content}>
        <Slot />
      </View>
      {showTabs ? (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          {tabs.map((tab) => (
            <Pressable key={tab.href} style={styles.tab} onPress={() => router.push(tab.href)}>
              <Text style={[styles.tabText, path === tab.href && styles.tabOn]}>{tab.label}</Text>
            </Pressable>
          ))}
        </View>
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
    bar: {
      flexDirection: "row",
      borderTopWidth: 1,
      borderTopColor: colors.line,
      backgroundColor: colors.card,
    },
    tab: { flex: 1, alignItems: "center", paddingVertical: 12 },
    tabText: { fontWeight: "700", color: colors.muted, fontSize: 11 },
    tabOn: { color: colors.clay },
  });
}
