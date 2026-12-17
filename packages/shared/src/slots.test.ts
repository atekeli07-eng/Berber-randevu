import { describe, expect, it } from "vitest";
import { blockedRangeError, getAvailableSlots, getBookingSlotGrid, isBookingDayOpen, type BookingStaffDay } from "./slots";
import { addCalendarDays, weekdayIndex, zonedDate } from "./time";
import type { WorkingInterval } from "./types";

const TZ = "Europe/Istanbul";
const DATE = "2026-11-18";
const NOW = zonedDate(DATE, 8 * 60, TZ);

function hours(startHour: number, endHour: number, day = weekdayIndex(DATE)): WorkingInterval[] {
  return [{ dayOfWeek: day, startMinute: startHour * 60, endMinute: endHour * 60 }];
}

function iso(minute: number, date = DATE): string {
  return zonedDate(date, minute, TZ).toISOString();
}

describe("getAvailableSlots", () => {
  it("çalışma saati içinde 15 dakikalık ızgarada slot üretir", () => {
    const slots = getAvailableSlots({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      workingHours: hours(9, 10),
      dayOff: false,
      busy: [],
      now: NOW,
    });
    expect(slots.map((slot) => slot.startsAt.toISOString())).toEqual([
      iso(9 * 60),
      iso(9 * 60 + 15),
      iso(9 * 60 + 30),
    ]);
    expect(slots[0]?.endsAt.toISOString()).toBe(iso(9 * 60 + 30));
  });

  it("İstanbul saati 09:00'ı UTC 06:00 olarak yazar", () => {
    const slots = getAvailableSlots({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      workingHours: hours(9, 10),
      dayOff: false,
      busy: [],
      now: NOW,
    });
    expect(slots[0]?.startsAt.toISOString()).toBe("2026-11-18T06:00:00.000Z");
  });

  it("bitiş tam sınırda çakışma sayılmaz", () => {
    const slots = getAvailableSlots({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 60,
      workingHours: hours(9, 11),
      dayOff: false,
      busy: [
        {
          startsAt: zonedDate(DATE, 9 * 60, TZ),
          endsAt: zonedDate(DATE, 9 * 60 + 30, TZ),
        },
      ],
      now: NOW,
    });
    expect(slots.map((slot) => slot.startsAt.toISOString())).toEqual([
      iso(9 * 60 + 30),
      iso(9 * 60 + 45),
      iso(10 * 60),
    ]);
  });

  it("öğle arasını aşan slot üretmez", () => {
    const slots = getAvailableSlots({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 60,
      workingHours: [
        { dayOfWeek: weekdayIndex(DATE), startMinute: 9 * 60, endMinute: 12 * 60 },
        { dayOfWeek: weekdayIndex(DATE), startMinute: 13 * 60, endMinute: 17 * 60 },
      ],
      dayOff: false,
      busy: [],
      now: NOW,
    });
    const labels = slots.map((slot) => slot.startsAt.toISOString());
    expect(labels).toContain(iso(11 * 60));
    expect(labels).not.toContain(iso(11 * 60 + 15));
    expect(labels).toContain(iso(13 * 60));
    expect(labels).toContain(iso(16 * 60));
    expect(labels).not.toContain(iso(16 * 60 + 15));
  });

  it("öğle arası kısmi kapalı aralığı slotları kapatır", () => {
    const slots = getAvailableSlots({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      workingHours: hours(11, 15),
      dayOff: false,
      busy: [],
      blockedIntervals: [{ startMinute: 12 * 60, endMinute: 14 * 60 }],
      now: NOW,
    });
    const labels = slots.map((slot) => slot.startsAt.toISOString());
    expect(labels).toContain(iso(11 * 60));
    expect(labels).toContain(iso(11 * 60 + 15));
    expect(labels).not.toContain(iso(11 * 60 + 45));
    expect(labels).not.toContain(iso(12 * 60));
    expect(labels).not.toContain(iso(13 * 60 + 30));
    expect(labels).toContain(iso(14 * 60));
    expect(labels).not.toContain(iso(14 * 60 + 45));
  });

  it("09:10 başlangıcı 09:15 ızgarasına yuvarlanır", () => {
    const slots = getAvailableSlots({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      workingHours: [{ dayOfWeek: weekdayIndex(DATE), startMinute: 9 * 60 + 10, endMinute: 10 * 60 }],
      dayOff: false,
      busy: [],
      now: NOW,
    });
    expect(slots.map((slot) => slot.startsAt.toISOString())).toEqual([
      iso(9 * 60 + 15),
      iso(9 * 60 + 30),
    ]);
  });

  it("izin gününde ve çalışma saati olmayan günde boş döner", () => {
    expect(
      getAvailableSlots({
        date: DATE,
        timeZone: TZ,
        durationMinutes: 30,
        workingHours: hours(9, 18),
        dayOff: true,
        busy: [],
        now: NOW,
      }),
    ).toEqual([]);

    expect(
      getAvailableSlots({
        date: DATE,
        timeZone: TZ,
        durationMinutes: 30,
        workingHours: hours(9, 18, (weekdayIndex(DATE) + 1) % 7),
        dayOff: false,
        busy: [],
        now: NOW,
      }),
    ).toEqual([]);
  });

  it("geçmiş günü ve 60 günden sonrasını kapatır", () => {
    const past = addCalendarDays(DATE, -1);
    const last = addCalendarDays(DATE, 60);
    const after = addCalendarDays(DATE, 61);
    const allWeek = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      dayOfWeek,
      startMinute: 9 * 60,
      endMinute: 12 * 60,
    }));
    expect(
      getAvailableSlots({
        date: past,
        timeZone: TZ,
        durationMinutes: 30,
        workingHours: allWeek,
        dayOff: false,
        busy: [],
        now: NOW,
      }),
    ).toEqual([]);
    expect(
      getAvailableSlots({
        date: last,
        timeZone: TZ,
        durationMinutes: 30,
        workingHours: allWeek,
        dayOff: false,
        busy: [],
        now: NOW,
      }).length,
    ).toBeGreaterThan(0);
    expect(
      getAvailableSlots({
        date: after,
        timeZone: TZ,
        durationMinutes: 30,
        workingHours: allWeek,
        dayOff: false,
        busy: [],
        now: NOW,
      }),
    ).toEqual([]);
  });

  it("bugün için yakın geçmiş saatleri eler", () => {
    const now = zonedDate(DATE, 10 * 60, TZ);
    const slots = getAvailableSlots({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      workingHours: hours(9, 12),
      dayOff: false,
      busy: [],
      now,
      minLeadMinutes: 15,
    });
    expect(slots[0]?.startsAt.toISOString()).toBe(iso(10 * 60 + 15));
    expect(slots.at(-1)?.startsAt.toISOString()).toBe(iso(11 * 60 + 30));
  });

  it("çakışan çalışma aralıklarında aynı saati bir kez verir", () => {
    const dow = weekdayIndex(DATE);
    const slots = getAvailableSlots({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      workingHours: [
        { dayOfWeek: dow, startMinute: 9 * 60, endMinute: 11 * 60 },
        { dayOfWeek: dow, startMinute: 10 * 60, endMinute: 12 * 60 },
      ],
      dayOff: false,
      busy: [],
      now: NOW,
    });
    const keys = slots.map((slot) => slot.startsAt.toISOString());
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(iso(10 * 60));
  });

  it("aralıktan uzun hizmet için slot üretmez", () => {
    expect(
      getAvailableSlots({
        date: DATE,
        timeZone: TZ,
        durationMinutes: 90,
        workingHours: hours(9, 10),
        dayOff: false,
        busy: [],
        now: NOW,
      }),
    ).toEqual([]);
  });
});

function staffDay(
  staffId: string,
  startHour: number,
  endHour: number,
  busy: BookingStaffDay["busy"] = [],
  dayOff = false,
): BookingStaffDay {
  return {
    staffId,
    workingHours: hours(startHour, endHour),
    dayOff,
    busy,
  };
}

describe("getBookingSlotGrid", () => {
  it("30 dakikalık ızgarada dolu saati de gösterir ama seçilemez kılar", () => {
    const grid = getBookingSlotGrid({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      staff: [
        staffDay("emre", 9, 11, [
          {
            startsAt: zonedDate(DATE, 9 * 60, TZ),
            endsAt: zonedDate(DATE, 9 * 60 + 30, TZ),
          },
        ]),
      ],
      now: NOW,
    });
    expect(grid.map((slot) => [slot.startsAt.toISOString(), slot.staffIds])).toEqual([
      [iso(9 * 60), []],
      [iso(9 * 60 + 30), ["emre"]],
      [iso(10 * 60), ["emre"]],
      [iso(10 * 60 + 30), ["emre"]],
    ]);
  });

  it("hizmet süresi çakışan veya vardiyaya sığmayan saati kapatır", () => {
    const grid = getBookingSlotGrid({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 60,
      staff: [
        staffDay("emre", 9, 11, [
          {
            startsAt: zonedDate(DATE, 9 * 60, TZ),
            endsAt: zonedDate(DATE, 9 * 60 + 45, TZ),
          },
        ]),
      ],
      now: NOW,
    });
    const at = (minute: number) => grid.find((slot) => slot.startsAt.toISOString() === iso(minute));
    expect(at(9 * 60)?.staffIds).toEqual([]);
    expect(at(9 * 60 + 30)?.staffIds).toEqual([]);
    expect(at(10 * 60)?.staffIds).toEqual(["emre"]);
    expect(at(10 * 60 + 30)?.staffIds).toEqual([]);
  });

  it("öğle arasını ızgaraya koymaz", () => {
    const dow = weekdayIndex(DATE);
    const grid = getBookingSlotGrid({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      staff: [
        {
          staffId: "emre",
          workingHours: [
            { dayOfWeek: dow, startMinute: 9 * 60, endMinute: 12 * 60 },
            { dayOfWeek: dow, startMinute: 13 * 60, endMinute: 15 * 60 },
          ],
          dayOff: false,
          busy: [],
        },
      ],
      now: NOW,
    });
    const labels = grid.map((slot) => slot.startsAt.toISOString());
    expect(labels).toContain(iso(11 * 60 + 30));
    expect(labels).not.toContain(iso(12 * 60));
    expect(labels).not.toContain(iso(12 * 60 + 30));
    expect(labels).toContain(iso(13 * 60));
  });

  it("Farketmez: saat herhangi bir personel boşsa açıktır ve yalnız boş olanlara yazılır", () => {
    const grid = getBookingSlotGrid({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      staff: [
        staffDay("emre", 9, 11, [
          {
            startsAt: zonedDate(DATE, 9 * 60, TZ),
            endsAt: zonedDate(DATE, 10 * 60, TZ),
          },
        ]),
        staffDay("kerem", 9, 11),
      ],
      now: NOW,
    });
    const nine = grid.find((slot) => slot.startsAt.toISOString() === iso(9 * 60));
    const ten = grid.find((slot) => slot.startsAt.toISOString() === iso(10 * 60));
    expect(nine?.staffIds).toEqual(["kerem"]);
    expect(ten?.staffIds).toEqual(["emre", "kerem"]);
  });

  it("herkes doluysa saati kırmızıda bırakır", () => {
    const busy = [
      {
        startsAt: zonedDate(DATE, 9 * 60, TZ),
        endsAt: zonedDate(DATE, 11 * 60, TZ),
      },
    ];
    const grid = getBookingSlotGrid({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      staff: [staffDay("emre", 9, 11, busy), staffDay("kerem", 9, 11, busy)],
      now: NOW,
    });
    expect(grid.length).toBeGreaterThan(0);
    expect(grid.every((slot) => slot.staffIds.length === 0)).toBe(true);
    expect(
      isBookingDayOpen({
        date: DATE,
        timeZone: TZ,
        staff: [staffDay("emre", 9, 11, busy), staffDay("kerem", 9, 11, busy)],
        now: NOW,
      }),
    ).toBe(true);
  });

  it("izinli personeli saymaz; herkes izinliyse günü kapatır", () => {
    const grid = getBookingSlotGrid({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      staff: [staffDay("emre", 9, 11, [], true), staffDay("kerem", 9, 11)],
      now: NOW,
    });
    expect(grid[0]?.staffIds).toEqual(["kerem"]);
    expect(
      isBookingDayOpen({
        date: DATE,
        timeZone: TZ,
        staff: [staffDay("emre", 9, 11, [], true)],
        now: NOW,
      }),
    ).toBe(false);
  });

  it("bugünün geçmiş saatlerini listeler ama seçilemez kılar", () => {
    const now = zonedDate(DATE, 10 * 60, TZ);
    const grid = getBookingSlotGrid({
      date: DATE,
      timeZone: TZ,
      durationMinutes: 30,
      staff: [staffDay("emre", 9, 12)],
      now,
      minLeadMinutes: 15,
    });
    const at = (minute: number) => grid.find((slot) => slot.startsAt.toISOString() === iso(minute));
    expect(at(9 * 60)?.staffIds).toEqual([]);
    expect(at(10 * 60)?.staffIds).toEqual([]);
    expect(at(10 * 60 + 30)?.staffIds).toEqual(["emre"]);
  });

  it("geçmiş günü ve kapalı hafta gününü açmaz", () => {
    expect(
      isBookingDayOpen({
        date: addCalendarDays(DATE, -1),
        timeZone: TZ,
        staff: [staffDay("emre", 9, 18)],
        now: NOW,
      }),
    ).toBe(false);
    const otherDay = (weekdayIndex(DATE) + 1) % 7;
    expect(
      isBookingDayOpen({
        date: DATE,
        timeZone: TZ,
        staff: [
          {
            workingHours: [{ dayOfWeek: otherDay, startMinute: 9 * 60, endMinute: 18 * 60 }],
            dayOff: false,
          },
        ],
        now: NOW,
      }),
    ).toBe(false);
  });
});

describe("blockedRangeError", () => {
  const intervals = [
    { startMinute: 9 * 60, endMinute: 12 * 60 },
    { startMinute: 13 * 60, endMinute: 18 * 60 },
  ];

  it("tek çalışma aralığının içindeki aralığı kabul eder", () => {
    expect(blockedRangeError({ startMinute: 9 * 60, endMinute: 10 * 60 + 30, intervals, dayOff: false })).toBeNull();
  });

  it("bitiş başlangıçtan sonra olmalı", () => {
    expect(blockedRangeError({ startMinute: 10 * 60, endMinute: 10 * 60, intervals, dayOff: false })).toBe(
      "Bitiş, başlangıçtan sonra olmalı.",
    );
  });

  it("öğle arasını aşan aralığı reddeder", () => {
    expect(blockedRangeError({ startMinute: 11 * 60 + 30, endMinute: 13 * 60 + 30, intervals, dayOff: false })).toBe(
      "Kapalı aralık çalışma saatlerinin içinde olmalı.",
    );
  });

  it("izin gününü ve boş takvimi ayırır", () => {
    expect(blockedRangeError({ startMinute: 9 * 60, endMinute: 10 * 60, intervals, dayOff: true })).toBe(
      "Bu gün personelin izin günü.",
    );
    expect(blockedRangeError({ startMinute: 9 * 60, endMinute: 10 * 60, intervals: [], dayOff: false })).toBe(
      "Bu gün çalışma saati yok.",
    );
  });

  it("15 dakikalık ızgara ve süre sınırını uygular", () => {
    expect(blockedRangeError({ startMinute: 9 * 60 + 10, endMinute: 10 * 60, intervals, dayOff: false })).toBe(
      "Saat 15 dakikalık aralıklara uymalı.",
    );
    expect(blockedRangeError({ startMinute: 9 * 60, endMinute: 18 * 60, intervals: [{ startMinute: 0, endMinute: 24 * 60 }], dayOff: false })).toBe(
      "Kapalı süre 15 ile 480 dakika arasında olmalı.",
    );
  });
});
