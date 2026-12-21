import {
  addCalendarDays,
  calendarDateInZone,
  customerAuthEmail,
  normalizePersonName,
  normalizeReferralCode,
  normalizeTurkishMobile,
  parseOptionalLocation,
  translateError,
  type BookAppointmentResult,
  type DayOff,
  type Salon,
  type Service,
  type Staff,
  type WorkingHour,
} from "@berber/shared";
import { notifyAppointmentPush } from "./appointment-push";
import { getSupabase } from "./supabase";

export type ReferralSalon = {
  name: string;
  slug: string;
  logo_path: string | null;
  updated_at: string | null;
  description: string | null;
  referral_code: string;
};

export type CustomerProfile = {
  id: string;
  name: string;
  phone: string;
  avatar_url?: string | null;
  city?: string | null;
  district?: string | null;
};

export type CustomerAppointment = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  serviceName: string;
  staffName: string;
  salonName: string;
  salonAddress: string;
  timezone: string;
  cutoffHours: number;
  serviceId: string | null;
  staffId: string | null;
  salonSlug: string;
};

const LAST_SALON = "berberimrandevu-musteri-salon";

export async function lookupReferral(code: string): Promise<ReferralSalon | null> {
  const clean = normalizeReferralCode(code);
  if (!clean) return null;
  const { data, error } = await getSupabase().rpc("lookup_referral_code", { p_code: clean });
  if (error) throw new Error(translateError(error));
  if (!data) return null;
  return data as ReferralSalon;
}

export async function registerCustomer(input: {
  name: string;
  phone: string;
  password: string;
  code: string;
  city?: string;
  district?: string;
}): Promise<void> {
  const name = normalizePersonName(input.name);
  const phone = normalizeTurkishMobile(input.phone);
  const code = normalizeReferralCode(input.code);
  const email = phone ? customerAuthEmail(phone) : null;
  const location = parseOptionalLocation(input.city ?? "", input.district ?? "");
  if (!name) throw new Error("Ad soyad en az 2 harf olmalı.");
  if (!phone || !email) throw new Error("Cep telefonunu 05xx xxx xx xx biçiminde girin.");
  if (!code) throw new Error("Davet kodu 6 karakter olmalı. 0, O, 1 ve I kullanılmaz.");
  if (input.password.length < 8 || input.password.length > 72) {
    throw new Error("Şifre 8 ile 72 karakter arasında olmalı.");
  }
  if (!location.ok) throw new Error(location.error);
  const supabase = getSupabase();
  const { error } = await supabase.rpc("register_customer", {
    p_name: name,
    p_phone: phone,
    p_password: input.password,
    p_code: code,
    p_city: location.city,
    p_district: location.district,
  });
  if (error) throw new Error(translateError(error));
  const { error: signError } = await supabase.auth.signInWithPassword({ email, password: input.password });
  if (signError) throw new Error(translateError(signError));
}

export async function signInCustomer(phone: string, password: string): Promise<void> {
  const email = customerAuthEmail(phone);
  if (!email) throw new Error("Cep telefonunu 05xx xxx xx xx biçiminde girin.");
  if (password.length < 8) throw new Error("Şifre en az 8 karakter olmalı.");
  const { error } = await getSupabase().auth.signInWithPassword({ email, password });
  if (error) throw new Error(translateError(error));
}

export async function loadCustomer(): Promise<CustomerProfile | null> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const [{ data, error }, profile] = await Promise.all([
    supabase.from("customers").select("id, name, phone").eq("id", userData.user.id).maybeSingle(),
    supabase.from("user_profiles").select("avatar_url, display_name, city, district").eq("user_id", userData.user.id).maybeSingle(),
  ]);
  const profileRow = profile.error
    ? await supabase.from("user_profiles").select("avatar_url, display_name").eq("user_id", userData.user.id).maybeSingle()
    : profile;
  if (error) throw new Error(translateError(error));
  if (!data) return null;
  const row = data as CustomerProfile;
  const publicProfile = profileRow.data as {
    avatar_url?: string | null;
    display_name?: string | null;
    city?: string | null;
    district?: string | null;
  } | null;
  return {
    ...row,
    name: publicProfile?.display_name?.trim() || row.name,
    avatar_url: publicProfile?.avatar_url ?? null,
    city: publicProfile?.city ?? null,
    district: publicProfile?.district ?? null,
  };
}

export async function updateCustomerProfile(input: {
  name: string;
  phone: string;
  city?: string;
  district?: string;
}): Promise<CustomerProfile> {
  const name = normalizePersonName(input.name);
  const phone = normalizeTurkishMobile(input.phone);
  const location = parseOptionalLocation(input.city ?? "", input.district ?? "");
  if (!name) throw new Error("Ad soyad en az 2 harf olmalı.");
  if (!phone) throw new Error("Cep telefonunu 05xx xxx xx xx biçiminde girin.");
  if (!location.ok) throw new Error(location.error);
  const supabase = getSupabase();
  const { error } = await supabase.rpc("update_customer_profile", {
    p_name: name,
    p_phone: phone,
    p_city: location.city ?? "",
    p_district: location.district ?? "",
  });
  if (error) throw new Error(translateError(error));
  const { error: authError } = await supabase.auth.updateUser({ data: { full_name: name, phone } });
  if (authError) throw new Error(translateError(authError));
  const next = await loadCustomer();
  if (!next) throw new Error("Profil okunamadı.");
  return next;
}

export async function loadLinkedSalons(): Promise<Salon[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("customer_salons").select("salon:salons(*)").order("created_at");
  if (error) throw new Error(translateError(error));
  const rows = (data ?? []) as Array<{ salon: Salon | Salon[] | null }>;
  return rows
    .map((row) => (Array.isArray(row.salon) ? row.salon[0] : row.salon))
    .filter((salon): salon is Salon => Boolean(salon));
}

export async function linkSalon(code: string): Promise<ReferralSalon> {
  const clean = normalizeReferralCode(code);
  if (!clean) throw new Error("Davet kodu 6 karakter olmalı. 0, O, 1 ve I kullanılmaz.");
  const { data, error } = await getSupabase().rpc("link_customer_salon", { p_code: clean });
  if (error) throw new Error(translateError(error));
  return data as ReferralSalon;
}

export async function loadCatalog(slug: string): Promise<{
  salon: Salon;
  services: Service[];
  staff: Staff[];
  workingHours: WorkingHour[];
  daysOff: DayOff[];
  busy: Array<{ staff_id: string; starts_at: string; ends_at: string }>;
} | null> {
  const supabase = getSupabase();
  const { data: salonRow } = await supabase.from("salons").select("*").eq("slug", slug).maybeSingle();
  if (!salonRow) return null;
  const salon = salonRow as Salon;
  const today = calendarDateInZone(new Date(), salon.timezone);
  const last = addCalendarDays(today, 60);
  const [{ data: serviceRows }, { data: staffRows }] = await Promise.all([
    supabase.from("services").select("*").eq("salon_id", salon.id).eq("active", true).order("sort_order"),
    supabase.from("staff").select("*").eq("salon_id", salon.id).eq("active", true).order("name"),
  ]);
  const services = (serviceRows ?? []) as Service[];
  const staff = (staffRows ?? []) as Staff[];
  const staffIds = staff.map((person) => person.id);
  let workingHours: WorkingHour[] = [];
  let daysOff: DayOff[] = [];
  if (staffIds.length > 0) {
    const [{ data: hourRows }, { data: offRows }] = await Promise.all([
      supabase.from("working_hours").select("*").in("staff_id", staffIds),
      supabase.from("days_off").select("*").in("staff_id", staffIds).gte("off_date", today).lte("off_date", last),
    ]);
    workingHours = (hourRows ?? []) as WorkingHour[];
    daysOff = (offRows ?? []) as DayOff[];
  }
  const { data: busyRows } = await supabase.rpc("get_salon_busy_ranges", { p_slug: slug, p_from: today, p_to: last });
  return {
    salon,
    services,
    staff,
    workingHours,
    daysOff,
    busy: (busyRows ?? []) as Array<{ staff_id: string; starts_at: string; ends_at: string }>,
  };
}

export async function bookAsCustomer(input: {
  slug: string;
  staffId: string;
  serviceId: string;
  startsAt: Date;
  customerName: string;
  customerPhone: string;
}): Promise<BookAppointmentResult> {
  const { data, error } = await getSupabase().rpc("book_appointment", {
    p_salon_slug: input.slug,
    p_staff_id: input.staffId,
    p_service_id: input.serviceId,
    p_starts_at: input.startsAt.toISOString(),
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_consent: true,
    p_ticket: null,
  });
  if (error) throw new Error(translateError(error));
  const row = data as BookAppointmentResult | null;
  if (!row?.id) throw new Error("Randevu kaydı okunamadı");
  notifyAppointmentPush(row.id, "created");
  return row;
}

export async function loadMyAppointments(): Promise<CustomerAppointment[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, status, service:services(id, name), staff:staff(id, name), salon:salons(name, slug, timezone, cancellation_cutoff_hours, address, district, city, phone)")
    .is("hidden_by_customer_at", null)
    .order("starts_at", { ascending: false });
  if (error) throw new Error(translateError(error));
  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const service = one(row.service) as { id?: string; name?: string } | null;
    const staff = one(row.staff) as { id?: string; name?: string } | null;
    const salon = one(row.salon) as {
      name?: string;
      slug?: string;
      timezone?: string;
      cancellation_cutoff_hours?: number;
      address?: string | null;
      district?: string | null;
      city?: string | null;
      phone?: string | null;
    } | null;
    return {
      id: String(row.id),
      startsAt: String(row.starts_at),
      endsAt: String(row.ends_at),
      status: String(row.status),
      serviceName: service?.name ?? "Hizmet",
      staffName: staff?.name ?? "Berber",
      salonName: salon?.name ?? "Salon",
      salonAddress: [salon?.address, salon?.district, salon?.city].map((part) => part?.trim()).filter(Boolean).join(", "),
      timezone: String(salon?.timezone ?? "Europe/Istanbul"),
      cutoffHours: Number(salon?.cancellation_cutoff_hours ?? 3),
      serviceId: service?.id ? String(service.id) : null,
      staffId: staff?.id ? String(staff.id) : null,
      salonSlug: String(salon?.slug ?? ""),
    };
  });
}

export async function rescheduleMyAppointment(input: {
  id: string;
  staffId: string;
  serviceId: string;
  startsAt: string;
}): Promise<void> {
  const { error } = await getSupabase().rpc("reschedule_my_appointment", {
    p_id: input.id,
    p_staff_id: input.staffId,
    p_service_id: input.serviceId,
    p_starts_at: input.startsAt,
  });
  if (error) throw new Error(translateError(error));
}

export async function cancelMyAppointment(id: string): Promise<void> {
  const { error } = await getSupabase().rpc("cancel_my_appointment", { p_id: id });
  if (error) throw new Error(translateError(error));
  notifyAppointmentPush(id, "cancelled_by_customer");
}

export async function hideMyAppointment(id: string): Promise<void> {
  const { error } = await getSupabase().rpc("hide_appointment_for_customer", { p_appointment_id: id });
  if (error) throw new Error(translateError(error));
}

export async function deleteCustomerAccount(): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc("delete_customer_account");
  if (error) throw new Error(translateError(error));
  const { unregisterUserPush } = await import("./reminders");
  await unregisterUserPush();
  await supabase.auth.signOut();
}

export const lastSalonKey = LAST_SALON;

function one(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return (value[0] as Record<string, unknown> | undefined) ?? null;
  if (value && typeof value === "object") return value as Record<string, unknown>;
  return null;
}
