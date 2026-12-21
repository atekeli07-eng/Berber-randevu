import { CUSTOMER_EMAIL_DOMAIN, customerCancelHint, formatLongDate, formatSlotTime } from "@berber/shared";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AddSalon } from "@/components/add-salon";
import { CustomerProfileForm } from "@/components/customer-profile-form";
import { CancelMine } from "@/components/cancel-mine";
import { CustomerSignOut } from "@/components/customer-sign-out";
import { HideAppointmentButton } from "@/components/hide-appointment";
import { ThemeBar } from "@/components/theme-toggle";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hesabım" };

export default async function CustomerHomePage() {
  if (!hasSupabaseEnv()) redirect("/musteri/giris");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email?.endsWith(`@${CUSTOMER_EMAIL_DOMAIN}`)) redirect("/musteri/giris");
  const { data: customer } = await supabase.from("customers").select("name, phone").eq("id", user.id).maybeSingle();
  if (!customer) redirect("/musteri/giris");
  const profileQuery = await supabase.from("user_profiles").select("city, district").eq("user_id", user.id).maybeSingle();
  const profile = profileQuery.error ? null : profileQuery.data;
  const { data: links } = await supabase.from("customer_salons").select("salon:salons(name, slug)").eq("customer_id", user.id);
  const salons = ((links ?? []) as Array<{ salon: { name: string; slug: string } | { name: string; slug: string }[] | null }>)
    .map((row) => (Array.isArray(row.salon) ? row.salon[0] : row.salon))
    .filter((salon): salon is { name: string; slug: string } => Boolean(salon));
  const { data: rows } = await supabase
    .from("appointments")
    .select("id, starts_at, status, service:services(name), staff:staff(name), salon:salons(name, slug, timezone, cancellation_cutoff_hours)")
    .eq("customer_id", user.id)
    .is("hidden_by_customer_at", null)
    .order("starts_at", { ascending: false });

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 py-6">
      <ThemeBar />
      <h1 className="mt-4 font-serif text-4xl font-semibold">Hesabım</h1>
      <p className="mt-1 text-sm text-muted">
        {customer.name} · {customer.phone}
      </p>
      <p className="mt-1 text-xs text-muted">Aynı hesap uygulamada da açılır.</p>
      <CustomerProfileForm
        name={customer.name}
        phone={customer.phone}
        city={profile?.city ?? ""}
        district={profile?.district ?? ""}
      />
      <h2 className="mt-8 font-serif text-3xl font-semibold">Salonlarım</h2>
      <ul className="mt-2 space-y-2">
        {salons.map((salon) => (
          <li key={salon.slug}>
            <Link href={`/s/${salon.slug}`} className="block rounded-2xl border border-line bg-card px-4 py-3 font-semibold">
              {salon.name}
            </Link>
          </li>
        ))}
      </ul>
      <AddSalon />
      <h2 className="mt-8 font-serif text-3xl font-semibold">Randevularım</h2>
      <ul className="mt-2 space-y-3">
        {((rows ?? []) as Array<Record<string, unknown>>).map((row) => {
          const service = one(row.service);
          const staff = one(row.staff);
          const salon = one(row.salon);
          const timezone = String(salon?.timezone ?? "Europe/Istanbul");
          const status = String(row.status);
          const cutoff = Number(salon?.cancellation_cutoff_hours ?? 3);
          return (
            <li key={String(row.id)} className="rounded-2xl border border-line bg-card px-4 py-4 text-sm">
              <p className="font-semibold">{String(service?.name ?? "Hizmet")}</p>
              <p className="mt-1 text-muted">
                {String(salon?.name ?? "")} · {String(staff?.name ?? "Berber")}
              </p>
              <p className="text-muted">
                {formatLongDate(new Date(String(row.starts_at)), timezone)} · {formatSlotTime(new Date(String(row.starts_at)), timezone)}
              </p>
              <p className="text-muted">{status === "booked" ? "Rezerve" : status === "done" ? "Tamamlandı" : status === "cancelled" ? "İptal" : status}</p>
              {status === "booked" ? (
                <>
                  <p className="mt-2 text-xs text-muted">{customerCancelHint(cutoff)}</p>
                  <CancelMine id={String(row.id)} />
                </>
              ) : null}
              <HideAppointmentButton id={String(row.id)} side="customer" status={status} startsAt={String(row.starts_at)} />
            </li>
          );
        })}
        {(rows ?? []).length === 0 ? (
          <li className="text-sm text-muted">Kayıtlı randevunuz yok.</li>
        ) : null}
      </ul>
      <CustomerSignOut />
    </main>
  );
}

function one(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return (value[0] as Record<string, unknown> | undefined) ?? null;
  if (value && typeof value === "object") return value as Record<string, unknown>;
  return null;
}
