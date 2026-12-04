import Link from "next/link";
import type { ReactNode } from "react";

export function CustomerShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <div className="mx-auto max-w-lg px-4 py-8">
        <Link href="/" className="font-serif text-xl leading-none">
          Berberimrandevu
        </Link>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
