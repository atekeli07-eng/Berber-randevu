import { isShowcaseVideoPath, resolveShowcaseMedia } from "@berber/shared";
import { ResolveReport } from "@/components/admin-controls";
import { Card } from "@/components/ui";
import { formatWhen, requireAdmin, type AdminContentReport } from "@/lib/admin";

export const dynamic = "force-dynamic";

const TARGET_LABEL: Record<AdminContentReport["target_type"], string> = {
  post: "Gönderi",
  story: "Hikaye",
  salon: "Salon",
  comment: "Yorum",
};

const STATUS_LABEL: Record<AdminContentReport["status"], string> = {
  open: "Açık",
  reviewed: "İncelendi",
  removed: "Kaldırıldı",
  dismissed: "Kapatıldı",
};

export default async function AdminModerationPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("admin_list_content_reports");
  const rows = (Array.isArray(data) ? data : []) as AdminContentReport[];
  const open = rows.filter((row) => row.status === "open");
  const closed = rows.filter((row) => row.status !== "open");

  return (
    <div className="space-y-4">
      <h1 className="font-serif text-4xl">Moderasyon</h1>
      <p className="text-sm text-muted">Müşteri bildirimleri. Açık kayıtlar üstte durur.</p>
      {error ? <p className="text-sm text-bad">{error.message}</p> : null}
      <ReportList title="Açık bildirimler" rows={open} empty="Açık bildirim yok." actionable />
      <ReportList title="Kapanan bildirimler" rows={closed} empty="Kapanmış bildirim yok." />
    </div>
  );
}

function ReportMedia({ row, media }: { row: AdminContentReport; media: string | null }) {
  const poster = resolveShowcaseMedia(process.env.NEXT_PUBLIC_SUPABASE_URL, row.thumbnail_url);
  const video = row.media_type === "video" || isShowcaseVideoPath(row.media_url);
  if (!media) {
    return <p className="text-sm text-muted">Görsel yok veya içerik silinmiş.</p>;
  }
  if (video) {
    return (
      <video
        className="mt-2 max-h-64 w-full rounded-2xl bg-black"
        controls
        playsInline
        preload="metadata"
        poster={poster ?? undefined}
        src={media}
      >
        Tarayıcınız video oynatmayı desteklemiyor.
      </video>
    );
  }
  return <img src={media} alt="" className="mt-2 max-h-64 w-full rounded-2xl object-cover" />;
}

function ReportList({
  title,
  rows,
  empty,
  actionable = false,
}: {
  title: string;
  rows: AdminContentReport[];
  empty: string;
  actionable?: boolean;
}) {
  return (
    <section className="space-y-3">
      <h2 className="font-serif text-2xl">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted">{empty}</p> : null}
      {rows.map((row) => {
        const media = resolveShowcaseMedia(process.env.NEXT_PUBLIC_SUPABASE_URL, row.media_url);
        return (
          <Card key={row.id} className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.16em] text-gold">
              {STATUS_LABEL[row.status]} · {TARGET_LABEL[row.target_type]}
            </p>
            {row.target_type !== "salon" ? (
              <p className="inline-flex rounded-full border border-line bg-paper px-2 py-1 text-xs font-semibold text-muted">
                {row.target_type === "comment"
                  ? row.author_role === "salon"
                    ? "Salon yorumu"
                    : "Müşteri yorumu"
                  : row.author_role === "customer"
                    ? "Müşteri paylaşımı"
                    : "Salon paylaşımı"}
                {row.author_display_name ? ` · ${row.author_display_name}` : ""}
              </p>
            ) : null}
            <p className="font-semibold">{row.salon_name || "Salon silinmiş"}</p>
            <p className="text-sm text-muted">
              {row.reporter_label || "Kullanıcı"}
              {row.reporter_phone ? ` · ${row.reporter_phone}` : ""} · {formatWhen(row.created_at)}
            </p>
            <p className="text-sm">{row.reason}</p>
            {row.details ? <p className="text-sm text-muted">{row.details}</p> : null}
            {row.target_caption ? <p className="text-sm">{row.target_caption}</p> : null}
            <ReportMedia row={row} media={media} />
            {actionable && row.status === "open" ? <ResolveReport reportId={row.id} /> : null}
            {row.resolved_at ? <p className="text-xs text-muted">Kapanış {formatWhen(row.resolved_at)}</p> : null}
          </Card>
        );
      })}
    </section>
  );
}
