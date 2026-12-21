import {
  customerAuthEmail,
  normalizePersonName,
  normalizeReferralCode,
  normalizeTurkishMobile,
  parseOptionalLocation,
  translateError,
} from "@berber/shared";
import { createBrowserSupabase } from "./supabase/browser";

export type ReferralSalon = {
  name: string;
  slug: string;
  logo_path: string | null;
  updated_at: string | null;
  description: string | null;
  referral_code: string;
};

export async function lookupReferral(code: string): Promise<ReferralSalon | null> {
  const clean = normalizeReferralCode(code);
  if (!clean) return null;
  const { data, error } = await createBrowserSupabase().rpc("lookup_referral_code", { p_code: clean });
  if (error) throw new Error(translateError(error));
  if (!data) return null;
  return data as ReferralSalon;
}

export async function registerAndSignIn(input: {
  name: string;
  phone: string;
  password: string;
  code: string;
  city?: string;
  district?: string;
}): Promise<ReferralSalon> {
  const name = normalizePersonName(input.name);
  const phone = normalizeTurkishMobile(input.phone);
  const code = normalizeReferralCode(input.code);
  const email = phone ? customerAuthEmail(phone) : null;
  const location = parseOptionalLocation(input.city ?? "", input.district ?? "");
  if (!name) throw new Error("Ad soyad en az 2 harf olmalı.");
  if (!phone || !email) throw new Error("Cep telefonunu 05xx xxx xx xx biçiminde girin.");
  if (!code) throw new Error("Davet kodu 6 karakter olmalı. 0, O, 1 ve I kullanılmaz.");
  if (input.password.length < 8 || input.password.length > 72) {
    throw new Error("Şifre 8 ile 72 karakter arasında olmalı.");
  }
  if (!location.ok) throw new Error(location.error);
  const supabase = createBrowserSupabase();
  const { data, error } = await supabase.rpc("register_customer", {
    p_name: name,
    p_phone: phone,
    p_password: input.password,
    p_code: code,
    p_city: location.city,
    p_district: location.district,
  });
  if (error) throw new Error(translateError(error));
  const { error: signError } = await supabase.auth.signInWithPassword({ email, password: input.password });
  if (signError) throw new Error(translateError(signError));
  const row = data as { salon_slug?: string; slug?: string; salon_name?: string; name?: string; referral_code?: string };
  return {
    name: row.salon_name ?? row.name ?? "",
    slug: row.salon_slug ?? row.slug ?? "",
    logo_path: null,
    updated_at: null,
    description: null,
    referral_code: row.referral_code ?? code,
  };
}

export async function signInCustomer(phone: string, password: string, code?: string): Promise<string | null> {
  const email = customerAuthEmail(phone);
  if (!email) throw new Error("Cep telefonunu 05xx xxx xx xx biçiminde girin.");
  if (password.length < 8) throw new Error("Şifre en az 8 karakter olmalı.");
  const supabase = createBrowserSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(translateError(error));
  const clean = code ? normalizeReferralCode(code) : null;
  if (!clean) return null;
  const { data, error: linkError } = await supabase.rpc("link_customer_salon", { p_code: clean });
  if (linkError) throw new Error(translateError(linkError));
  return (data as ReferralSalon | null)?.slug ?? null;
}

export async function updateCustomerProfile(input: {
  name: string;
  phone: string;
  city?: string;
  district?: string;
}): Promise<void> {
  const name = normalizePersonName(input.name);
  const phone = normalizeTurkishMobile(input.phone);
  const location = parseOptionalLocation(input.city ?? "", input.district ?? "");
  if (!name) throw new Error("Ad soyad en az 2 harf olmalı.");
  if (!phone) throw new Error("Cep telefonunu 05xx xxx xx xx biçiminde girin.");
  if (!location.ok) throw new Error(location.error);
  const supabase = createBrowserSupabase();
  const { error } = await supabase.rpc("update_customer_profile", {
    p_name: name,
    p_phone: phone,
    p_city: location.city ?? "",
    p_district: location.district ?? "",
  });
  if (error) throw new Error(translateError(error));
}
