import { describe, expect, it } from "vitest";
import { shouldOfferAddToHome } from "./install";

describe("shouldOfferAddToHome", () => {
  it("iPhone ve Android tarayıcısında gösterir", () => {
    expect(
      shouldOfferAddToHome({
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
        standalone: false,
      }),
    ).toBe(true);
    expect(
      shouldOfferAddToHome({
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7)",
        standalone: false,
      }),
    ).toBe(true);
  });

  it("masaüstü tarayıcıda gizler", () => {
    expect(
      shouldOfferAddToHome({
        userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0",
        standalone: false,
        maxTouchPoints: 0,
      }),
    ).toBe(false);
    expect(
      shouldOfferAddToHome({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        standalone: false,
        maxTouchPoints: 0,
      }),
    ).toBe(false);
  });

  it("ana ekrana eklenmiş sayfada gizler", () => {
    expect(
      shouldOfferAddToHome({
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
        standalone: true,
      }),
    ).toBe(false);
  });

  it("dokunmatik iPadOS'u mobil sayar", () => {
    expect(
      shouldOfferAddToHome({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        standalone: false,
        maxTouchPoints: 5,
      }),
    ).toBe(true);
  });
});
