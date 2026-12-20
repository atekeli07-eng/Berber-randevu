import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { loadAccess } from "@/src/data";
import { ReelsTab } from "@/src/reels-tab";

export default function SalonReelsScreen() {
  const [salonId, setSalonId] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      void loadAccess()
        .then((access) => setSalonId(access.salon.id))
        .catch(() => undefined);
    }, []),
  );
  return <ReelsTab audience="salon" salonOwnerSalonId={salonId} />;
}
