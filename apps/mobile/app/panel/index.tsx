import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { loadAccess, loadSalonGraph } from "@/src/data";
import { DiscoverFeed, type DiscoverIdentity } from "@/src/discover-feed";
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
import type { Service, Staff } from "@berber/shared";

export default function SalonDiscoverScreen() {
  const colors = useColors();
  const { session } = useAuth();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [salons, setSalons] = useState<ShowcaseSalon[]>([]);
  const [identity, setIdentity] = useState<DiscoverIdentity>({ userId: session?.user.id ?? null, name: "Salon", initial: "S" });
  const [role, setRole] = useState<"owner" | "staff" | null>(null);
  const [salonId, setSalonId] = useState<string | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerFormat, setComposerFormat] = useState<"post" | "reel" | "story">("post");

  const load = useCallback(async () => {
    try {
      const access = await loadAccess();
      setRole(access.role);
      setSalonId(access.salon.id);
      const salon = access.salon as ShowcaseSalon;
      setIdentity({
        userId: session?.user.id ?? null,
        name: salon.name,
        initial: salon.name.slice(0, 1),
        salon: {
          ...salon,
          logo_path: salon.logo_path,
        },
      });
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
  }, [session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function openComposer(format: "post" | "reel" | "story") {
    if (role !== "owner") {
      Alert.alert("Paylaş", "Paylaşımı yalnızca salon sahibi yapabilir.");
      return;
    }
    try {
      const graph = await loadSalonGraph();
      setSalonId(graph.salon.id);
      setStaff(graph.staff.filter((person) => person.active));
      setServices(graph.services.filter((item) => item.active));
    } catch {
      // Beste mevcut salon kimliğiyle açılır.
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
        audience="salon"
        identity={identity}
        salonOwnerSalonId={salonId}
        refreshing={refreshing}
        error={error}
        onShare={() => void openComposer("post")}
        onShareStory={() => void openComposer("story")}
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
        mode="salon"
        salonId={salonId}
        staff={staff}
        services={services}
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
