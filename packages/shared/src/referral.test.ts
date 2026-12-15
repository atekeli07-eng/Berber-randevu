import { describe, expect, it } from "vitest";
import { customerAuthEmail, normalizeReferralCode, qrMatrix, referralAppUrl, referralJoinPath } from "./referral";

describe("normalizeReferralCode", () => {
  it("altı haneli kodu büyütür", () => {
    expect(normalizeReferralCode("k7np3q")).toBe("K7NP3Q");
    expect(normalizeReferralCode(" K7NP3Q ")).toBe("K7NP3Q");
  });

  it("0, O, 1 ve I ile kısa kodu reddeder", () => {
    expect(normalizeReferralCode("K7NP30")).toBeNull();
    expect(normalizeReferralCode("K7NP3O")).toBeNull();
    expect(normalizeReferralCode("K7NP31")).toBeNull();
    expect(normalizeReferralCode("K7NPI3")).toBeNull();
    expect(normalizeReferralCode("ABC")).toBeNull();
    expect(normalizeReferralCode("")).toBeNull();
  });
});

describe("customerAuthEmail", () => {
  it("telefonu iç e-postaya çevirir", () => {
    expect(customerAuthEmail("0532 111 22 33")).toBe("05321112233@musteri.berberimrandevu.app");
  });

  it("geçersiz telefonda boş döner", () => {
    expect(customerAuthEmail("0212")).toBeNull();
  });
});

describe("referral links", () => {
  it("web ve uygulama adresini üretir", () => {
    expect(referralJoinPath("K7NP3Q")).toBe("/k/K7NP3Q");
    expect(referralAppUrl("K7NP3Q")).toBe("berberimrandevu://k/K7NP3Q");
  });

  it("kare bir QR matrisi üretir", () => {
    const matrix = qrMatrix("https://berberimrandevu.app/k/K7NP3Q");
    expect(matrix.length).toBeGreaterThan(10);
    expect(matrix.every((row) => row.length === matrix.length)).toBe(true);
  });
});
