import {
  CUSTOMER_SLOT_STEP_MINUTES,
  MAX_DAYS_AHEAD,
  MIN_LEAD_MINUTES,
  SLOT_STEP_MINUTES,
} from "./constants";
import type { BlockedInterval, BusyRange, TimeSlot, WorkingInterval } from "./types";
import { addCalendarDays, calendarDateInZone, weekdayIndex, zonedDate } from "./time";

export type AvailableSlotsInput = {
  /** Salonun yerel takvim günü, YYYY-MM-DD. */
  date: string;
  timeZone: string;
  durationMinutes: number;
  workingHours: WorkingInterval[];
  dayOff: boolean;
  /** Yalnızca iptal edilmemiş randevular verilmelidir. */
  busy: BusyRange[];
  /** Personelin o gündeki kısmi kapalı aralıkları. Tam gün izin `dayOff` ile verilir. */
  blockedIntervals?: BlockedInterval[];
  now?: Date;
  stepMinutes?: number;
  minLeadMinutes?: number;
  maxDaysAhead?: number;
};

function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function overlapsBlocked(startMinute: number, endMinute: number, blocks: BlockedInterval[] | undefined): boolean {
  if (!blocks || blocks.length === 0) return false;
  return blocks.some(
    (block) =>
      block.endMinute > block.startMinute &&
      startMinute < block.endMinute &&
      endMinute > block.startMinute,
  );
}

/**
 * Bir personelin seçilen gündeki müsait başlangıç saatleri.
 *
 * Kurallar (veritabanındaki randevu doğrulamasıyla aynıdır):
 * - Aralıklar yarı açıktır: [başlangıç, bitiş).
 * - Başlangıçlar gün içi `stepMinutes` ızgarasına yuvarlanır (varsayılan 15).
 * - Hizmet süresi tek bir çalışma aralığının içine sığmalıdır.
 * - İzin gününde ve geçmişte slot yoktur.
 * - En fazla `maxDaysAhead` gün sonrasına kadar bakılır.
 * - Şu andan `minLeadMinutes` dakika sonrasından önceki saatler elenir.
 */
export function getAvailableSlots(input: AvailableSlotsInput): TimeSlot[] {
  const step = input.stepMinutes ?? SLOT_STEP_MINUTES;
  const lead = input.minLeadMinutes ?? MIN_LEAD_MINUTES;
  const horizon = input.maxDaysAhead ?? MAX_DAYS_AHEAD;
  if (step <= 0 || input.durationMinutes <= 0) {
    throw new Error("Süre pozitif olmalı");
  }
  if (input.dayOff) return [];

  const now = input.now ?? new Date();
  const today = calendarDateInZone(now, input.timeZone);
  const lastDay = addCalendarDays(today, horizon);
  if (input.date < today || input.date > lastDay) return [];

  const dow = weekdayIndex(input.date);
  const intervals = input.workingHours
    .filter(
      (interval) =>
        interval.dayOfWeek === dow &&
        interval.endMinute > interval.startMinute &&
        interval.startMinute >= 0 &&
        interval.endMinute <= 24 * 60,
    )
    .sort((a, b) => a.startMinute - b.startMinute);

  const earliest = now.getTime() + lead * 60_000;
  const seen = new Set<number>();
  const slots: TimeSlot[] = [];

  for (const interval of intervals) {
    let minute = Math.ceil(interval.startMinute / step) * step;
    while (minute + input.durationMinutes <= interval.endMinute) {
      const startsAt = zonedDate(input.date, minute, input.timeZone);
      const endsAt = zonedDate(input.date, minute + input.durationMinutes, input.timeZone);
      const key = startsAt.getTime();
      const blocked =
        overlapsBlocked(minute, minute + input.durationMinutes, input.blockedIntervals) ||
        input.busy.some(
          (range) =>
            range.endsAt > range.startsAt &&
            rangesOverlap(startsAt, endsAt, range.startsAt, range.endsAt),
        );
      if (key >= earliest && !blocked && !seen.has(key)) {
        seen.add(key);
        slots.push({ startsAt, endsAt });
      }
      minute += step;
    }
  }

  slots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return slots;
}

export type BookingStaffDay = {
  staffId: string;
  workingHours: WorkingInterval[];
  dayOff: boolean;
  busy: BusyRange[];
  blockedIntervals?: BlockedInterval[];
};

/** Müşteri ızgarasındaki bir başlangıç. `staffIds` boşsa saat görünür ama seçilemez. */
export type BookingGridSlot = {
  startsAt: Date;
  endsAt: Date;
  staffIds: string[];
};

function intervalsOn(date: string, hours: WorkingInterval[]): WorkingInterval[] {
  const dow = weekdayIndex(date);
  return hours
    .filter(
      (interval) =>
        interval.dayOfWeek === dow &&
        interval.endMinute > interval.startMinute &&
        interval.startMinute >= 0 &&
        interval.endMinute <= 24 * 60,
    )
    .sort((a, b) => a.startMinute - b.startMinute);
}

function inBookingWindow(date: string, timeZone: string, now: Date, maxDaysAhead: number): boolean {
  const today = calendarDateInZone(now, timeZone);
  const lastDay = addCalendarDays(today, maxDaysAhead);
  return date >= today && date <= lastDay;
}

/**
 * Takvimde gün seçilebilir mi?
 * Geçmiş, ufuk dışı, izin ve çalışma saati olmayan günler kapalıdır.
 * Tamamen dolu bir gün açıktır; müşteri kırmızı saatleri görür.
 */
export function isBookingDayOpen(input: {
  date: string;
  timeZone: string;
  staff: Array<Pick<BookingStaffDay, "workingHours" | "dayOff">>;
  now?: Date;
  maxDaysAhead?: number;
}): boolean {
  const now = input.now ?? new Date();
  const horizon = input.maxDaysAhead ?? MAX_DAYS_AHEAD;
  if (!inBookingWindow(input.date, input.timeZone, now, horizon)) return false;
  return input.staff.some((person) => !person.dayOff && intervalsOn(input.date, person.workingHours).length > 0);
}

/**
 * Müşteri saat ızgarası. Varsayılan adım 30 dakikadır.
 * Çalışma saatinin içine düşen her başlangıç listelenir; hizmet sığmıyor,
 * geçmişte ya da doluysa `staffIds` boş kalır.
 * Birden fazla personel verilirse saat, içlerinden biri müsaitse seçilebilir
 * ("Farketmez"). `staffIds` müsait olanları verilen sırayla tutar.
 */
export function getBookingSlotGrid(input: {
  date: string;
  timeZone: string;
  durationMinutes: number;
  staff: BookingStaffDay[];
  now?: Date;
  stepMinutes?: number;
  minLeadMinutes?: number;
  maxDaysAhead?: number;
}): BookingGridSlot[] {
  const step = input.stepMinutes ?? CUSTOMER_SLOT_STEP_MINUTES;
  if (step <= 0 || input.durationMinutes <= 0) {
    throw new Error("Süre pozitif olmalı");
  }
  const now = input.now ?? new Date();
  const horizon = input.maxDaysAhead ?? MAX_DAYS_AHEAD;
  if (!inBookingWindow(input.date, input.timeZone, now, horizon)) return [];

  const availableByStaff = new Map<string, Set<number>>();
  const candidateMinutes = new Set<number>();

  for (const person of input.staff) {
    if (person.dayOff) continue;
    for (const interval of intervalsOn(input.date, person.workingHours)) {
      let minute = Math.ceil(interval.startMinute / step) * step;
      while (minute < interval.endMinute) {
        candidateMinutes.add(minute);
        minute += step;
      }
    }
    const open = getAvailableSlots({
      date: input.date,
      timeZone: input.timeZone,
      durationMinutes: input.durationMinutes,
      workingHours: person.workingHours,
      dayOff: false,
      busy: person.busy,
      blockedIntervals: person.blockedIntervals,
      now,
      stepMinutes: step,
      minLeadMinutes: input.minLeadMinutes,
      maxDaysAhead: horizon,
    });
    availableByStaff.set(person.staffId, new Set(open.map((slot) => slot.startsAt.getTime())));
  }

  return [...candidateMinutes].sort((a, b) => a - b).map((minute) => {
    const startsAt = zonedDate(input.date, minute, input.timeZone);
    const endsAt = zonedDate(input.date, minute + input.durationMinutes, input.timeZone);
    const staffIds = input.staff
      .map((person) => person.staffId)
      .filter((id) => availableByStaff.get(id)?.has(startsAt.getTime()));
    return { startsAt, endsAt, staffIds };
  });
}

export type BlockedRangeInput = {
  startMinute: number;
  endMinute: number;
  /** Personelin o gündeki çalışma aralıkları. Aralıklar yarı açıktır: [başlangıç, bitiş). */
  intervals: Array<{ startMinute: number; endMinute: number }>;
  dayOff: boolean;
};

/**
 * Salonun "Saati kapat" aralığı. `create_blocked_time` ile aynı sınırlar:
 * bitiş başlangıçtan sonra, 15 dakikalık ızgara, 15–480 dakika ve tek bir çalışma aralığının içi.
 */
export function blockedRangeError(input: BlockedRangeInput): string | null {
  if (input.dayOff) return "Bu gün personelin izin günü.";
  if (input.intervals.length === 0) return "Bu gün çalışma saati yok.";
  const { startMinute, endMinute } = input;
  if (
    !Number.isInteger(startMinute) ||
    !Number.isInteger(endMinute) ||
    startMinute % 15 !== 0 ||
    endMinute % 15 !== 0
  ) {
    return "Saat 15 dakikalık aralıklara uymalı.";
  }
  if (endMinute <= startMinute) return "Bitiş, başlangıçtan sonra olmalı.";
  const duration = endMinute - startMinute;
  if (duration < 15 || duration > 480) return "Kapalı süre 15 ile 480 dakika arasında olmalı.";
  const fits = input.intervals.some(
    (interval) => interval.endMinute > interval.startMinute && interval.startMinute <= startMinute && interval.endMinute >= endMinute,
  );
  if (!fits) return "Kapalı aralık çalışma saatlerinin içinde olmalı.";
  return null;
}
