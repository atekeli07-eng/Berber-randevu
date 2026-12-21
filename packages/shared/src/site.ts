/** Yayındaki web adresi. Ortam değişkeni yoksa şifre sıfırlama buna döner. */
export const DEFAULT_WEB_BASE_URL = "https://berber-randevu-kohl.vercel.app";

export function webBaseUrl(configured?: string | null): string {
  const value = configured?.trim().replace(/\/$/, "");
  return value || DEFAULT_WEB_BASE_URL;
}

export function passwordResetRedirectTo(configured?: string | null): string {
  return `${webBaseUrl(configured)}/sifre-sifirla`;
}
