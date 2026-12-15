/**
 * "Ana Ekrana Ekle" yalnızca web'de, mobil tarayıcıda ve sayfa ana ekran
 * uygulaması olarak açılmamışken gösterilir.
 */
export function shouldOfferAddToHome(input: {
  userAgent: string;
  standalone: boolean;
  maxTouchPoints?: number;
}): boolean {
  if (input.standalone) return false;
  const ua = input.userAgent;
  if (/Android|iPhone|iPod|iPad/i.test(ua)) return true;
  // iPadOS 13 ve sonrası Macintosh diye görünür; dokunmatikse tablettir.
  if (/Macintosh/i.test(ua) && (input.maxTouchPoints ?? 0) > 1) return true;
  return false;
}
