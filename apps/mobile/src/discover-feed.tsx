import { matchesShowcaseMediaFilter, matchesShowcaseQuery, salonAcceptsBookings, salonPlaceLine, type ShowcaseMediaFilter } from "@berber/shared";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { ReelViewer } from "./reel-viewer";
import type { FeedPost, ShowcaseSalon, StoryGroup } from "./showcase";
import { FeedPostCard, SalonAvatar, StoryStrip, StoryViewer, type ShowcaseAudience } from "./showcase-ui";
import { useColors } from "./theme-context";
import { ActionButton } from "./ui";

export function DiscoverFeed({
  posts,
  stories,
  salons,
  audience,
  salonOwnerSalonId,
  refreshing,
  onRefresh,
  onPostsChange,
  onStoriesChange,
  onSalonsChange,
  onReload,
  error,
}: {
  posts: FeedPost[];
  stories: StoryGroup[];
  salons: ShowcaseSalon[];
  audience: ShowcaseAudience;
  salonOwnerSalonId?: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onPostsChange: (next: FeedPost[] | ((current: FeedPost[]) => FeedPost[])) => void;
  onStoriesChange: (next: StoryGroup[] | ((current: StoryGroup[]) => StoryGroup[])) => void;
  onSalonsChange: (next: ShowcaseSalon[] | ((current: ShowcaseSalon[]) => ShowcaseSalon[])) => void;
  onReload: () => void;
  error: string | null;
}) {
  const colors = useColors();
  const router = useRouter();
  const [city, setCity] = useState("Tümü");
  const [mediaFilter, setMediaFilter] = useState<ShowcaseMediaFilter>("all");
  const [query, setQuery] = useState("");
  const [openStory, setOpenStory] = useState<StoryGroup | null>(null);
  const [reelId, setReelId] = useState<string | null>(null);

  const cities = useMemo(() => {
    const values = new Set<string>();
    for (const salon of salons) {
      if (salon.city?.trim()) values.add(salon.city.trim());
    }
    for (const post of posts) {
      if (post.salon.city?.trim()) values.add(post.salon.city.trim());
    }
    return ["Tümü", ...[...values].sort((a, b) => a.localeCompare(b, "tr"))];
  }, [posts, salons]);

  const visiblePosts = posts.filter((post) => {
    const cityOk = city === "Tümü" || (post.salon.city ?? "").toLocaleLowerCase("tr") === city.toLocaleLowerCase("tr");
    return (
      cityOk &&
      matchesShowcaseMediaFilter(post.media_type, mediaFilter) &&
      matchesShowcaseQuery(query, [
        post.salon.name,
        post.salon.city,
        post.salon.district,
        post.caption,
        post.serviceName,
        post.staffName,
        post.author_display_name,
      ])
    );
  });

  const visibleStories = stories.filter((group) => {
    const cityOk = city === "Tümü" || (group.salon.city ?? "").toLocaleLowerCase("tr") === city.toLocaleLowerCase("tr");
    return cityOk && matchesShowcaseQuery(query, [group.salon.name, group.salon.city, group.salon.district]);
  });

  const visibleSalons = salons.filter((salon) => {
    const cityOk = city === "Tümü" || (salon.city ?? "").toLocaleLowerCase("tr") === city.toLocaleLowerCase("tr");
    return cityOk && matchesShowcaseQuery(query, [salon.name, salon.city, salon.district, salon.description]);
  });

  const reels = posts.filter((post) => post.media_type === "video");

  function blockSalonFromFeed(salonId: string) {
    onPostsChange((current) => current.filter((item) => item.salon_id !== salonId));
    onStoriesChange((current) => current.filter((item) => item.salon.id !== salonId));
    onSalonsChange((current) => current.filter((item) => item.id !== salonId));
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingBottom: 28 }}
      >
        <View style={{ paddingHorizontal: 16, paddingTop: 4, gap: 10 }}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Salon, şehir, hizmet veya yazı ara"
            placeholderTextColor={colors.muted}
            style={{
              backgroundColor: colors.card,
              borderColor: colors.line,
              borderWidth: 1,
              borderRadius: 16,
              paddingHorizontal: 14,
              paddingVertical: 12,
              color: colors.ink,
            }}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 10 }}>
          {cities.map((item) => (
            <Pressable
              key={item}
              onPress={() => setCity(item)}
              style={{
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: city === item ? colors.metal : colors.card,
                borderWidth: 1,
                borderColor: city === item ? colors.metal : colors.line,
              }}
            >
              <Text style={{ color: city === item ? colors.onMetal : colors.ink, fontWeight: "700" }}>{item}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 10 }}>
          {(
            [
              { id: "all", label: "Tümü" },
              { id: "reels", label: "Reels" },
              { id: "photos", label: "Fotoğraflar" },
            ] as const
          ).map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setMediaFilter(item.id)}
              style={{
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: mediaFilter === item.id ? colors.metal : colors.card,
                borderWidth: 1,
                borderColor: mediaFilter === item.id ? colors.metal : colors.line,
              }}
            >
              <Text style={{ color: mediaFilter === item.id ? colors.onMetal : colors.ink, fontWeight: "700" }}>{item.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {error ? <Text style={{ color: colors.bad, paddingHorizontal: 16 }}>{error}</Text> : null}
        <StoryStrip groups={visibleStories} onOpen={setOpenStory} />
        {query.trim() && visibleSalons.length > 0 ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8 }}>
            <Text style={{ color: colors.muted, fontWeight: "700" }}>Salonlar</Text>
            {visibleSalons.slice(0, 8).map((salon) => (
              <Pressable
                key={salon.id}
                onPress={() => {
                  if (audience === "customer") router.push(`/musteri/salon/${salon.slug}`);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  backgroundColor: colors.card,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.line,
                  padding: 10,
                }}
              >
                <SalonAvatar salon={salon} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>{salon.name}</Text>
                  <Text style={{ color: colors.muted }}>{salonPlaceLine(salon) || "Konum yok"}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
        {visiblePosts.map((post) => (
          <FeedPostCard
            key={post.id}
            post={post}
            audience={audience}
            salonOwnerSalonId={salonOwnerSalonId}
            onOpenReel={audience === "salon" ? (item) => setReelId(item.id) : undefined}
            onChanged={(next) => onPostsChange((current) => current.map((item) => (item.id === next.id ? next : item)))}
            onBlocked={blockSalonFromFeed}
            onDeleted={(postId) => onPostsChange((current) => current.filter((item) => item.id !== postId))}
          />
        ))}
        {visiblePosts.length === 0 ? (
          <View style={{ padding: 24, gap: 12 }}>
            <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "700" }}>
              {mediaFilter === "reels" ? "Henüz reel yok" : mediaFilter === "photos" ? "Henüz fotoğraf yok" : "Henüz paylaşım yok"}
            </Text>
            <Text style={{ color: colors.muted, lineHeight: 20 }}>
              {mediaFilter === "reels"
                ? "Salonlar ve müşteriler kısa video paylaşınca burada görünür."
                : mediaFilter === "photos"
                  ? "Salonlar ve müşteriler fotoğraf paylaşınca burada görünür."
                  : "Salonlar ve müşteriler fotoğraf veya kısa video paylaşınca burada görünür."}
            </Text>
            {audience === "customer"
              ? visibleSalons.slice(0, 6).map((salon) => (
                  <Pressable
                    key={salon.id}
                    onPress={() => router.push(`/musteri/salon/${salon.slug}`)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      backgroundColor: colors.card,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: colors.line,
                      padding: 10,
                    }}
                  >
                    <SalonAvatar salon={salon} ring={visibleStories.some((group) => group.salon.id === salon.id)} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.ink, fontWeight: "700" }}>{salon.name}</Text>
                      <Text style={{ color: colors.muted }}>{salonPlaceLine(salon) || "Konum yok"}</Text>
                    </View>
                  </Pressable>
                ))
              : null}
            {audience === "customer" ? (
              <ActionButton
                label="Randevu al"
                onPress={() => {
                  const first = visibleSalons.find((salon) =>
                    salonAcceptsBookings({
                      trialEndsAt: salon.trial_ends_at,
                      paidUntil: salon.paid_until,
                      suspended: salon.suspended,
                    }),
                  );
                  if (first) router.push(`/musteri/randevu-al?salon=${first.slug}`);
                  else router.push("/musteri/randevu-al");
                }}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <StoryViewer
        group={openStory}
        audience={audience}
        onClose={() => setOpenStory(null)}
        onBlocked={(salonId) => {
          blockSalonFromFeed(salonId);
          setOpenStory(null);
        }}
        onDeleted={() => {
          setOpenStory(null);
          onReload();
        }}
      />
      {audience === "salon" && reelId ? (
        <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#1C1916" }}>
          <ReelViewer
            reels={reels}
            startId={reelId}
            audience="salon"
            salonOwnerSalonId={salonOwnerSalonId}
            onClose={() => setReelId(null)}
            onChanged={(next) => onPostsChange((current) => current.map((item) => (item.id === next.id ? next : item)))}
            onBlocked={(salonId) => {
              blockSalonFromFeed(salonId);
              setReelId(null);
            }}
            onDeleted={(postId) => {
              onPostsChange((current) => current.filter((item) => item.id !== postId));
              setReelId(null);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
