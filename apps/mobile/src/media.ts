import {
  CUSTOMER_AVATAR_MAX_EDGE,
  SALON_COVER_MAX_EDGE,
  SALON_LOGO_MAX_EDGE,
  SALON_MEDIA_BUCKET,
  SALON_POST_MAX_EDGE,
  SALON_REEL_MAX_SECONDS,
  SALON_STORY_MAX_EDGE,
  isAllowedSalonImageType,
  isAllowedSalonVideoType,
  reelDurationFromMillis,
  reelDurationInvalid,
  reelVideoTooLarge,
  customerAvatarObjectPath,
  customerAvatarTooLarge,
  customerReelObjectPath,
  customerReelThumbnailPath,
  customerShowcaseObjectPath,
  customerStoryThumbnailPath,
  customerStoryVideoPath,
  salonImageTooLarge,
  salonMediaObjectPath,
  salonReelObjectPath,
  salonReelThumbnailPath,
  salonShowcaseObjectPath,
  salonStoryThumbnailPath,
  salonStoryVideoPath,
  salonVideoExtension,
  showcaseImageTooLarge,
  type ShowcaseMediaKind,
} from "@berber/shared";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Alert } from "react-native";
import { getSupabase } from "./supabase";

export async function pickAndUploadSalonImage(salonId: string, kind: "logo" | "cover", previousPath: string | null): Promise<string> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Fotoğraf izni verilmedi.");
  }
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 1,
  });
  if (picked.canceled) {
    throw new Error("Seçim iptal edildi.");
  }
  const asset = picked.assets[0];
  if (!asset) throw new Error("Görsel seçilemedi.");
  if (asset.mimeType && !isAllowedSalonImageType(asset.mimeType)) {
    throw new Error("Yalnızca JPG, PNG veya WebP seçin.");
  }
  if (asset.fileSize) {
    const tooBig = salonImageTooLarge(asset.fileSize, false);
    if (tooBig) throw new Error(tooBig);
  }

  const maxEdge = kind === "logo" ? SALON_LOGO_MAX_EDGE : SALON_COVER_MAX_EDGE;
  const width = asset.width ?? maxEdge;
  const height = asset.height ?? maxEdge;
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const manipulated = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width: targetWidth } }], {
    compress: 0.82,
    format: ImageManipulator.SaveFormat.WEBP,
  });
  const body = await fetch(manipulated.uri).then((response) => response.arrayBuffer());
  const stillBig = salonImageTooLarge(body.byteLength, true);
  if (stillBig) throw new Error(stillBig);

  const path = salonMediaObjectPath(salonId, kind, "webp");
  const supabase = getSupabase();
  const { error: uploadError } = await supabase.storage.from(SALON_MEDIA_BUCKET).upload(path, body, {
    upsert: true,
    contentType: "image/webp",
    cacheControl: "3600",
  });
  if (uploadError) throw new Error(uploadError.message);
  if (previousPath && previousPath !== path && !previousPath.startsWith("/") && !previousPath.startsWith("http")) {
    await supabase.storage.from(SALON_MEDIA_BUCKET).remove([previousPath]);
  }
  const column = kind === "logo" ? "logo_path" : "cover_path";
  const { error: updateError } = await supabase.from("salons").update({ [column]: path }).eq("id", salonId);
  if (updateError) throw new Error(updateError.message);
  return path;
}

export async function pickAvatarPhoto(source: "gallery" | "camera"): Promise<ImagePicker.ImagePickerAsset> {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error("Kamera izni verilmedi.");
  } else {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error("Fotoğraf izni verilmedi.");
  }
  const picked =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 1,
          allowsEditing: true,
          aspect: [1, 1],
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 1,
          allowsEditing: true,
          aspect: [1, 1],
        });
  if (picked.canceled) throw new Error("Seçim iptal edildi.");
  const asset = picked.assets[0];
  if (!asset) throw new Error("Görsel seçilemedi.");
  if (asset.mimeType && !isAllowedSalonImageType(asset.mimeType)) {
    throw new Error("Yalnızca JPG, PNG veya WebP seçin.");
  }
  return asset;
}

export function askAvatarPhotoSource(): Promise<"gallery" | "camera" | null> {
  return new Promise((resolve) => {
    Alert.alert("Fotoğraf seç", undefined, [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(null) },
      { text: "Galeri", onPress: () => resolve("gallery") },
      { text: "Kamera", onPress: () => resolve("camera") },
    ]);
  });
}

export async function uploadCustomerAvatar(
  userId: string,
  asset: ImagePicker.ImagePickerAsset,
  previousPath: string | null,
): Promise<string> {
  const width = asset.width ?? CUSTOMER_AVATAR_MAX_EDGE;
  const height = asset.height ?? CUSTOMER_AVATAR_MAX_EDGE;
  const size = Math.max(1, Math.min(width, height));
  const originX = Math.max(0, Math.round((width - size) / 2));
  const originY = Math.max(0, Math.round((height - size) / 2));
  const manipulated = await ImageManipulator.manipulateAsync(
    asset.uri,
    [
      { crop: { originX, originY, width: size, height: size } },
      { resize: { width: CUSTOMER_AVATAR_MAX_EDGE } },
    ],
    { compress: 0.82, format: ImageManipulator.SaveFormat.WEBP },
  );
  const body = await fetch(manipulated.uri).then((response) => response.arrayBuffer());
  const stillBig = customerAvatarTooLarge(body.byteLength);
  if (stillBig) throw new Error(stillBig);
  const path = customerAvatarObjectPath(userId, newObjectId(), "webp");
  const supabase = getSupabase();
  const { error: uploadError } = await supabase.storage.from(SALON_MEDIA_BUCKET).upload(path, body, {
    upsert: false,
    contentType: "image/webp",
    cacheControl: "3600",
  });
  if (uploadError) throw new Error(uploadError.message);
  const { error: profileError } = await supabase.from("user_profiles").upsert({
    user_id: userId,
    avatar_url: path,
  });
  if (profileError) {
    await supabase.storage.from(SALON_MEDIA_BUCKET).remove([path]);
    throw new Error(profileError.message);
  }
  if (previousPath && previousPath !== path && !previousPath.startsWith("/") && !previousPath.startsWith("http")) {
    await supabase.storage.from(SALON_MEDIA_BUCKET).remove([previousPath]);
  }
  return path;
}

export async function removeCustomerAvatar(userId: string, previousPath: string | null): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("user_profiles").upsert({ user_id: userId, avatar_url: null });
  if (error) throw new Error(error.message);
  if (previousPath && !previousPath.startsWith("/") && !previousPath.startsWith("http")) {
    await supabase.storage.from(SALON_MEDIA_BUCKET).remove([previousPath]);
  }
}

export async function pickShowcasePhoto(source: "gallery" | "camera"): Promise<ImagePicker.ImagePickerAsset> {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error("Kamera izni verilmedi.");
  } else {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error("Fotoğraf izni verilmedi.");
  }
  const picked =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
  if (picked.canceled) throw new Error("Seçim iptal edildi.");
  const asset = picked.assets[0];
  if (!asset) throw new Error("Görsel seçilemedi.");
  if (asset.mimeType && !isAllowedSalonImageType(asset.mimeType)) {
    throw new Error("Yalnızca JPG, PNG veya WebP seçin.");
  }
  if (asset.fileSize) {
    const tooBig = showcaseImageTooLarge(asset.fileSize);
    if (tooBig) throw new Error(tooBig);
  }
  return asset;
}

export function askShowcasePhotoSource(): Promise<"gallery" | "camera" | null> {
  return new Promise((resolve) => {
    Alert.alert("Fotoğraf", "Galeriden seçin veya çekin.", [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(null) },
      { text: "Galeri", onPress: () => resolve("gallery") },
      { text: "Kamera", onPress: () => resolve("camera") },
    ]);
  });
}

export async function uploadShowcasePhoto(
  salonId: string,
  kind: ShowcaseMediaKind,
  asset: ImagePicker.ImagePickerAsset,
): Promise<string> {
  const maxEdge = kind === "posts" ? SALON_POST_MAX_EDGE : SALON_STORY_MAX_EDGE;
  const width = asset.width ?? maxEdge;
  const height = asset.height ?? maxEdge;
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const manipulated = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width: targetWidth } }], {
    compress: 0.82,
    format: ImageManipulator.SaveFormat.WEBP,
  });
  const body = await fetch(manipulated.uri).then((response) => response.arrayBuffer());
  const stillBig = showcaseImageTooLarge(body.byteLength);
  if (stillBig) throw new Error(stillBig);
  const objectId = newObjectId();
  const path = salonShowcaseObjectPath(salonId, kind, objectId, "webp");
  const { error } = await getSupabase().storage.from(SALON_MEDIA_BUCKET).upload(path, body, {
    upsert: false,
    contentType: "image/webp",
    cacheControl: "3600",
  });
  if (error) throw new Error(error.message);
  return path;
}

export async function uploadCustomerShowcasePhoto(
  userId: string,
  kind: ShowcaseMediaKind,
  asset: ImagePicker.ImagePickerAsset,
): Promise<string> {
  const maxEdge = kind === "posts" ? SALON_POST_MAX_EDGE : SALON_STORY_MAX_EDGE;
  const width = asset.width ?? maxEdge;
  const height = asset.height ?? maxEdge;
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const manipulated = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width: targetWidth } }], {
    compress: 0.82,
    format: ImageManipulator.SaveFormat.WEBP,
  });
  const body = await fetch(manipulated.uri).then((response) => response.arrayBuffer());
  const stillBig = showcaseImageTooLarge(body.byteLength);
  if (stillBig) throw new Error(stillBig);
  const objectId = newObjectId();
  const path = customerShowcaseObjectPath(userId, kind, objectId, "webp");
  const { error } = await getSupabase().storage.from(SALON_MEDIA_BUCKET).upload(path, body, {
    upsert: false,
    contentType: "image/webp",
    cacheControl: "3600",
  });
  if (error) throw new Error(error.message);
  return path;
}

function newObjectId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.map((value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function removeShowcasePhoto(path: string | null | undefined): Promise<void> {
  if (!path || path.startsWith("/") || path.startsWith("http")) return;
  await getSupabase().storage.from(SALON_MEDIA_BUCKET).remove([path]);
}

export async function removeShowcaseMedia(paths: Array<string | null | undefined>): Promise<void> {
  const clean = paths.filter((path): path is string => Boolean(path) && !path!.startsWith("/") && !path!.startsWith("http"));
  if (clean.length === 0) return;
  await getSupabase().storage.from(SALON_MEDIA_BUCKET).remove(clean);
}

export function askShowcaseVideoSource(): Promise<"gallery" | "camera" | null> {
  return new Promise((resolve) => {
    Alert.alert("Kısa video", "Galeriden seçin veya çekin. En fazla 60 saniye.", [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(null) },
      { text: "Galeri", onPress: () => resolve("gallery") },
      { text: "Kamera", onPress: () => resolve("camera") },
    ]);
  });
}

export async function pickShowcaseVideo(source: "gallery" | "camera"): Promise<ImagePicker.ImagePickerAsset> {
  if (source === "camera") {
    const camera = await ImagePicker.requestCameraPermissionsAsync();
    if (!camera.granted) throw new Error("Kamera izni verilmedi.");
    const requestMic = (ImagePicker as { requestMicrophonePermissionsAsync?: () => Promise<{ granted: boolean }> })
      .requestMicrophonePermissionsAsync;
    if (requestMic) {
      const microphone = await requestMic();
      if (!microphone.granted) throw new Error("Kısa video için mikrofon izni verilmedi.");
    }
  } else {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error("Video seçmek için galeri izni verilmedi.");
  }
  const picked =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ["videos"],
          videoMaxDuration: SALON_REEL_MAX_SECONDS,
          quality: 1,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["videos"],
          videoMaxDuration: SALON_REEL_MAX_SECONDS,
          quality: 1,
        });
  if (picked.canceled) throw new Error("Seçim iptal edildi.");
  const asset = picked.assets[0];
  if (!asset) throw new Error("Video seçilemedi.");
  if (asset.mimeType && !isAllowedSalonVideoType(asset.mimeType) && !looksLikeSalonVideo(asset)) {
    throw new Error("Yalnızca MP4 veya MOV video seçin.");
  }
  if (!asset.mimeType && !looksLikeSalonVideo(asset)) {
    throw new Error("Yalnızca MP4 veya MOV video seçin.");
  }
  const durationSeconds = reelDurationFromMillis(asset.duration ?? null);
  const durationError = reelDurationInvalid(durationSeconds);
  if (durationError) throw new Error(durationError);
  if (asset.fileSize) {
    const tooBig = reelVideoTooLarge(asset.fileSize);
    if (tooBig) throw new Error(tooBig);
  }
  return asset;
}

function looksLikeSalonVideo(asset: ImagePicker.ImagePickerAsset): boolean {
  const uri = asset.uri.toLowerCase();
  const name = (asset.fileName ?? "").toLowerCase();
  return uri.endsWith(".mp4") || uri.endsWith(".mov") || name.endsWith(".mp4") || name.endsWith(".mov");
}

export async function createReelThumbnail(videoUri: string): Promise<string | null> {
  try {
    const thumbnails = await import("expo-video-thumbnails");
    const result = await thumbnails.getThumbnailAsync(videoUri, { time: 400, quality: 0.72 });
    return result.uri;
  } catch {
    return null;
  }
}

export type ReelUploadResult = {
  mediaPath: string;
  thumbnailPath: string | null;
  durationSeconds: number;
};

export async function uploadShowcaseReel(
  salonId: string,
  asset: ImagePicker.ImagePickerAsset,
  onProgress?: (ratio: number, label: string) => void,
): Promise<ReelUploadResult> {
  return uploadReelToPaths(asset, onProgress, (objectId, extension) => ({
    mediaPath: salonReelObjectPath(salonId, objectId, extension),
    thumbnailPath: salonReelThumbnailPath(salonId, objectId, "jpg"),
  }));
}

export async function uploadCustomerShowcaseReel(
  userId: string,
  asset: ImagePicker.ImagePickerAsset,
  onProgress?: (ratio: number, label: string) => void,
): Promise<ReelUploadResult> {
  return uploadReelToPaths(asset, onProgress, (objectId, extension) => ({
    mediaPath: customerReelObjectPath(userId, objectId, extension),
    thumbnailPath: customerReelThumbnailPath(userId, objectId, "jpg"),
  }));
}

export async function uploadShowcaseStoryVideo(
  owner: { salonId: string } | { userId: string },
  asset: ImagePicker.ImagePickerAsset,
  onProgress?: (ratio: number, label: string) => void,
): Promise<ReelUploadResult> {
  return uploadReelToPaths(asset, onProgress, (objectId, extension) => {
    if ("userId" in owner) {
      return {
        mediaPath: customerStoryVideoPath(owner.userId, objectId, extension),
        thumbnailPath: customerStoryThumbnailPath(owner.userId, objectId, "jpg"),
      };
    }
    return {
      mediaPath: salonStoryVideoPath(owner.salonId, objectId, extension),
      thumbnailPath: salonStoryThumbnailPath(owner.salonId, objectId, "jpg"),
    };
  });
}

async function uploadReelToPaths(
  asset: ImagePicker.ImagePickerAsset,
  onProgress: ((ratio: number, label: string) => void) | undefined,
  pathsFor: (objectId: string, extension: "mp4" | "mov") => { mediaPath: string; thumbnailPath: string },
): Promise<ReelUploadResult> {
  const durationSeconds = reelDurationFromMillis(asset.duration ?? null);
  const durationError = reelDurationInvalid(durationSeconds);
  if (durationError || durationSeconds == null) throw new Error(durationError ?? "Video süresi okunamadı.");

  onProgress?.(0.04, "Video hazırlanıyor");
  const videoBody = await readUriBytes(asset.uri);
  const tooBig = reelVideoTooLarge(videoBody.byteLength);
  if (tooBig) throw new Error(tooBig);

  const objectId = newObjectId();
  const extension = salonVideoExtension(asset.mimeType, asset.fileName ?? asset.uri);
  const paths = pathsFor(objectId, extension);
  const mediaPath = paths.mediaPath;
  const contentType = extension === "mov" ? "video/quicktime" : "video/mp4";

  onProgress?.(0.08, "Video yükleniyor");
  await uploadStorageObject(mediaPath, videoBody, contentType, (ratio) => {
    onProgress?.(0.08 + ratio * 0.72, "Video yükleniyor");
  });

  let thumbnailPath: string | null = null;
  onProgress?.(0.84, "Kapak hazırlanıyor");
  const thumbUri = await createReelThumbnail(asset.uri);
  if (thumbUri) {
    try {
      const manipulated = await ImageManipulator.manipulateAsync(thumbUri, [{ resize: { width: 1080 } }], {
        compress: 0.78,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      const thumbBody = await readUriBytes(manipulated.uri);
      thumbnailPath = paths.thumbnailPath;
      onProgress?.(0.9, "Kapak yükleniyor");
      await uploadStorageObject(thumbnailPath, thumbBody, "image/jpeg", (ratio) => {
        onProgress?.(0.9 + ratio * 0.08, "Kapak yükleniyor");
      });
    } catch {
      thumbnailPath = null;
    }
  }

  onProgress?.(1, "Yayınlanıyor");
  return { mediaPath, thumbnailPath, durationSeconds };
}

async function readUriBytes(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  if (!response.ok) throw new Error("Dosya okunamadı.");
  return response.arrayBuffer();
}

async function uploadStorageObject(
  path: string,
  body: ArrayBuffer,
  contentType: string,
  onProgress?: (ratio: number) => void,
): Promise<void> {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) throw new Error("Supabase ayarları eksik. apps/mobile/.env dosyasını doldurun.");
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Giriş yapın.");

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/${SALON_MEDIA_BUCKET}/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", anonKey);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "3600");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve();
        return;
      }
      reject(new Error(storageUploadMessage(xhr.responseText, xhr.status)));
    };
    xhr.onerror = () => reject(new Error("Video yüklenemedi. Bağlantıyı kontrol edin."));
    xhr.send(body);
  });
}

function storageUploadMessage(raw: string, status: number): string {
  try {
    const parsed = JSON.parse(raw) as { message?: string; error?: string };
    const message = parsed.message || parsed.error;
    if (message) return message;
  } catch {
    // yanıt JSON değilse genel ileti kullanılır
  }
  if (status === 413) return "Video 35 MB'dan küçük olmalı.";
  return "Video yüklenemedi.";
}
