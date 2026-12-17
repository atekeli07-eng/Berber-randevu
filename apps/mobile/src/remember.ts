import AsyncStorage from "@react-native-async-storage/async-storage";

const REMEMBER_KEY = "berber.remember-me";
const REMEMBER_EMAIL_KEY = "berber.remember-email";

const memory = new Map<string, string>();

/** İşaret yoksa eski sürümdeki gibi oturum diskte kalır. */
export async function readRememberMe(): Promise<boolean> {
  return (await AsyncStorage.getItem(REMEMBER_KEY)) !== "0";
}

export async function readRememberedEmail(): Promise<string> {
  if (!(await readRememberMe())) return "";
  return (await AsyncStorage.getItem(REMEMBER_EMAIL_KEY)) ?? "";
}

export async function writeRememberMe(remember: boolean, email?: string): Promise<void> {
  await AsyncStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
  if (!remember) {
    const keys = await AsyncStorage.getAllKeys();
    const authKeys = keys.filter((key) => key.startsWith("sb-") && key.includes("auth"));
    if (authKeys.length > 0) await AsyncStorage.multiRemove(authKeys);
    await AsyncStorage.removeItem(REMEMBER_EMAIL_KEY);
    return;
  }
  const trimmed = email?.trim();
  if (trimmed) await AsyncStorage.setItem(REMEMBER_EMAIL_KEY, trimmed);
}

/** Şifre yazılmaz. İşaret kapalıyken oturum yalnızca bellekte durur. */
export const sessionStorage = {
  async getItem(key: string): Promise<string | null> {
    if ((await AsyncStorage.getItem(REMEMBER_KEY)) === "0") return memory.get(key) ?? null;
    return AsyncStorage.getItem(key);
  },
  async setItem(key: string, value: string): Promise<void> {
    if ((await AsyncStorage.getItem(REMEMBER_KEY)) === "0") {
      memory.set(key, value);
      await AsyncStorage.removeItem(key);
      return;
    }
    memory.delete(key);
    await AsyncStorage.setItem(key, value);
  },
  async removeItem(key: string): Promise<void> {
    memory.delete(key);
    await AsyncStorage.removeItem(key);
  },
};
