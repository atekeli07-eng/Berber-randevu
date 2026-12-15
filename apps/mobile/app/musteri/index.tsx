import AsyncStorage from "@react-native-async-storage/async-storage";
import { salonAcceptsBookings } from "@berber/shared";
import { useLocalSearchParams } from "expo-router";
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
import type { Salon } from "@berber/shared";
import { useColors } from "@/src/theme-context";

export default function CustomerHome() {
  const colors = useColors();
  const params = useLocalSearchParams<{ kod?: string; hizmet?: string; calisan?: string; salon?: string }>();
  const kod = typeof params.kod === "string" ? params.kod : "";
  const hizmet = typeof params.hizmet === "string" ? params.hizmet : null;
  const calisan = typeof params.calisan === "string" ? params.calisan : null;
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [salons, setSalons] = useState<Salon[]>([]);
  const [slug, setSlug] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadCatalog>>>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const boot = useCallback(async () => {
    try {
      if (kod) await linkSalon(kod).catch(() => undefined);
      const [person, linked] = await Promise.all([loadCustomer(), loadLinkedSalons()]);
      setProfile(person);
      setSalons(linked);
      const saved = await AsyncStorage.getItem(lastSalonKey);
      const chosen = linked.find((item) => item.id === saved) ?? linked[0] ?? null;
      setSlug(chosen?.slug ?? null);
      setError(linked.length === 0 ? "Bağlı salon yok. Hesap sekmesinden kod ekleyin." : null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Salon açılmadı.");
    } finally {
      setReady(true);
    }
  }, [kod]);

  useEffect(() => {
    void boot();
  }, [boot]);

  useEffect(() => {
    if (!slug) return;
    void loadCatalog(slug).then((next) => {
      setCatalog(next);
      const match = salons.find((item) => item.slug === slug);
      if (match) void AsyncStorage.setItem(lastSalonKey, match.id);
    });
  }, [slug, salons]);

  if (!ready || (slug && !catalog && !error)) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      {salons.length > 1 ? (
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 8 }}>
          {salons.map((item) => (
            <Pressable key={item.id} onPress={() => setSlug(item.slug)}>
              <Text style={{ color: item.slug === slug ? colors.metal : colors.muted, fontWeight: "700" }}>{item.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {error ? <Text style={{ color: colors.bad, padding: 20 }}>{error}</Text> : null}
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
