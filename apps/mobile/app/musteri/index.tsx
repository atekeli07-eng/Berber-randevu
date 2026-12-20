import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { linkSalon } from "@/src/customer";
import { DiscoverFeed } from "@/src/discover-feed";
import { headingFont } from "@/src/fonts";
import {
  loadActiveStories,
  loadDiscoverSalons,
  loadFeedPosts,
  type FeedPost,
  type ShowcaseSalon,
  type StoryGroup,
} from "@/src/showcase";
import { ShowcaseComposer } from "@/src/showcase-composer";
import { useColors } from "@/src/theme-context";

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
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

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

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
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
            setComposerOpen(true);
          }}
          style={{ backgroundColor: colors.metal, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}
        >
          <Text style={{ color: colors.onMetal, fontWeight: "700" }}>Paylaş (+)</Text>
        </Pressable>
      </View>
      <DiscoverFeed
        posts={posts}
        stories={stories}
        salons={salons}
        audience="customer"
        refreshing={refreshing}
        error={error}
        onRefresh={() => {
          setRefreshing(true);
          void load();
        }}
        onPostsChange={setPosts}
        onStoriesChange={setStories}
        onSalonsChange={setSalons}
        onReload={() => void load()}
      />
      <ShowcaseComposer
        visible={composerOpen}
        mode="customer"
        onClose={() => setComposerOpen(false)}
        onPublished={() => void load()}
      />
    </SafeAreaView>
  );
}
