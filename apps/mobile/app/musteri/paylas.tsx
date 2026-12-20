import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { headingFont } from "@/src/fonts";
import { ShowcaseComposer } from "@/src/showcase-composer";
import { useColors } from "@/src/theme-context";
import { ActionButton } from "@/src/ui";

export default function CustomerShareScreen() {
  const colors = useColors();
  const router = useRouter();
  const { session } = useAuth();
  const [open, setOpen] = useState(true);

  if (!session) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper, padding: 20, gap: 12 }} edges={["top"]}>
        <Text style={{ color: colors.ink, fontSize: 32, fontFamily: headingFont }}>Paylaş</Text>
        <Text style={{ color: colors.muted, lineHeight: 20 }}>Fotoğraf, kısa video veya hikaye paylaşmak için giriş yapın.</Text>
        <ActionButton label="Giriş yap" onPress={() => router.push("/musteri/giris")} />
        <ActionButton label="Vazgeç" tone="ghost" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ShowcaseComposer
        visible={open}
        mode="customer"
        onClose={() => {
          setOpen(false);
          router.back();
        }}
        onPublished={() => router.replace("/musteri/profil")}
      />
    </View>
  );
}
