/** Müşteri, randevu başlangıcına en az `cutoffHours` saat varken iptal edebilir. */
export function canCustomerCancel(startsAt: Date, now: Date, cutoffHours: number): boolean {
  if (!Number.isFinite(cutoffHours) || cutoffHours < 0) return false;
  return startsAt.getTime() - now.getTime() >= cutoffHours * 60 * 60 * 1000;
}

export function customerCancelHint(cutoffHours: number): string {
  if (cutoffHours <= 0) return "Randevu başlayana kadar iptal edebilirsiniz.";
  return `Randevuya ${cutoffHours} saatten az kala iptal edilemez.`;
}

/** İptal, tamamlanan veya saati geçmiş randevu listeden gizlenebilir. Yaklaşan rezerve gizlenmez. */
export function canHideAppointment(status: string, startsAt: Date | string, now: Date = new Date()): boolean {
  if (status === "cancelled" || status === "done") return true;
  const start = startsAt instanceof Date ? startsAt : new Date(startsAt);
  return Number.isFinite(start.getTime()) && start.getTime() < now.getTime();
}
