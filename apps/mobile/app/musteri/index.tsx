import { matchesShowcaseMediaFilter, matchesShowcaseQuery, salonAcceptsBookings, salonPlaceLine, type ShowcaseMediaFilter } from "@berber/shared";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { linkSalon } from "@/src/customer";
import {
  loadActiveStories,
  loadDiscoverSalons,
  loadFeedPosts,
  type FeedPost,
  type ShowcaseSalon,
  type StoryGroup,
} from "@/src/showcase";
import { FeedPostCard, SalonAvatar, StoryStrip, StoryViewer } from "@/src/showcase-ui";
import { headingFont } from "@/src/fonts";
import { useColors } from "@/src/theme-context";
import { ActionButton } from "@/src/ui";

export default function CustomerDiscover() {
  const colors = useColors();
  const router = useRouter();
  const { session } = useAuth();
  const params = useLocalSearchParams<{ kod?: string; hizmet?: string; calisan?: string; salon?: string }>();
  const kod = typeof params.kod === "string" ? params.kod : "";
  const hizmet = typeof params.hizmet === "string" ? params.hizmet : "";
  const calisan = typeof params.calisan === "string" ? params.calisan : "";
  const salonSlug = typeof params.salon === "string" ? params.salon : "";
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [salons, setSalons] = useState<ShowcaseSalon[]>([]);
  const [city, setCity] = useState("Tümü");
  const [mediaFilter, setMediaFilter] = useState<ShowcaseMediaFilter>("all");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [openStory, setOpenStory] = useState<StoryGroup | null>(null);

  const load = useCallback(async () => {
    try {
      if (kod) await linkSalon(kod).catch(() => undefined);
      const [nextPosts, nextStories, nextSalons] = await Promise.all([loadFeedPosts(), loadActiveStories(), loadDiscoverSalons()]);
      setPosts(nextPosts);
      setStories(nextStories);
      setSalons(nextSalons);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Akış okunamadı.");
    } finally {
      setReady(true);
      setRefreshing(false);
    }
  }, [kod]);

  useFocusEffect(
    useCallback(() => {
      if (salonSlug) {
        const next = new URLSearchParams();
        next.set("salon", salonSlug);
        if (hizmet) next.set("hizmet", hizmet);
        if (calisan) next.set("calisan", calisan);
        router.replace(`/musteri/randevu-al?${next.toString()}`);
        return;
      }
      void load();
    }, [calisan, hizmet, load, router, salonSlug]),
  );

  const cities = useMemo(() => {
    const values = new Set<string>();
    for (const salon of salons) {
      if (salon.city?.trim()) values.add(salon.city.trim());
    }
    for (const post of posts) {
      if (post.salon.city?.trim()) values.add(post.salon.city.trim());
    }
    return ["Tümü", ...[...values].sort((a, b) => a.localeCompare(b, "tr"))];
  }, [posts, salons]);

  const visiblePosts = posts.filter((post) => {
    const cityOk = city === "Tümü" || (post.salon.city ?? "").toLocaleLowerCase("tr") === city.toLocaleLowerCase("tr");
    return (
      cityOk &&
      matchesShowcaseMediaFilter(post.media_type, mediaFilter) &&
      matchesShowcaseQuery(query, [
        post.salon.name,
        post.salon.city,
        post.salon.district,
        post.caption,
        post.serviceName,
        post.staffName,
        post.author_display_name,
      ])
    );
  });

  const visibleStories = stories.filter((group) => {
    const cityOk = city === "Tümü" || (group.salon.city ?? "").toLocaleLowerCase("tr") === city.toLocaleLowerCase("tr");
    return cityOk && matchesShowcaseQuery(query, [group.salon.name, group.salon.city, group.salon.district]);
  });

  const visibleSalons = salons.filter((salon) => {
    const cityOk = city === "Tümü" || (salon.city ?? "").toLocaleLowerCase("tr") === city.toLocaleLowerCase("tr");
    return cityOk && matchesShowcaseQuery(query, [salon.name, salon.city, salon.district, salon.description]);
  });

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
          />
        }
        contentContainerStyle={{ paddingBottom: 28 }}
      >
        <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Keşfet</Text>
            <Pressable
              onPress={() => {
                if (!session) {
                  Alert.alert("Giriş gerekli", "Paylaşmak için müşteri hesabınızla giriş yapın.", [
                    { text: "Vazgeç", style: "cancel" },
                    { text: "Giriş yap", onPress: () => router.push("/musteri/giris") },
                  ]);
                  return;
                }
                router.push("/musteri/paylas");
              }}
              style={{ backgroundColor: colors.metal, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}
            >
              <Text style={{ color: colors.onMetal, fontWeight: "700" }}>Paylaş (+)</Text>
            </Pressable>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Salon, şehir, hizmet veya yazı ara"
            placeholderTextColor={colors.muted}
            style={{
              backgroundColor: colors.card,
              borderColor: colors.line,
              borderWidth: 1,
              borderRadius: 16,
              paddingHorizontal: 14,
              paddingVertical: 12,
              color: colors.ink,
            }}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 10 }}>
          {cities.map((item) => (
            <Pressable
              key={item}
              onPress={() => setCity(item)}
              style={{
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: city === item ? colors.metal : colors.card,
                borderWidth: 1,
                borderColor: city === item ? colors.metal : colors.line,
              }}
            >
              <Text style={{ color: city === item ? colors.onMetal : colors.ink, fontWeight: "700" }}>{item}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 10 }}>
          {(
            [
              { id: "all", label: "Tümü" },
              { id: "reels", label: "Reels" },
              { id: "photos", label: "Fotoğraflar" },
            ] as const
          ).map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setMediaFilter(item.id)}
              style={{
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: mediaFilter === item.id ? colors.metal : colors.card,
                borderWidth: 1,
                borderColor: mediaFilter === item.id ? colors.metal : colors.line,
              }}
            >
              <Text style={{ color: mediaFilter === item.id ? colors.onMetal : colors.ink, fontWeight: "700" }}>{item.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {error ? <Text style={{ color: colors.bad, paddingHorizontal: 16 }}>{error}</Text> : null}
        <StoryStrip groups={visibleStories} onOpen={setOpenStory} />
        {query.trim() && visibleSalons.length > 0 ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8 }}>
            <Text style={{ color: colors.muted, fontWeight: "700" }}>Salonlar</Text>
            {visibleSalons.slice(0, 8).map((salon) => (
              <Pressable
                key={salon.id}
                onPress={() => router.push(`/musteri/salon/${salon.slug}`)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  backgroundColor: colors.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.line,
                  padding: 10,
                }}
              >
                <SalonAvatar salon={salon} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>{salon.name}</Text>
                  <Text style={{ color: colors.muted }}>{salonPlaceLine(salon) || "Konum yok"}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
        {visiblePosts.map((post) => (
          <FeedPostCard
            key={post.id}
            post={post}
            onChanged={(next) => setPosts((current) => current.map((item) => (item.id === next.id ? next : item)))}
            onBlocked={(salonId) => {
              setPosts((current) => current.filter((item) => item.salon_id !== salonId));
              setStories((current) => current.filter((item) => item.salon.id !== salonId));
              setSalons((current) => current.filter((item) => item.id !== salonId));
            }}
            onDeleted={(postId) => setPosts((current) => current.filter((item) => item.id !== postId))}
          />
        ))}
        {visiblePosts.length === 0 ? (
          <View style={{ padding: 24, gap: 12 }}>
            <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "700" }}>
              {mediaFilter === "reels" ? "Henüz reel yok" : mediaFilter === "photos" ? "Henüz fotoğraf yok" : "Henüz paylaşım yok"}
            </Text>
            <Text style={{ color: colors.muted, lineHeight: 20 }}>
              {mediaFilter === "reels"
                ? "Salonlar kısa video paylaşınca burada görünür. Bu arada salon seçip randevu alabilirsiniz."
                : mediaFilter === "photos"
                  ? "Salonlar vitrinine fotoğraf koyunca burada görünür. Bu arada salon seçip randevu alabilirsiniz."
                  : "Salonlar ve müşteriler fotoğraf veya kısa video paylaşınca burada görünür. Bu arada salon seçip randevu alabilirsiniz."}
            </Text>
            {visibleSalons.slice(0, 6).map((salon) => (
              <Pressable
                key={salon.id}
                onPress={() => router.push(`/musteri/salon/${salon.slug}`)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  backgroundColor: colors.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.line,
                  padding: 10,
                }}
              >
                <SalonAvatar salon={salon} ring={visibleStories.some((group) => group.salon.id === salon.id)} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>{salon.name}</Text>
                  <Text style={{ color: colors.muted }}>{salonPlaceLine(salon) || "Konum yok"}</Text>
                </View>
              </Pressable>
            ))}
            <ActionButton
              label="Randevu al"
              onPress={() => {
                const first = visibleSalons.find((salon) =>
                  salonAcceptsBookings({
                    trialEndsAt: salon.trial_ends_at,
                    paidUntil: salon.paid_until,
                    suspended: salon.suspended,
                  }),
                );
                if (first) router.push(`/musteri/randevu-al?salon=${first.slug}`);
                else router.push("/musteri/randevu-al");
              }}
            />
          </View>
        ) : null}
      </ScrollView>
      <StoryViewer
        group={openStory}
        onClose={() => setOpenStory(null)}
        onBlocked={(salonId) => {
          setPosts((current) => current.filter((item) => item.salon_id !== salonId));
          setStories((current) => current.filter((item) => item.salon.id !== salonId));
          setOpenStory(null);
        }}
        onDeleted={() => {
          setOpenStory(null);
          void load();
        }}
      />
    </SafeAreaView>
  );
}
