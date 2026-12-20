import type { DeviceAppointment } from "./device-bookings";
import { hasSupabaseEnv } from "./supabase/env";
import { createClient } from "./supabase/server";
import { CUSTOMER_EMAIL_DOMAIN } from "@berber/shared";

export type BookingAccount = {
  name: string;
  phone: string;
  linked: boolean;
  appointments: DeviceAppointment[];
};

export async function loadBookingAccount(salonId: string, salonSlug: string): Promise<BookingAccount | null> {
  if (!hasSupabaseEnv()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email?.endsWith(`@${CUSTOMER_EMAIL_DOMAIN}`)) return null;
  const { data: customer, error } = await supabase.from("customers").select("id, name, phone").eq("id", user.id).maybeSingle();
  if (error || !customer) return null;
  const { data: link } = await supabase
    .from("customer_salons")
    .select("salon_id")
    .eq("customer_id", user.id)
    .eq("salon_id", salonId)
    .maybeSingle();
  const { data: rows } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, status, customer_name, service:services(id, name), staff:staff(id, name), salon:salons(name, slug)")
    .eq("customer_id", user.id)
    .is("hidden_by_customer_at", null)
    .order("starts_at", { ascending: false });
  const appointments = ((rows ?? []) as Array<Record<string, unknown>>)
    .map((row) => toAppointment(row))
    .filter((item) => item.salonSlug === salonSlug);
  return {
    name: String(customer.name),
    phone: String(customer.phone),
    linked: Boolean(link),
    appointments,
  };
}

function toAppointment(row: Record<string, unknown>): DeviceAppointment {
  const service = one(row.service);
  const staff = one(row.staff);
  const salon = one(row.salon);
  return {
    id: String(row.id),
    salonSlug: String(salon?.slug ?? ""),
    salonName: String(salon?.name ?? ""),
    serviceName: String(service?.name ?? "Hizmet"),
    staffName: String(staff?.name ?? "Berber"),
    startsAt: String(row.starts_at),
    endsAt: String(row.ends_at),
    customerName: String(row.customer_name ?? ""),
    managePath: null,
    preview: false,
    serviceId: service?.id ? String(service.id) : null,
    staffId: staff?.id ? String(staff.id) : null,
    status: row.status ? String(row.status) : null,
  };
}

function one(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return (value[0] as Record<string, unknown> | undefined) ?? null;
  if (value && typeof value === "object") return value as Record<string, unknown>;
  return null;
}
