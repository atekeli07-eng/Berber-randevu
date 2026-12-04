import { formatSalonAddress, formatSalonPhone, instagramUrl, toTelHref, type Salon } from "@berber/shared";
import { cx } from "./ui";

export function SalonBanner({
  salon,
  logoUrl,
  coverUrl,
}: {
  salon: Pick<
    Salon,
    "name" | "address" | "district" | "city" | "phone" | "description" | "maps_url" | "instagram" | "hours_summary"
  >;
  logoUrl: string | null;
  coverUrl: string | null;
}) {
  const place = formatSalonAddress(salon);
  const phoneLabel = salon.phone ? formatSalonPhone(salon.phone) : null;
  const mark = salon.name.slice(0, 1);

  const markClass =
    "h-16 w-16 rounded-2xl shadow-[0_12px_28px_-18px_rgba(36,28,23,0.75)] ring-4 ring-paper";

  return (
    <header className="mb-6">
      <div className="relative">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt=""
            className="h-52 w-full rounded-[1.6rem] object-cover shadow-[0_24px_50px_-30px_rgba(36,28,23,0.7)] ring-1 ring-ink/10"
          />
        ) : (
          <div className="h-32 rounded-[1.6rem] bg-gradient-to-br from-bark via-[#3a241c] to-clay" />
        )}
        {logoUrl ? (
          <img src={logoUrl} alt="" className={cx("absolute -bottom-6 left-3 object-cover", markClass)} />
        ) : (
          <div className={cx("absolute -bottom-6 left-3 flex items-center justify-center bg-bark font-serif text-2xl text-card", markClass)}>
            {mark}
          </div>
        )}
      </div>
      <div className="mt-10 min-w-0">
        <h1 className="font-serif text-4xl leading-[0.95] sm:text-5xl">{salon.name}</h1>
        {place ? <p className="mt-1 text-sm text-muted">{place}</p> : null}
      </div>
      {salon.description ? <p className="mt-4 text-sm leading-6">{salon.description}</p> : null}
      {salon.hours_summary ? <p className="mt-2 text-sm text-muted">{salon.hours_summary}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
        {phoneLabel && salon.phone ? (
          <a className="rounded-full bg-clay px-4 py-2 text-card shadow-[0_12px_24px_-16px_rgba(141,61,40,0.95)]" href={toTelHref(salon.phone)}>
            Ara · {phoneLabel}
          </a>
        ) : null}
        {salon.maps_url ? (
          <a className="rounded-full border border-line bg-card px-4 py-2" href={salon.maps_url} target="_blank" rel="noreferrer">
            Haritada aç
          </a>
        ) : null}
        {salon.instagram ? (
          <a
            className="rounded-full border border-line bg-card px-4 py-2"
            href={instagramUrl(salon.instagram)}
            target="_blank"
            rel="noreferrer"
          >
            @{salon.instagram}
          </a>
        ) : null}
      </div>
    </header>
  );
}
