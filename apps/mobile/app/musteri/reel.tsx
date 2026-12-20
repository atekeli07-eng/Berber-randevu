import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { ReelViewer } from "@/src/reel-viewer";
import { loadFeedPosts, loadSalonShowcase, type FeedPost } from "@/src/showcase";
import { useColors } from "@/src/theme-context";

export default function CustomerReelScreen() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; salon?: string }>();
  const startId = typeof params.id === "string" ? params.id : "";
  const salonSlug = typeof params.salon === "string" ? params.salon : "";
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      if (salonSlug) {
        const data = await loadSalonShowcase(salonSlug);
        setPosts(data?.posts ?? []);
      } else {
        setPosts(await loadFeedPosts(120));
      }
    } catch {
      setPosts([]);
    } finally {
      setReady(true);
    }
  }, [salonSlug]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const reels = useMemo(() => posts.filter((post) => post.media_type === "video"), [posts]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#1C1916" }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  return (
    <ReelViewer
      reels={reels}
      startId={startId}
      onClose={() => router.back()}
      onChanged={(next) => setPosts((current) => current.map((item) => (item.id === next.id ? next : item)))}
      onBlocked={() => router.replace("/musteri")}
      onDeleted={(postId) => setPosts((current) => current.filter((item) => item.id !== postId))}
    />
  );
}
