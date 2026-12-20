import { salonAcceptsBookings } from "@berber/shared";
import { Redirect, Slot, usePathname, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { loadAccess, loadSalonGraph } from "@/src/data";
import { ShowcaseComposer } from "@/src/showcase-composer";
import { getSupabase } from "@/src/supabase";
import { AppTabBar } from "@/src/tab-bar";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, ThemeSwitch } from "@/src/ui";
import type { Service, Staff } from "@berber/shared";

export default function PanelLayout() {
  const { ready, session } = useAuth();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const path = usePathname();
  const [role, setRole] = useState<"owner" | "staff" | null>(null);
  const [gate, setGate] = useState<"loading" | "open" | "closed">("loading");
  const [composerOpen, setComposerOpen] = useState(false);
  const [salonId, setSalonId] = useState<string | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);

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

  const hideTabs =
    /\/randevu\/.+/.test(path) ||
    path.includes("/personel/") ||
    /\/musteriler\/.+/.test(path) ||
    path.includes("/ayarlar") ||
    path.includes("/hizmetler") ||
    path.includes("/personel") ||
    path.includes("/musteriler") ||
    path.includes("/vitrin") ||
    path.includes("/randevular");

  async function openComposer() {
    if (role !== "owner") return;
    try {
      const graph = await loadSalonGraph();
      setSalonId(graph.salon.id);
      setStaff(graph.staff.filter((person) => person.active));
      setServices(graph.services.filter((item) => item.active));
      setComposerOpen(true);
    } catch {
      setComposerOpen(true);
    }
  }

  return (
    <View style={styles.root}>
      <View style={styles.content}>
        <Slot />
      </View>
      {hideTabs ? null : (
        <AppTabBar
          showShare={role === "owner"}
          onShare={() => void openComposer()}
          items={[
            {
              key: "kesfet",
              label: "Keşfet",
              icon: "discover",
              active: path === "/panel" || path === "/panel/",
              onPress: () => router.push("/panel"),
            },
            {
              key: "randevu",
              label: "Randevu",
              icon: "calendar",
              active: path === "/panel/randevu" || path.startsWith("/panel/randevular"),
              onPress: () => router.push("/panel/randevu"),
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
      )}
      <ShowcaseComposer
        visible={composerOpen}
        mode="salon"
        salonId={salonId}
        staff={staff}
        services={services}
        onClose={() => setComposerOpen(false)}
        onPublished={() => {
          setComposerOpen(false);
          router.push("/panel/profil");
        }}
      />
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
