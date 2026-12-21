import { describe, expect, it } from "vitest";
import {
  TURKEY_DISTRICTS,
  TURKEY_PROVINCES,
  canonicalCityName,
  findTurkeyDistrict,
  findTurkeyProvince,
  listDistrictOptions,
  listProvinceOptions,
  matchesSalonLocation,
  matchesTrQuery,
  parseOptionalLocation,
  sameTrPlace,
} from "./turkey-locations";

describe("türkiye il ilçe", () => {
  it("81 il ve ilçeleri Türkçe sıralar", () => {
    expect(TURKEY_PROVINCES).toHaveLength(81);
    expect(TURKEY_PROVINCES[0]).toBe("Adana");
    expect(TURKEY_PROVINCES).toContain("İstanbul");
    expect(TURKEY_PROVINCES).toContain("Iğdır");
    expect(TURKEY_DISTRICTS.Antalya).toContain("Muratpaşa");
    expect(TURKEY_DISTRICTS.İstanbul).toContain("Kadıköy");
    const districtCount = TURKEY_PROVINCES.reduce((sum, il) => sum + TURKEY_DISTRICTS[il].length, 0);
    expect(districtCount).toBe(973);
    expect([...TURKEY_PROVINCES]).toEqual([...TURKEY_PROVINCES].sort((a, b) => a.localeCompare(b, "tr")));
  });

  it("İ/i ve I/ı ile eşler", () => {
    expect(sameTrPlace("İstanbul", "istanbul")).toBe(true);
    expect(sameTrPlace("Iğdır", "ığdır")).toBe(true);
    expect(findTurkeyProvince("ANTALYA")).toBe("Antalya");
    expect(findTurkeyDistrict("antalya", "muratpaşa")).toBe("Muratpaşa");
    expect(canonicalCityName("istanbul")).toBe("İstanbul");
    expect(matchesTrQuery("kadikoy", "Kadıköy")).toBe(false);
    expect(matchesTrQuery("kadıköy", "Kadıköy")).toBe(true);
    expect(matchesTrQuery("Şiş", "Şişli")).toBe(true);
  });

  it("canlı salon değerlerini listeye ekler", () => {
    expect(listProvinceOptions(["Antalya", "Özelşehir"])).toContain("Özelşehir");
    expect(listDistrictOptions("Antalya", [{ city: "antalya", district: "Özel Mahalle" }])).toContain("Özel Mahalle");
    expect(listDistrictOptions("Antalya")).toContain("Muratpaşa");
  });

  it("salon konumunu il ve ilçeye göre süzer", () => {
    const salon = { city: "antalya", district: "MURATPAŞA" };
    expect(matchesSalonLocation(salon, "Antalya", null)).toBe(true);
    expect(matchesSalonLocation(salon, "Antalya", "Muratpaşa")).toBe(true);
    expect(matchesSalonLocation(salon, "İstanbul", null)).toBe(false);
    expect(matchesSalonLocation(salon, "Antalya", "Kepez")).toBe(false);
    expect(matchesSalonLocation(salon, null, null)).toBe(true);
  });

  it("isteğe bağlı konumu doğrular", () => {
    expect(parseOptionalLocation("", "")).toEqual({ ok: true, city: null, district: null });
    expect(parseOptionalLocation("istanbul", "kadıköy")).toEqual({ ok: true, city: "İstanbul", district: "Kadıköy" });
    expect(parseOptionalLocation("", "Kadıköy").ok).toBe(false);
  });
});
