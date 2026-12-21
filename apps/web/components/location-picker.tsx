"use client";

import { listDistrictOptions, listProvinceOptions, matchesTrQuery } from "@berber/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { inputClass } from "./ui";

type Place = { city?: string | null; district?: string | null };

export function LocationFields({
  city,
  district,
  onChange,
  extraPlaces = [],
  cityLabel = "İl",
  districtLabel = "İlçe",
}: {
  city: string;
  district: string;
  onChange: (next: { city: string; district: string }) => void;
  extraPlaces?: Place[];
  cityLabel?: string;
  districtLabel?: string;
}) {
  const cityOptions = useMemo(
    () => listProvinceOptions([city, ...extraPlaces.map((item) => item.city)]),
    [city, extraPlaces],
  );
  const districtOptions = useMemo(
    () => listDistrictOptions(city, [{ city, district }, ...extraPlaces]),
    [city, district, extraPlaces],
  );

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <SearchSelect
        label={cityLabel}
        value={city}
        placeholder="İl seçin"
        options={cityOptions}
        onChange={(value) => onChange({ city: value, district: "" })}
      />
      <SearchSelect
        label={districtLabel}
        value={district}
        placeholder={city ? "İlçe seçin" : "Önce il seçin"}
        options={districtOptions}
        disabled={!city}
        onChange={(value) => onChange({ city, district: value })}
      />
    </div>
  );
}

function SearchSelect({
  label,
  value,
  placeholder,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  options: string[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const visible = options.filter((item) => matchesTrQuery(query, item));

  useEffect(() => {
    function onDoc(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <div ref={root} className="relative">
        <button
          type="button"
          disabled={disabled}
          className={`${inputClass} flex items-center justify-between text-left disabled:opacity-50`}
          onClick={() => {
            setQuery("");
            setOpen((current) => !current);
          }}
        >
          <span className={value ? "text-ink" : "text-muted"}>{value || placeholder}</span>
          <span aria-hidden className="text-muted">▾</span>
        </button>
        {open ? (
          <div className="absolute z-20 mt-1 max-h-64 w-full overflow-hidden rounded-2xl border border-line bg-card shadow-lg">
            <input
              className="h-11 w-full border-b border-line bg-card px-3 text-sm text-ink outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ara"
              autoFocus
            />
            <ul className="max-h-52 overflow-auto py-1">
              <li>
                <button
                  type="button"
                  className={`block w-full px-3 py-2 text-left text-sm ${value ? "text-ink" : "font-semibold"}`}
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                >
                  Seçilmedi
                </button>
              </li>
              {visible.map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    className={`block w-full px-3 py-2 text-left text-sm ${item === value ? "bg-paper font-semibold" : ""}`}
                    onClick={() => {
                      onChange(item);
                      setOpen(false);
                    }}
                  >
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
