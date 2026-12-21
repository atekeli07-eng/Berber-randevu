"use client";

import {
  MAX_DAYS_AHEAD,
  calendarDateInZone,
  formatDateLine,
  formatLongDate,
  formatSlotTime,
  formatTurkishMobile,
  getBookingSlotGrid,
  buildIcs,
  directionsHref,
  instagramUrl,
  isBookingDayOpen,
  rebookPath,
  rebookTarget,
  normalizePersonName,
  normalizeTurkishMobile,
  toTelHref,
  whatsAppHref,
  shouldOfferAddToHome,
  type BookAppointmentResult,
  type BookingStaffDay,
  type DayOff,
  type Salon,
  type Service,
  type Staff,
  type WorkingHour,
} from "@berber/shared";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  clearDeviceCustomer,
  readDeviceAppointments,
  readDeviceCustomer,
  rememberDeviceAppointment,
  writeDeviceCustomer,
  type DeviceAppointment,
} from "@/lib/device-bookings";
import { HideAppointmentButton } from "./hide-appointment";
import { translateError } from "@/lib/errors";
import {
  CalendarIcon,
  ClockIcon,
  DownloadIcon,
  InstagramIcon,
  PersonIcon,
  PhoneIcon,
  ScissorsIcon,
  UserIcon,
} from "./booking-icons";
import { MonthCalendar } from "./month-calendar";
import { ThemeIconButton } from "./theme-toggle";
import { ConsentCheck, Notice, cx, inputClass } from "./ui";

export type BusyRow = { staff_id: string; starts_at: string; ends_at: string };

const ANY_STAFF = "any";
const STEP_META = [
  { title: "Hizmet Seçin", hint: "Almak istediğiniz hizmeti seçin", Icon: ScissorsIcon },
  { title: "Çalışan Seçin", hint: "Randevunuz için berberinizi seçin", Icon: PersonIcon },
  { title: "Tarih Seçin", hint: "Randevu tarihini seçin", Icon: CalendarIcon },
  { title: "Saat Seçin", hint: "", Icon: ClockIcon },
  { title: "Bilgileriniz", hint: "Adınızı ve telefon numaranızı girin", Icon: UserIcon },
] as const;

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function BookingWizard({
  salon,
  services,
  staff,
  workingHours,
  daysOff,
  busy,
  onBook,
  preview = false,
  closed = false,
  logoUrl = null,
  turnstileSiteKey = null,
  account = null,
  initialServiceId = null,
  initialStaffId = null,
  initialStep = 0,
}: {
  salon: Salon;
  services: Service[];
  staff: Staff[];
  workingHours: WorkingHour[];
  daysOff: DayOff[];
  busy: BusyRow[];
  onBook: (input: {
    staffId: string;
    serviceId: string;
    startsAt: Date;
    customerName: string;
    customerPhone: string;
    consent: boolean;
    captchaToken: string | null;
  }) => Promise<BookAppointmentResult>;
  preview?: boolean;
  closed?: boolean;
  logoUrl?: string | null;
  turnstileSiteKey?: string | null;
  /** Giriş yapmış müşteri. Ad ve telefon dolar; randevular hesaptan gelir. */
  account?: { name: string; phone: string; appointments: DeviceAppointment[] } | null;
  initialServiceId?: string | null;
  initialStaffId?: string | null;
  initialStep?: number;
}) {
  const [now] = useState(() => new Date());
  const rebook = Boolean(initialServiceId && initialStaffId);
  const [step, setStep] = useState(rebook ? initialStep : 0);
  const [view, setView] = useState<"book" | "mine">("book");
  const [serviceId, setServiceId] = useState<string | null>(rebook ? initialServiceId : null);
  const [staffId, setStaffId] = useState<string | null>(rebook ? initialStaffId : null);
  const [date, setDate] = useState<string | null>(null);
  const [slotIso, setSlotIso] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [consentInvalid, setConsentInvalid] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<BookAppointmentResult | null>(null);
  const [appointments, setAppointments] = useState<DeviceAppointment[]>([]);
  const [offerInstall, setOfferInstall] = useState(false);
  const [installHelp, setInstallHelp] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);

  const service = services.find((item) => item.id === serviceId) ?? null;
  const barber = staff.find((item) => item.id === staffId) ?? null;
  const anyStaff = staffId === ANY_STAFF;

  const accountRef = useRef(account);
  accountRef.current = account;
  useEffect(() => {
    const current = accountRef.current;
    if (current?.name) {
      setName(current.name);
      setPhone(current.phone);
    } else {
      const profile = readDeviceCustomer();
      if (profile) {
        setName(profile.name);
        setPhone(profile.phone);
      }
    }
    const local = readDeviceAppointments();
    const remote = current?.appointments ?? [];
    const seen = new Set(remote.map((item) => item.id));
    setAppointments([...remote, ...local.filter((item) => !seen.has(item.id))]);
  }, [account?.name, account?.phone]);

  useEffect(() => {
    const read = () => {
      const nav = navigator as Navigator & { standalone?: boolean };
      setOfferInstall(
        shouldOfferAddToHome({
          userAgent: navigator.userAgent,
          standalone: window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true,
          maxTouchPoints: navigator.maxTouchPoints,
        }),
      );
    };
    read();
    const media = window.matchMedia("(display-mode: standalone)");
    media.addEventListener("change", read);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => {
      media.removeEventListener("change", read);
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, []);

  const roster = useMemo<BookingStaffDay[]>(() => {
    const people = anyStaff || !staffId ? staff : staff.filter((person) => person.id === staffId);
    return people.map((person) => ({
      staffId: person.id,
      workingHours: workingHours
        .filter((row) => row.staff_id === person.id)
        .map((row) => ({
          dayOfWeek: row.day_of_week,
          startMinute: row.start_minute,
          endMinute: row.end_minute,
        })),
      dayOff: false,
      busy: busy
        .filter((row) => row.staff_id === person.id)
        .map((row) => ({ startsAt: new Date(row.starts_at), endsAt: new Date(row.ends_at) })),
    }));
  }, [anyStaff, staffId, staff, workingHours, busy]);

  const dayStaff = useMemo<BookingStaffDay[]>(
    () =>
      roster.map((person) => ({
        ...person,
        dayOff: date ? daysOff.some((row) => row.staff_id === person.staffId && row.off_date === date) : false,
      })),
    [roster, daysOff, date],
  );

  const grid = useMemo(() => {
    if (!service || !date) return [];
    return getBookingSlotGrid({
      date,
      timeZone: salon.timezone,
      durationMinutes: service.duration_minutes,
      staff: dayStaff,
      now,
    });
  }, [service, date, salon.timezone, dayStaff, now]);

  function dayOpen(day: string): boolean {
    const people = roster.map((person) => ({
      ...person,
      dayOff: daysOff.some((row) => row.staff_id === person.staffId && row.off_date === day),
    }));
    return isBookingDayOpen({ date: day, timeZone: salon.timezone, staff: people, now });
  }

  function remember(booked: BookAppointmentResult, cleanPhone: string) {
    writeDeviceCustomer({ name: booked.customer_name, phone: cleanPhone });
    rememberDeviceAppointment({
      id: booked.id,
      salonSlug: salon.slug,
      salonName: booked.salon_name,
      serviceName: booked.service_name,
      staffName: booked.staff_name,
      startsAt: booked.starts_at,
      endsAt: booked.ends_at,
      customerName: booked.customer_name,
      managePath: preview ? "/onizleme/iptal" : booked.manage_token ? `/r/${booked.manage_token}` : null,
      preview,
    });
    setAppointments(readDeviceAppointments());
    setResult(booked);
  }

  async function submit() {
    if (!service || !slotIso) return;
    const cleanName = normalizePersonName(name);
    const cleanPhone = normalizeTurkishMobile(phone);
    if (!cleanName) {
      setError("Ad soyad en az 2 harf olmalı.");
      return;
    }
    if (!cleanPhone) {
      setError("Cep telefonunu 05xx xxx xx xx biçiminde girin.");
      return;
    }
    if (!consent) {
      setConsentInvalid(true);
      setError(null);
      return;
    }
    if (turnstileSiteKey && !captchaToken) {
      setError("Doğrulama kutusunu işaretleyin.");
      return;
    }
    const chosen = grid.find((slot) => slot.startsAt.toISOString() === slotIso);
    const candidates = (chosen?.staffIds ?? []).filter((id) => anyStaff || id === staffId);
    if (candidates.length === 0) {
      setError("Bu saat doldu. Başka bir saat seçin.");
      return;
    }
    setPending(true);
    setError(null);
    let lastError: unknown = null;
    for (let index = 0; index < candidates.length; index += 1) {
      const id = candidates[index]!;
      try {
        const booked = await onBook({
          staffId: id,
          serviceId: service.id,
          startsAt: new Date(slotIso),
          customerName: cleanName,
          customerPhone: cleanPhone,
          consent,
          captchaToken,
        });
        remember(booked, cleanPhone);
        setPending(false);
        return;
      } catch (caught) {
        lastError = caught;
        const more = index < candidates.length - 1;
        if (more && isSlotTaken(caught)) continue;
        break;
      }
    }
    setError(translateError(lastError));
    setPending(false);
  }

  const mine = appointments
    .filter((item) => item.salonSlug === salon.slug)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const subtitle = salonSubtitle(salon.description);

  return (
    <div className="motion-soft">
      <div className="flex items-center justify-between gap-3 pt-3">
        <button
          type="button"
          onClick={() => setView("mine")}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink"
        >
          <CalendarIcon className="h-4 w-4 text-muted" />
          Randevularım
        </button>
        <div className="flex items-center gap-2">
          <ThemeIconButton />
          {account ? (
            <Link href="/musteri" className="rounded-full border border-line bg-card px-3 py-2 text-sm font-medium">
              Hesabım
            </Link>
          ) : (
            <Link href="/musteri/giris" className="rounded-full px-2 py-2 text-sm text-muted">
              Giriş
            </Link>
          )}
          <Link
            href="/giris"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-sm font-medium"
          >
            <PersonIcon className="h-4 w-4" />
            Admin
          </Link>
        </div>
      </div>

      <header className="px-2 pb-2 pt-6 text-center">
        <div className="mx-auto flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[#020203] ring-2 ring-metal/50">
          {logoUrl ? (
            <img src={logoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="font-serif text-4xl text-metal">{salon.name.slice(0, 1)}</span>
          )}
        </div>
        <h1 className="mt-5 font-serif text-4xl font-semibold tracking-tight text-metal">{salon.name}</h1>
        {subtitle ? (
          <p className={cx("mx-auto mt-1 max-w-xs text-muted", subtitle.short ? "text-[11px] font-medium tracking-[0.22em]" : "text-sm leading-5")}>
            {subtitle.text}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {offerInstall ? (
            <button
              type="button"
              onClick={() => setInstallHelp(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-metal bg-card px-2.5 py-2 text-[13px] font-semibold text-metal"
            >
              <DownloadIcon />
              Ana Ekrana Ekle
            </button>
          ) : null}
          {salon.instagram ? (
            <a
              href={instagramUrl(salon.instagram)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#e1306c] px-2.5 py-2 text-[13px] font-semibold text-white"
            >
              <InstagramIcon />
              Instagram&apos;da Takip Et
            </a>
          ) : null}
        </div>
        <SalonContacts salon={salon} />
      </header>

      {view === "mine" ? (
        <MyAppointments
          signedIn={Boolean(account)}
          items={mine}
          timeZone={salon.timezone}
          onBack={() => setView("book")}
        />
      ) : result ? (
        <SuccessCard
          result={result}
          timeZone={salon.timezone}
          preview={preview}
          signedIn={Boolean(account)}
          onMine={() => setView("mine")}
        />
      ) : closed || services.length === 0 || staff.length === 0 ? (
        <p className="mt-8 rounded-3xl border border-line bg-card px-5 py-6 text-center text-sm leading-6">
          {closed
            ? "Bu salon şu anda online randevu almıyor."
            : "Bu salon henüz randevu açmıyor. Biraz sonra tekrar bakın."}
        </p>
      ) : (
        <div className="mt-6">
          <ol className="flex items-center justify-center">
            {STEP_META.map((item, index) => {
              const done = index < step;
              const current = index === step;
              const Icon = item.Icon;
              return (
                <li key={item.title} className="flex items-center">
                  {index > 0 ? (
                    <span className={cx("h-px w-4 sm:w-6", index <= step ? "bg-metal/70" : "bg-line")} />
                  ) : null}
                  <button
                    type="button"
                    aria-current={current ? "step" : undefined}
                    aria-label={item.title}
                    disabled={index > step}
                    onClick={() => {
                      if (index <= step) {
                        setError(null);
                        setStep(index);
                      }
                    }}
                    className={cx(
                      "flex h-10 w-10 items-center justify-center rounded-full border",
                      current && "border-metal bg-metal text-on-gold",
                      done && "border-transparent bg-metal/20 text-metal",
                      !current && !done && "border-line bg-card text-muted",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="mt-6 text-center">
            <h2 className="font-serif text-4xl font-semibold tracking-tight">{STEP_META[step]?.title}</h2>
            <p className="mt-1 text-sm text-muted">
              {step === 3 && date
                ? `${formatDateLine(date)} • ${anyStaff ? "Farketmez" : (barber?.name ?? "Berber")}`
                : STEP_META[step]?.hint}
            </p>
          </div>

          <div key={step} className="step-fade mt-6">
            {step === 0 ? (
              <div className="space-y-3">
                {services.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setServiceId(item.id);
                      setSlotIso(null);
                      setError(null);
                      setStep(1);
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card px-4 py-4 text-left shadow-[0_1px_2px_rgba(2,2,3,0.04)]"
                  >
                    <ScissorsIcon className="h-5 w-5 shrink-0 text-metal" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{item.name}</span>
                      <span className="mt-0.5 flex items-center gap-1 text-sm text-muted">
                        <ClockIcon className="h-3.5 w-3.5" />
                        {item.duration_minutes} dakika
                      </span>
                    </span>
                    <span className="font-semibold text-metal">{priceLabel(item.price_kurus)}</span>
                  </button>
                ))}
              </div>
            ) : null}

            {step === 1 ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setStaffId(ANY_STAFF);
                    setDate(null);
                    setSlotIso(null);
                    setError(null);
                    setStep(2);
                  }}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-2xl border bg-card px-4 py-4 text-left shadow-[0_1px_2px_rgba(2,2,3,0.04)]",
                    anyStaff ? "border-metal" : "border-line",
                  )}
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-paper text-muted">
                    <PersonIcon />
                  </span>
                  <span>
                    <span className="block font-semibold">Farketmez</span>
                    <span className="text-sm text-muted">Müsait berbere otomatik yönlendirilir</span>
                  </span>
                </button>
                {staff.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setStaffId(item.id);
                      setDate(null);
                      setSlotIso(null);
                      setError(null);
                      setStep(2);
                    }}
                    className={cx(
                      "flex w-full items-center gap-3 rounded-2xl border bg-card px-4 py-4 text-left shadow-[0_1px_2px_rgba(2,2,3,0.04)]",
                      item.id === staffId ? "border-metal" : "border-line",
                    )}
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#020203] text-sm font-semibold text-metal">
                      {initials(item.name)}
                    </span>
                    <span>
                      <span className="block font-semibold">{item.name}</span>
                      <span className="text-sm text-muted">{item.title || "Berber"}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : null}

            {step === 2 ? (
              <div className="rounded-3xl border border-line bg-card px-3 py-4 shadow-[0_1px_2px_rgba(2,2,3,0.04)]">
                <MonthCalendar
                  today={calendarDateInZone(now, salon.timezone)}
                  selected={date}
                  weekStartsOn="sunday"
                  titleClassName="font-serif text-2xl font-semibold"
                  isAvailable={dayOpen}
                  onSelect={(next) => {
                    setDate(next);
                    setSlotIso(null);
                    setError(null);
                    setStep(3);
                  }}
                />
              </div>
            ) : null}

            {step === 3 ? (
              grid.length === 0 ? (
                <Notice>Bu gün için saat yok. Başka bir gün seçin.</Notice>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {grid.map((slot) => {
                    const iso = slot.startsAt.toISOString();
                    const open = slot.staffIds.length > 0;
                    const selected = slotIso === iso;
                    return (
                      <button
                        key={iso}
                        type="button"
                        disabled={!open}
                        onClick={() => {
                          setSlotIso(iso);
                          setError(null);
                          setStep(4);
                        }}
                        className={cx(
                          "h-12 rounded-xl border text-sm font-semibold",
                          !open && "border-transparent bg-bad-soft text-bad line-through",
                          open && !selected && "border-line bg-card text-ink",
                          open && selected && "border-metal bg-metal text-on-gold no-underline",
                        )}
                      >
                        {formatSlotTime(slot.startsAt, salon.timezone)}
                      </button>
                    );
                  })}
                </div>
              )
            ) : null}

            {step === 4 && service && slotIso ? (
              <div className="space-y-4">
                <div className="space-y-4 rounded-3xl border border-line bg-card px-4 py-5 shadow-[0_1px_2px_rgba(2,2,3,0.04)]">
                  <label className="block">
                    <span className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
                      <UserIcon className="h-4 w-4 text-muted" />
                      Ad Soyad
                    </span>
                    <input
                      className={inputClass}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      autoComplete="name"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
                      <PhoneIcon className="h-4 w-4 text-muted" />
                      Telefon
                    </span>
                    <input
                      className={inputClass}
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="05xx xxx xx xx"
                    />
                  </label>
                  {normalizeTurkishMobile(phone) ? (
                    <p className="-mt-2 text-xs text-muted">{formatTurkishMobile(phone)}</p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setName("");
                      setPhone("");
                      setConsent(false);
                      clearDeviceCustomer();
                    }}
                    className="text-left text-xs text-muted underline-offset-2 hover:underline"
                  >
                    Farklı kişi için bilgileri temizle
                  </button>
                  <ConsentCheck
                    checked={consent}
                    invalid={consentInvalid}
                    onChange={(value) => {
                      setConsent(value);
                      if (value) {
                        setConsentInvalid(false);
                        setError(null);
                      }
                    }}
                    label={
                      <>
                        Randevu oluşturmak amacıyla ad ve telefon bilgilerimin {salon.name} tarafından işlenmesini kabul
                        ediyorum. Bilgileriniz yalnızca randevu takibi ve hatırlatma amacıyla kullanılır, üçüncü kişilerle
                        paylaşılmaz.
                      </>
                    }
                    extra={
                      <Link href="/kvkk" className="mt-1 inline-block font-semibold underline" target="_blank">
                        KVKK metnini oku
                      </Link>
                    }
                  />
                  {turnstileSiteKey ? <Turnstile siteKey={turnstileSiteKey} onToken={setCaptchaToken} /> : null}
                </div>
                {error ? <Notice>{error}</Notice> : null}
                <button
                  type="button"
                  disabled={pending}
                  onClick={submit}
                  className="inline-flex h-12 w-full items-center justify-center rounded-full bg-metal text-sm font-semibold text-on-gold disabled:opacity-50"
                >
                  {pending ? "Kaydediliyor…" : "Randevuyu onayla"}
                </button>
              </div>
            ) : null}
          </div>

          {error && step !== 4 ? <div className="mt-3"><Notice>{error}</Notice></div> : null}

          {step > 0 ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((value) => value - 1);
              }}
              className="mt-4 inline-flex items-center gap-1 text-sm text-muted"
            >
              <span aria-hidden>←</span> Geri
            </button>
          ) : null}
          <p className="sr-only">En fazla {MAX_DAYS_AHEAD} gün sonrasına kadar randevu alınabilir.</p>
        </div>
      )}

      {installHelp ? (
        <InstallDialog
          event={installEvent}
          onClose={() => setInstallHelp(false)}
          onAccepted={() => {
            setOfferInstall(false);
            setInstallHelp(false);
          }}
        />
      ) : null}
    </div>
  );
}

function MyAppointments({
  items,
  timeZone,
  signedIn,
  onBack,
}: {
  items: DeviceAppointment[];
  timeZone: string;
  signedIn: boolean;
  onBack: () => void;
}) {
  return (
    <section className="mt-6">
      <h2 className="text-center font-serif text-4xl font-semibold">Randevularım</h2>
      <p className="mt-1 text-center text-sm text-muted">Bu cihazda aldığınız randevular</p>
      {items.length === 0 ? (
        <p className="mt-6 rounded-3xl border border-line bg-card px-5 py-6 text-center text-sm text-muted">
          Bu cihazda kayıtlı randevunuz yok.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-2xl border border-line bg-card px-4 py-4 text-sm">
              <p className="font-semibold">{item.serviceName}</p>
              <p className="mt-1 text-muted">
                {formatLongDate(new Date(item.startsAt), timeZone)} · {formatSlotTime(new Date(item.startsAt), timeZone)}
              </p>
              <p className="text-muted">{item.staffName}</p>
              {item.preview ? <p className="mt-2 text-xs text-gold">Örnek kayıt, salona iletilmedi.</p> : null}
              {item.managePath ? (
                <Link href={item.managePath} className="mt-2 inline-block font-semibold text-metal">
                  Görüntüle veya iptal et
                </Link>
              ) : null}
              <AddToCalendar
                title={`${item.serviceName} · ${item.salonName}`}
                description={item.staffName}
                location={item.salonName}
                startsAt={item.startsAt}
                endsAt={item.endsAt}
                uid={`${item.id}@berberimrandevu`}
              />
              {item.serviceId && item.staffId && new Date(item.endsAt).getTime() < Date.now() ? (
                <Link href={rebookPath(item.salonSlug, rebookTarget({ serviceId: item.serviceId, staffId: item.staffId }))} className="mt-2 block font-semibold text-metal">
                  Tekrar randevu al
                </Link>
              ) : null}
              {signedIn && !item.preview && item.status ? (
                <HideAppointmentButton id={item.id} side="customer" status={item.status} startsAt={item.startsAt} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={onBack} className="mt-4 inline-flex items-center gap-1 text-sm text-muted">
        <span aria-hidden>←</span> Geri
      </button>
    </section>
  );
}

function SuccessCard({
  result,
  timeZone,
  preview,
  signedIn,
  onMine,
}: {
  result: BookAppointmentResult;
  timeZone: string;
  preview: boolean;
  signedIn: boolean;
  onMine: () => void;
}) {
  return (
    <section className="mt-6 rounded-3xl border border-line bg-card px-5 py-6 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-metal text-2xl text-on-gold">
        ✓
      </span>
      <h2 className="mt-4 font-serif text-4xl font-semibold">Randevunuz alındı</h2>
      <p className="mt-1 text-sm text-muted">{result.salon_name}</p>
      <dl className="mt-5 space-y-2 text-left text-sm">
        <Row label="Hizmet" value={result.service_name} />
        <Row label="Berber" value={result.staff_name} />
        <Row label="Tarih" value={formatLongDate(new Date(result.starts_at), timeZone)} />
        <Row label="Saat" value={formatSlotTime(new Date(result.starts_at), timeZone)} />
        <Row label="Ad" value={result.customer_name} />
      </dl>
      <p className="mt-5 text-sm leading-6 text-muted">
        Randevu bu cihazdaki Randevularım listesine eklendi
        {preview ? ". Örnek kayıttır, salona iletilmedi." : signedIn ? " ve hesabınıza işlendi. Uygulamada da görünür." : " ve salon paneline düştü."}
      </p>
      <button
        type="button"
        onClick={onMine}
        className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-metal text-sm font-semibold text-on-gold"
      >
        Randevularım
      </button>
      <AddToCalendar
        title={`${result.service_name} · ${result.salon_name}`}
        description={result.staff_name}
        location={result.salon_name}
        startsAt={result.starts_at}
        endsAt={result.ends_at}
        uid={`${result.id}@berberimrandevu`}
      />
      {result.manage_token ? (
        <p className="mt-3 text-sm">
          <Link className="font-semibold text-metal" href={preview ? "/onizleme/iptal" : `/r/${result.manage_token}`}>
            Randevuyu görüntüle veya iptal et
          </Link>
        </p>
      ) : null}
    </section>
  );
}

function InstallDialog({
  event,
  onClose,
  onAccepted,
}: {
  event: InstallPromptEvent | null;
  onClose: () => void;
  onAccepted: () => void;
}) {
  const ios = typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-3xl border border-line bg-card p-5" role="dialog" aria-labelledby="install-title">
        <h2 id="install-title" className="text-lg font-bold">
          Ana ekrana ekleyin
        </h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-6 text-muted">
          {ios ? (
            <>
              <li>Safari’de alttaki paylaş simgesine dokunun.</li>
              <li>Ana Ekrana Ekle’yi seçin.</li>
              <li>Sağ üstten Ekle deyin. Simge ana ekranınıza gelir.</li>
            </>
          ) : (
            <>
              <li>Tarayıcı menüsünü açın.</li>
              <li>Ana ekrana ekle veya Uygulamayı yükle’yi seçin.</li>
              <li>Onayladığınızda randevu sayfası ana ekranınıza gelir.</li>
            </>
          )}
        </ol>
        <div className="mt-4 flex gap-2">
          {event ? (
            <button
              type="button"
              className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-metal text-sm font-semibold text-on-gold"
              onClick={() => {
                void event.prompt().then(() => event.userChoice).then((choice) => {
                  if (choice.outcome === "accepted") onAccepted();
                  else onClose();
                });
              }}
            >
              Ekle
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-line text-sm font-semibold"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}

function Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (token: string) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => {
      const turnstile = (window as unknown as { turnstile?: { render: (el: HTMLElement, opts: object) => void } }).turnstile;
      if (!holder.current || !turnstile) return;
      turnstile.render(holder.current, { sitekey: siteKey, callback: onToken });
    };
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, [siteKey, onToken]);
  return <div ref={holder} />;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part.slice(0, 1).toLocaleUpperCase("tr")).join("");
}

function priceLabel(kurus: number): string {
  const formatted = new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(kurus / 100);
  return `${formatted} ₺`;
}

function salonSubtitle(description: string | null): { text: string; short: boolean } | null {
  const text = description?.trim();
  if (!text) return null;
  if (text.length <= 40) return { text: text.toLocaleUpperCase("tr"), short: true };
  return { text, short: false };
}

function SalonContacts({
  salon,
}: {
  salon: Pick<Salon, "name" | "phone" | "address" | "district" | "city" | "maps_url">;
}) {
  const tel = salon.phone ? toTelHref(salon.phone) : null;
  const whatsapp = salon.phone ? whatsAppHref(salon.phone) : null;
  const map = directionsHref({
    mapsUrl: salon.maps_url,
    address: [salon.address, salon.district, salon.city].filter(Boolean).join(", "),
  });
  if (!tel && !whatsapp && !map) return null;
  return (
    <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm font-semibold">
      {map ? (
        <a className="rounded-full border border-line bg-card px-3 py-2" href={map} target="_blank" rel="noreferrer">
          Yol tarifi
        </a>
      ) : null}
      {tel ? (
        <a className="rounded-full border border-line bg-card px-3 py-2" href={tel}>
          Ara
        </a>
      ) : null}
      {whatsapp ? (
        <a className="rounded-full border border-line bg-card px-3 py-2" href={whatsapp} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
      ) : null}
    </div>
  );
}

function AddToCalendar({
  title,
  description,
  location,
  startsAt,
  endsAt,
  uid,
}: {
  title: string;
  description?: string | null;
  location?: string | null;
  startsAt: string;
  endsAt: string;
  uid: string;
}) {
  function download() {
    const ics = buildIcs({
      uid,
      title,
      description,
      location,
      startsAt: new Date(startsAt),
      endsAt: new Date(endsAt),
    });
    const file = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "randevu.ics";
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <button type="button" onClick={download} className="mt-3 block text-left text-sm font-semibold text-metal">
      Takvime ekle
    </button>
  );
}

function isSlotTaken(error: unknown): boolean {
  const message = error instanceof Error ? error.message : "";
  const lower = message.toLowerCase();
  return lower.includes("doldu") || lower.includes("dolu") || lower.includes("exclusion") || lower.includes("23p01");
}
