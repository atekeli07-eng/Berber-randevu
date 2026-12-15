import { getSupabase } from "./supabase";

export async function homePath(): Promise<"/panel" | "/musteri" | "/baslangic"> {
  const supabase = getSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return "/baslangic";
  const { data: owned } = await supabase.from("salons").select("id").eq("owner_id", userId).maybeSingle();
  if (owned) return "/panel";
  const { data: staff } = await supabase.from("staff").select("id").eq("user_id", userId).eq("active", true).maybeSingle();
  if (staff) return "/panel";
  const { data: customer, error } = await supabase.from("customers").select("id").eq("id", userId).maybeSingle();
  if (error) return "/baslangic";
  if (customer) return "/musteri";
  return "/baslangic";
}
