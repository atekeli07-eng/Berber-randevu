import { addCalendarDays, formatMinuteOfDay, formatSlotTime, weekdayIndex, type TimeSlot } from "@berber/shared";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useColors } from "./theme-context";

const WEEK = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

export function upcomingDates(today: string, count = 21): string[] {
  return Array.from({ length: count }, (_, index) => addCalendarDays(today, index));
}

export function chipFace(selected: boolean, pressed: boolean, colors: { card: string; metal: string; line: string }) {
  return {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: selected ? colors.metal : colors.line,
    backgroundColor: selected ? colors.metal : pressed ? "#EFEAE3" : colors.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    transform: [{ scale: pressed ? 0.96 : 1 }],
    opacity: pressed ? 0.82 : 1,
  };
}

export function DayChips({
  dates,
  selected,
  today,
  onSelect,
}: {
  dates: string[];
  selected: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const colors = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
      {dates.map((date) => {
        const on = date === selected;
        const day = Number(date.slice(8, 10));
        const label = date === today ? "Bugün" : WEEK[weekdayIndex(date)];
        return (
          <Pressable key={date} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onSelect(date)}>
            {({ pressed }) => (
              <View style={[chipFace(on, pressed, colors), { minWidth: 64, alignItems: "center" }]}>
                <Text style={{ color: on ? colors.onMetal : colors.muted, fontSize: 12, fontWeight: "700" }}>{label}</Text>
                <Text style={{ color: on ? colors.onMetal : colors.ink, fontSize: 16, fontWeight: "700" }}>{day}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function MinuteChips({
  minutes,
  selected,
  onSelect,
}: {
  minutes: number[];
  selected: number | null;
  onSelect: (minute: number) => void;
}) {
  const colors = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {minutes.map((minute) => {
        const on = minute === selected;
        return (
          <Pressable key={minute} onPress={() => onSelect(minute)} accessibilityState={{ selected: on }}>
            {({ pressed }) => (
              <View style={chipFace(on, pressed, colors)}>
                <Text style={{ color: on ? colors.onMetal : colors.ink, fontWeight: "700" }}>{formatMinuteOfDay(minute)}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function SlotChips({
  slots,
  selectedIso,
  timeZone,
  onSelect,
}: {
  slots: TimeSlot[];
  selectedIso: string | null;
  timeZone: string;
  onSelect: (iso: string) => void;
}) {
  const colors = useColors();
  if (slots.length === 0) {
    return <Text style={{ color: colors.muted }}>Bu günde seçilebilir saat yok.</Text>;
  }
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {slots.map((slot) => {
        const iso = slot.startsAt.toISOString();
        const on = iso === selectedIso;
        return (
          <Pressable key={iso} onPress={() => onSelect(iso)} accessibilityState={{ selected: on }}>
            {({ pressed }) => (
              <View style={[chipFace(on, pressed, colors), { minWidth: 84, alignItems: "center" }]}>
                <Text style={{ color: on ? colors.onMetal : colors.ink, fontWeight: "700" }}>{formatSlotTime(slot.startsAt, timeZone)}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export const HALF_HOUR_MINUTES = Array.from({ length: 29 }, (_, index) => 8 * 60 + index * 30);
