import { normalizePersonName, type Staff } from "@berber/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadAccess, loadSalonGraph } from "@/src/data";
import { getSupabase } from "@/src/supabase";
import { translateError } from "@berber/shared";
import { useColors } from "@/src/theme-context";
import { BackLink } from "@/src/menu-sheet";
import { ActionButton, FormScroll, ScreenTitle } from "@/src/ui";

export default function StaffListScreen() {
  const colors = useColors();
  const router = useRouter();
  const [salonId, setSalonId] = useState<string | null>(null);
  const [role, setRole] = useState<"owner" | "staff" | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    try {
      const access = await loadAccess();
      setRole(access.role);
      const graph = await loadSalonGraph();
      setSalonId(graph.salon.id);
      setStaff(graph.staff);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Ekip alınamadı.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function add() {
    const clean = normalizePersonName(name);
    if (!salonId || !clean) {
      setError("Personel adı en az 2 harf olmalı.");
      return;
    }
    setPending(true);
    try {
      const { data, error: insertError } = await getSupabase()
        .from("staff")
        .insert({ salon_id: salonId, name: clean, title: title.trim() || null })
        .select("id")
        .single();
      if (insertError || !data) throw new Error(translateError(insertError ?? new Error("Eklenemedi")));
      setName("");
      setTitle("");
      router.push(`/panel/personel/${data.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Eklenemedi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <FormScroll contentContainerStyle={{ padding: 20, gap: 10 }}>
        <BackLink onPress={() => router.replace("/panel/profil")} />
        <ScreenTitle title="Ekip" kicker="PERSONEL" />
        <Text style={{ color: colors.muted }}>Her berberin kendi takvimi vardır. Yeni kayıt pazartesi–cumartesi 09:00–19:00 ile açılır.</Text>
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        {role === "owner" ? (
          <>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Ad</Text>
            <TextInput value={name} onChangeText={setName} placeholder="Ad soyad" placeholderTextColor={colors.muted} style={field(colors)} />
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Ünvan</Text>
            <TextInput value={title} onChangeText={setTitle} placeholder="Usta" placeholderTextColor={colors.muted} style={field(colors)} />
            <ActionButton label={pending ? "Ekleniyor…" : "Personel ekle"} onPress={() => void add()} disabled={pending} />
          </>
        ) : (
          <Text style={{ color: colors.muted }}>Ekibi yalnızca salon sahibi yönetir.</Text>
        )}
        {staff.length === 0 ? <Text style={{ color: colors.muted }}>Henüz personel yok.</Text> : null}
        {staff.map((person) => (
          <Pressable
            key={person.id}
            onPress={() => router.push(`/panel/personel/${person.id}`)}
            style={({ pressed }) => ({
              backgroundColor: colors.card,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: colors.line,
              padding: 14,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{person.name}</Text>
            <Text style={{ color: colors.muted }}>{person.title || "Berber"} · {person.active ? "Aktif" : "Pasif"}</Text>
          </Pressable>
        ))}
      </FormScroll>
    </SafeAreaView>
  );
}

function field(colors: { card: string; line: string; ink: string }) {
  return {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: colors.ink,
  };
}
