import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadAccess } from "@/src/data";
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
import { useColors } from "@/src/theme-context";

export default function SalonDiscoverScreen() {
  const colors = useColors();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [salons, setSalons] = useState<ShowcaseSalon[]>([]);
  const [salonId, setSalonId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const access = await loadAccess();
      setSalonId(access.salon.id);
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
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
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
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 }}>
        <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Keşfet</Text>
      </View>
      <DiscoverFeed
        posts={posts}
        stories={stories}
        salons={salons}
        audience="salon"
        salonOwnerSalonId={salonId}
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
    </SafeAreaView>
  );
}
