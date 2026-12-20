import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { linkSalon, loadCustomer } from "@/src/customer";
import { DiscoverFeed, type DiscoverIdentity } from "@/src/discover-feed";
import { resolveAvatarUri } from "@/src/social";
import { ShowcaseComposer } from "@/src/showcase-composer";
import {
  loadActiveStories,
  loadDiscoverSalons,
  loadFeedPosts,
  type FeedPost,
  type ShowcaseSalon,
  type StoryGroup,
} from "@/src/showcase";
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
  const [identity, setIdentity] = useState<DiscoverIdentity>({
    userId: session?.user.id ?? null,
    name: "Müşteri",
    initial: "M",
  });
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerFormat, setComposerFormat] = useState<"post" | "reel" | "story">("post");

  const load = useCallback(async () => {
    try {
      if (kod) await linkSalon(kod).catch(() => undefined);
      const [nextPosts, nextStories, nextSalons, profile] = await Promise.all([
        loadFeedPosts(),
        loadActiveStories(),
        loadDiscoverSalons(),
        loadCustomer().catch(() => null),
      ]);
      setPosts(nextPosts);
      setStories(nextStories);
      setSalons(nextSalons);
      const name = profile?.name?.trim() || "Müşteri";
      setIdentity({
        userId: session?.user.id ?? null,
        name,
        initial: name.slice(0, 1),
        avatarUri: resolveAvatarUri(profile?.avatar_url),
      });
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Akış okunamadı.");
    } finally {
      setReady(true);
      setRefreshing(false);
    }
  }, [kod, session?.user.id]);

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

  function openComposer(format: "post" | "reel" | "story") {
    if (!session) {
      Alert.alert("Giriş gerekli", "Paylaşmak için müşteri hesabınızla giriş yapın.", [
        { text: "Vazgeç", style: "cancel" },
        { text: "Giriş yap", onPress: () => router.push("/musteri/giris") },
      ]);
      return;
    }
    setComposerFormat(format);
    setComposerOpen(true);
  }

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }} edges={["top"]}>
      <DiscoverFeed
        posts={posts}
        stories={stories}
        salons={salons}
        audience="customer"
        identity={identity}
        refreshing={refreshing}
        error={error}
        onShare={() => openComposer("post")}
        onShareStory={() => openComposer("story")}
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
        initialFormat={composerFormat}
        onClose={() => setComposerOpen(false)}
        onPublished={() => {
          setComposerOpen(false);
          void load();
        }}
      />
    </SafeAreaView>
  );
}
