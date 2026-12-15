import { encode } from "uqr";
import { normalizeTurkishMobile } from "./validation";

/** 0/O ve 1/I yok. 32 karakter, 6 hane. */
export const REFERRAL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const REFERRAL_CODE_LENGTH = 6;

/** Müşteri hesabının Supabase e-postası. Ekranda gösterilmez; SMS sağlayıcısı kapalı. */
export const CUSTOMER_EMAIL_DOMAIN = "musteri.berberimrandevu.app";

const CODE_RE = new RegExp(`^[${REFERRAL_ALPHABET}]{${REFERRAL_CODE_LENGTH}}$`);

export function normalizeReferralCode(input: string): string | null {
  const code = input.trim().replace(/\s+/g, "").toUpperCase();
  if (!CODE_RE.test(code)) return null;
  return code;
}

export function customerAuthEmail(phone: string): string | null {
  const normalized = normalizeTurkishMobile(phone);
  if (!normalized) return null;
  return `${normalized}@${CUSTOMER_EMAIL_DOMAIN}`;
}

export function referralJoinPath(code: string): string {
  return `/k/${code}`;
}

export function referralAppUrl(code: string): string {
  return `berberimrandevu://k/${code}`;
}

/** QR modülleri. true koyu kare demektir. */
export function qrMatrix(text: string): boolean[][] {
  const { data } = encode(text.trim());
  return data.map((row) => [...row]);
}
