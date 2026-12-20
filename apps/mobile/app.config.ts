import type { ConfigContext, ExpoConfig } from "expo/config";

const projectId = process.env.EAS_PROJECT_ID ?? "634355ec-5603-4efa-a2b7-073e67e9a0c5";

/** src/theme.ts LIGHT_BACKGROUND. Expo yapılandırması TS modülü içe aktaramaz. */
const LIGHT_BACKGROUND = "#F6F3EE";
/** src/theme.ts BRAND_MARK_SIZE. Intro plakasıyla aynı dp. */
const BRAND_MARK_SIZE = 168;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Berberimrandevu",
  slug: "berberimrandevu",
  owner: "atekeli07-eng",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: "berberimrandevu",
  userInterfaceStyle: "light",
  backgroundColor: LIGHT_BACKGROUND,
  primaryColor: "#C6A468",
  ios: {
    bundleIdentifier: "com.berberimrandevu.app",
    appleTeamId: "BT9A8QP734",
    buildNumber: "1",
    supportsTablet: true,
    infoPlist: {
      CFBundleDisplayName: "Berberimrandevu",
      ITSAppUsesNonExemptEncryption: false,
      NSPhotoLibraryUsageDescription: "Salon logosu, kapak, gönderi ve hikaye fotoğrafı seçmek için fotoğraf arşivi kullanılır.",
      NSCameraUsageDescription: "Gönderi ve hikaye için fotoğraf çekmek üzere kamera kullanılır.",
      NSCalendarsUsageDescription: "Randevunuzu telefon takviminize eklemek için takvim izni kullanılır.",
      NSCalendarsFullAccessUsageDescription: "Randevunuzu telefon takviminize eklemek için takvim izni kullanılır.",
      UIUserInterfaceStyle: "Light",
    },
  },
  android: {
    package: "com.berberimrandevu.app",
    versionCode: 1,
    softwareKeyboardLayoutMode: "resize",
    permissions: ["READ_CALENDAR", "WRITE_CALENDAR", "CAMERA"],
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundImage: "./assets/adaptive-icon-background.png",
      backgroundColor: "#000000",
    },
  },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-notifications",
    [
      "expo-calendar",
      {
        calendarPermission: "Randevunuzu telefon takviminize eklemek için takvim izni kullanılır.",
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission: "Salon logosu, kapak, gönderi ve hikaye fotoğrafı seçmek için fotoğraf arşivi kullanılır.",
        cameraPermission: "Gönderi ve hikaye için fotoğraf çekmek üzere kamera kullanılır.",
        microphonePermission: false,
      },
    ],
    [
      "expo-splash-screen",
      {
        // SDK 58 yerel açılışı yalnızca bu eklentiden üretir; üst seviye splash anahtarı kalkmıştır.
        image: "./assets/splash-icon.png",
        backgroundColor: LIGHT_BACKGROUND,
        imageWidth: BRAND_MARK_SIZE,
        resizeMode: "contain",
        ios: {
          image: "./assets/splash-icon.png",
          backgroundColor: LIGHT_BACKGROUND,
          imageWidth: BRAND_MARK_SIZE,
          resizeMode: "contain",
        },
        android: {
          image: "./assets/splash-icon.png",
          backgroundColor: LIGHT_BACKGROUND,
          imageWidth: BRAND_MARK_SIZE,
          resizeMode: "contain",
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
  },
  extra: {
    eas: {
      projectId,
    },
  },
});
