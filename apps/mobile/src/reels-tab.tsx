import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ReelViewer } from "./reel-viewer";
import { loadFeedPosts, type FeedPost } from "./showcase";
import type { ShowcaseAudience } from "./showcase-ui";
import { useTabScrollPadding } from "./tab-padding";
import { useColors } from "./theme-context";

export function ReelsTab({
  audience,
  salonOwnerSalonId,
}: {
  audience: ShowcaseAudience;
  salonOwnerSalonId?: string | null;
}) {
  const colors = useColors();
  const bottomPad = useTabScrollPadding();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      setPosts(await loadFeedPosts(120));
    } catch {
      setPosts([]);
    } finally {
      setReady(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const reels = useMemo(() => posts.filter((post) => post.media_type === "video"), [posts]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  if (reels.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", paddingBottom: bottomPad }} edges={["top"]}>
        <Text style={{ color: colors.muted }}>Henüz reel yok</Text>
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#1C1916" }}>
      <ReelViewer
        reels={reels}
        audience={audience}
        salonOwnerSalonId={salonOwnerSalonId}
        embedded
        onClose={() => undefined}
        onChanged={(next) => setPosts((current) => current.map((item) => (item.id === next.id ? next : item)))}
        onBlocked={(salonId) => setPosts((current) => current.filter((item) => item.salon_id !== salonId))}
        onDeleted={(postId) => setPosts((current) => current.filter((item) => item.id !== postId))}
      />
    </View>
  );
}
