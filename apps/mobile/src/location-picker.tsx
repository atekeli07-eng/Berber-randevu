import { Ionicons } from "@expo/vector-icons";
import {
  listDistrictOptions,
  listProvinceOptions,
  matchesTrQuery,
} from "@berber/shared";
import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "./theme-context";

type Place = { city?: string | null; district?: string | null };

export function LocationFilterBar({
  city,
  district,
  places,
  onChange,
}: {
  city: string | null;
  district: string | null;
  places: Place[];
  onChange: (next: { city: string | null; district: string | null }) => void;
}) {
  const [open, setOpen] = useState<"city" | "district" | null>(null);
  const cityOptions = useMemo(() => listProvinceOptions(places.map((item) => item.city)), [places]);
  const districtOptions = useMemo(() => listDistrictOptions(city, places), [city, places]);
  const active = Boolean(city || district);

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <FilterPill
        label={city ?? "İl: Tümü"}
        active={Boolean(city)}
        onPress={() => setOpen("city")}
      />
      <FilterPill
        label={district ?? "İlçe: Tümü"}
        active={Boolean(district)}
        disabled={!city}
        onPress={() => setOpen(city ? "district" : "city")}
      />
      {active ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Temizle"
          onPress={() => onChange({ city: null, district: null })}
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#F6F4F0",
          }}
        >
          <Text style={{ color: "#111111", fontSize: 16, fontWeight: "700" }}>×</Text>
        </Pressable>
      ) : null}
      <LocationPickerModal
        visible={open === "city"}
        title="İl"
        allLabel="Tümü (Tüm şehirler)"
        options={cityOptions}
        selected={city}
        onSelect={(value) => {
          onChange({ city: value, district: null });
          setOpen(null);
        }}
        onClose={() => setOpen(null)}
      />
      <LocationPickerModal
        visible={open === "district"}
        title="İlçe"
        allLabel="Tümü (Tüm ilçeler)"
        options={districtOptions}
        selected={district}
        onSelect={(value) => {
          onChange({ city, district: value });
          setOpen(null);
        }}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

export function LocationFields({
  city,
  district,
  onChange,
  extraPlaces = [],
}: {
  city: string;
  district: string;
  onChange: (next: { city: string; district: string }) => void;
  extraPlaces?: Place[];
}) {
  const colors = useColors();
  const [open, setOpen] = useState<"city" | "district" | null>(null);
  const cityOptions = useMemo(
    () => listProvinceOptions([city, ...extraPlaces.map((item) => item.city)]),
    [city, extraPlaces],
  );
  const districtOptions = useMemo(
    () => listDistrictOptions(city, [{ city, district }, ...extraPlaces]),
    [city, district, extraPlaces],
  );

  return (
    <View style={{ gap: 12 }}>
      <View>
        <Text style={{ color: colors.ink, fontWeight: "700", marginBottom: 4 }}>İl</Text>
        <Pressable
          onPress={() => setOpen("city")}
          style={{
            backgroundColor: colors.card,
            borderColor: colors.line,
            borderWidth: 1,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ color: city ? colors.ink : colors.muted }}>{city || "İl seçin"}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.ink} />
        </Pressable>
      </View>
      <View>
        <Text style={{ color: colors.ink, fontWeight: "700", marginBottom: 4 }}>İlçe</Text>
        <Pressable
          onPress={() => setOpen(city ? "district" : "city")}
          style={{
            backgroundColor: colors.card,
            borderColor: colors.line,
            borderWidth: 1,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: city ? 1 : 0.55,
          }}
        >
          <Text style={{ color: district ? colors.ink : colors.muted }}>{district || "İlçe seçin"}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.ink} />
        </Pressable>
      </View>
      <LocationPickerModal
        visible={open === "city"}
        title="İl"
        allLabel="Seçilmedi"
        options={cityOptions}
        selected={city || null}
        onSelect={(value) => {
          onChange({ city: value ?? "", district: "" });
          setOpen(null);
        }}
        onClose={() => setOpen(null)}
      />
      <LocationPickerModal
        visible={open === "district"}
        title="İlçe"
        allLabel="Seçilmedi"
        options={districtOptions}
        selected={district || null}
        onSelect={(value) => {
          onChange({ city, district: value ?? "" });
          setOpen(null);
        }}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

function FilterPill({
  label,
  active,
  disabled,
  onPress,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: active ? "rgba(0,0,0,0.06)" : "#F6F4F0",
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text style={{ color: "#111111", fontWeight: active ? "800" : "600" }}>{label}</Text>
      <Ionicons name="chevron-down" size={14} color="#111111" />
    </Pressable>
  );
}

function LocationPickerModal({
  visible,
  title,
  allLabel,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  allLabel: string;
  options: string[];
  selected: string | null;
  onSelect: (value: string | null) => void;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const visibleOptions = options.filter((item) => matchesTrQuery(query, item));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => setQuery("")}
    >
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(17,17,17,0.28)" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: "#FFFFFF",
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            maxHeight: "78%",
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: "#111111", fontSize: 20, fontWeight: "800" }}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={{ color: colors.muted, fontWeight: "700" }}>Kapat</Text>
            </Pressable>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Ara"
            placeholderTextColor={colors.muted}
            style={{
              marginHorizontal: 20,
              marginBottom: 8,
              backgroundColor: "#F6F4F0",
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 12,
              color: "#111111",
            }}
          />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}>
            <PickerRow label={allLabel} active={!selected} onPress={() => onSelect(null)} />
            {visibleOptions.map((item) => (
              <PickerRow key={item} label={item} active={selected === item} onPress={() => onSelect(item)} />
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function PickerRow({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 12,
        backgroundColor: active ? "rgba(0,0,0,0.06)" : "transparent",
      }}
    >
      <Text style={{ color: "#111111", fontWeight: active ? "800" : "600" }}>{label}</Text>
    </Pressable>
  );
}
