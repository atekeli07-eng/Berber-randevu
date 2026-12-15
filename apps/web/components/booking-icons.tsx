export function ScissorsIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="6" cy="6" r="2.4" />
      <circle cx="6" cy="18" r="2.4" />
      <path d="M8.2 7.6 20 18M8.2 16.4 20 6" strokeLinecap="round" />
    </svg>
  );
}

export function PersonIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="8" r="3" />
      <path d="M6.5 19.2c.8-2.8 2.9-4.2 5.5-4.2s4.7 1.4 5.5 4.2" strokeLinecap="round" />
    </svg>
  );
}

export function CalendarIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <rect x="4" y="5.5" width="16" height="14" rx="2" />
      <path d="M8 4v3M16 4v3M4 10h16" strokeLinecap="round" />
    </svg>
  );
}

export function ClockIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 8.5V12l2.5 2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UserIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="9" r="3.2" />
      <path d="M5.8 19.2c1-3 3.2-4.5 6.2-4.5s5.2 1.5 6.2 4.5" strokeLinecap="round" />
    </svg>
  );
}

export function DownloadIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M12 4.5v10M8 11l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 18.5h13" strokeLinecap="round" />
    </svg>
  );
}

export function InstagramIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4" />
      <circle cx="12" cy="12" r="3.4" />
      <circle cx="17" cy="7.2" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PhoneIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <path
        d="M8.2 4.8h2.2l1.2 3-1.6 1.2a12 12 0 0 0 5 5l1.2-1.6 3 1.2v2.2c0 .8-.6 1.5-1.4 1.6A14.5 14.5 0 0 1 6.6 6.2c.1-.8.8-1.4 1.6-1.4Z"
        strokeLinejoin="round"
      />
    </svg>
  );
}
