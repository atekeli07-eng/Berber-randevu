import { SALON_MEDIA_BUCKET } from "./constants";

export const SALON_POST_CAPTION_MAX = 500;
export const SALON_STORY_CAPTION_MAX = 160;
export const SALON_POST_MAX_EDGE = 1440;
export const SALON_STORY_MAX_EDGE = 1440;
export const SALON_SHOWCASE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

export const CONTENT_REPORT_REASONS = [
  "Uygunsuz içerik",
  "Spam/Yanıltıcı",
  "Telif/İzinsiz fotoğraf",
  "Diğer",
] as const;

export type ContentReportReason = (typeof CONTENT_REPORT_REASONS)[number];
export type ShowcaseMediaKind = "posts" | "stories";
export type ContentReportTarget = "post" | "story" | "salon";
export type ContentReportStatus = "open" | "reviewed" | "removed" | "dismissed";

export type SalonPost = {
  id: string;
  salon_id: string;
  author_user_id: string;
  staff_id: string | null;
  service_id: string | null;
  media_url: string;
  media_type: "image" | "video";
  caption: string | null;
  likes_count: number;
  created_at: string;
};

export type SalonStory = {
  id: string;
  salon_id: string;
  author_user_id: string;
  media_url: string;
  media_type: "image" | "video";
  caption: string | null;
  expires_at: string;
  created_at: string;
};

export function isContentReportReason(value: string): value is ContentReportReason {
  return (CONTENT_REPORT_REASONS as readonly string[]).includes(value);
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
  extension: "webp" | "jpg" | "jpeg" | "png" = "webp",
): string {
  return `${salonId}/${kind}/${objectId}.${extension}`;
}

export function showcaseImageTooLarge(bytes: number): string | null {
  return bytes > SALON_SHOWCASE_IMAGE_MAX_BYTES ? "Görsel 10 MB'dan küçük olmalı." : null;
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
