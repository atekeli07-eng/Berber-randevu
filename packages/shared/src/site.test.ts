import { describe, expect, it } from "vitest";
import { DEFAULT_WEB_BASE_URL, passwordResetRedirectTo, webBaseUrl } from "./site";

describe("web adresi", () => {
  it("yapılandırılan adresi kullanır", () => {
    expect(webBaseUrl("https://ornek.com/")).toBe("https://ornek.com");
    expect(passwordResetRedirectTo("https://ornek.com")).toBe("https://ornek.com/sifre-sifirla");
  });

  it("boşsa yayın adresine döner", () => {
    expect(webBaseUrl("")).toBe(DEFAULT_WEB_BASE_URL);
    expect(passwordResetRedirectTo(undefined)).toBe(`${DEFAULT_WEB_BASE_URL}/sifre-sifirla`);
  });
});
