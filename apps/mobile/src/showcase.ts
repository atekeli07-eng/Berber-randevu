import {
  customerShareDisplayName,
  salonAcceptsBookings,
  showcaseAuthorRole,
  translateError,
  type ContentReportReason,
  type ContentReportTarget,
  type Salon,
  type SalonPost,
  type SalonStory,
  type Service,
  type ShowcaseAuthorRole,
  type Staff,
} from "@berber/shared";
import { loadSavedPostIds, loadUserProfiles } from "./social";
import { getSupabase } from "./supabase";

export type ShowcaseSalon = Pick<
  Salon,
  | "id"
  | "name"
  | "slug"
  | "city"
  | "district"
  | "logo_path"
  | "cover_path"
  | "updated_at"
  | "description"
  | "trial_ends_at"
  | "paid_until"
  | "suspended"
  | "referral_code"
  | "address"
  | "phone"
  | "instagram"
  | "hours_summary"
  | "timezone"
  | "followers_count"
>;

export type FeedPost = SalonPost & {
  salon: ShowcaseSalon;
  staffName: string | null;
  serviceName: string | null;
  liked: boolean;
  saved: boolean;
  authorAvatarUrl: string | null;
};

export type StoryItem = SalonStory & {
  staffName: string | null;
  serviceName: string | null;
  authorAvatarUrl: string | null;
};

export type StoryGroup = {
  salon: ShowcaseSalon;
  stories: StoryItem[];
};

export type PostComment = {
  id: string;
  post_id: string;
  author_user_id: string;
  author_role: ShowcaseAuthorRole;
  author_display_name: string;
  body: string;
  created_at: string;
  authorAvatarUrl: string | null;
};

export type PostLiker = {
  user_id: string;
  display_name: string;
  is_salon_owner: boolean;
  salon_name: string | null;
  liked_at: string;
  avatar_url: string | null;
};

export type ActivityItem = {
  id: string;
  kind: "like" | "comment";
  actorName: string;
  body: string | null;
  postId: string;
  createdAt: string;
};

export type BlockedSalon = {
  salon_id: string;
  created_at: string;
  salon: Pick<Salon, "id" | "name" | "slug" | "city" | "logo_path"> | null;
};

const SALON_FIELDS =
  "id, name, slug, city, district, logo_path, cover_path, updated_at, description, trial_ends_at, paid_until, suspended, referral_code, address, phone, instagram, hours_summary, timezone, followers_count";

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function asSalon(value: unknown): ShowcaseSalon | null {
  const row = one(value as ShowcaseSalon | ShowcaseSalon[] | null);
  return row?.id ? row : null;
}

export function salonIsDiscoverable(salon: Pick<ShowcaseSalon, "trial_ends_at" | "paid_until" | "suspended">): boolean {
  return salonAcceptsBookings({
    trialEndsAt: salon.trial_ends_at,
    paidUntil: salon.paid_until,
    suspended: salon.suspended,
  });
}

async function likedAndSaved(uid: string | null, ids: string[]): Promise<{ liked: Set<string>; saved: Set<string> }> {
  if (!uid || ids.length === 0) return { liked: new Set(), saved: new Set() };
  const supabase = getSupabase();
  const [{ data: likeRows, error: likeError }, saved] = await Promise.all([
    supabase.from("salon_post_likes").select("post_id").eq("user_id", uid).in("post_id", ids),
    loadSavedPostIds(ids),
  ]);
  if (likeError) throw new Error(translateError(likeError));
  return {
    liked: new Set((likeRows ?? []).map((row) => String((row as { post_id: string }).post_id))),
    saved,
  };
}

async function authorAvatars(rows: Array<{ author_user_id?: unknown; author_role?: unknown }>): Promise<Map<string, string | null>> {
  const ids = rows
    .filter((row) => showcaseAuthorRole(row.author_role) === "customer")
    .map((row) => String(row.author_user_id ?? ""))
    .filter(Boolean);
  const profiles = await loadUserProfiles(ids);
  const map = new Map<string, string | null>();
  for (const [userId, profile] of profiles) map.set(userId, profile.avatar_url);
  return map;
}

export async function loadBlockedSalonIds(): Promise<Set<string>> {
  const { data, error } = await getSupabase().from("user_blocked_salons").select("salon_id");
  if (error) throw new Error(translateError(error));
  return new Set((data ?? []).map((row) => String((row as { salon_id: string }).salon_id)));
}

export async function loadDiscoverSalons(): Promise<ShowcaseSalon[]> {
  const [{ data, error }, blocked] = await Promise.all([
    getSupabase().from("salons").select(SALON_FIELDS).order("name"),
    loadBlockedSalonIds(),
  ]);
  if (error) throw new Error(translateError(error));
  return ((data ?? []) as ShowcaseSalon[]).filter((salon) => salonIsDiscoverable(salon) && !blocked.has(salon.id));
}

export async function loadFeedPosts(limit = 80): Promise<FeedPost[]> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? null;
  const { data, error } = await supabase
    .from("salon_posts")
    .select(`*, salon:salons(${SALON_FIELDS}), staff:staff(id, name), service:services(id, name)`)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(translateError(error));
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const ids = rows.map((row) => String(row.id));
  const [{ liked, saved }, avatars] = await Promise.all([likedAndSaved(uid, ids), authorAvatars(rows)]);
  return rows
    .map((row) => {
      const salon = asSalon(row.salon);
      if (!salon || !salonIsDiscoverable(salon)) return null;
      const staff = one(row.staff as { name?: string } | { name?: string }[] | null);
      const service = one(row.service as { name?: string } | { name?: string }[] | null);
      const mapped = mapPostRow(row);
      return {
        ...mapped,
        salon,
        staffName: staff?.name ?? null,
        serviceName: service?.name ?? null,
        liked: liked.has(String(row.id)),
        saved: saved.has(String(row.id)),
        authorAvatarUrl: mapped.author_role === "customer" ? avatars.get(mapped.author_user_id) ?? null : null,
      } satisfies FeedPost;
    })
    .filter((row): row is FeedPost => Boolean(row));
}

export async function loadActiveStories(): Promise<StoryGroup[]> {
  const { data, error } = await getSupabase()
    .from("salon_stories")
    .select(`*, salon:salons(${SALON_FIELDS}), staff:staff(id, name), service:services(id, name)`)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: true });
  if (error) throw new Error(translateError(error));
  const rawRows = (data ?? []) as Array<Record<string, unknown>>;
  const avatars = await authorAvatars(rawRows);
  const groups = new Map<string, StoryGroup>();
  for (const raw of rawRows) {
    const salon = asSalon(raw.salon);
    if (!salon || !salonIsDiscoverable(salon)) continue;
    const staff = one(raw.staff as { name?: string } | { name?: string }[] | null);
    const service = one(raw.service as { name?: string } | { name?: string }[] | null);
    const mapped = mapStoryRow(raw);
    const story: StoryItem = {
      ...mapped,
      staffName: staff?.name ?? null,
      serviceName: service?.name ?? null,
      authorAvatarUrl: mapped.author_role === "customer" ? avatars.get(mapped.author_user_id) ?? null : null,
    };
    const current = groups.get(salon.id);
    if (current) current.stories.push(story);
    else groups.set(salon.id, { salon, stories: [story] });
  }
  return [...groups.values()].sort((a, b) => {
    const aTime = a.stories[a.stories.length - 1]?.created_at ?? "";
    const bTime = b.stories[b.stories.length - 1]?.created_at ?? "";
    return bTime.localeCompare(aTime);
  });
}

export async function loadSalonShowcase(slug: string): Promise<{
  salon: ShowcaseSalon;
  posts: FeedPost[];
  stories: StoryItem[];
  services: Service[];
  staff: Staff[];
} | null> {
  const supabase = getSupabase();
  const { data: salonRow, error } = await supabase.from("salons").select(SALON_FIELDS).eq("slug", slug).maybeSingle();
  if (error) throw new Error(translateError(error));
  if (!salonRow) return null;
  const salon = salonRow as ShowcaseSalon;
  const blocked = await loadBlockedSalonIds();
  if (blocked.has(salon.id)) return null;
  const [posts, storyGroups, services, staff] = await Promise.all([
    loadFeedPosts(120).then((rows) => rows.filter((row) => row.salon_id === salon.id)),
    loadActiveStories().then((rows) => rows.find((row) => row.salon.id === salon.id)?.stories ?? []),
    supabase.from("services").select("*").eq("salon_id", salon.id).eq("active", true).order("sort_order"),
    supabase.from("staff").select("*").eq("salon_id", salon.id).eq("active", true).order("name"),
  ]);
  if (services.error) throw new Error(translateError(services.error));
  if (staff.error) throw new Error(translateError(staff.error));
  return {
    salon,
    posts,
    stories: storyGroups,
    services: (services.data ?? []) as Service[],
    staff: (staff.data ?? []) as Staff[],
  };
}

export async function togglePostLike(postId: string, liked: boolean): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  if (liked) {
    const { error } = await supabase.from("salon_post_likes").delete().eq("post_id", postId).eq("user_id", userData.user.id);
    if (error) throw new Error(translateError(error));
    return;
  }
  const { error } = await supabase.from("salon_post_likes").insert({ post_id: postId, user_id: userData.user.id });
  if (error) throw new Error(translateError(error));
}

export async function reportContent(input: {
  targetType: ContentReportTarget;
  targetId: string;
  salonId: string;
  reason: ContentReportReason;
  details?: string;
}): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await supabase.from("content_reports").insert({
    reporter_user_id: userData.user.id,
    target_type: input.targetType,
    target_id: input.targetId,
    salon_id: input.salonId,
    reason: input.reason,
    details: input.details?.trim() || null,
  });
  if (error) throw new Error(translateError(error));
}

export async function blockSalon(salonId: string): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await supabase.from("user_blocked_salons").upsert({ user_id: userData.user.id, salon_id: salonId });
  if (error) throw new Error(translateError(error));
}

export async function unblockSalon(salonId: string): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await supabase.from("user_blocked_salons").delete().eq("user_id", userData.user.id).eq("salon_id", salonId);
  if (error) throw new Error(translateError(error));
}

export async function loadBlockedSalons(): Promise<BlockedSalon[]> {
  const { data, error } = await getSupabase()
    .from("user_blocked_salons")
    .select("salon_id, created_at, salon:salons(id, name, slug, city, logo_path)")
    .order("created_at", { ascending: false });
  if (error) throw new Error(translateError(error));
  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    salon_id: String(row.salon_id),
    created_at: String(row.created_at),
    salon: one(row.salon as BlockedSalon["salon"] | BlockedSalon["salon"][] | null),
  }));
}

export async function loadOwnerPosts(salonId: string): Promise<SalonPost[]> {
  const { data, error } = await getSupabase()
    .from("salon_posts")
    .select("*")
    .eq("salon_id", salonId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(translateError(error));
  return ((data ?? []) as Array<Record<string, unknown>>).map(mapPostRow);
}

export async function loadOwnerFeedPosts(salon: ShowcaseSalon): Promise<FeedPost[]> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? null;
  const { data, error } = await supabase
    .from("salon_posts")
    .select(`*, staff:staff(id, name), service:services(id, name)`)
    .eq("salon_id", salon.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(translateError(error));
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const ids = rows.map((row) => String(row.id));
  const [{ liked, saved }, avatars] = await Promise.all([likedAndSaved(uid, ids), authorAvatars(rows)]);
  return rows.map((row) => {
    const staff = one(row.staff as { name?: string } | { name?: string }[] | null);
    const service = one(row.service as { name?: string } | { name?: string }[] | null);
    const mapped = mapPostRow(row);
    return {
      ...mapped,
      salon,
      staffName: staff?.name ?? null,
      serviceName: service?.name ?? null,
      liked: liked.has(String(row.id)),
      saved: saved.has(String(row.id)),
      authorAvatarUrl: mapped.author_role === "customer" ? avatars.get(mapped.author_user_id) ?? null : null,
    } satisfies FeedPost;
  });
}

export async function loadMyCustomerFeedPosts(): Promise<FeedPost[]> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? null;
  if (!uid) return [];
  const { data, error } = await supabase
    .from("salon_posts")
    .select(`*, salon:salons(${SALON_FIELDS}), staff:staff(id, name), service:services(id, name)`)
    .eq("author_user_id", uid)
    .order("created_at", { ascending: false });
  if (error) throw new Error(translateError(error));
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const ids = rows.map((row) => String(row.id));
  const [{ liked, saved }, avatars] = await Promise.all([likedAndSaved(uid, ids), authorAvatars(rows)]);
  return rows
    .map((row) => {
      const salon = asSalon(row.salon);
      if (!salon) return null;
      const staff = one(row.staff as { name?: string } | { name?: string }[] | null);
      const service = one(row.service as { name?: string } | { name?: string }[] | null);
      const mapped = mapPostRow(row);
      return {
        ...mapped,
        salon,
        staffName: staff?.name ?? null,
        serviceName: service?.name ?? null,
        liked: liked.has(String(row.id)),
        saved: saved.has(String(row.id)),
        authorAvatarUrl: mapped.author_role === "customer" ? avatars.get(mapped.author_user_id) ?? null : null,
      } satisfies FeedPost;
    })
    .filter((row): row is FeedPost => Boolean(row));
}

export async function loadSavedFeedPosts(): Promise<FeedPost[]> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? null;
  if (!uid) return [];
  const { data: saveRows, error: saveError } = await supabase
    .from("salon_post_saves")
    .select("post_id, created_at")
    .eq("user_id", uid)
    .order("created_at", { ascending: false });
  if (saveError) throw new Error(translateError(saveError));
  const ids = (saveRows ?? []).map((row) => String((row as { post_id: string }).post_id));
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("salon_posts")
    .select(`*, salon:salons(${SALON_FIELDS}), staff:staff(id, name), service:services(id, name)`)
    .in("id", ids);
  if (error) throw new Error(translateError(error));
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const [{ liked, saved }, avatars] = await Promise.all([likedAndSaved(uid, ids), authorAvatars(rows)]);
  const byId = new Map(
    rows
      .map((row) => {
        const salon = asSalon(row.salon);
        if (!salon) return null;
        const staff = one(row.staff as { name?: string } | { name?: string }[] | null);
        const service = one(row.service as { name?: string } | { name?: string }[] | null);
        const mapped = mapPostRow(row);
        return {
          ...mapped,
          salon,
          staffName: staff?.name ?? null,
          serviceName: service?.name ?? null,
          liked: liked.has(mapped.id),
          saved: saved.has(mapped.id),
          authorAvatarUrl: mapped.author_role === "customer" ? avatars.get(mapped.author_user_id) ?? null : null,
        } satisfies FeedPost;
      })
      .filter((row): row is FeedPost => Boolean(row))
      .map((row) => [row.id, row] as const),
  );
  return ids.map((id) => byId.get(id)).filter((row): row is FeedPost => Boolean(row));
}

export async function loadOwnerStories(salonId: string): Promise<SalonStory[]> {
  const { data, error } = await getSupabase()
    .from("salon_stories")
    .select("*")
    .eq("salon_id", salonId)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) throw new Error(translateError(error));
  return ((data ?? []) as Array<Record<string, unknown>>).map(mapStoryRow);
}

export async function publishPost(input: {
  salonId: string;
  mediaPath: string;
  caption: string | null;
  staffId: string | null;
  serviceId: string | null;
  authorRole?: "salon" | "customer";
  authorDisplayName?: string | null;
}): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await supabase.from("salon_posts").insert({
    salon_id: input.salonId,
    author_user_id: userData.user.id,
    author_role: input.authorRole ?? "salon",
    author_display_name: input.authorDisplayName ?? null,
    staff_id: input.staffId,
    service_id: input.serviceId,
    media_url: input.mediaPath,
    media_type: "image",
    caption: input.caption,
  });
  if (error) throw new Error(translateError(error));
}

export async function publishReel(input: {
  salonId: string;
  mediaPath: string;
  thumbnailPath: string | null;
  durationSeconds: number;
  caption: string | null;
  staffId: string | null;
  serviceId: string | null;
  authorRole?: "salon" | "customer";
  authorDisplayName?: string | null;
}): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await supabase.from("salon_posts").insert({
    salon_id: input.salonId,
    author_user_id: userData.user.id,
    author_role: input.authorRole ?? "salon",
    author_display_name: input.authorDisplayName ?? null,
    staff_id: input.staffId,
    service_id: input.serviceId,
    media_url: input.mediaPath,
    media_type: "video",
    thumbnail_url: input.thumbnailPath,
    duration_seconds: input.durationSeconds,
    caption: input.caption,
  });
  if (error) throw new Error(translateError(error));
}

export async function publishStory(input: {
  salonId: string;
  mediaPath: string;
  caption: string | null;
  mediaType?: "image" | "video";
  thumbnailPath?: string | null;
  durationSeconds?: number | null;
  staffId?: string | null;
  serviceId?: string | null;
  authorRole?: "salon" | "customer";
  authorDisplayName?: string | null;
}): Promise<void> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await supabase.from("salon_stories").insert({
    salon_id: input.salonId,
    author_user_id: userData.user.id,
    author_role: input.authorRole ?? "salon",
    author_display_name: input.authorDisplayName ?? null,
    staff_id: input.staffId ?? null,
    service_id: input.serviceId ?? null,
    media_url: input.mediaPath,
    media_type: input.mediaType ?? "image",
    thumbnail_url: input.thumbnailPath ?? null,
    duration_seconds: input.durationSeconds ?? null,
    caption: input.caption,
  });
  if (error) throw new Error(translateError(error));
}

export async function deletePost(post: Pick<SalonPost, "id" | "media_url">): Promise<void> {
  const { error } = await getSupabase().from("salon_posts").delete().eq("id", post.id);
  if (error) throw new Error(translateError(error));
}

export async function deleteStory(story: Pick<SalonStory, "id" | "media_url">): Promise<void> {
  const { error } = await getSupabase().from("salon_stories").delete().eq("id", story.id);
  if (error) throw new Error(translateError(error));
}

export async function loadPostComments(postId: string): Promise<PostComment[]> {
  const { data, error } = await getSupabase()
    .from("salon_post_comments")
    .select("id, post_id, author_user_id, author_role, author_display_name, body, created_at")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(translateError(error));
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const avatars = await authorAvatars(rows);
  return rows.map((row) => ({
    id: String(row.id),
    post_id: String(row.post_id),
    author_user_id: String(row.author_user_id),
    author_role: showcaseAuthorRole(row.author_role),
    author_display_name: row.author_display_name ? String(row.author_display_name) : "Müşteri",
    body: String(row.body ?? ""),
    created_at: String(row.created_at),
    authorAvatarUrl: showcaseAuthorRole(row.author_role) === "customer" ? avatars.get(String(row.author_user_id)) ?? null : null,
  }));
}

export async function addPostComment(postId: string, body: string): Promise<PostComment> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { data, error } = await supabase
    .from("salon_post_comments")
    .insert({
      post_id: postId,
      author_user_id: userData.user.id,
      author_role: "customer",
      author_display_name: "Müşteri",
      body,
    })
    .select("id, post_id, author_user_id, author_role, author_display_name, body, created_at")
    .single();
  if (error) throw new Error(translateError(error));
  const row = data as Record<string, unknown>;
  return {
    id: String(row.id),
    post_id: String(row.post_id),
    author_user_id: String(row.author_user_id),
    author_role: showcaseAuthorRole(row.author_role),
    author_display_name: row.author_display_name ? String(row.author_display_name) : "Müşteri",
    body: String(row.body ?? ""),
    created_at: String(row.created_at),
    authorAvatarUrl: (await loadUserProfiles([String(row.author_user_id)])).get(String(row.author_user_id))?.avatar_url ?? null,
  };
}

export async function deletePostComment(commentId: string): Promise<void> {
  const { error } = await getSupabase().from("salon_post_comments").delete().eq("id", commentId);
  if (error) throw new Error(translateError(error));
}

export async function loadOwnPostActivity(input: {
  audience: "salon" | "customer";
  salonId?: string | null;
}): Promise<ActivityItem[]> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? null;
  if (!uid) return [];

  let postQuery = supabase.from("salon_posts").select("id").order("created_at", { ascending: false }).limit(80);
  if (input.audience === "salon" && input.salonId) postQuery = postQuery.eq("salon_id", input.salonId);
  else postQuery = postQuery.eq("author_user_id", uid);
  const { data: postRows, error: postError } = await postQuery;
  if (postError) throw new Error(translateError(postError));
  const ids = (postRows ?? []).map((row) => String((row as { id: string }).id));
  if (ids.length === 0) return [];

  const [likes, comments] = await Promise.all([
    supabase
      .from("salon_post_likes")
      .select("post_id, user_id, created_at")
      .in("post_id", ids)
      .neq("user_id", uid)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("salon_post_comments")
      .select("id, post_id, author_user_id, author_display_name, body, created_at")
      .in("post_id", ids)
      .neq("author_user_id", uid)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);
  if (likes.error) throw new Error(translateError(likes.error));
  if (comments.error) throw new Error(translateError(comments.error));

  const likeRows = (likes.data ?? []) as Array<{ post_id: string; user_id: string; created_at: string }>;
  const names = new Map<string, string>();
  const uniquePosts = [...new Set(likeRows.map((row) => row.post_id))];
  await Promise.all(
    uniquePosts.map(async (postId) => {
      try {
        const likers = await listPostLikers(postId);
        for (const liker of likers) {
          names.set(`${postId}:${liker.user_id}`, liker.is_salon_owner ? liker.salon_name || liker.display_name : liker.display_name);
        }
      } catch {
        // İsim çözülemezse satır yine gerçek beğeniden gelir.
      }
    }),
  );

  const items: ActivityItem[] = [
    ...likeRows.map((row) => ({
      id: `like:${row.post_id}:${row.user_id}`,
      kind: "like" as const,
      actorName: names.get(`${row.post_id}:${row.user_id}`) || "Kullanıcı",
      body: null,
      postId: row.post_id,
      createdAt: row.created_at,
    })),
    ...((comments.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: `comment:${String(row.id)}`,
      kind: "comment" as const,
      actorName: row.author_display_name ? String(row.author_display_name) : "Kullanıcı",
      body: row.body ? String(row.body) : null,
      postId: String(row.post_id),
      createdAt: String(row.created_at),
    })),
  ];
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
}

export async function listPostLikers(postId: string): Promise<PostLiker[]> {
  const { data, error } = await getSupabase().rpc("list_post_likers", { p_post_id: postId });
  if (error) throw new Error(translateError(error));
  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    user_id: String(row.user_id),
    display_name: row.display_name ? String(row.display_name) : "Müşteri",
    is_salon_owner: Boolean(row.is_salon_owner),
    salon_name: row.salon_name ? String(row.salon_name) : null,
    liked_at: String(row.liked_at),
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
  }));
}

export async function loadCustomerShareIdentity(): Promise<{ userId: string; displayName: string }> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { data, error } = await supabase.from("customers").select("name").eq("id", userData.user.id).maybeSingle();
  if (error) throw new Error(translateError(error));
  return {
    userId: userData.user.id,
    displayName: customerShareDisplayName((data as { name?: string } | null)?.name),
  };
}

export async function loadSalonTagOptions(salonId: string): Promise<{ staff: Staff[]; services: Service[] }> {
  const supabase = getSupabase();
  const [staff, services] = await Promise.all([
    supabase.from("staff").select("*").eq("salon_id", salonId).eq("active", true).order("name"),
    supabase.from("services").select("*").eq("salon_id", salonId).eq("active", true).order("sort_order"),
  ]);
  if (staff.error) throw new Error(translateError(staff.error));
  if (services.error) throw new Error(translateError(services.error));
  return { staff: (staff.data ?? []) as Staff[], services: (services.data ?? []) as Service[] };
}

function mapPostRow(row: Record<string, unknown>): SalonPost {
  return {
    id: String(row.id),
    salon_id: String(row.salon_id),
    author_user_id: String(row.author_user_id),
    author_role: showcaseAuthorRole(row.author_role),
    author_display_name: row.author_display_name ? String(row.author_display_name) : null,
    staff_id: row.staff_id ? String(row.staff_id) : null,
    service_id: row.service_id ? String(row.service_id) : null,
    media_url: String(row.media_url),
    media_type: row.media_type === "video" ? "video" : "image",
    caption: row.caption ? String(row.caption) : null,
    likes_count: Number(row.likes_count ?? 0),
    comments_count: Number(row.comments_count ?? 0),
    thumbnail_url: row.thumbnail_url ? String(row.thumbnail_url) : null,
    duration_seconds: row.duration_seconds == null ? null : Number(row.duration_seconds),
    created_at: String(row.created_at),
  };
}

function mapStoryRow(row: Record<string, unknown>): SalonStory {
  return {
    id: String(row.id),
    salon_id: String(row.salon_id),
    author_user_id: String(row.author_user_id),
    author_role: showcaseAuthorRole(row.author_role),
    author_display_name: row.author_display_name ? String(row.author_display_name) : null,
    staff_id: row.staff_id ? String(row.staff_id) : null,
    service_id: row.service_id ? String(row.service_id) : null,
    media_url: String(row.media_url),
    media_type: row.media_type === "video" ? "video" : "image",
    caption: row.caption ? String(row.caption) : null,
    thumbnail_url: row.thumbnail_url ? String(row.thumbnail_url) : null,
    duration_seconds: row.duration_seconds == null ? null : Number(row.duration_seconds),
    expires_at: String(row.expires_at),
    created_at: String(row.created_at),
  };
}

export function bookingHref(input: { slug: string; serviceId?: string | null; staffId?: string | null }): string {
  const params = new URLSearchParams();
  params.set("salon", input.slug);
  if (input.serviceId) params.set("hizmet", input.serviceId);
  if (input.staffId) params.set("calisan", input.staffId);
  return `/musteri/randevu-al?${params.toString()}`;
}
