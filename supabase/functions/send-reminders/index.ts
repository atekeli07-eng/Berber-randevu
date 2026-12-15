// Zamanlanmış hatırlatma. SMS yok. Konuk randevular customer_id taşımadığı için listeye girmez.
// Çalıştırmak için: Authorization: Bearer <CRON_SECRET>
// ya da kasadaki send_reminders_cron_secret ile aynı bearer.
// Gerekli sırlar: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY. CRON_SECRET isteğe bağlı.
// Expo push için ek gizli anahtar gerekmez; cihazın expo token'ı yeter.

import { createClient } from "npm:@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

type DueRow = {
  appointment_id: string;
  kind: "day" | "hour";
  expo_push_token: string;
  customer_name: string;
  salon_name: string;
  service_name: string | null;
  starts_at: string;
};

Deno.serve(async (request) => {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  const cronSecret = Deno.env.get("CRON_SECRET");
  let allowed = Boolean(cronSecret) && token === cronSecret;
  if (!allowed && url && key && token) {
    try {
      const supabase = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data } = await supabase.rpc("check_cron_secret", { p_secret: token });
      allowed = data === true;
    } catch {
      allowed = false;
    }
  }
  if (!allowed) return new Response("Yetkisiz", { status: 401 });
  if (!url || !key) return new Response("Supabase sırları eksik", { status: 500 });

  const listed = await fetch(`${url}/rest/v1/rpc/list_due_reminders`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  if (!listed.ok) return new Response(await listed.text(), { status: 502 });
  const rows = (await listed.json()) as DueRow[];
  let sent = 0;
  for (const row of rows) {
    const when = row.kind === "day" ? "yarın" : "bir saat içinde";
    const body = `${row.salon_name} · ${row.service_name ?? "Randevu"} ${when}.`;
    const push = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: row.expo_push_token,
        title: "Randevunuz yaklaşıyor",
        body,
        sound: "default",
      }),
    });
    if (!push.ok) continue;
    await fetch(`${url}/rest/v1/rpc/mark_reminder_sent`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_appointment_id: row.appointment_id, p_kind: row.kind }),
    });
    sent += 1;
  }
  return Response.json({ sent, seen: rows.length });
});
