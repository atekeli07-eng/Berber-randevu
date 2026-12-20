import { Redirect, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "@/src/auth";
import { useColors } from "@/src/theme-context";

export default function ReferralDeepLink() {
  const { ready, session } = useAuth();
  const colors = useColors();
  const params = useLocalSearchParams<{ code: string }>();
  const code = Array.isArray(params.code) ? params.code[0] : params.code;
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.metal} />
      </View>
    );
  }
  const query = code ? `?kod=${encodeURIComponent(code)}` : "";
  if (session) return <Redirect href={`/musteri/randevu-al${query}`} />;
  return <Redirect href={`/musteri/kayit${query}`} />;
}
