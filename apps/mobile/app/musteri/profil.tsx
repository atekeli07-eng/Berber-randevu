import { formatCommentCountTr, formatLikeCountTr, formatReelDuration, resolveShowcaseMedia } from "@berber/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadCustomer } from "@/src/customer";
import { headingFont } from "@/src/fonts";
import { HamburgerButton, MenuSheet } from "@/src/menu-sheet";
import { loadMyCustomerFeedPosts, type FeedPost } from "@/src/showcase";
import { CommentsSheet, LikersSheet } from "@/src/showcase-ui";
import { getSupabase } from "@/src/supabase";
import { useColors } from "@/src/theme-context";

export default function CustomerProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const [name, setName] = useState("Müşteri");
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [commentsPost, setCommentsPost] = useState<FeedPost | null>(null);
  const [likersPost, setLikersPost] = useState<FeedPost | null>(null);

  const load = useCallback(async () => {
    try {
      const [profile, nextPosts] = await Promise.all([loadCustomer(), loadMyCustomerFeedPosts()]);
      setName(profile?.name?.trim() || "Müşteri");
      setPosts(nextPosts);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Profil okunamadı.");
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
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 32 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Profil</Text>
          <HamburgerButton onPress={() => setMenu(true)} />
        </View>
        <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>{name}</Text>
        <Text style={{ color: colors.muted }}>{posts.length} paylaşım</Text>
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        {posts.length === 0 ? <Text style={{ color: colors.muted }}>Henüz paylaşımınız yok. Alttaki + ile gönderi, reel veya hikaye paylaşabilirsiniz.</Text> : null}
        {posts.map((post) => {
          const video = post.media_type === "video";
          const uri = resolveShowcaseMedia(process.env.EXPO_PUBLIC_SUPABASE_URL, video ? post.thumbnail_url || post.media_url : post.media_url);
          return (
            <View key={post.id} style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: "hidden" }}>
              <Pressable onPress={() => (video ? router.push(`/musteri/reel?id=${post.id}`) : undefined)}>
                {uri && !(video && /\.(mp4|mov)$/i.test(uri)) ? (
                  <Image source={{ uri }} style={{ width: "100%", aspectRatio: 1 }} />
                ) : (
                  <View style={{ width: "100%", aspectRatio: 1, backgroundColor: "#1C1916" }} />
                )}
              </Pressable>
              {video ? (
                <View style={{ position: "absolute", top: 10, left: 10, backgroundColor: colors.metal, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text style={{ color: colors.onMetal, fontWeight: "700", fontSize: 12 }}>Reel{post.duration_seconds ? ` · ${formatReelDuration(post.duration_seconds)}` : ""}</Text>
                </View>
              ) : null}
              <Text style={{ color: colors.muted, paddingHorizontal: 10, paddingTop: 10 }}>{post.salon.name}</Text>
              {post.caption ? <Text style={{ color: colors.ink, padding: 10 }}>{post.caption}</Text> : null}
              <View style={{ flexDirection: "row", gap: 16, paddingHorizontal: 10, paddingBottom: 12 }}>
                <Pressable onPress={() => setLikersPost(post)}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatLikeCountTr(post.likes_count)}</Text>
                </Pressable>
                <Pressable onPress={() => setCommentsPost(post)}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatCommentCountTr(post.comments_count)}</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
      <MenuSheet
        visible={menu}
        title="Hesap menüsü"
        onClose={() => setMenu(false)}
        items={[
          { label: "Profil ve hesap ayarları", onPress: () => router.push("/musteri/hesap") },
          { label: "Engellenen salonlar", onPress: () => router.push("/musteri/hesap") },
          {
            label: "Çıkış yap",
            danger: true,
            onPress: () => {
              void getSupabase().auth.signOut().then(() => router.replace("/baslangic"));
            },
          },
        ]}
      />
      <CommentsSheet
        post={commentsPost}
        visible={Boolean(commentsPost)}
        onClose={() => setCommentsPost(null)}
        onCountChange={(postId, commentsCount) => {
          setPosts((current) => current.map((item) => (item.id === postId ? { ...item, comments_count: commentsCount } : item)));
          setCommentsPost((current) => (current && current.id === postId ? { ...current, comments_count: commentsCount } : current));
        }}
      />
      <LikersSheet post={likersPost} visible={Boolean(likersPost)} onClose={() => setLikersPost(null)} />
    </SafeAreaView>
  );
}
