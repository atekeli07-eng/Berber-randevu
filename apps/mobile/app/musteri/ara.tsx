import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SearchDiscover } from "@/src/search-discover";
import { loadActiveStories, loadDiscoverSalons, loadFeedPosts, type FeedPost, type ShowcaseSalon, type StoryGroup } from "@/src/showcase";
import { useColors } from "@/src/theme-context";

export default function CustomerSearchScreen() {
  const colors = useColors();
  const [salons, setSalons] = useState<ShowcaseSalon[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      const [nextSalons, nextPosts, nextStories] = await Promise.all([loadDiscoverSalons(), loadFeedPosts(), loadActiveStories()]);
      setSalons(nextSalons);
      setPosts(nextPosts);
      setStories(nextStories);
    } catch {
      setSalons([]);
    } finally {
      setReady(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }} edges={["top"]}>
      <SearchDiscover salons={salons} posts={posts} stories={stories} audience="customer" />
    </SafeAreaView>
  );
}
