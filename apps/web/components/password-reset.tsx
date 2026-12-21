"use client";

import {
  customerAuthEmail,
  isValidEmail,
  isValidPassword,
  passwordResetRedirectTo,
  translateAuthError,
} from "@berber/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { Button, Card, Field, Notice, inputClass } from "./ui";

type Mode = "request" | "recover" | "success" | "invalid";

function parseRecoveryUrl(href: string): {
  query: URLSearchParams;
  hash: URLSearchParams;
} {
  const url = new URL(href);
  return {
    query: url.searchParams,
    hash: new URLSearchParams(url.hash.replace(/^#/, "")),
  };
}

function recoveryHint(href = typeof window === "undefined" ? "" : window.location.href): boolean {
  if (!href) return false;
  const { query, hash } = parseRecoveryUrl(href);
  return Boolean(
    query.get("code") ||
      query.get("token_hash") ||
      query.get("error") ||
      query.get("error_code") ||
      hash.get("access_token") ||
      hash.get("error") ||
      hash.get("error_code") ||
      hash.get("type") === "recovery" ||
      query.get("type") === "recovery",
  );
}

async function establishRecoverySession(href: string): Promise<"recover" | "invalid" | "request"> {
  const supabase = createBrowserSupabase();
  await supabase.auth.getSession();
  const { query, hash } = parseRecoveryUrl(href);
  const errorCode = query.get("error_code") || hash.get("error_code") || query.get("error") || hash.get("error");
  if (errorCode) return "invalid";

  const code = query.get("code");
  const tokenHash = query.get("token_hash");
  const type = query.get("type") || hash.get("type");
  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");

  if (tokenHash && (type === "recovery" || !type)) {
    const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    return error ? "invalid" : "recover";
  }

  if (code) {
    const existing = await supabase.auth.getSession();
    if (!existing.data.session) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        const again = await supabase.auth.getSession();
        if (!again.data.session) return "invalid";
      }
    }
    return "recover";
  }

  if (accessToken && refreshToken && (type === "recovery" || !type)) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    return error ? "invalid" : "recover";
  }

  if (type === "recovery") {
    const { data } = await supabase.auth.getSession();
    return data.session ? "recover" : "invalid";
  }

  return "request";
}

function resetEmailFor(audience: "salon" | "musteri", value: string): string | null {
  const trimmed = value.trim();
  if (audience === "musteri") {
    const fromPhone = customerAuthEmail(trimmed);
    if (fromPhone) return fromPhone;
  }
  return isValidEmail(trimmed) ? trimmed : null;
}

export function PasswordResetPanel({
  initialEmail = "",
  audience = "salon",
}: {
  initialEmail?: string;
  audience?: "salon" | "musteri";
}) {
  const loginHref = audience === "musteri" ? "/musteri/giris" : "/giris";
  const customer = audience === "musteri";
  const [mode, setMode] = useState<Mode>("request");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let cancelled = false;
    if (!hasSupabaseEnv()) {
      setError("Sunucu ayarı eksik. Site yöneticisi Supabase adresini ve anon anahtarını tanımlamalı.");
      setBooting(false);
      return;
    }
    const supabase = createBrowserSupabase();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("recover");
        setBooting(false);
      }
    });

    void (async () => {
      try {
        const href = window.location.href;
        if (!recoveryHint(href)) {
          if (!cancelled) setBooting(false);
          return;
        }
        const next = await establishRecoverySession(href);
        if (cancelled) return;
        setMode(next);
        if (next === "recover" || next === "invalid") {
          const keep = new URLSearchParams(window.location.search);
          keep.delete("code");
          keep.delete("token_hash");
          keep.delete("type");
          keep.delete("error");
          keep.delete("error_code");
          keep.delete("error_description");
          const query = keep.toString();
          window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
        }
      } catch (caught) {
        if (!cancelled) {
          setMode("invalid");
          setError(translateAuthError(caught));
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();

    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  async function requestReset(event: React.FormEvent) {
    event.preventDefault();
    const resetEmail = resetEmailFor(audience, email);
    if (!resetEmail) {
      setError(customer ? "Cep telefonunu 05xx xxx xx xx biçiminde girin." : "Geçerli bir e-posta yazın.");
      return;
    }
    if (!hasSupabaseEnv()) {
      setError("Sunucu ayarı eksik. Site yöneticisi Supabase adresini ve anon anahtarını tanımlamalı.");
      return;
    }
    setPending(true);
    setError(null);
    setInfo(null);
    try {
      const supabase = createBrowserSupabase();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: passwordResetRedirectTo(process.env.NEXT_PUBLIC_SITE_URL),
      });
      if (resetError) {
        setError(translateAuthError(resetError));
        return;
      }
      setInfo("Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.");
    } catch (caught) {
      setError(translateAuthError(caught));
    } finally {
      setPending(false);
    }
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    if (!isValidPassword(password)) {
      setError("Şifre en az 8, en fazla 72 karakter olmalı.");
      return;
    }
    if (password !== confirm) {
      setError("Şifreler eşleşmiyor.");
      return;
    }
    if (!hasSupabaseEnv()) {
      setError("Sunucu ayarı eksik. Site yöneticisi Supabase adresini ve anon anahtarını tanımlamalı.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const supabase = createBrowserSupabase();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(translateAuthError(updateError));
        return;
      }
      await supabase.auth.signOut();
      setMode("success");
    } catch (caught) {
      setError(translateAuthError(caught));
    } finally {
      setPending(false);
    }
  }

  if (booting) {
    return (
      <Card>
        <p className="text-xs font-semibold tracking-[0.16em] text-gold">HESAP</p>
        <h1 className="mt-2 font-serif text-4xl">Şifre sıfırlama</h1>
      </Card>
    );
  }

  if (mode === "success") {
    return (
      <Card>
        <p className="text-xs font-semibold tracking-[0.16em] text-gold">HESAP</p>
        <h1 className="mt-2 font-serif text-4xl">Şifreniz güncellendi</h1>
        <div className="mt-4">
          <Notice tone="good">Şifreniz güncellendi. Yeni şifrenizle uygulamadan veya webden giriş yapabilirsiniz.</Notice>
        </div>
        <p className="mt-4 text-sm text-muted">
          <Link href={loginHref} className="underline">
            Girişe dön
          </Link>
        </p>
      </Card>
    );
  }

  if (mode === "recover") {
    return (
      <Card>
        <p className="text-xs font-semibold tracking-[0.16em] text-gold">HESAP</p>
        <h1 className="mt-2 font-serif text-4xl">Yeni şifre</h1>
        <form onSubmit={savePassword} className="mt-6 space-y-4" noValidate>
          {error ? <Notice>{error}</Notice> : null}
          <Field label="Yeni şifre">
            <input
              id="new-password"
              className={inputClass}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <Field label="Yeni şifre (tekrar)">
            <input
              id="new-password-confirm"
              className={inputClass}
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Kaydediliyor…" : "Şifreyi kaydet"}
          </Button>
        </form>
      </Card>
    );
  }

  return (
    <Card>
      <p className="text-xs font-semibold tracking-[0.16em] text-gold">HESAP</p>
      <h1 className="mt-2 font-serif text-4xl">{mode === "invalid" ? "Bağlantı geçersiz" : "Şifrenizi yenileyin"}</h1>
      {mode === "invalid" ? (
        <div className="mt-4">
          <Notice>Bağlantı geçersiz veya süresi dolmuş. Yeni bir sıfırlama bağlantısı isteyin.</Notice>
        </div>
      ) : null}
      <form onSubmit={requestReset} className="mt-6 space-y-4" noValidate>
        {error ? <Notice>{error}</Notice> : null}
        {info ? <Notice tone="good">{info}</Notice> : null}
        <Field label={customer ? "Telefon" : "E-posta"}>
          <input
            id="reset-email"
            className={inputClass}
            type={customer ? "tel" : "email"}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete={customer ? "tel" : "email"}
            inputMode={customer ? "tel" : "email"}
            placeholder={customer ? "05xx xxx xx xx" : "ad@salon.com"}
          />
        </Field>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Gönderiliyor…" : "Bağlantı gönder"}
        </Button>
      </form>
      <p className="mt-4 text-sm text-muted">
        <Link href={loginHref} className="underline">
          Girişe dön
        </Link>
      </p>
    </Card>
  );
}
