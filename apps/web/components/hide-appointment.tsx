"use client";

import { canHideAppointment } from "@berber/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { translateError } from "@/lib/errors";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function HideAppointmentButton({
  id,
  side,
  status,
  startsAt,
  preview = false,
  onHidden,
}: {
  id: string;
  side: "customer" | "salon";
  status: string;
  startsAt: string;
  preview?: boolean;
  onHidden?: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canHideAppointment(status, startsAt)) return null;

  async function hide() {
    if (!window.confirm("Bu randevu listenizden kaldırılacak.")) return;
    if (preview) {
      onHidden?.();
      return;
    }
    setPending(true);
    setError(null);
    const supabase = createBrowserSupabase();
    const rpc = side === "customer" ? "hide_appointment_for_customer" : "hide_appointment_for_salon";
    const { error: rpcError } = await supabase.rpc(rpc, { p_appointment_id: id });
    if (rpcError) {
      setError(translateError(rpcError));
      setPending(false);
      return;
    }
    onHidden?.();
    router.refresh();
  }

  return (
    <div className="mt-2">
      {error ? <p className="mb-1 text-xs text-bad">{error}</p> : null}
      <button
        type="button"
        disabled={pending}
        onClick={() => void hide()}
        aria-label="Sil"
        title="Sil"
        className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-xs font-semibold text-muted hover:bg-paper hover:text-bad disabled:opacity-50"
      >
        <TrashIcon />
        Sil
      </button>
    </div>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M5 7h14M10 7V5h4v2M8 7l.8 12h6.4L16 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
