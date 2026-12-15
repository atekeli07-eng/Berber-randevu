"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { lookupReferral, type ReferralSalon } from "@/lib/customer-account";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { Button, Notice, inputClass } from "./ui";

export function AddSalon() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [salon, setSalon] = useState<ReferralSalon | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function verify() {
    setPending(true);
    setError(null);
    setSalon(null);
    try {
      const found = await lookupReferral(code);
      if (!found) {
        setError("Bu koda ait salon yok.");
        return;
      }
      setSalon(found);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kod doğrulanamadı.");
    } finally {
      setPending(false);
    }
  }

  async function link() {
    if (!salon) return;
    setPending(true);
    setError(null);
    const { error: rpcError } = await createBrowserSupabase().rpc("link_customer_salon", { p_code: salon.referral_code });
    if (rpcError) {
      setError(rpcError.message);
      setPending(false);
      return;
    }
    router.push(`/s/${salon.slug}`);
    router.refresh();
  }

  return (
    <div className="mt-4 space-y-2">
      <p className="text-sm font-semibold">Başka salon ekle</p>
      {error ? <Notice>{error}</Notice> : null}
      <div className="flex gap-2">
        <input className={inputClass} value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="Davet kodu" />
        <Button type="button" variant="ghost" disabled={pending} onClick={() => void verify()}>
          Bak
        </Button>
      </div>
      {salon ? (
        <Button type="button" disabled={pending} onClick={() => void link()}>
          {salon.name} salonuna bağlan
        </Button>
      ) : null}
    </div>
  );
}
