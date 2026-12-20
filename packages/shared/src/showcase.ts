import { CUSTOMER_AVATAR_MAX_BYTES, SALON_MEDIA_BUCKET } from "./constants";

export const SALON_POST_CAPTION_MAX = 500;
export const SALON_STORY_CAPTION_MAX = 160;
export const SALON_POST_COMMENT_MAX = 500;
export const SALON_POST_MAX_EDGE = 1440;
export const SALON_STORY_MAX_EDGE = 1440;
export const SALON_SHOWCASE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const SALON_REEL_MAX_SECONDS = 60;
export const SALON_REEL_MAX_BYTES = 36_700_160;

export const CONTENT_REPORT_REASONS = [
  "Uygunsuz içerik",
  "Spam/Yanıltıcı",
  "Telif/İzinsiz fotoğraf",
  "Diğer",
] as const;

export type ContentReportReason = (typeof CONTENT_REPORT_REASONS)[number];
export type ShowcaseMediaKind = "posts" | "stories";
export type ShowcaseVideoKind = "reels";
export type ShowcaseMediaFilter = "all" | "reels" | "photos";
export type SalonVideoExtension = "mp4" | "mov";
export type SalonImageExtension = "webp" | "jpg" | "jpeg" | "png";
export type ContentReportTarget = "post" | "story" | "salon" | "comment";
export type ContentReportStatus = "open" | "reviewed" | "removed" | "dismissed";
export type ShowcaseAuthorRole = "salon" | "customer";

export type SalonPost = {
  id: string;
  salon_id: string;
  author_user_id: string;
  author_role: ShowcaseAuthorRole;
  author_display_name: string | null;
  staff_id: string | null;
  service_id: string | null;
  media_url: string;
  media_type: "image" | "video";
  caption: string | null;
  likes_count: number;
  comments_count: number;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  created_at: string;
};

export type SalonStory = {
  id: string;
  salon_id: string;
  author_user_id: string;
  author_role: ShowcaseAuthorRole;
  author_display_name: string | null;
  staff_id: string | null;
  service_id: string | null;
  media_url: string;
  media_type: "image" | "video";
  caption: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  expires_at: string;
  created_at: string;
};

export function isContentReportReason(value: string): value is ContentReportReason {
  return (CONTENT_REPORT_REASONS as readonly string[]).includes(value);
}

export function parsePostComment(
  input: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const value = input.trim().replace(/\s+/g, " ");
  if (!value) return { ok: false, error: "Yorum yazın." };
  if (value.length > SALON_POST_COMMENT_MAX) {
    return { ok: false, error: `Yorum en fazla ${SALON_POST_COMMENT_MAX} karakter olabilir.` };
  }
  return { ok: true, value };
}

export function formatLikeCountTr(count: number): string {
  return `${Math.max(0, count)} beğeni`;
}

export function formatCommentCountTr(count: number): string {
  return `${Math.max(0, count)} yorum`;
}

export function parseShowcaseCaption(
  input: string,
  max: number,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const value = input.trim().replace(/\s+/g, " ");
  if (!value) return { ok: true, value: null };
  if (value.length > max) return { ok: false, error: `Yazı en fazla ${max} karakter olabilir.` };
  return { ok: true, value };
}

export function salonShowcaseObjectPath(
  salonId: string,
  kind: ShowcaseMediaKind,
  objectId: string,
  extension: SalonImageExtension = "webp",
): string {
  return `${salonId}/${kind}/${objectId}.${extension}`;
}

export function salonReelObjectPath(
  salonId: string,
  objectId: string,
  extension: SalonVideoExtension = "mp4",
): string {
  return `${salonId}/reels/${objectId}.${extension}`;
}

export function salonReelThumbnailPath(
  salonId: string,
  objectId: string,
  extension: SalonImageExtension = "jpg",
): string {
  return `${salonId}/reels/${objectId}.${extension}`;
}

export function customerAvatarObjectPath(
  userId: string,
  objectId: string,
  extension: SalonImageExtension = "webp",
): string {
  return `avatars/${userId}/${objectId}.${extension}`;
}

export function customerAvatarTooLarge(bytes: number): string | null {
  return bytes > CUSTOMER_AVATAR_MAX_BYTES ? "Profil fotoğrafı 2 MB'dan küçük olmalı." : null;
}

export function formatFollowerCountTr(count: number): string {
  return `${Math.max(0, count)} takipçi`;
}

export function customerShowcaseObjectPath(
  userId: string,
  kind: ShowcaseMediaKind,
  objectId: string,
  extension: SalonImageExtension = "webp",
): string {
  return `customer/${userId}/${kind}/${objectId}.${extension}`;
}

export function customerReelObjectPath(
  userId: string,
  objectId: string,
  extension: SalonVideoExtension = "mp4",
): string {
  return `customer/${userId}/reels/${objectId}.${extension}`;
}

export function customerReelThumbnailPath(
  userId: string,
  objectId: string,
  extension: SalonImageExtension = "jpg",
): string {
  return `customer/${userId}/reels/${objectId}.${extension}`;
}

export function customerStoryVideoPath(
  userId: string,
  objectId: string,
  extension: SalonVideoExtension = "mp4",
): string {
  return `customer/${userId}/stories/${objectId}.${extension}`;
}

export function customerStoryThumbnailPath(
  userId: string,
  objectId: string,
  extension: SalonImageExtension = "jpg",
): string {
  return `customer/${userId}/stories/${objectId}.${extension}`;
}

export function salonStoryVideoPath(
  salonId: string,
  objectId: string,
  extension: SalonVideoExtension = "mp4",
): string {
  return `${salonId}/stories/${objectId}.${extension}`;
}

export function salonStoryThumbnailPath(
  salonId: string,
  objectId: string,
  extension: SalonImageExtension = "jpg",
): string {
  return `${salonId}/stories/${objectId}.${extension}`;
}

/** Paylaşımda görünen güvenli etiket. E-posta ve telefon asla kullanılmaz. */
export function customerShareDisplayName(name: string | null | undefined): string {
  const value = (name ?? "").trim().replace(/\s+/g, " ");
  if (!value) return "Müşteri";
  if (value.includes("@")) return "Müşteri";
  const digits = value.replace(/\D/g, "");
  if (digits.length >= 10) return "Müşteri";
  return value.slice(0, 80);
}

export function showcaseAuthorRole(value: unknown): ShowcaseAuthorRole {
  return value === "customer" ? "customer" : "salon";
}

export function showcaseImageTooLarge(bytes: number): string | null {
  return bytes > SALON_SHOWCASE_IMAGE_MAX_BYTES ? "Görsel 10 MB'dan küçük olmalı." : null;
}

export function isAllowedSalonVideoType(mime: string | null | undefined): boolean {
  if (!mime) return false;
  const value = mime.toLowerCase();
  return value === "video/mp4" || value === "video/quicktime";
}

export function salonVideoExtension(mime: string | null | undefined, uri?: string | null): SalonVideoExtension {
  const value = (mime ?? "").toLowerCase();
  if (value === "video/quicktime") return "mov";
  const path = (uri ?? "").toLowerCase();
  if (path.endsWith(".mov")) return "mov";
  return "mp4";
}

export function reelVideoTooLarge(bytes: number): string | null {
  return bytes > SALON_REEL_MAX_BYTES ? "Video 35 MB'dan küçük olmalı." : null;
}

export function reelDurationInvalid(seconds: number | null | undefined): string | null {
  if (seconds == null || Number.isNaN(seconds)) return "Video süresi okunamadı. 60 saniyeden kısa bir video seçin.";
  if (seconds <= 0) return "Video süresi okunamadı. 60 saniyeden kısa bir video seçin.";
  if (seconds > SALON_REEL_MAX_SECONDS) return "Kısa video en fazla 60 saniye olabilir.";
  return null;
}

export function reelDurationFromMillis(durationMs: number | null | undefined): number | null {
  if (durationMs == null || Number.isNaN(durationMs) || durationMs <= 0) return null;
  return Math.max(1, Math.round(durationMs / 1000));
}

export function formatReelDuration(seconds: number | null | undefined): string {
  if (seconds == null || seconds <= 0) return "";
  const whole = Math.min(SALON_REEL_MAX_SECONDS, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function matchesShowcaseMediaFilter(
  mediaType: "image" | "video",
  filter: ShowcaseMediaFilter,
): boolean {
  if (filter === "reels") return mediaType === "video";
  if (filter === "photos") return mediaType === "image";
  return true;
}

export function isShowcaseVideoPath(path: string | null | undefined): boolean {
  if (!path) return false;
  return /\.(mp4|mov)(\?|$)/i.test(path);
}

export function resolveShowcaseMedia(
  supabaseUrl: string | null | undefined,
  path: string | null | undefined,
): string | null {
  if (!path) return null;
  if (path.startsWith("/") || path.startsWith("http://") || path.startsWith("https://")) return path;
  if (!supabaseUrl) return null;
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${SALON_MEDIA_BUCKET}/${path}`;
}

export function formatRelativeTimeTr(iso: string, now = new Date()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const delta = Math.max(0, now.getTime() - then);
  const minutes = Math.floor(delta / 60_000);
  if (minutes < 1) return "Az önce";
  if (minutes < 60) return `${minutes} dk`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} g`;
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" }).format(new Date(iso));
}

export function salonPlaceLine(parts: { district?: string | null; city?: string | null }): string {
  return [parts.district, parts.city].map((part) => part?.trim()).filter(Boolean).join(", ");
}

export function matchesShowcaseQuery(
  query: string,
  fields: Array<string | null | undefined>,
): boolean {
  const needle = query.trim().toLocaleLowerCase("tr");
  if (!needle) return true;
  return fields.some((field) => (field ?? "").toLocaleLowerCase("tr").includes(needle));
}
