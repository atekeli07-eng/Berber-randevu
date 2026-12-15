"use client";

import { qrMatrix, referralJoinPath } from "@berber/shared";
import { useEffect, useState } from "react";
import { Button } from "./ui";

export function QrPoster({
  salonName,
  code,
  logoUrl,
}: {
  salonName: string;
  code: string;
  logoUrl?: string | null;
}) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const link = origin ? `${origin}${referralJoinPath(code)}` : referralJoinPath(code);

  function download() {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#020203";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#C6A468";
    ctx.lineWidth = 8;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);
    ctx.fillStyle = "#C6A468";
    ctx.textAlign = "center";
    ctx.font = "600 28px Georgia, serif";
    ctx.fillText("BERBER & KUAFÖR", 450, 140);
    ctx.font = "500 22px Georgia, serif";
    ctx.fillText("ONLINE RANDEVU", 450, 180);
    ctx.fillStyle = "#E6E5E5";
    ctx.font = "700 64px Georgia, serif";
    wrapText(ctx, salonName, 450, 280, 700, 72);
    const matrix = qrMatrix(link);
    const module = 10;
    const size = matrix.length * module;
    const originX = (canvas.width - size) / 2;
    const originY = 460;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(originX - 16, originY - 16, size + 32, size + 32);
    matrix.forEach((row, y) => {
      row.forEach((on, x) => {
        if (!on) return;
        ctx.fillStyle = "#020203";
        ctx.fillRect(originX + x * module, originY + y * module, module, module);
      });
    });
    ctx.fillStyle = "#C6A468";
    ctx.font = "700 54px ui-monospace, monospace";
    ctx.fillText(code, 450, originY + size + 110);
    ctx.fillStyle = "#E6E5E5";
    ctx.font = "22px ui-sans-serif, sans-serif";
    ctx.fillText("Berberimrandevu", 450, 1120);
    const file = canvas.toDataURL("image/png");
    const anchor = document.createElement("a");
    anchor.href = file;
    anchor.download = `${code}-afis.png`;
    anchor.click();
  }

  return (
    <div className="space-y-3">
      <article className="mx-auto max-w-xs rounded-3xl border-2 border-metal bg-[#020203] px-6 py-8 text-center text-[#E6E5E5]">
        {logoUrl ? <img src={logoUrl} alt="" className="mx-auto mb-4 h-16 w-16 rounded-full object-cover" /> : null}
        <p className="text-xs tracking-[0.22em] text-metal">BERBER & KUAFÖR</p>
        <p className="mt-1 text-[11px] tracking-[0.18em] text-metal">ONLINE RANDEVU</p>
        <h3 className="mt-4 font-serif text-3xl text-[#E6E5E5]">{salonName}</h3>
        {origin ? <div className="mt-4 flex justify-center"><QrMark matrix={qrMatrix(link)} /></div> : null}
        <p className="mt-4 font-mono text-2xl tracking-[0.28em] text-metal">{code}</p>
        <p className="mt-3 text-xs">Berberimrandevu</p>
      </article>
      <Button type="button" variant="ghost" onClick={download}>
        Afişi indir
      </Button>
    </div>
  );
}

export function QrMark({ matrix }: { matrix: boolean[][] }) {
  return (
    <div className="inline-block rounded-2xl bg-white p-3" aria-label="Davet kodu QR">
      <div className="grid" style={{ gridTemplateColumns: `repeat(${matrix.length}, 6px)` }}>
        {matrix.flatMap((row, y) =>
          row.map((on, x) => <span key={`${y}-${x}`} className={on ? "h-1.5 w-1.5 bg-black" : "h-1.5 w-1.5 bg-white"} />),
        )}
      </div>
    </div>
  );
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(" ");
  let line = "";
  let cursor = y;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
    } else {
      line = next;
    }
  }
  ctx.fillText(line, x, cursor);
}
