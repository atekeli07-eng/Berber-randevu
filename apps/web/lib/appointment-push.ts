import type { SupabaseClient } from "@supabase/supabase-js";

export type AppointmentPushEvent = "created" | "confirmed" | "cancelled_by_salon" | "cancelled_by_customer";

/** Bildirim hatası randevu kaydını veya iptali bozmaz. */
export function notifyAppointmentPush(client: SupabaseClient, appointmentId: string, event: AppointmentPushEvent): void {
  void client.functions
    .invoke("send-appointment-push", { body: { appointment_id: appointmentId, event } })
    .then(({ error }) => {
      if (error) console.warn("Randevu bildirimi gönderilemedi", error.message);
    })
    .catch((caught: unknown) => {
      console.warn("Randevu bildirimi gönderilemedi", caught);
    });
}
