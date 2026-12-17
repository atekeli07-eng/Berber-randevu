import { Platform } from "react-native";
import { getSupabase } from "./supabase";

/** İzin veren girişli müşterinin Expo push anahtarını kaydeder. Konukta çağrılmaz. */
export async function registerCustomerPush(): Promise<void> {
  try {
    const Device = await import("expo-device");
    if (!Device.isDevice) return;
    const Notifications = await import("expo-notifications");
    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== "granted") {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== "granted") return;
    const token = await Notifications.getExpoPushTokenAsync();
    const supabase = getSupabase();
    const { data } = await supabase.auth.getUser();
    if (!data.user || !token.data) return;
    await supabase.from("customer_push_tokens").upsert(
      { customer_id: data.user.id, expo_push_token: token.data },
      { onConflict: "expo_push_token" },
    );
  } catch {
    // Simülatörde veya izin kapalıyken randevu akışı sürer.
  }
}

export type CalendarSaveResult = "added" | "denied" | "unavailable";

export function calendarResultCopy(result: CalendarSaveResult): { title: string; body: string } {
  if (result === "added") return { title: "Takvime eklendi", body: "Randevu telefon takviminize yazıldı." };
  if (result === "denied") {
    return { title: "Takvim izni gerekli", body: "Randevuyu eklemek için ayarlardan takvim iznini açın." };
  }
  return { title: "Takvime eklenemedi", body: "Bu cihazda yazılabilir bir takvim bulunamadı." };
}

export async function addToDeviceCalendar(input: {
  title: string;
  notes?: string;
  location?: string;
  startsAt: Date;
  endsAt: Date;
  timeZone?: string;
}): Promise<CalendarSaveResult> {
  try {
    const Calendar = await import("expo-calendar");
    const permission = await Calendar.requestCalendarPermissionsAsync();
    if (permission.status !== "granted") return "denied";
    const calendarId = await writableCalendarId(Calendar);
    if (!calendarId) return "unavailable";
    await Calendar.createEventAsync(calendarId, {
      title: input.title,
      notes: input.notes,
      location: input.location,
      startDate: input.startsAt,
      endDate: input.endsAt,
      timeZone: input.timeZone ?? "Europe/Istanbul",
    });
    return "added";
  } catch {
    return "unavailable";
  }
}

async function writableCalendarId(Calendar: typeof import("expo-calendar")): Promise<string | null> {
  if (Platform.OS === "ios") {
    try {
      const fallback = await Calendar.getDefaultCalendarAsync();
      if (fallback?.allowsModifications) return fallback.id;
    } catch {
      // Varsayılan takvim yoksa listedekine bakılır.
    }
  }
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const writable = calendars.find((item) => item.allowsModifications);
  if (writable) return writable.id;
  if (Platform.OS !== "android") return null;
  return Calendar.createCalendarAsync({
    title: "Berberimrandevu",
    color: "#C6A468",
    entityType: Calendar.EntityTypes.EVENT,
    name: "berberimrandevu",
    source: { isLocalAccount: true, name: "Berberimrandevu", type: Calendar.SourceType.LOCAL },
    ownerAccount: "personal",
    accessLevel: Calendar.CalendarAccessLevel.OWNER,
  });
}
