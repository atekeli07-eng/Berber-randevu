import { TURKEY_DISTRICTS, TURKEY_PROVINCES, type TurkeyProvince } from "./turkey-locations-data";

export { TURKEY_DISTRICTS, TURKEY_PROVINCES, type TurkeyProvince };

export function normalizeTr(value: string | null | undefined): string {
  return (value ?? "").trim().toLocaleLowerCase("tr");
}

export function sameTrPlace(left: string | null | undefined, right: string | null | undefined): boolean {
  const a = normalizeTr(left);
  const b = normalizeTr(right);
  return Boolean(a) && a === b;
}

export function matchesTrQuery(query: string, value: string): boolean {
  const needle = normalizeTr(query);
  if (!needle) return true;
  return normalizeTr(value).includes(needle);
}

export function findTurkeyProvince(value: string | null | undefined): TurkeyProvince | null {
  const needle = normalizeTr(value);
  if (!needle) return null;
  return TURKEY_PROVINCES.find((item) => normalizeTr(item) === needle) ?? null;
}

export function findTurkeyDistrict(
  province: string | null | undefined,
  district: string | null | undefined,
): string | null {
  const il = findTurkeyProvince(province);
  const needle = normalizeTr(district);
  if (!il || !needle) return null;
  return TURKEY_DISTRICTS[il].find((item) => normalizeTr(item) === needle) ?? null;
}

export function canonicalCityName(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  return findTurkeyProvince(trimmed) ?? trimmed;
}

export function canonicalDistrictName(
  city: string | null | undefined,
  district: string | null | undefined,
): string | null {
  const trimmed = (district ?? "").trim();
  if (!trimmed) return null;
  return findTurkeyDistrict(city, trimmed) ?? trimmed;
}

function uniqueSortedTr(values: Array<string | null | undefined>, preferred: readonly string[] = []): string[] {
  const map = new Map<string, string>();
  for (const value of preferred) {
    const trimmed = value.trim();
    if (trimmed) map.set(normalizeTr(trimmed), trimmed);
  }
  for (const value of values) {
    const trimmed = (value ?? "").trim();
    if (!trimmed) continue;
    const key = normalizeTr(trimmed);
    if (!map.has(key)) map.set(key, trimmed);
  }
  return [...map.values()].sort((a, b) => a.localeCompare(b, "tr"));
}

export function listProvinceOptions(liveCities: Array<string | null | undefined> = []): string[] {
  return uniqueSortedTr(liveCities, TURKEY_PROVINCES);
}

export function listDistrictOptions(
  province: string | null | undefined,
  live: Array<{ city?: string | null; district?: string | null }> = [],
): string[] {
  const il = findTurkeyProvince(province) ?? (province ?? "").trim();
  if (!il) return [];
  const known = findTurkeyProvince(il);
  const catalog = known ? TURKEY_DISTRICTS[known] : [];
  const extras = live
    .filter((row) => sameTrPlace(row.city, il) || sameTrPlace(canonicalCityName(row.city), il))
    .map((row) => row.district);
  return uniqueSortedTr(extras, catalog);
}

export function matchesSalonLocation(
  salon: { city?: string | null; district?: string | null },
  city: string | null | undefined,
  district: string | null | undefined,
): boolean {
  if ((city ?? "").trim()) {
    const selected = canonicalCityName(city);
    const salonCity = canonicalCityName(salon.city);
    if (!sameTrPlace(salonCity, selected)) return false;
  }
  if ((district ?? "").trim() && !sameTrPlace(salon.district, district) && !sameTrPlace(canonicalDistrictName(city, salon.district), district)) {
    return false;
  }
  return true;
}

export function parseOptionalLocation(
  city: string,
  district: string,
): { ok: true; city: string | null; district: string | null } | { ok: false; error: string } {
  const cityValue = canonicalCityName(city);
  const districtValue = canonicalDistrictName(cityValue, district);
  if (districtValue && !cityValue) {
    return { ok: false, error: "İlçe için önce il seçin." };
  }
  if (cityValue && (cityValue.length < 2 || cityValue.length > 80)) {
    return { ok: false, error: "İl 2 ile 80 karakter arasında olmalı." };
  }
  if (districtValue && (districtValue.length < 2 || districtValue.length > 80)) {
    return { ok: false, error: "İlçe 2 ile 80 karakter arasında olmalı." };
  }
  return { ok: true, city: cityValue, district: districtValue };
}
