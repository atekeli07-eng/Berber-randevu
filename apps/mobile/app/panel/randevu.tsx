import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AppointmentsScreen from "./randevular";
import TodayScreen from "@/src/panel-today";
import { headingFont } from "@/src/fonts";
import { useColors } from "@/src/theme-context";

export default function SalonAppointmentsHub() {
  const colors = useColors();
  const [section, setSection] = useState<"today" | "list">("today");
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 10 }}>
        <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Randevu</Text>
        <View style={{ flexDirection: "row", backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 4, gap: 4 }}>
          {(
            [
              { id: "today", label: "Bugün" },
              { id: "list", label: "Randevular" },
            ] as const
          ).map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setSection(item.id)}
              style={{
                flex: 1,
                borderRadius: 12,
                paddingVertical: 10,
                alignItems: "center",
                backgroundColor: section === item.id ? colors.metal : "transparent",
              }}
            >
              <Text style={{ color: section === item.id ? colors.onMetal : colors.ink, fontWeight: "700" }}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ flex: 1 }}>{section === "today" ? <TodayScreen embedded /> : <AppointmentsScreen embedded />}</View>
    </SafeAreaView>
  );
}
