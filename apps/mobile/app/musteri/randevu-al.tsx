import AsyncStorage from "@react-native-async-storage/async-storage";
import { salonAcceptsBookings } from "@berber/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomerBooking } from "@/src/customer-booking";
import {
  bookAsCustomer,
  lastSalonKey,
  linkSalon,
  loadCatalog,
  loadCustomer,
  loadLinkedSalons,
  type CustomerProfile,
} from "@/src/customer";
import { loadDiscoverSalons, type ShowcaseSalon } from "@/src/showcase";
import type { Salon } from "@berber/shared";
import { useColors } from "@/src/theme-context";
import { ActionButton } from "@/src/ui";

export default function CustomerBookScreen() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ kod?: string; hizmet?: string; calisan?: string; salon?: string }>();
  const kod = typeof params.kod === "string" ? params.kod : "";
  const hizmet = typeof params.hizmet === "string" ? params.hizmet : null;
  const calisan = typeof params.calisan === "string" ? params.calisan : null;
  const salonParam = typeof params.salon === "string" ? params.salon : "";
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [salons, setSalons] = useState<Salon[]>([]);
  const [discover, setDiscover] = useState<ShowcaseSalon[]>([]);
  const [slug, setSlug] = useState<string | null>(salonParam || null);
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadCatalog>>>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const boot = useCallback(async () => {
    try {
      if (kod) await linkSalon(kod).catch(() => undefined);
      const [person, linked, open] = await Promise.all([loadCustomer(), loadLinkedSalons(), loadDiscoverSalons()]);
      setProfile(person);
      setSalons(linked);
      setDiscover(open);
      const saved = await AsyncStorage.getItem(lastSalonKey);
      const chosen =
        (salonParam ? open.find((item) => item.slug === salonParam) ?? linked.find((item) => item.slug === salonParam) : null) ??
        linked.find((item) => item.id === saved) ??
        linked[0] ??
        open[0] ??
        null;
      setSlug(chosen?.slug ?? salonParam ?? null);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Salon açılmadı.");
    } finally {
      setReady(true);
    }
  }, [kod, salonParam]);

  useEffect(() => {
    void boot();
  }, [boot]);

  useEffect(() => {
    if (!slug) return;
    void loadCatalog(slug).then((next) => {
      setCatalog(next);
      const match = salons.find((item) => item.slug === slug) ?? discover.find((item) => item.slug === slug);
      if (match) void AsyncStorage.setItem(lastSalonKey, match.id);
    });
  }, [slug, salons, discover]);

  if (!ready || (slug && !catalog && !error)) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  const chips = salons.length > 0 ? salons : discover;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: colors.metal, fontWeight: "700" }}>Geri</Text>
        </Pressable>
        <Text style={{ color: colors.ink, fontWeight: "700" }}>Randevu</Text>
        <View style={{ width: 40 }} />
      </View>
      {chips.length > 1 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingTop: 8 }}>
          {chips.map((item) => (
            <Pressable key={item.id} onPress={() => setSlug(item.slug)}>
              <Text style={{ color: item.slug === slug ? colors.metal : colors.muted, fontWeight: "700" }}>{item.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {error ? <Text style={{ color: colors.bad, padding: 20 }}>{error}</Text> : null}
      {!slug ? (
        <View style={{ padding: 20, gap: 12 }}>
          <Text style={{ color: colors.ink }}>Randevu için bir salon seçin. Keşfet’ten salonlara bakabilirsiniz.</Text>
          <ActionButton label="Keşfet’e dön" onPress={() => router.replace("/musteri")} />
        </View>
      ) : null}
      {catalog && profile ? (
        salonAcceptsBookings({
          trialEndsAt: catalog.salon.trial_ends_at,
          paidUntil: catalog.salon.paid_until,
          suspended: catalog.salon.suspended,
        }) ? (
          <CustomerBooking
            {...catalog}
            initialName={profile.name}
            initialPhone={profile.phone}
            initialServiceId={hizmet}
            initialStaffId={calisan}
            onBook={(input) => bookAsCustomer({ ...input, slug: catalog.salon.slug })}
          />
        ) : (
          <Text style={{ color: colors.ink, padding: 20 }}>Bu salon şu anda online randevu almıyor.</Text>
        )
      ) : null}
    </SafeAreaView>
  );
}
