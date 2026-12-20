import { describe, expect, it } from "vitest";
import { canCustomerCancel, canHideAppointment } from "./policy";

describe("canCustomerCancel", () => {
  const start = new Date("2026-11-20T10:00:00.000Z");

  it("sınırdan önce iptale izin verir", () => {
    const now = new Date(start.getTime() - 3 * 60 * 60 * 1000);
    expect(canCustomerCancel(start, now, 2)).toBe(true);
  });

  it("sınırın içinde iptali kapatır", () => {
    const now = new Date(start.getTime() - 60 * 60 * 1000);
    expect(canCustomerCancel(start, now, 2)).toBe(false);
  });

  it("tam sınırda iptale izin verir", () => {
    const now = new Date(start.getTime() - 2 * 60 * 60 * 1000);
    expect(canCustomerCancel(start, now, 2)).toBe(true);
  });

  it("sıfır saatte başlangıca kadar açıktır", () => {
    expect(canCustomerCancel(start, new Date(start.getTime() - 1000), 0)).toBe(true);
    expect(canCustomerCancel(start, new Date(start.getTime() + 1000), 0)).toBe(false);
  });
});

describe("canHideAppointment", () => {
  const start = new Date("2026-11-20T10:00:00.000Z");

  it("iptal ve tamamlanan randevuyu gizler", () => {
    expect(canHideAppointment("cancelled", start, start)).toBe(true);
    expect(canHideAppointment("done", start, new Date(start.getTime() - 60_000))).toBe(true);
  });

  it("saati geçmiş rezerve randevuyu gizler", () => {
    expect(canHideAppointment("booked", start, new Date(start.getTime() + 1000))).toBe(true);
  });

  it("yaklaşan rezerve randevuyu gizlemez", () => {
    expect(canHideAppointment("booked", start, new Date(start.getTime() - 1000))).toBe(false);
  });

  it("yaklaşan kapalı saati gizlemez", () => {
    expect(canHideAppointment("blocked", start, new Date(start.getTime() - 1000))).toBe(false);
  });
});
