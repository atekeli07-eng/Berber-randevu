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

export async function addToDeviceCalendar(input: {
  title: string;
  notes?: string;
  location?: string;
  startsAt: Date;
  endsAt: Date;
}): Promise<boolean> {
  const Calendar = await import("expo-calendar");
  const permission = await Calendar.requestCalendarPermissionsAsync();
  if (permission.status !== "granted") return false;
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const calendar = calendars.find((item) => item.allowsModifications) ?? calendars[0];
  if (!calendar) return false;
  await Calendar.createEventAsync(calendar.id, {
    title: input.title,
    notes: input.notes,
    location: input.location,
    startDate: input.startsAt,
    endDate: input.endsAt,
    timeZone: "Europe/Istanbul",
  });
  return true;
}
