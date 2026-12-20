import {
  SALON_COVER_MAX_EDGE,
  SALON_LOGO_MAX_EDGE,
  SALON_MEDIA_BUCKET,
  SALON_POST_MAX_EDGE,
  SALON_STORY_MAX_EDGE,
  isAllowedSalonImageType,
  salonImageTooLarge,
  salonMediaObjectPath,
  salonShowcaseObjectPath,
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
