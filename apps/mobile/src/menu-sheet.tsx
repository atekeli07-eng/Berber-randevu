import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "./theme-context";
import { ActionButton } from "./ui";

export function HamburgerButton({ onPress }: { onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Menü"
      hitSlop={10}
      style={{
        width: 40,
        height: 40,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.card,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700", lineHeight: 24 }}>☰</Text>
    </Pressable>
  );
}

export function MenuSheet({
  visible,
  title,
  items,
  onClose,
}: {
  visible: boolean;
  title: string;
  items: Array<{ label: string; onPress: () => void; danger?: boolean }>;
  onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(28,25,22,0.35)", justifyContent: "flex-end" }} onPress={onClose}>
        <Pressable
          onPress={() => undefined}
          style={{
            backgroundColor: colors.paper,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: 20,
            paddingBottom: Math.max(insets.bottom, 16),
            gap: 8,
          }}
        >
          <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700", marginBottom: 4 }}>{title}</Text>
          {items.map((item) => (
            <ActionButton
              key={item.label}
              label={item.label}
              tone={item.danger ? "danger" : "ghost"}
              onPress={() => {
                onClose();
                item.onPress();
              }}
            />
          ))}
          <ActionButton label="Kapat" tone="ghost" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function BackLink({ label = "Geri", onPress }: { label?: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ marginBottom: 8 }}>
      <Text style={{ color: colors.metal, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}
