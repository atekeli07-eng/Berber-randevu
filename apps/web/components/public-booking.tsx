"use client";

import type { BookAppointmentResult } from "@berber/shared";
import { BookingWizard } from "@/components/booking-wizard";
import { issueBookingTicket } from "@/lib/issue-ticket";
import type { PublicCatalog } from "@/lib/catalog";
import type { BookingAccount } from "@/lib/customer-session";
import { notifyAppointmentPush } from "@/lib/appointment-push";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function PublicBooking({
  catalog,
  logoUrl = null,
  closed = false,
  turnstileSiteKey = null,
  account = null,
  initialServiceId = null,
  initialStaffId = null,
  initialStep = 0,
}: {
  catalog: PublicCatalog;
  logoUrl?: string | null;
  closed?: boolean;
  turnstileSiteKey?: string | null;
  account?: BookingAccount | null;
  initialServiceId?: string | null;
  initialStaffId?: string | null;
  initialStep?: number;
}) {
  return (
    <BookingWizard
      salon={catalog.salon}
      services={catalog.services}
      staff={catalog.staff}
      workingHours={catalog.workingHours}
      daysOff={catalog.daysOff}
      busy={catalog.busy}
      logoUrl={logoUrl}
      closed={closed}
      turnstileSiteKey={turnstileSiteKey}
      account={account && account.linked ? { name: account.name, phone: account.phone, appointments: account.appointments } : null}
      initialServiceId={initialServiceId}
      initialStaffId={initialStaffId}
      initialStep={initialStep}
      onBook={async (input): Promise<BookAppointmentResult> => {
        const ticketResult = await issueBookingTicket(input.captchaToken);
        if ("error" in ticketResult) throw new Error(ticketResult.error);
        const supabase = createBrowserSupabase();
        const { data, error } = await supabase.rpc("book_appointment", {
          p_salon_slug: catalog.salon.slug,
          p_staff_id: input.staffId,
          p_service_id: input.serviceId,
          p_starts_at: input.startsAt.toISOString(),
          p_customer_name: input.customerName,
          p_customer_phone: input.customerPhone,
          p_consent: input.consent,
          p_ticket: ticketResult.ticket,
        });
        if (error) throw new Error(error.message);
        const row = data as BookAppointmentResult | null;
        if (!row?.id) throw new Error("Randevu kaydı okunamadı");
        notifyAppointmentPush(supabase, row.id, "created");
        return row;
      }}
    />
  );
}
