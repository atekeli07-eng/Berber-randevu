const PROFILE_KEY = "berberimrandevu-musteri";
const APPOINTMENTS_KEY = "berberimrandevu-randevular";

export type DeviceCustomer = {
  name: string;
  phone: string;
};

export type DeviceAppointment = {
  id: string;
  salonSlug: string;
  salonName: string;
  serviceName: string;
  staffName: string;
  startsAt: string;
  endsAt: string;
  customerName: string;
  managePath: string | null;
  preview: boolean;
  serviceId?: string | null;
  staffId?: string | null;
  status?: string | null;
};

function readJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Özel pencerede depolama kapalı olabilir; randevu yine sunucuya yazılır.
  }
}

export function readDeviceCustomer(): DeviceCustomer | null {
  const value = readJson<DeviceCustomer>(PROFILE_KEY);
  if (!value || typeof value.name !== "string" || typeof value.phone !== "string") return null;
  return value;
}

export function writeDeviceCustomer(value: DeviceCustomer) {
  writeJson(PROFILE_KEY, value);
}

export function clearDeviceCustomer() {
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    // Depolama yoksa temizlenecek bir kayıt da yoktur.
  }
}

export function readDeviceAppointments(): DeviceAppointment[] {
  const value = readJson<DeviceAppointment[]>(APPOINTMENTS_KEY);
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item.id === "string" && typeof item.salonSlug === "string");
}

export function rememberDeviceAppointment(item: DeviceAppointment) {
  const rest = readDeviceAppointments().filter((row) => row.id !== item.id);
  writeJson(APPOINTMENTS_KEY, [item, ...rest].slice(0, 30));
}
