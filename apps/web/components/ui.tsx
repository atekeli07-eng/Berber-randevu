import type { ButtonHTMLAttributes, ReactNode } from "react";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger" | "quiet";
}) {
  const styles = {
    primary: "bg-metal text-on-gold hover:bg-metal-deep",
    ghost: "border border-line bg-card text-ink hover:border-metal",
    danger: "bg-bad-solid text-on-dark hover:opacity-90",
    quiet: "text-muted hover:text-ink",
  }[variant];
  return (
    <button
      className={cx(
        "inline-flex h-11 items-center justify-center rounded-full px-4 text-sm font-semibold transition duration-200 ease-out hover:-translate-y-px motion-reduce:transform-none motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50",
        styles,
        className,
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "h-12 w-full rounded-2xl border border-line bg-card px-3 text-base text-ink outline-none transition placeholder:text-muted/70 focus:border-metal";

export function Notice({
  tone = "bad",
  children,
}: {
  tone?: "bad" | "good" | "warn";
  children: ReactNode;
}) {
  const styles = {
    bad: "bg-bad-soft text-bad",
    good: "bg-good-soft text-good",
    warn: "bg-warn-soft text-gold",
  }[tone];
  return <p className={cx("rounded-2xl px-3 py-2 text-sm", styles)}>{children}</p>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-3xl border border-line bg-card p-5", className)}>{children}</section>;
}

export function ConsentCheck({
  checked,
  invalid,
  onChange,
  label,
  extra,
}: {
  checked: boolean;
  invalid?: boolean;
  onChange: (value: boolean) => void;
  label: ReactNode;
  extra?: ReactNode;
}) {
  const showInvalid = Boolean(invalid && !checked);
  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-2.5 text-sm leading-5">
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-invalid={showInvalid || undefined}
          onClick={() => onChange(!checked)}
          className={cx(
            "mt-0.5 inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[6px] border-2",
            checked
              ? "border-[#1C1916] bg-[#1C1916] text-white"
              : showInvalid
                ? "border-bad bg-white"
                : "border-[#64748B] bg-white",
          )}
        >
          {checked ? (
            <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true">
              <path
                d="M3.5 8.2 6.4 11l6.1-6.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : null}
        </button>
        <div className="min-w-0 flex-1">
          <button type="button" className="text-left" onClick={() => onChange(!checked)}>
            {label}
          </button>
          {extra}
        </div>
      </div>
      {showInvalid ? <p className="text-sm font-semibold text-bad">Devam etmek için KVKK onayını işaretleyin.</p> : null}
    </div>
  );
}
