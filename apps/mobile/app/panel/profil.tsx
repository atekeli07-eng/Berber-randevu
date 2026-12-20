import { formatCommentCountTr, formatLikeCountTr, formatReelDuration, resolveSalonImage, resolveShowcaseMedia, salonPlaceLine } from "@berber/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadAccess, loadSalonGraph } from "@/src/data";
import { headingFont } from "@/src/fonts";
import { removeShowcaseMedia } from "@/src/media";
import { HamburgerButton, MenuSheet } from "@/src/menu-sheet";
import { ReelViewer } from "@/src/reel-viewer";
import {
  deletePost,
  deleteStory,
  loadOwnerFeedPosts,
  loadOwnerStories,
  type FeedPost,
  type ShowcaseSalon,
} from "@/src/showcase";
import { CommentsSheet, LikersSheet } from "@/src/showcase-ui";
import { useColors } from "@/src/theme-context";
import { ActionButton } from "@/src/ui";
import type { SalonStory } from "@berber/shared";

export default function SalonProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const [role, setRole] = useState<"owner" | "staff" | null>(null);
  const [salon, setSalon] = useState<ShowcaseSalon | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [stories, setStories] = useState<SalonStory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [section, setSection] = useState<"mine" | "customers">("mine");
  const [menu, setMenu] = useState(false);
  const [commentsPost, setCommentsPost] = useState<FeedPost | null>(null);
  const [likersPost, setLikersPost] = useState<FeedPost | null>(null);
  const [reelId, setReelId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const access = await loadAccess();
      setRole(access.role);
      const graph = await loadSalonGraph();
      const nextSalon = graph.salon as ShowcaseSalon;
      setSalon(nextSalon);
      if (access.role !== "owner") {
        setPosts([]);
        setStories([]);
        setError(null);
        return;
      }
      const [nextPosts, nextStories] = await Promise.all([loadOwnerFeedPosts(nextSalon), loadOwnerStories(graph.salon.id)]);
      setPosts(nextPosts);
      setStories(nextStories);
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

  function confirmDelete(kind: "post" | "story", id: string, path: string, thumbnail?: string | null) {
    const video = kind === "post" && /\.(mp4|mov)$/i.test(path);
    Alert.alert(kind === "post" ? (video ? "Reeli sil" : "Gönderiyi sil") : "Hikayeyi sil", "Bu paylaşım vitrinden kalkar.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              await removeShowcaseMedia([path, thumbnail]);
              if (kind === "post") await deletePost({ id, media_url: path });
              else await deleteStory({ id, media_url: path });
              await load();
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : "Silinemedi.");
            }
          })();
        },
      },
    ]);
  }

  const salonPosts = posts.filter((post) => post.author_role !== "customer");
  const customerPosts = posts.filter((post) => post.author_role === "customer");
  const salonStories = stories.filter((story) => story.author_role !== "customer");
  const customerStories = stories.filter((story) => story.author_role === "customer");
  const logo = salon ? resolveSalonImage(process.env.EXPO_PUBLIC_SUPABASE_URL, salon.logo_path, salon.updated_at) : null;
  const menuItems = useMemo(() => {
    if (role === "staff") {
      return [{ label: "Salon Ayarları", onPress: () => router.push("/panel/ayarlar") }];
    }
    return [
      { label: "Ekip", onPress: () => router.push("/panel/personel") },
      { label: "Müşteriler", onPress: () => router.push("/panel/musteriler") },
      { label: "Hizmetler", onPress: () => router.push("/panel/hizmetler") },
      { label: "Salon Ayarları", onPress: () => router.push("/panel/ayarlar") },
    ];
  }, [role, router]);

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
        {salon ? (
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            {logo ? (
              <Image source={{ uri: logo }} style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.line }} />
            ) : (
              <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 24 }}>{salon.name.slice(0, 1).toLocaleUpperCase("tr")}</Text>
              </View>
            )}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>{salon.name}</Text>
              <Text style={{ color: colors.muted }}>{salonPlaceLine(salon) || "Konum yok"}</Text>
              <Text style={{ color: colors.muted }}>
                {salonPosts.length} paylaşım · {salonStories.length} hikaye · {customerPosts.length + customerStories.length} müşteri etiketi
              </Text>
            </View>
          </View>
        ) : null}
        {salon?.description ? <Text style={{ color: colors.ink, lineHeight: 20 }}>{salon.description}</Text> : null}
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        {role === "staff" ? <Text style={{ color: colors.muted }}>Vitrin paylaşımlarını salon sahibi yönetir.</Text> : null}
        {role === "owner" ? (
          <>
            <View style={{ flexDirection: "row", backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 4, gap: 4 }}>
              {(
                [
                  { id: "mine", label: "Paylaşımlarım" },
                  { id: "customers", label: "Müşteri etiketleri" },
                ] as const
              ).map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => setSection(item.id)}
                  style={{ flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center", backgroundColor: section === item.id ? colors.metal : "transparent" }}
                >
                  <Text style={{ color: section === item.id ? colors.onMetal : colors.ink, fontWeight: "700", fontSize: 12 }}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
            {section === "mine" ? (
              <>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>Aktif hikayeler</Text>
                {salonStories.length === 0 ? <Text style={{ color: colors.muted }}>Şu anda açık hikaye yok.</Text> : null}
                {salonStories.map((story) => (
                  <StoryCard
                    key={story.id}
                    path={story.thumbnail_url || story.media_url}
                    video={story.media_type === "video"}
                    caption={story.caption}
                    onDelete={() => confirmDelete("story", story.id, story.media_url, story.thumbnail_url)}
                  />
                ))}
                <Text style={{ color: colors.ink, fontWeight: "700" }}>Gönderiler ve reeller</Text>
                {salonPosts.length === 0 ? <Text style={{ color: colors.muted }}>Henüz paylaşım yok.</Text> : null}
                {salonPosts.map((post) => (
                  <OwnerPostCard
                    key={post.id}
                    post={post}
                    onOpenReel={() => setReelId(post.id)}
                    onLikers={() => setLikersPost(post)}
                    onComments={() => setCommentsPost(post)}
                    onDelete={() => confirmDelete("post", post.id, post.media_url, post.thumbnail_url)}
                  />
                ))}
              </>
            ) : (
              <>
                <Text style={{ color: colors.muted }}>Müşterilerin salonunuzu etiketlediği paylaşımlar. İstemediğinizi kaldırabilirsiniz.</Text>
                {customerStories.length === 0 && customerPosts.length === 0 ? <Text style={{ color: colors.muted }}>Henüz müşteri etiketi yok.</Text> : null}
                {customerStories.map((story) => (
                  <StoryCard
                    key={story.id}
                    path={story.thumbnail_url || story.media_url}
                    video={story.media_type === "video"}
                    caption={[story.author_display_name || "Müşteri", story.caption].filter(Boolean).join(" · ")}
                    badge="Müşteri paylaşımı"
                    onDelete={() => confirmDelete("story", story.id, story.media_url, story.thumbnail_url)}
                  />
                ))}
                {customerPosts.map((post) => (
                  <OwnerPostCard
                    key={post.id}
                    post={post}
                    badge="Müşteri paylaşımı"
                    onOpenReel={() => setReelId(post.id)}
                    onLikers={() => setLikersPost(post)}
                    onComments={() => setCommentsPost(post)}
                    onDelete={() => confirmDelete("post", post.id, post.media_url, post.thumbnail_url)}
                  />
                ))}
              </>
            )}
          </>
        ) : null}
      </ScrollView>
      <MenuSheet visible={menu} title="Salon menüsü" items={menuItems} onClose={() => setMenu(false)} />
      <CommentsSheet
        post={commentsPost}
        visible={Boolean(commentsPost)}
        salonOwnerSalonId={salon?.id}
        onClose={() => setCommentsPost(null)}
        onCountChange={(postId, commentsCount) => {
          setPosts((current) => current.map((item) => (item.id === postId ? { ...item, comments_count: commentsCount } : item)));
          setCommentsPost((current) => (current && current.id === postId ? { ...current, comments_count: commentsCount } : current));
        }}
      />
      <LikersSheet post={likersPost} visible={Boolean(likersPost)} onClose={() => setLikersPost(null)} />
      {reelId ? (
        <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#1C1916" }}>
          <ReelViewer
            reels={(section === "customers" ? customerPosts : salonPosts).filter((post) => post.media_type === "video")}
            startId={reelId}
            audience="salon"
            salonOwnerSalonId={salon?.id}
            onClose={() => setReelId(null)}
            onChanged={(next) => setPosts((current) => current.map((item) => (item.id === next.id ? next : item)))}
            onDeleted={(postId) => {
              setPosts((current) => current.filter((item) => item.id !== postId));
              setReelId(null);
            }}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function OwnerPostCard({
  post,
  badge,
  onOpenReel,
  onLikers,
  onComments,
  onDelete,
}: {
  post: FeedPost;
  badge?: string;
  onOpenReel: () => void;
  onLikers: () => void;
  onComments: () => void;
  onDelete: () => void;
}) {
  const colors = useColors();
  const video = post.media_type === "video";
  const uri = resolveShowcaseMedia(process.env.EXPO_PUBLIC_SUPABASE_URL, video ? post.thumbnail_url || post.media_url : post.media_url);
  const imageUri = video && /\.(mp4|mov)$/i.test(uri ?? "") ? post.thumbnail_url && resolveShowcaseMedia(process.env.EXPO_PUBLIC_SUPABASE_URL, post.thumbnail_url) : uri;
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: "hidden" }}>
      <Pressable onPress={video ? onOpenReel : undefined}>
        {imageUri ? <Image source={{ uri: imageUri }} style={{ width: "100%", aspectRatio: 1 }} /> : <View style={{ width: "100%", aspectRatio: 1, backgroundColor: "#1C1916" }} />}
      </Pressable>
      {video ? (
        <View style={{ position: "absolute", top: 10, left: 10, backgroundColor: colors.metal, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ color: colors.onMetal, fontWeight: "700", fontSize: 12 }}>Reel{post.duration_seconds ? ` · ${formatReelDuration(post.duration_seconds)}` : ""}</Text>
        </View>
      ) : null}
      {badge ? (
        <View style={{ position: "absolute", top: 10, right: 10, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: colors.line }}>
          <Text style={{ color: colors.muted, fontWeight: "700", fontSize: 12 }}>{badge}</Text>
        </View>
      ) : null}
      {post.caption ? <Text style={{ color: colors.ink, padding: 10 }}>{post.caption}</Text> : null}
      <View style={{ flexDirection: "row", gap: 16, paddingHorizontal: 10, paddingBottom: 8 }}>
        <Pressable onPress={onLikers}>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatLikeCountTr(post.likes_count)}</Text>
        </Pressable>
        <Pressable onPress={onComments}>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatCommentCountTr(post.comments_count)}</Text>
        </Pressable>
      </View>
      <View style={{ padding: 10 }}>
        <ActionButton tone="danger" label="Sil" onPress={onDelete} />
      </View>
    </View>
  );
}

function StoryCard({
  path,
  caption,
  onDelete,
  video = false,
  badge,
}: {
  path: string;
  caption: string | null;
  onDelete: () => void;
  video?: boolean;
  badge?: string;
}) {
  const colors = useColors();
  const uri = resolveShowcaseMedia(process.env.EXPO_PUBLIC_SUPABASE_URL, path);
  const imageUri = video && /\.(mp4|mov)$/i.test(path) ? null : uri;
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: "hidden" }}>
      {imageUri ? <Image source={{ uri: imageUri }} style={{ width: "100%", aspectRatio: 1 }} /> : <View style={{ width: "100%", aspectRatio: 1, backgroundColor: "#1C1916" }} />}
      {badge ? (
        <View style={{ position: "absolute", top: 10, right: 10, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: colors.line }}>
          <Text style={{ color: colors.muted, fontWeight: "700", fontSize: 12 }}>{badge}</Text>
        </View>
      ) : null}
      {caption ? <Text style={{ color: colors.ink, padding: 10 }}>{caption}</Text> : null}
      <View style={{ padding: 10 }}>
        <ActionButton tone="danger" label="Kaldır" onPress={onDelete} />
      </View>
    </View>
  );
}
