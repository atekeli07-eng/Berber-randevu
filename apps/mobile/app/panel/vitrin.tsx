import { formatCommentCountTr, formatLikeCountTr, formatReelDuration, resolveShowcaseMedia } from "@berber/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadAccess, loadSalonGraph } from "@/src/data";
import { DiscoverFeed } from "@/src/discover-feed";
import { headingFont } from "@/src/fonts";
import { removeShowcaseMedia } from "@/src/media";
import { ReelViewer } from "@/src/reel-viewer";
import {
  deletePost,
  deleteStory,
  loadActiveStories,
  loadDiscoverSalons,
  loadFeedPosts,
  loadOwnerFeedPosts,
  loadOwnerStories,
  type FeedPost,
  type ShowcaseSalon,
  type StoryGroup,
} from "@/src/showcase";
import { ShowcaseComposer } from "@/src/showcase-composer";
import { CommentsSheet, LikersSheet } from "@/src/showcase-ui";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton } from "@/src/ui";
import type { SalonStory, Service, Staff } from "@berber/shared";

type VitrinSection = "discover" | "mine" | "customers";

export default function ShowcaseScreen() {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [role, setRole] = useState<"owner" | "staff" | null>(null);
  const [salon, setSalon] = useState<ShowcaseSalon | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [ownPosts, setOwnPosts] = useState<FeedPost[]>([]);
  const [ownStories, setOwnStories] = useState<SalonStory[]>([]);
  const [feedPosts, setFeedPosts] = useState<FeedPost[]>([]);
  const [feedStories, setFeedStories] = useState<StoryGroup[]>([]);
  const [feedSalons, setFeedSalons] = useState<ShowcaseSalon[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [section, setSection] = useState<VitrinSection>("discover");
  const [composerOpen, setComposerOpen] = useState(false);
  const [commentsPost, setCommentsPost] = useState<FeedPost | null>(null);
  const [likersPost, setLikersPost] = useState<FeedPost | null>(null);
  const [reelId, setReelId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const access = await loadAccess();
      setRole(access.role);
      if (access.role !== "owner") {
        setError(null);
        return;
      }
      const graph = await loadSalonGraph();
      const nextSalon = graph.salon as ShowcaseSalon;
      setSalon(nextSalon);
      setStaff(graph.staff.filter((person) => person.active));
      setServices(graph.services.filter((item) => item.active));
      const [nextOwnPosts, nextOwnStories, nextFeedPosts, nextFeedStories, nextSalons] = await Promise.all([
        loadOwnerFeedPosts(nextSalon),
        loadOwnerStories(graph.salon.id),
        loadFeedPosts(),
        loadActiveStories(),
        loadDiscoverSalons(),
      ]);
      setOwnPosts(nextOwnPosts);
      setOwnStories(nextOwnStories);
      setFeedPosts(nextFeedPosts);
      setFeedStories(nextFeedStories);
      setFeedSalons(nextSalons);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Vitrin okunamadı.");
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

  function confirmDelete(kind: "post" | "story", id: string, path: string, thumbnail?: string | null) {
    const video = kind === "post" && /\.(mp4|mov)$/i.test(path);
    Alert.alert(kind === "post" ? (video ? "Reeli sil" : "Gönderiyi sil") : "Hikayeyi sil", video ? "Bu kısa video vitrinden kalkar." : "Bu görsel vitrinden kalkar.", [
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

  const salonPosts = ownPosts.filter((post) => post.author_role !== "customer");
  const customerPosts = ownPosts.filter((post) => post.author_role === "customer");
  const salonStories = ownStories.filter((story) => story.author_role !== "customer");
  const customerStories = ownStories.filter((story) => story.author_role === "customer");
  const salonReels = salonPosts.filter((post) => post.media_type === "video");

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>SALON</Text>
          <Text style={styles.title}>Vitrin</Text>
        </View>
        {role === "owner" ? (
          <Pressable onPress={() => setComposerOpen(true)} style={styles.share}>
            <Text style={styles.shareText}>Paylaş (+)</Text>
          </Pressable>
        ) : null}
      </View>
      {role === "staff" ? <Text style={[styles.muted, { paddingHorizontal: 20 }]}>Vitrini yalnızca salon sahibi yönetir.</Text> : null}
      {error && section !== "discover" ? <Text style={[styles.error, { paddingHorizontal: 20 }]}>{error}</Text> : null}
      {role === "owner" ? (
        <>
          <View style={styles.switcher}>
            {(
              [
                { id: "discover", label: "Keşfet" },
                { id: "mine", label: "Paylaşımlarım" },
                { id: "customers", label: "Müşteri etiketleri" },
              ] as const
            ).map((item) => (
              <Pressable
                key={item.id}
                onPress={() => setSection(item.id)}
                style={[styles.switchItem, section === item.id ? styles.switchOn : null]}
              >
                <Text style={[styles.switchText, section === item.id ? styles.switchTextOn : null]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          {section === "discover" ? (
            <DiscoverFeed
              posts={feedPosts}
              stories={feedStories}
              salons={feedSalons}
              audience="salon"
              salonOwnerSalonId={salon?.id}
              refreshing={refreshing}
              error={error}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              onPostsChange={setFeedPosts}
              onStoriesChange={setFeedStories}
              onSalonsChange={setFeedSalons}
              onReload={() => void load()}
            />
          ) : (
            <ScrollView contentContainerStyle={styles.body}>
              {section === "mine" ? (
                <>
                  <Text style={styles.label}>Aktif hikayeler</Text>
                  {salonStories.length === 0 ? <Text style={styles.muted}>Şu anda açık hikaye yok.</Text> : null}
                  {salonStories.map((story) => (
                    <StoryCard
                      key={story.id}
                      path={story.thumbnail_url || story.media_url}
                      video={story.media_type === "video"}
                      caption={story.caption}
                      onDelete={() => confirmDelete("story", story.id, story.media_url, story.thumbnail_url)}
                    />
                  ))}
                  <Text style={styles.label}>Gönderiler ve reeller</Text>
                  {salonPosts.length === 0 ? <Text style={styles.muted}>Henüz paylaşım yok.</Text> : null}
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
                  <Text style={styles.muted}>Müşterilerin salonunuzu etiketlediği gönderi, reel ve hikayeler. İstemediğinizi kaldırabilirsiniz.</Text>
                  {customerStories.length === 0 && customerPosts.length === 0 ? <Text style={styles.muted}>Henüz müşteri etiketi yok.</Text> : null}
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
            </ScrollView>
          )}
        </>
      ) : null}
      <ShowcaseComposer
        visible={composerOpen}
        mode="salon"
        salonId={salon?.id}
        staff={staff}
        services={services}
        onClose={() => setComposerOpen(false)}
        onPublished={() => void load()}
      />
      <CommentsSheet
        post={commentsPost}
        visible={Boolean(commentsPost)}
        salonOwnerSalonId={salon?.id}
        onClose={() => setCommentsPost(null)}
        onCountChange={(postId, commentsCount) => {
          setOwnPosts((current) => current.map((item) => (item.id === postId ? { ...item, comments_count: commentsCount } : item)));
          setCommentsPost((current) => (current && current.id === postId ? { ...current, comments_count: commentsCount } : current));
        }}
      />
      <LikersSheet post={likersPost} visible={Boolean(likersPost)} onClose={() => setLikersPost(null)} />
      {reelId ? (
        <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#1C1916" }}>
          <ReelViewer
            reels={section === "customers" ? customerPosts.filter((post) => post.media_type === "video") : salonReels}
            startId={reelId}
            audience="salon"
            salonOwnerSalonId={salon?.id}
            onClose={() => setReelId(null)}
            onChanged={(next) => setOwnPosts((current) => current.map((item) => (item.id === next.id ? next : item)))}
            onDeleted={(postId) => {
              setOwnPosts((current) => current.filter((item) => item.id !== postId));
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
      {post.author_role === "customer" ? (
        <Text style={{ color: colors.ink, paddingHorizontal: 10, paddingTop: 10, fontWeight: "700" }}>{post.author_display_name || "Müşteri"}</Text>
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

function createStyles(colors: Palette) {
  return {
    safe: { flex: 1, backgroundColor: colors.paper },
    header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, flexDirection: "row" as const, alignItems: "center" as const, gap: 12 },
    kicker: { color: colors.gold, fontSize: 12, fontWeight: "700" as const, letterSpacing: 1.4 },
    title: { color: colors.ink, fontSize: 34, fontFamily: headingFont },
    share: { backgroundColor: colors.metal, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
    shareText: { color: colors.onMetal, fontWeight: "700" as const },
    switcher: {
      marginHorizontal: 16,
      marginBottom: 8,
      flexDirection: "row" as const,
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 4,
      gap: 4,
    },
    switchItem: { flex: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 4, alignItems: "center" as const },
    switchOn: { backgroundColor: colors.metal },
    switchText: { color: colors.ink, fontWeight: "700" as const, fontSize: 12, textAlign: "center" as const },
    switchTextOn: { color: colors.onMetal },
    body: { padding: 20, gap: 10, paddingBottom: 32 },
    label: { color: colors.ink, fontWeight: "700" as const, marginTop: 8 },
    muted: { color: colors.muted, lineHeight: 20 },
    error: { color: colors.bad },
  };
}
