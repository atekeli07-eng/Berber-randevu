"use client";

import { translateError } from "@berber/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { notifyAppointmentPush } from "@/lib/appointment-push";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function CancelMine({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function cancel() {
    setPending(true);
    setError(null);
    const supabase = createBrowserSupabase();
    const { error: rpcError } = await supabase.rpc("cancel_my_appointment", { p_id: id });
    if (rpcError) {
      setError(translateError(rpcError));
      setPending(false);
      return;
    }
    notifyAppointmentPush(supabase, id, "cancelled_by_customer");
    router.refresh();
  }

  return (
    <div className="mt-2">
      {error ? <p className="mb-2 text-xs text-bad">{error}</p> : null}
      <button type="button" disabled={pending} onClick={() => void cancel()} className="text-sm font-semibold text-bad">
        {pending ? "İptal ediliyor…" : "İptal et"}
      </button>
    </div>
  );
}
