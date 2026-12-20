import { formatReelDuration, resolveShowcaseMedia, salonPlaceLine } from "@berber/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadCustomer } from "@/src/customer";
import { headingFont } from "@/src/fonts";
import { HamburgerButton, MenuSheet } from "@/src/menu-sheet";
import { signOutAndClearPush } from "@/src/reminders";
import { bookingHref, loadMyCustomerFeedPosts, loadSavedFeedPosts, type FeedPost } from "@/src/showcase";
import { CommentsSheet, InitialAvatar, LikersSheet, SalonAvatar } from "@/src/showcase-ui";
import { loadFollowedSalons, resolveAvatarUri, type FollowedSalon } from "@/src/social";
import { useTabScrollPadding } from "@/src/tab-padding";
import { useColors } from "@/src/theme-context";

type ProfileSection = "mine" | "saved" | "following";

export default function CustomerProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const bottomPad = useTabScrollPadding();
  const [name, setName] = useState("Müşteri");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [saved, setSaved] = useState<FeedPost[]>([]);
  const [followed, setFollowed] = useState<FollowedSalon[]>([]);
  const [section, setSection] = useState<ProfileSection>("mine");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [commentsPost, setCommentsPost] = useState<FeedPost | null>(null);
  const [likersPost, setLikersPost] = useState<FeedPost | null>(null);
  const [openPost, setOpenPost] = useState<FeedPost | null>(null);

  const load = useCallback(async () => {
    try {
      const [profile, nextPosts, nextSaved, nextFollowed] = await Promise.all([
        loadCustomer(),
        loadMyCustomerFeedPosts(),
        loadSavedFeedPosts(),
        loadFollowedSalons(),
      ]);
      setName(profile?.name?.trim() || "Müşteri");
      setAvatarPath(profile?.avatar_url ?? null);
      setPosts(nextPosts);
      setSaved(nextSaved);
      setFollowed(nextFollowed);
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

  function openMedia(post: FeedPost) {
    if (post.media_type === "video") {
      router.push(`/musteri/reel?id=${post.id}`);
      return;
    }
    setOpenPost(post);
  }

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  const visiblePosts = section === "saved" ? saved : posts;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: bottomPad }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Profil</Text>
          <HamburgerButton onPress={() => setMenu(true)} />
        </View>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <InitialAvatar initial={name} size={72} uri={resolveAvatarUri(avatarPath)} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>{name}</Text>
            <Text style={{ color: colors.muted }}>{posts.length} paylaşım</Text>
          </View>
        </View>
        <Pressable
          onPress={() => router.push("/musteri/profil-duzenle")}
          style={{
            alignSelf: "flex-start",
            borderRadius: 999,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.card,
            paddingHorizontal: 14,
            paddingVertical: 8,
          }}
        >
          <Text style={{ color: colors.ink, fontWeight: "700" }}>Profili düzenle</Text>
        </Pressable>
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        <View style={{ flexDirection: "row", backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 4, gap: 4 }}>
          {(
            [
              { id: "mine", label: "Paylaşımlarım" },
              { id: "saved", label: "Kaydedilenler" },
              { id: "following", label: "Takip edilenler" },
            ] as const
          ).map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setSection(item.id)}
              style={{ flex: 1, borderRadius: 12, paddingVertical: 10, alignItems: "center", backgroundColor: section === item.id ? colors.metal : "transparent" }}
            >
              <Text style={{ color: section === item.id ? colors.onMetal : colors.ink, fontWeight: "700", fontSize: 11 }}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        {section === "following" ? (
          <>
            {followed.length === 0 ? <Text style={{ color: colors.muted }}>Henüz takip edilen salon yok</Text> : null}
            {followed.map((salon) => (
              <View
                key={salon.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  backgroundColor: colors.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.line,
                  padding: 12,
                }}
              >
                <Pressable onPress={() => router.push(`/musteri/salon/${salon.slug}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                  <SalonAvatar salon={salon} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.ink, fontWeight: "700" }}>{salon.name}</Text>
                    <Text style={{ color: colors.muted }}>{salonPlaceLine(salon) || salon.city || "Konum yok"}</Text>
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => router.push(bookingHref({ slug: salon.slug }))}
                  style={{ backgroundColor: "#111111", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}
                >
                  <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>Randevu al</Text>
                </Pressable>
              </View>
            ))}
          </>
        ) : (
          <>
            {visiblePosts.length === 0 ? (
              <Text style={{ color: colors.muted }}>{section === "saved" ? "Henüz kaydedilen yok" : "Henüz paylaşım yok"}</Text>
            ) : null}
            {visiblePosts.map((post) => {
              const video = post.media_type === "video";
              const uri = resolveShowcaseMedia(process.env.EXPO_PUBLIC_SUPABASE_URL, video ? post.thumbnail_url || post.media_url : post.media_url);
              return (
                <View key={post.id} style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: "hidden" }}>
                  <Pressable onPress={() => openMedia(post)}>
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
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 10, paddingBottom: 12 }}>
                    <Pressable onPress={() => setLikersPost(post)}>
                      <Text style={{ color: colors.ink, fontWeight: "600" }}>♡ {post.likes_count}</Text>
                    </Pressable>
                    <Pressable onPress={() => setCommentsPost(post)}>
                      <Text style={{ color: colors.ink, fontWeight: "600" }}>💬 {post.comments_count}</Text>
                    </Pressable>
                    <View style={{ flex: 1 }} />
                    {section === "saved" ? (
                      <Pressable
                        onPress={() => router.push(bookingHref({ slug: post.salon.slug, serviceId: post.service_id, staffId: post.staff_id }))}
                        style={{ backgroundColor: "#111111", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}
                      >
                        <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>Randevu al</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
      <MenuSheet
        visible={menu}
        title="Hesap menüsü"
        onClose={() => setMenu(false)}
        items={[
          { label: "Profili düzenle", onPress: () => router.push("/musteri/profil-duzenle") },
          { label: "Profil ve hesap ayarları", onPress: () => router.push("/musteri/hesap") },
          { label: "Engellenen salonlar", onPress: () => router.push("/musteri/hesap") },
          {
            label: "Çıkış yap",
            danger: true,
            onPress: () => {
              void signOutAndClearPush().then(() => router.replace("/baslangic"));
            },
          },
        ]}
      />
      <CommentsSheet
        post={commentsPost}
        visible={Boolean(commentsPost)}
        onClose={() => setCommentsPost(null)}
        onCountChange={(postId, commentsCount) => {
          const patch = (current: FeedPost[]) => current.map((item) => (item.id === postId ? { ...item, comments_count: commentsCount } : item));
          setPosts(patch);
          setSaved(patch);
          setCommentsPost((current) => (current && current.id === postId ? { ...current, comments_count: commentsCount } : current));
        }}
      />
      <LikersSheet post={likersPost} visible={Boolean(likersPost)} onClose={() => setLikersPost(null)} />
      <Modal visible={Boolean(openPost)} transparent animationType="fade" onRequestClose={() => setOpenPost(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(17,17,17,0.92)", justifyContent: "center" }}>
          <Pressable onPress={() => setOpenPost(null)} style={{ position: "absolute", top: 48, right: 20, zIndex: 2 }}>
            <Text style={{ color: "#FFFFFF", fontSize: 22 }}>✕</Text>
          </Pressable>
          {openPost ? (
            <View style={{ gap: 12, padding: 16 }}>
              {resolveShowcaseMedia(process.env.EXPO_PUBLIC_SUPABASE_URL, openPost.media_url) ? (
                <Image
                  source={{ uri: resolveShowcaseMedia(process.env.EXPO_PUBLIC_SUPABASE_URL, openPost.media_url) ?? undefined }}
                  style={{ width: "100%", aspectRatio: 1, borderRadius: 16 }}
                />
              ) : null}
              <Pressable
                onPress={() => {
                  const post = openPost;
                  setOpenPost(null);
                  router.push(bookingHref({ slug: post.salon.slug, serviceId: post.service_id, staffId: post.staff_id }));
                }}
                style={{ backgroundColor: "#FFFFFF", borderRadius: 999, paddingVertical: 12, alignItems: "center" }}
              >
                <Text style={{ color: "#111111", fontWeight: "700" }}>Randevu al</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
