import { Ionicons } from "@expo/vector-icons";
import { useRef, type ReactNode } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";

const ACTION_WIDTH = 84;

export function SwipeToDeleteRow({
  enabled,
  onDelete,
  children,
}: {
  enabled: boolean;
  onDelete: () => void | Promise<void>;
  children: ReactNode;
}) {
  const swipeRef = useRef<SwipeableMethods>(null);
  const asking = useRef(false);

  function confirmDelete() {
    if (asking.current) return;
    asking.current = true;
    Alert.alert(
      "Randevu silinsin mi?",
      "Bu randevu listenizden kaldırılacak.",
      [
        {
          text: "Vazgeç",
          style: "cancel",
          onPress: () => {
            asking.current = false;
            swipeRef.current?.close();
          },
        },
        {
          text: "Sil",
          style: "destructive",
          onPress: () => {
            asking.current = false;
            void onDelete();
          },
        },
      ],
      {
        onDismiss: () => {
          asking.current = false;
          swipeRef.current?.close();
        },
      },
    );
  }

  if (!enabled) return <>{children}</>;

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      containerStyle={{ borderRadius: 20, overflow: "hidden" }}
      onSwipeableOpen={(direction) => {
        if (direction === "left") confirmDelete();
      }}
      renderRightActions={() => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sil"
          onPress={confirmDelete}
          style={{
            width: ACTION_WIDTH,
            backgroundColor: "#DC2626",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            borderTopRightRadius: 20,
            borderBottomRightRadius: 20,
          }}
        >
          <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>Sil</Text>
        </Pressable>
      )}
    >
      <View>{children}</View>
    </ReanimatedSwipeable>
  );
}
