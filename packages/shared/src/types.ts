import type { AppointmentStatus } from "./constants";

export type Salon = {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  phone: string | null;
  /** Sokak ve kapı numarası. */
  address: string | null;
  district: string | null;
  city: string | null;
  description: string | null;
  maps_url: string | null;
  instagram: string | null;
  /** Müşteriye görünen kısa çalışma saati özeti. Personel takviminden bağımsızdır. */
  hours_summary: string | null;
  max_active_bookings: number;
  max_daily_bookings: number;
  cancellation_cutoff_hours: number;
  /** storage salon-media içindeki nesne yolu, ya da önizlemede yerel bir yol. */
  logo_path: string | null;
  cover_path: string | null;
  timezone: string;
  /** Deneme bu anda biter. Eski kayıtlarda boş olabilir. */
  trial_ends_at?: string | null;
  paid_until?: string | null;
  suspended?: boolean | null;
  /** Havale açıklamasına yazılan kısa kod. */
  payment_code?: string | null;
  /** Müşterinin uygulamada salonu bulduğu 6 haneli kod. */
  referral_code?: string | null;
  /** Takipçi sayısı. salon_follows tetikleyicisi günceller. */
  followers_count?: number;
  created_at: string;
  updated_at: string;
};

export type Service = {
  id: string;
  salon_id: string;
  name: string;
  duration_minutes: number;
  price_kurus: number;
  description: string | null;
  active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type Staff = {
  id: string;
  salon_id: string;
  name: string;
  title: string | null;
  active: boolean;
  user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type WorkingHour = {
  id: string;
  staff_id: string;
  day_of_week: number;
  start_minute: number;
  end_minute: number;
};

export type DayOff = {
  id: string;
  staff_id: string;
  off_date: string;
  reason: string | null;
};

/** Belirli bir gündeki kısmi kapalı aralık. Dakikalar salon yerel saatindedir. */
export type StaffBlockedHour = {
  id: string;
  staff_id: string;
  block_date: string;
  start_minute: number;
  end_minute: number;
  reason: string | null;
};

export type Appointment = {
  id: string;
  salon_id: string;
  staff_id: string;
  service_id: string;
  customer_name: string;
  customer_phone: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

/** Slot hesabının kullandığı çalışma aralığı. Gün içi dakika, salon saat diliminde. */
export type WorkingInterval = {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
};

/** İptal edilmemiş randevuların kapattığı aralık. */
export type BusyRange = {
  startsAt: Date;
  endsAt: Date;
};

/** Seçilen günde denk gelen kısmi kapalı aralık. Gün içi dakika, [başlangıç, bitiş). */
export type BlockedInterval = {
  startMinute: number;
  endMinute: number;
};

export type TimeSlot = {
  startsAt: Date;
  endsAt: Date;
};

export type BookAppointmentInput = {
  salonSlug: string;
  staffId: string;
  serviceId: string;
  startsAt: Date;
  customerName: string;
  customerPhone: string;
};

export type BookAppointmentResult = {
  id: string;
  starts_at: string;
  ends_at: string;
  customer_name: string;
  service_name: string;
  staff_name: string;
  salon_name: string;
  manage_token: string;
};
