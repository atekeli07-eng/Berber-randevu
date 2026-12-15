"use client";

import { qrMatrix, referralAppUrl, referralJoinPath } from "@berber/shared";
import { useEffect, useState } from "react";
import { CopyLink } from "./copy-link";
import { Button, Card } from "./ui";

export function ReferralCard({ code, salonName }: { code: string; salonName: string }) {
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const shareUrl = referralJoinPath(code);
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  async function copyCode() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  async function share() {
    const url = `${window.location.origin}${shareUrl}`;
    const text = `${salonName} randevu kodu: ${code}\n${url}`;
    if (navigator.share) {
      await navigator.share({ title: salonName, text, url });
      return;
    }
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="font-serif text-2xl">Müşteri kodu</h2>
        <p className="mt-1 text-sm text-muted">
          Müşteri uygulamada bu kodu yazar veya QR’ı okutur. Kod salona aittir.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <p className="font-mono text-3xl tracking-[0.28em] text-metal">{code}</p>
        <Button type="button" variant="ghost" onClick={copyCode}>
          {copied ? "Kopyalandı" : "Kodu kopyala"}
        </Button>
        <Button type="button" onClick={share}>
          Paylaş
        </Button>
      </div>
      <CopyLink path={shareUrl} />
      <p className="text-xs text-muted">Uygulama bağlantısı: {referralAppUrl(code)}</p>
      {origin ? <QrMark matrix={qrMatrix(`${origin}${shareUrl}`)} /> : null}
    </Card>
  );
}

function QrMark({ matrix }: { matrix: boolean[][] }) {
  const cells = matrix;
  return (
    <div className="inline-block rounded-2xl bg-white p-3" aria-label="Davet kodu QR">
      <div
        className="grid"
        style={{ gridTemplateColumns: `repeat(${cells.length}, 6px)` }}
      >
        {cells.flatMap((row, y) =>
          row.map((on, x) => (
            <span key={`${y}-${x}`} className={on ? "h-1.5 w-1.5 bg-black" : "h-1.5 w-1.5 bg-white"} />
          )),
        )}
      </div>
    </div>
  );
}
