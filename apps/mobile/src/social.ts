import { resolveSalonImage, resolveShowcaseMedia, translateError } from "@berber/shared";
import { getSupabase } from "./supabase";
import type { ShowcaseSalon } from "./showcase";

export type UserProfile = {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  updated_at: string;
};

export type FollowedSalon = ShowcaseSalon & {
  followers_count: number;
};

const SALON_FIELDS =
  "id, name, slug, city, district, logo_path, cover_path, updated_at, description, trial_ends_at, paid_until, suspended, referral_code, address, phone, instagram, hours_summary, timezone, followers_count";

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function resolveAvatarUri(path: string | null | undefined, version?: string | null): string | null {
  return resolveSalonImage(process.env.EXPO_PUBLIC_SUPABASE_URL, path, version) ?? resolveShowcaseMedia(process.env.EXPO_PUBLIC_SUPABASE_URL, path);
}

export async function loadUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await getSupabase()
    .from("user_profiles")
    .select("user_id, display_name, avatar_url, updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(translateError(error));
  return (data as UserProfile | null) ?? null;
}

export async function loadUserProfiles(userIds: string[]): Promise<Map<string, UserProfile>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  const map = new Map<string, UserProfile>();
  if (unique.length === 0) return map;
  const { data, error } = await getSupabase()
    .from("user_profiles")
    .select("user_id, display_name, avatar_url, updated_at")
    .in("user_id", unique);
  if (error) throw new Error(translateError(error));
  for (const row of (data ?? []) as UserProfile[]) {
    map.set(row.user_id, row);
  }
  return map;
}

export async function loadMyPublicProfile(): Promise<UserProfile | null> {
  const { data: userData } = await getSupabase().auth.getUser();
  if (!userData.user) return null;
  return loadUserProfile(userData.user.id);
}

export async function loadFollowedSalonIds(): Promise<Set<string>> {
  const { data: userData } = await getSupabase().auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return new Set();
  const { data, error } = await getSupabase().from("salon_follows").select("salon_id").eq("user_id", uid);
  if (error) throw new Error(translateError(error));
  return new Set((data ?? []).map((row) => String((row as { salon_id: string }).salon_id)));
}

export async function loadFollowedSalons(): Promise<FollowedSalon[]> {
  const { data: userData } = await getSupabase().auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return [];
  const { data, error } = await getSupabase()
    .from("salon_follows")
    .select(`created_at, salon:salons(${SALON_FIELDS})`)
    .eq("user_id", uid)
    .order("created_at", { ascending: false });
  if (error) throw new Error(translateError(error));
  return ((data ?? []) as Array<Record<string, unknown>>)
    .map((row) => one(row.salon as FollowedSalon | FollowedSalon[] | null))
    .filter((salon): salon is FollowedSalon => Boolean(salon?.id));
}

export async function isFollowingSalon(salonId: string): Promise<boolean> {
  const { data: userData } = await getSupabase().auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return false;
  const { data, error } = await getSupabase()
    .from("salon_follows")
    .select("salon_id")
    .eq("user_id", uid)
    .eq("salon_id", salonId)
    .maybeSingle();
  if (error) throw new Error(translateError(error));
  return Boolean(data);
}

export async function followSalon(salonId: string): Promise<void> {
  const { data: userData } = await getSupabase().auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await getSupabase().from("salon_follows").insert({ user_id: userData.user.id, salon_id: salonId });
  if (error) throw new Error(translateError(error));
}

export async function unfollowSalon(salonId: string): Promise<void> {
  const { data: userData } = await getSupabase().auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await getSupabase().from("salon_follows").delete().eq("user_id", userData.user.id).eq("salon_id", salonId);
  if (error) throw new Error(translateError(error));
}

export async function loadSavedPostIds(postIds?: string[]): Promise<Set<string>> {
  const { data: userData } = await getSupabase().auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return new Set();
  let query = getSupabase().from("salon_post_saves").select("post_id").eq("user_id", uid);
  if (postIds && postIds.length > 0) query = query.in("post_id", postIds);
  const { data, error } = await query;
  if (error) throw new Error(translateError(error));
  return new Set((data ?? []).map((row) => String((row as { post_id: string }).post_id)));
}

export async function savePost(postId: string): Promise<void> {
  const { data: userData } = await getSupabase().auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await getSupabase().from("salon_post_saves").insert({ user_id: userData.user.id, post_id: postId });
  if (error) throw new Error(translateError(error));
}

export async function unsavePost(postId: string): Promise<void> {
  const { data: userData } = await getSupabase().auth.getUser();
  if (!userData.user) throw new Error("Giriş yapın.");
  const { error } = await getSupabase().from("salon_post_saves").delete().eq("user_id", userData.user.id).eq("post_id", postId);
  if (error) throw new Error(translateError(error));
}

export async function togglePostSave(postId: string, saved: boolean): Promise<void> {
  if (saved) await unsavePost(postId);
  else await savePost(postId);
}
