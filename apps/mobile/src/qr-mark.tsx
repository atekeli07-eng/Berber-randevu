import { qrMatrix } from "@berber/shared";
import { View } from "react-native";

export function QrMark({ text, module = 5 }: { text: string; module?: number }) {
  const cells = qrMatrix(text);
  return (
    <View style={{ backgroundColor: "#ffffff", padding: 10, borderRadius: 16, alignSelf: "flex-start" }}>
      {cells.map((row, y) => (
        <View key={y} style={{ flexDirection: "row" }}>
          {row.map((on, x) => (
            <View key={x} style={{ width: module, height: module, backgroundColor: on ? "#020203" : "#ffffff" }} />
          ))}
        </View>
      ))}
    </View>
  );
}
