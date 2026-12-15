"use client";

import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function CustomerSignOut() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="mt-8 text-sm font-semibold text-muted"
      onClick={() => {
        void createBrowserSupabase()
          .auth.signOut()
          .then(() => {
            router.push("/musteri/giris");
            router.refresh();
          });
      }}
    >
      Çıkış yap
    </button>
  );
}
