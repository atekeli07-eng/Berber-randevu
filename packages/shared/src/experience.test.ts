import { describe, expect, it } from "vitest";
import { buildIcs, daySummary, dueReminders, rebookPath, rebookTarget } from "./experience";

const start = new Date("2026-12-16T11:00:00.000Z");

describe("dueReminders", () => {
  it("bir gün kala günlük hatırlatmayı seçer", () => {
    const now = new Date(start.getTime() - 23 * 60 * 60 * 1000);
    expect(dueReminders({ now, startsAt: start, sentDay: false, sentHour: false })).toEqual(["day"]);
  });

  it("bir saat kala yalnız saatlik hatırlatmayı seçer", () => {
    const now = new Date(start.getTime() - 40 * 60 * 1000);
    expect(dueReminders({ now, startsAt: start, sentDay: false, sentHour: false })).toEqual(["hour"]);
  });

  it("gönderilmiş olanı ve geçmiş randevuyu atlar", () => {
    const soon = new Date(start.getTime() - 30 * 60 * 1000);
    expect(dueReminders({ now: soon, startsAt: start, sentDay: true, sentHour: true })).toEqual([]);
    expect(dueReminders({ now: new Date(start.getTime() + 1000), startsAt: start, sentDay: false, sentHour: false })).toEqual([]);
  });

  it("iki gün önceden hiçbir şey seçmez", () => {
    const now = new Date(start.getTime() - 48 * 60 * 60 * 1000);
    expect(dueReminders({ now, startsAt: start, sentDay: false, sentHour: false })).toEqual([]);
  });
});

describe("buildIcs", () => {
  it("başlangıç, bitiş ve başlığı yazar", () => {
    const ics = buildIcs({
      uid: "randevu-1@berberimrandevu",
      title: "Saç kesimi · Sakal & Makas",
      description: "Emre Usta",
      location: "Beyoğlu",
      startsAt: start,
      endsAt: new Date(start.getTime() + 30 * 60 * 1000),
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261216T110000Z");
    expect(ics).toContain("DTEND:20261216T113000Z");
    expect(ics).toContain("SUMMARY:Saç kesimi · Sakal & Makas");
    expect(ics).toContain("END:VCALENDAR");
  });
});

describe("rebookTarget", () => {
  it("hizmet ve çalışanı doldurup tarih adımına gider", () => {
    const target = rebookTarget({ serviceId: "svc-sac", staffId: "st-emre" });
    expect(target).toEqual({ serviceId: "svc-sac", staffId: "st-emre", step: 2 });
    expect(rebookPath("sakal-makas", target)).toBe("/s/sakal-makas?hizmet=svc-sac&calisan=st-emre");
  });
});

describe("daySummary", () => {
  it("bekleyen sayısını, sıradaki müşteriyi ve boş saati verir", () => {
    const now = new Date("2026-12-16T09:00:00.000Z");
    const summary = daySummary({
      now,
      freeSlots: 4,
      appointments: [
        {
          startsAt: "2026-12-16T08:00:00.000Z",
          endsAt: "2026-12-16T08:30:00.000Z",
          status: "booked",
          customerName: "Eski",
          serviceName: "Saç",
        },
        {
          startsAt: "2026-12-16T11:00:00.000Z",
          endsAt: "2026-12-16T11:30:00.000Z",
          status: "booked",
          customerName: "Ayşe Demir",
          serviceName: "Saç kesimi",
        },
        {
          startsAt: "2026-12-16T12:00:00.000Z",
          endsAt: "2026-12-16T12:30:00.000Z",
          status: "cancelled",
          customerName: "İptal",
          serviceName: "Sakal",
        },
      ],
    });
    expect(summary.bookedCount).toBe(2);
    expect(summary.next).toEqual({
      customerName: "Ayşe Demir",
      serviceName: "Saç kesimi",
      startsAt: "2026-12-16T11:00:00.000Z",
    });
    expect(summary.freeSlots).toBe(4);
  });
});
