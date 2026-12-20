// Randevu oluşunca, onaylanınca veya iptal edilince anlık Expo bildirimi.
// Gerekli sırlar: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// Expo push için ek gizli anahtar gerekmez; cihazın expo token'ı yeter.
// Konuk randevusu ve konuk iptali için kullanıcı oturumu şart değildir.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@^2/cors";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EVENTS = ["created", "confirmed", "cancelled_by_salon", "cancelled_by_customer"] as const;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RECENT_MS = 10 * 60 * 1000;

type PushEvent = (typeof EVENTS)[number];
type RecipientRole = "salon" | "customer";

type AppointmentRow = {
  id: string;
  status: string;
  starts_at: string;
  created_at: string;
  updated_at: string;
  customer_name: string;
  customer_id: string | null;
  salon_id: string;
  staff_id: string;
  salon: { owner_id: string; name: string } | { owner_id: string; name: string }[] | null;
  staff: { user_id: string | null; name: string } | { user_id: string | null; name: string }[] | null;
  service: { name: string } | { name: string }[] | null;
  customer: { id: string; name: string } | { id: string; name: string }[] | null;
};

type PushMessage = {
  to: string;
  title: string;
  body: string;
  sound: "default";
  channelId: "appointments";
  data: { type: "appointment"; appointmentId: string; role: RecipientRole };
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function isEvent(value: unknown): value is PushEvent {
  return typeof value === "string" && (EVENTS as readonly string[]).includes(value);
}

function bearerToken(request: Request): string {
  const header = request.headers.get("Authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
}

function formatIstanbul(iso: string): string {
  const parts = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("day")} ${pick("month")} ${pick("hour")}:${pick("minute")}`.replace(/\s+/g, " ").trim();
}

function recent(iso: string): boolean {
  const stamp = new Date(iso).getTime();
  return Number.isFinite(stamp) && stamp >= Date.now() - RECENT_MS;
}

function expectedStatus(event: PushEvent): string {
  if (event === "cancelled_by_salon" || event === "cancelled_by_customer") return "cancelled";
  return "booked";
}

async function callerId(admin: SupabaseClient, token: string): Promise<string | null> {
  if (!token) return null;
  try {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return null;
    return data.user.id;
  } catch {
    return null;
  }
}

async function belongsToSalon(admin: SupabaseClient, userId: string, salonId: string, ownerId: string): Promise<boolean> {
  if (userId === ownerId) return true;
  const { data } = await admin.from("staff").select("id").eq("salon_id", salonId).eq("user_id", userId).eq("active", true).maybeSingle();
  return Boolean(data);
}

async function tokensForUsers(admin: SupabaseClient, userIds: string[]): Promise<string[]> {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (unique.length === 0) return [];
  const { data } = await admin.from("user_push_tokens").select("expo_push_token").in("user_id", unique);
  return ((data ?? []) as Array<{ expo_push_token: string }>).map((row) => row.expo_push_token).filter(Boolean);
}

async function customerFallbackTokens(admin: SupabaseClient, customerId: string, already: Set<string>): Promise<string[]> {
  const { data } = await admin.from("customer_push_tokens").select("expo_push_token").eq("customer_id", customerId);
  return ((data ?? []) as Array<{ expo_push_token: string }>)
    .map((row) => row.expo_push_token)
    .filter((token) => token && !already.has(token));
}

async function sendExpo(messages: PushMessage[]): Promise<void> {
  if (messages.length === 0) return;
  try {
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    if (!response.ok) {
      console.error("Expo push yanıtı", response.status, await response.text());
      return;
    }
    const payload = (await response.json()) as { data?: Array<{ status?: string; message?: string }> };
    for (const ticket of payload.data ?? []) {
      if (ticket.status === "error") console.error("Expo push bileti", ticket.message ?? ticket);
    }
  } catch (error) {
    console.error("Expo push gönderilemedi", error);
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Yalnızca POST" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return json({ error: "Supabase sırları eksik" }, 500);

  let body: { appointment_id?: unknown; event?: unknown };
  try {
    body = (await request.json()) as { appointment_id?: unknown; event?: unknown };
  } catch {
    return json({ error: "Geçersiz istek" }, 400);
  }

  const appointmentId = typeof body.appointment_id === "string" ? body.appointment_id : "";
  if (!UUID_RE.test(appointmentId) || !isEvent(body.event)) return json({ error: "Geçersiz randevu veya olay" }, 400);
  const event = body.event;

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: existing } = await admin
    .from("appointment_push_log")
    .select("appointment_id")
    .eq("appointment_id", appointmentId)
    .eq("event", event)
    .maybeSingle();
  if (existing) return json({ ok: true, skipped: true });

  const { data, error } = await admin
    .from("appointments")
    .select(
      "id, status, starts_at, created_at, updated_at, customer_name, customer_id, salon_id, staff_id, salon:salons(owner_id, name), staff:staff(user_id, name), service:services(name), customer:customers(id, name)",
    )
    .eq("id", appointmentId)
    .maybeSingle();
  if (error) {
    console.error("Randevu okunamadı", error);
    return json({ error: "Randevu okunamadı" }, 500);
  }
  const appointment = data as AppointmentRow | null;
  if (!appointment) return json({ error: "Randevu bulunamadı" }, 404);

  const salon = one(appointment.salon);
  const staff = one(appointment.staff);
  const service = one(appointment.service);
  const customer = one(appointment.customer);
  if (!salon) return json({ error: "Salon bulunamadı" }, 404);

  const userId = await callerId(admin, bearerToken(request));

  if (event === "created") {
    if (!recent(appointment.created_at)) return json({ error: "Randevu bildirimi için süre doldu" }, 403);
    if (appointment.status !== "booked") return json({ error: "Randevu durumu uyuşmuyor" }, 409);
  } else {
    if (appointment.status !== expectedStatus(event)) return json({ error: "Randevu durumu uyuşmuyor" }, 409);
    const salonCaller = userId ? await belongsToSalon(admin, userId, appointment.salon_id, salon.owner_id) : false;
    const customerCaller = Boolean(userId && appointment.customer_id && userId === appointment.customer_id);
    if (event === "confirmed" || event === "cancelled_by_salon") {
      if (!salonCaller) return json({ error: "Yetkisiz" }, 401);
    } else if (!customerCaller) {
      // Konuk iptalinde oturum yoktur. Az önce iptal edilmiş kayıt, bir kez bildirim üretir.
      const recentCancel = appointment.status === "cancelled" && recent(appointment.updated_at);
      if (!recentCancel) return json({ error: "Yetkisiz" }, 401);
    }
  }

  const { error: logError } = await admin.from("appointment_push_log").insert({ appointment_id: appointmentId, event });
  if (logError) {
    if (logError.code === "23505") return json({ ok: true, skipped: true });
    console.error("Bildirim günlüğü yazılamadı", logError);
    return json({ error: "Bildirim kaydı yazılamadı" }, 500);
  }

  const when = formatIstanbul(appointment.starts_at);
  const serviceName = service?.name?.trim() || "Randevu";
  const customerName = customer?.name?.trim() || appointment.customer_name.trim() || "Müşteri";
  const salonName = salon.name.trim() || "Salon";
  const salonBody = `${customerName} · ${serviceName} · ${when}`;
  const customerBody = `${salonName} · ${serviceName} · ${when}`;

  const salonUserIds = [salon.owner_id, staff?.user_id ?? ""].filter(Boolean);
  const customerUserId = appointment.customer_id ?? "";
  const messages: PushMessage[] = [];
  const used = new Set<string>();

  const push = (tokens: string[], role: RecipientRole, title: string, bodyText: string) => {
    for (const token of tokens) {
      if (!token || used.has(token)) continue;
      used.add(token);
      messages.push({
        to: token,
        title,
        body: bodyText,
        sound: "default",
        channelId: "appointments",
        data: { type: "appointment", appointmentId, role },
      });
    }
  };

  if (event === "created") {
    push(await tokensForUsers(admin, salonUserIds), "salon", "Yeni randevu", salonBody);
    if (customerUserId) {
      const customerTokens = await tokensForUsers(admin, [customerUserId]);
      const fallback = await customerFallbackTokens(admin, customerUserId, new Set([...used, ...customerTokens]));
      push([...customerTokens, ...fallback], "customer", "Randevunuz alındı", customerBody);
    }
  } else if (event === "confirmed") {
    if (customerUserId) {
      const customerTokens = await tokensForUsers(admin, [customerUserId]);
      const fallback = await customerFallbackTokens(admin, customerUserId, new Set([...used, ...customerTokens]));
      push([...customerTokens, ...fallback], "customer", "Randevunuz onaylandı", customerBody);
    }
  } else if (event === "cancelled_by_salon") {
    if (customerUserId) {
      const customerTokens = await tokensForUsers(admin, [customerUserId]);
      const fallback = await customerFallbackTokens(admin, customerUserId, new Set([...used, ...customerTokens]));
      push([...customerTokens, ...fallback], "customer", "Randevunuz iptal edildi", customerBody);
    }
  } else {
    push(await tokensForUsers(admin, salonUserIds), "salon", "Randevu iptal edildi", salonBody);
  }

  await sendExpo(messages);
  return json({ ok: true, sent: messages.length });
});
