import { PanelShell } from "@/components/panel-shell";
import { SubscriptionGate } from "@/components/subscription-gate";
import { isPlatformAdmin } from "@/lib/admin";
import { getAccessContext } from "@/lib/owner";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { supabase, salon, email, role } = await getAccessContext();
  const platformAdmin = await isPlatformAdmin(supabase);
  return (
    <PanelShell salon={salon} email={email} role={role} platformAdmin={platformAdmin}>
      <SubscriptionGate salon={salon} role={role}>
        {children}
      </SubscriptionGate>
    </PanelShell>
  );
}
