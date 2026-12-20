import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { useAuth } from "./auth";
import { registerUserPush } from "./reminders";

type AppointmentNotice = {
  type?: string;
  role?: string;
};

function noticeData(value: unknown): AppointmentNotice {
  if (!value || typeof value !== "object") return {};
  return value as AppointmentNotice;
}

function routeForRole(role: string | undefined): "/panel/randevu" | "/musteri/randevular" | null {
  if (role === "salon") return "/panel/randevu";
  if (role === "customer") return "/musteri/randevular";
  return null;
}

export function PushBootstrap() {
  const { session } = useAuth();
  const router = useRouter();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (session) void registerUserPush();
  }, [session]);

  useEffect(() => {
    let remove = () => {};
    void (async () => {
      try {
        const Notifications = await import("expo-notifications");
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
          }),
        });
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync("appointments", {
            name: "Randevu bildirimleri",
            importance: Notifications.AndroidImportance.HIGH,
            sound: "default",
          });
        }

        const open = (response: { notification: { request: { identifier: string; content: { data?: unknown } } } } | null) => {
          if (!response) return;
          const data = noticeData(response.notification.request.content.data);
          if (data.type !== "appointment") return;
          const href = routeForRole(data.role);
          if (!href) return;
          if (handled.current === response.notification.request.identifier) return;
          handled.current = response.notification.request.identifier;
          router.push(href);
        };

        const last = await Notifications.getLastNotificationResponseAsync();
        open(last);
        const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
          open(response);
        });
        remove = () => subscription.remove();
      } catch {
        // Web önizlemede bildirim dinleyicisi olmayabilir.
      }
    })();
    return () => remove();
  }, [router]);

  return null;
}
