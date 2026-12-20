import { formatReelDuration, formatTry, salonAcceptsBookings, salonPlaceLine } from "@berber/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { resolveShowcaseMedia } from "@berber/shared";
import { bookingHref, loadSalonShowcase } from "@/src/showcase";
import { isFollowingSalon } from "@/src/social";
import { FeedPostCard, FollowButton, FollowerCount, ReelPoster, SalonAvatar, StoryViewer, confirmBlock } from "@/src/showcase-ui";
import { headingFont } from "@/src/fonts";
import { useColors } from "@/src/theme-context";
import { ActionButton } from "@/src/ui";

export default function CustomerSalonProfile() {
  const colors = useColors();
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadSalonShowcase>>>(null);
  const [error, setError] = useState<string | null>(null);
  const [storyOpen, setStoryOpen] = useState(false);
  const [following, setFollowing] = useState(false);

  const load = useCallback(async () => {
    if (!slug) return;
    try {
      const next = await loadSalonShowcase(slug);
      setData(next);
      setError(next ? null : "Salon bulunamadı.");
      if (next) setFollowing(await isFollowingSalon(next.salon.id).catch(() => false));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Salon okunamadı.");
    }
  }, [slug]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!data && !error) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }

  const salon = data?.salon;
  const canBook = salon
    ? salonAcceptsBookings({ trialEndsAt: salon.trial_ends_at, paidUntil: salon.paid_until, suspended: salon.suspended })
    : false;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        <View style={{ paddingHorizontal: 16, paddingTop: 8, flexDirection: "row", justifyContent: "space-between" }}>
          <Pressable onPress={() => router.back()}>
            <Text style={{ color: colors.metal, fontWeight: "700" }}>Geri</Text>
          </Pressable>
          {salon ? (
            <Pressable onPress={() => confirmBlock(salon, () => router.replace("/musteri"))}>
              <Text style={{ color: colors.bad, fontWeight: "700" }}>Salonu engelle</Text>
            </Pressable>
          ) : null}
        </View>
        {error ? <Text style={{ color: colors.bad, padding: 16 }}>{error}</Text> : null}
        {salon ? (
          <View style={{ padding: 16, gap: 12 }}>
            <Pressable onPress={() => data?.stories.length && setStoryOpen(true)} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <SalonAvatar salon={salon} size={72} ring={(data?.stories.length ?? 0) > 0} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.ink, fontSize: 30, fontFamily: headingFont }}>{salon.name}</Text>
                <Text style={{ color: colors.muted }}>{salonPlaceLine(salon) || "Konum yok"}</Text>
                <FollowerCount count={salon.followers_count} muted />
              </View>
            </Pressable>
            <FollowButton
              salonId={salon.id}
              following={following}
              onChange={(next) => {
                setFollowing(next);
                setData((current) =>
                  current
                    ? {
                        ...current,
                        salon: {
                          ...current.salon,
                          followers_count: Math.max(0, (current.salon.followers_count ?? 0) + (next ? 1 : -1)),
                        },
                      }
                    : current,
                );
              }}
            />
            {salon.description ? <Text style={{ color: colors.ink, lineHeight: 20 }}>{salon.description}</Text> : null}
            {canBook ? (
              <ActionButton label="Randevu al" onPress={() => router.push(bookingHref({ slug: salon.slug }))} />
            ) : (
              <Text style={{ color: colors.muted }}>Bu salon şu anda online randevu almıyor.</Text>
            )}
            <Text style={{ color: colors.ink, fontWeight: "700", marginTop: 8 }}>Hizmetler</Text>
            {(data?.services ?? []).map((service) => (
              <Pressable
                key={service.id}
                onPress={() => canBook && router.push(bookingHref({ slug: salon.slug, serviceId: service.id }))}
                style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12 }}
              >
                <Text style={{ color: colors.ink, fontWeight: "700" }}>{service.name}</Text>
                <Text style={{ color: colors.muted }}>{service.duration_minutes} dakika</Text>
                <Text style={{ color: colors.metal, fontWeight: "700" }}>{formatTry(service.price_kurus)}</Text>
              </Pressable>
            ))}
            <Text style={{ color: colors.ink, fontWeight: "700", marginTop: 8 }}>Ekip</Text>
            {(data?.staff ?? []).map((person) => (
              <Pressable
                key={person.id}
                onPress={() => canBook && router.push(bookingHref({ slug: salon.slug, staffId: person.id }))}
                style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12 }}
              >
                <Text style={{ color: colors.ink, fontWeight: "700" }}>{person.name}</Text>
                <Text style={{ color: colors.muted }}>{person.title || "Berber"}</Text>
              </Pressable>
            ))}
            <Text style={{ color: colors.ink, fontWeight: "700", marginTop: 8 }}>Gönderiler</Text>
            {(data?.posts.length ?? 0) === 0 ? <Text style={{ color: colors.muted }}>Henüz paylaşım yok</Text> : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
              {(data?.posts ?? []).map((post) => {
                const video = post.media_type === "video";
                const uri = resolveShowcaseMedia(
                  process.env.EXPO_PUBLIC_SUPABASE_URL,
                  video ? post.thumbnail_url : post.media_url,
                );
                if (video) {
                  return (
                    <Pressable
                      key={post.id}
                      onPress={() => router.push(`/musteri/reel?id=${post.id}&salon=${salon.slug}`)}
                      style={{ width: "32%" }}
                    >
                      <ReelPoster uri={uri} duration={formatReelDuration(post.duration_seconds)} />
                    </Pressable>
                  );
                }
                return uri ? (
                  <Image key={post.id} source={{ uri }} style={{ width: "32%", aspectRatio: 1, backgroundColor: colors.line }} />
                ) : null;
              })}
            </View>
          </View>
        ) : null}
        {(data?.posts ?? []).map((post) => (
          <FeedPostCard
            key={post.id}
            post={post}
            reelSalonScope
            onChanged={(next) =>
              setData((current) =>
                current ? { ...current, posts: current.posts.map((item) => (item.id === next.id ? next : item)) } : current,
              )
            }
            onBlocked={() => router.replace("/musteri")}
            onDeleted={(postId) =>
              setData((current) => (current ? { ...current, posts: current.posts.filter((item) => item.id !== postId) } : current))
            }
            following={following}
            onFollowChange={(_salonId, next) => setFollowing(next)}
          />
        ))}
      </ScrollView>
      {storyOpen && data && salon ? (
        <StoryViewer
          group={{ salon, stories: data.stories }}
          onClose={() => setStoryOpen(false)}
          onBlocked={() => router.replace("/musteri")}
          onDeleted={() => {
            setStoryOpen(false);
            void load();
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}
