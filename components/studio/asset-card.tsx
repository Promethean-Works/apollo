"use client";

import { Box, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { LevelBadge, LicenceBadge, RunStatus } from "@/components/studio/badges";
import { useProjectUrl } from "@/hooks/use-project-url";
import { formatBytes } from "@/lib/files";
import { libraryUrl, type AssetSummary } from "@/lib/studio-types";
import { useState } from "react";
import { toast } from "sonner";

export function AssetCard({ asset }: { asset: AssetSummary }) {
  const url = useProjectUrl();
  const v = asset.latest_version;
  const [deleting, setDeleting] = useState(false);

  async function deleteAsset() {
    if (!window.confirm(`Delete "${asset.name}" (${asset.id}) and all its versions? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/assets/${asset.id}/delete`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) return toast.error(body.error ?? `Could not delete ${asset.name}`);
      toast.success(`Deleted ${asset.name}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  const main = v?.main_artifact;
  const glb = main && main.kind === "mesh.glb" ? url(libraryUrl(asset.id, v!.version, main.path)) : null;
  const thumb = v?.thumbnail?.kind === "image.png" ? url(libraryUrl(asset.id, v!.version, v!.thumbnail.path)) : null;
  return (
    <Link href={url(`/assets/${asset.id}`)} className="group grid overflow-hidden rounded-lg border bg-card transition hover:border-primary/50">
      <div className="aspect-[4/3] bg-muted/30">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt={asset.name} className="h-full w-full object-cover" />
        ) : (
          <div className="pointer-events-none flex h-full flex-col items-center justify-center gap-1 text-muted-foreground">
            <Box className="size-8" />
            {glb && main && <span className="text-xs">GLB · {formatBytes(main.bytes)}</span>}
          </div>
        )}
      </div>
      <div className="relative grid gap-1.5 p-3">
        <button type="button" onClick={(e) => { e.stopPropagation(); deleteAsset(); }} disabled={deleting}
          className="absolute right-2 top-2 size-6 opacity-0 group-hover:opacity-100 transition hover:bg-destructive/10"
          title="Delete asset">
          {deleting ? <Loader2 className="animate-spin size-4" /> : <Trash2 size={16} strokeWidth={2} />}
        </button>
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{asset.name}</span>
          {v && v.status !== "completed" && <RunStatus status={v.interrupted ? "interrupted" : v.status} />}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <LevelBadge level={v?.level ?? "draft"} />
          {v && <LicenceBadge classification={v.licence} />}
          <span className="text-xs text-muted-foreground">{asset.category} · {asset.engine}{v ? ` · ${v.version}` : ""}</span>
        </div>
      </div>
    </Link>
  );
}
