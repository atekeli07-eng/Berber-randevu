import { formatSlotTime, formatTurkishMobile } from "@berber/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadAccess, loadSalonCustomers, loadSalonGraph, type SalonCustomer } from "@/src/data";
import { useColors } from "@/src/theme-context";
import { BackLink } from "@/src/menu-sheet";
import { FormScroll, ScreenTitle } from "@/src/ui";

const FILTERS = [
  { id: "all", label: "Tümü" },
  { id: "upcoming", label: "Yaklaşan" },
  { id: "repeat", label: "Tekrar gelen" },
  { id: "recent", label: "Son 30 gün" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

export default function CustomersScreen() {
  const colors = useColors();
  const router = useRouter();
  const [rows, setRows] = useState<SalonCustomer[]>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string }>>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("all");
  const [staffId, setStaffId] = useState("all");
  const [zone, setZone] = useState("Europe/Istanbul");
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<"owner" | "staff" | null>(null);

  const load = useCallback(async () => {
    try {
      const access = await loadAccess();
      setRole(access.role);
      if (access.role !== "owner") {
        setRows([]);
        return;
      }
      const graph = await loadSalonGraph();
      setZone(graph.salon.timezone);
      setStaff(graph.staff.map((person) => ({ id: person.id, name: person.name })));
      setRows(await loadSalonCustomers(graph.salon));
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Müşteriler alınamadı.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("tr-TR");
    const digits = query.replace(/\D/g, "");
    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return rows.filter((customer) => {
      if (needle) {
        const nameHit = customer.name.toLocaleLowerCase("tr-TR").includes(needle);
        const phoneHit = digits.length > 0 && customer.phone.replace(/\D/g, "").includes(digits);
        if (!nameHit && !phoneHit) return false;
      }
      if (filter === "upcoming" && !customer.upcoming) return false;
      if (filter === "repeat" && customer.visitCount < 2) return false;
      if (filter === "recent" && !customer.visits.some((visit) => new Date(visit.startsAt).getTime() >= since)) return false;
      if (staffId !== "all" && !customer.visits.some((visit) => visit.staffId === staffId)) return false;
      return true;
    });
  }, [rows, query, filter, staffId]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <FormScroll contentContainerStyle={{ padding: 20, gap: 10 }}>
        <BackLink onPress={() => router.replace("/panel/profil")} />
        <ScreenTitle title="Müşteriler" kicker="SALON" />
        {role === "staff" ? <Text style={{ color: colors.muted }}>Müşteri listesini salon sahibi görür.</Text> : null}
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Ad veya telefon ara"
          placeholderTextColor={colors.muted}
          style={{ backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: 12, color: colors.ink }}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {FILTERS.map((item) => (
            <Pressable key={item.id} onPress={() => setFilter(item.id)}>
              {({ pressed }) => (
                <View style={chip(colors, filter === item.id, pressed)}>
                  <Text style={{ color: filter === item.id ? colors.onMetal : colors.ink, fontWeight: "700" }}>{item.label}</Text>
                </View>
              )}
            </Pressable>
          ))}
          <Pressable onPress={() => setStaffId("all")}>
            {({ pressed }) => (
              <View style={chip(colors, staffId === "all", pressed)}>
                <Text style={{ color: staffId === "all" ? colors.onMetal : colors.ink, fontWeight: "700" }}>Tüm ekip</Text>
              </View>
            )}
          </Pressable>
          {staff.map((person) => (
            <Pressable key={person.id} onPress={() => setStaffId(person.id)}>
              {({ pressed }) => (
                <View style={chip(colors, staffId === person.id, pressed)}>
                  <Text style={{ color: staffId === person.id ? colors.onMetal : colors.ink, fontWeight: "700" }}>{person.name}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>
        {visible.length === 0 ? <Text style={{ color: colors.muted }}>Bu süzgeçte müşteri yok.</Text> : null}
        {visible.map((customer) => (
          <Pressable
            key={customer.key}
            onPress={() => router.push(`/panel/musteriler/${encodeURIComponent(customer.key)}`)}
            style={({ pressed }) => ({
              backgroundColor: colors.card,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: colors.line,
              padding: 14,
              gap: 4,
              opacity: pressed ? 0.82 : 1,
            })}
          >
            <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }}>{customer.name}</Text>
            <Text style={{ color: colors.muted }}>{customer.phone ? formatTurkishMobile(customer.phone) : "Telefon yok"}</Text>
            <Text style={{ color: colors.ink }}>{customer.visitCount} randevu</Text>
            <Text style={{ color: colors.muted }}>
              {customer.upcoming
                ? `Yaklaşan: ${formatSlotTime(new Date(customer.upcoming), zone)}`
                : customer.lastVisit
                  ? `Son geliş: ${formatSlotTime(new Date(customer.lastVisit), zone)}`
                  : "Henüz randevu yok"}
            </Text>
          </Pressable>
        ))}
      </FormScroll>
    </SafeAreaView>
  );
}

function chip(colors: { card: string; metal: string; line: string }, selected: boolean, pressed: boolean) {
  return {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: selected ? colors.metal : colors.line,
    backgroundColor: selected ? colors.metal : pressed ? "#EFEAE3" : colors.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    transform: [{ scale: pressed ? 0.96 : 1 }],
  };
}
