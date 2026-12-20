import { describe, expect, it } from "vitest";
import {
  formatReelDuration,
  formatRelativeTimeTr,
  isAllowedSalonVideoType,
  isContentReportReason,
  isShowcaseVideoPath,
  matchesShowcaseMediaFilter,
  matchesShowcaseQuery,
  formatCommentCountTr,
  formatLikeCountTr,
  parsePostComment,
  parseShowcaseCaption,
  reelDurationFromMillis,
  reelDurationInvalid,
  reelVideoTooLarge,
  resolveShowcaseMedia,
  salonPlaceLine,
  customerAvatarObjectPath,
  customerAvatarTooLarge,
  customerReelObjectPath,
  customerShareDisplayName,
  customerShowcaseObjectPath,
  formatFollowerCountTr,
  salonReelObjectPath,
  salonReelThumbnailPath,
  salonShowcaseObjectPath,
  salonVideoExtension,
  showcaseAuthorRole,
} from "./showcase";

describe("vitrin", () => {
  it("gönderi yolunu salon klasörüne yazar", () => {
    expect(salonShowcaseObjectPath("11111111-1111-1111-1111-111111111111", "posts", "22222222-2222-2222-2222-222222222222")).toBe(
      "11111111-1111-1111-1111-111111111111/posts/22222222-2222-2222-2222-222222222222.webp",
    );
  });

  it("açıklamayı kısaltır ve boşu null yapar", () => {
    expect(parseShowcaseCaption("  Kısa saç  ", 500)).toEqual({ ok: true, value: "Kısa saç" });
    expect(parseShowcaseCaption("   ", 160)).toEqual({ ok: true, value: null });
    expect(parseShowcaseCaption("a".repeat(12), 8).ok).toBe(false);
  });

  it("bildirim nedenlerini tanır", () => {
    expect(isContentReportReason("Uygunsuz içerik")).toBe(true);
    expect(isContentReportReason("reklam")).toBe(false);
  });

  it("göreli zamanı Türkçe kısaltır", () => {
    const now = new Date("2026-12-20T12:00:00.000Z");
    expect(formatRelativeTimeTr("2026-12-20T11:59:30.000Z", now)).toBe("Az önce");
    expect(formatRelativeTimeTr("2026-12-20T11:40:00.000Z", now)).toBe("20 dk");
    expect(formatRelativeTimeTr("2026-12-20T09:00:00.000Z", now)).toBe("3 sa");
    expect(formatRelativeTimeTr("2026-12-18T12:00:00.000Z", now)).toBe("2 g");
  });

  it("şehir satırını ve aramayı Türkçe eşler", () => {
    expect(salonPlaceLine({ district: "Kadıköy", city: "İstanbul" })).toBe("Kadıköy, İstanbul");
    expect(matchesShowcaseQuery("kadıköy", ["Kesim", "Kadıköy", null])).toBe(true);
    expect(matchesShowcaseQuery("sakal", ["Saç kesimi"])).toBe(false);
  });

  it("depolama yolunu genel adrese çevirir", () => {
    expect(resolveShowcaseMedia("https://ornek.supabase.co", "abc/posts/def.webp")).toBe(
      "https://ornek.supabase.co/storage/v1/object/public/salon-media/abc/posts/def.webp",
    );
  });

  it("reel yolunu salon klasörüne yazar", () => {
    expect(salonReelObjectPath("11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222", "mp4")).toBe(
      "11111111-1111-1111-1111-111111111111/reels/22222222-2222-2222-2222-222222222222.mp4",
    );
    expect(salonReelThumbnailPath("11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222")).toBe(
      "11111111-1111-1111-1111-111111111111/reels/22222222-2222-2222-2222-222222222222.jpg",
    );
  });

  it("video türünü, süreyi ve boyutu denetler", () => {
    expect(isAllowedSalonVideoType("video/mp4")).toBe(true);
    expect(isAllowedSalonVideoType("video/quicktime")).toBe(true);
    expect(isAllowedSalonVideoType("video/webm")).toBe(false);
    expect(salonVideoExtension("video/quicktime")).toBe("mov");
    expect(reelDurationFromMillis(15400)).toBe(15);
    expect(reelDurationInvalid(60)).toBeNull();
    expect(reelDurationInvalid(61)).toBe("Kısa video en fazla 60 saniye olabilir.");
    expect(reelVideoTooLarge(36_700_160)).toBeNull();
    expect(reelVideoTooLarge(36_700_161)).toBe("Video 35 MB'dan küçük olmalı.");
    expect(formatReelDuration(9)).toBe("0:09");
    expect(formatReelDuration(60)).toBe("1:00");
  });

  it("keşfet süzgecini medya türüne göre uygular", () => {
    expect(matchesShowcaseMediaFilter("video", "reels")).toBe(true);
    expect(matchesShowcaseMediaFilter("image", "reels")).toBe(false);
    expect(matchesShowcaseMediaFilter("image", "photos")).toBe(true);
    expect(matchesShowcaseMediaFilter("video", "all")).toBe(true);
    expect(isShowcaseVideoPath("salon/reels/clip.mp4")).toBe(true);
    expect(isShowcaseVideoPath("salon/posts/clip.webp")).toBe(false);
  });

  it("avatar yolunu kullanıcı klasörüne yazar", () => {
    expect(customerAvatarObjectPath("11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222")).toBe(
      "avatars/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.webp",
    );
    expect(customerAvatarTooLarge(2 * 1024 * 1024)).toBeNull();
    expect(customerAvatarTooLarge(2 * 1024 * 1024 + 1)).toBe("Profil fotoğrafı 2 MB'dan küçük olmalı.");
    expect(formatFollowerCountTr(12)).toBe("12 takipçi");
  });

  it("müşteri medya yolunu kullanıcı klasörüne yazar", () => {
    expect(customerShowcaseObjectPath("11111111-1111-1111-1111-111111111111", "posts", "22222222-2222-2222-2222-222222222222")).toBe(
      "customer/11111111-1111-1111-1111-111111111111/posts/22222222-2222-2222-2222-222222222222.webp",
    );
    expect(customerReelObjectPath("11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222", "mov")).toBe(
      "customer/11111111-1111-1111-1111-111111111111/reels/22222222-2222-2222-2222-222222222222.mov",
    );
  });

  it("paylaşım adında e-posta ve telefonu gizler", () => {
    expect(customerShareDisplayName("Ayşe Yılmaz")).toBe("Ayşe Yılmaz");
    expect(customerShareDisplayName("  ")).toBe("Müşteri");
    expect(customerShareDisplayName("ayse@ornek.com")).toBe("Müşteri");
    expect(customerShareDisplayName("05321234567")).toBe("Müşteri");
    expect(showcaseAuthorRole("customer")).toBe("customer");
    expect(showcaseAuthorRole("salon")).toBe("salon");
  });

  it("yorum metnini doğrular ve sayıları Türkçe yazar", () => {
    expect(parsePostComment("  Güzel kesim  ")).toEqual({ ok: true, value: "Güzel kesim" });
    expect(parsePostComment("   ").ok).toBe(false);
    expect(parsePostComment("a".repeat(501)).ok).toBe(false);
    expect(formatLikeCountTr(12)).toBe("12 beğeni");
    expect(formatCommentCountTr(3)).toBe("3 yorum");
  });
});
