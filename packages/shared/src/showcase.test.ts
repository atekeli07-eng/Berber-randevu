import { describe, expect, it } from "vitest";
import {
  formatRelativeTimeTr,
  isContentReportReason,
  matchesShowcaseQuery,
  parseShowcaseCaption,
  resolveShowcaseMedia,
  salonPlaceLine,
  salonShowcaseObjectPath,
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
});
