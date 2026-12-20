import { matchesShowcaseQuery, salonAcceptsBookings, salonPlaceLine } from "@berber/shared";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { bookingHref, type FeedPost, type ShowcaseSalon, type StoryGroup } from "./showcase";
import { loadFollowedSalonIds } from "./social";
import { FollowButton, SalonAvatar, type ShowcaseAudience } from "./showcase-ui";
import { useTabScrollPadding } from "./tab-padding";
import { useColors } from "./theme-context";

export function SearchDiscover({
  salons,
  posts,
  stories,
  audience,
}: {
  salons: ShowcaseSalon[];
  posts: FeedPost[];
  stories: StoryGroup[];
  audience: ShowcaseAudience;
}) {
  const colors = useColors();
  const router = useRouter();
  const bottomPad = useTabScrollPadding();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("Tümü");
  const [followed, setFollowed] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (audience !== "customer") return;
    void loadFollowedSalonIds()
      .then(setFollowed)
      .catch(() => setFollowed(new Set()));
  }, [audience, salons.length]);

  const cities = useMemo(() => {
    const values = new Set<string>();
    for (const salon of salons) {
      if (salon.city?.trim()) values.add(salon.city.trim());
    }
    return ["Tümü", ...[...values].sort((a, b) => a.localeCompare(b, "tr"))];
  }, [salons]);

  const visible = salons.filter((salon) => {
    const cityOk = city === "Tümü" || (salon.city ?? "").toLocaleLowerCase("tr") === city.toLocaleLowerCase("tr");
    const salonPosts = posts.filter((post) => post.salon_id === salon.id);
    return (
      cityOk &&
      matchesShowcaseQuery(query, [
        salon.name,
        salon.city,
        salon.district,
        salon.description,
        ...salonPosts.flatMap((post) => [post.caption, post.serviceName, post.staffName, post.author_display_name]),
      ])
    );
  });

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, gap: 10 }}>
        <Text style={{ color: "#111111", fontSize: 22, fontWeight: "800" }}>Ara</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Salon, berber, hizmet veya şehir"
          placeholderTextColor={colors.muted}
          style={{
            backgroundColor: "#F6F4F0",
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 12,
            color: "#111111",
          }}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {cities.map((item) => (
            <Pressable
              key={item}
              onPress={() => setCity(item)}
              style={{
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: city === item ? "rgba(0,0,0,0.06)" : "#F6F4F0",
              }}
            >
              <Text style={{ color: "#111111", fontWeight: city === item ? "800" : "600" }}>{item === "Tümü" ? "Tüm şehirler" : item}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottomPad, gap: 10 }}>
        {visible.length === 0 ? <Text style={{ color: colors.muted, paddingTop: 12 }}>Salon bulunamadı</Text> : null}
        {visible.map((salon) => {
          const canBook = salonAcceptsBookings({
            trialEndsAt: salon.trial_ends_at,
            paidUntil: salon.paid_until,
            suspended: salon.suspended,
          });
          return (
            <View
              key={salon.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                backgroundColor: "#FFFFFF",
                borderRadius: 16,
                borderWidth: 1,
                borderColor: "rgba(0,0,0,0.06)",
                padding: 12,
              }}
            >
              <Pressable
                onPress={() => {
                  if (audience === "customer") router.push(`/musteri/salon/${salon.slug}`);
                }}
                style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}
              >
                <SalonAvatar salon={salon} ring={stories.some((group) => group.salon.id === salon.id)} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: "#111111", fontWeight: "700" }}>{salon.name}</Text>
                  <Text style={{ color: colors.muted }}>{salonPlaceLine(salon) || "Konum yok"}</Text>
                </View>
              </Pressable>
              <View style={{ alignItems: "flex-end", gap: 6 }}>
                {audience === "customer" ? (
                  <FollowButton
                    salonId={salon.id}
                    following={followed.has(salon.id)}
                    onChange={(next) => {
                      setFollowed((current) => {
                        const copy = new Set(current);
                        if (next) copy.add(salon.id);
                        else copy.delete(salon.id);
                        return copy;
                      });
                    }}
                  />
                ) : null}
                {canBook ? (
                  <Pressable
                    onPress={() => router.push(bookingHref({ slug: salon.slug }))}
                    style={{ backgroundColor: "#111111", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}
                  >
                    <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>Randevu al</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
