"use client";

import { Box, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { LevelBadge, LicenceBadge, RunStatus } from "@/components/studio/badges";
import { useProjectUrl } from "@/hooks/use-project-url";
import { formatBytes } from "@/lib/files";
import { libraryUrl, type AssetSummary } from "@/lib/studio-types";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function AssetCard({
  asset,
  onDelete,
  onSelect,
  selected = false,
  deleting = false,
  loading = false,
}: {
  asset: AssetSummary;
  /** Signalled by the page after its own confirmation dialog; card performs the DELETE. */
  onDelete?: (id: string) => void;
  onSelect?: (id: string, checked: boolean) => void;
  selected?: boolean;
  deleting?: boolean;
  loading?: boolean;
}) {
  const url = useProjectUrl();
  const v = asset.latest_version;
  const [localDeleting, setLocalDeleting] = useState(false);

  async function deleteAsset() {
    setLocalDeleting(true);
    try {
      const res = await fetch(`/api/assets/${asset.id}/delete`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? `Could not delete ${asset.name}`);
        return;
      }
      toast.success(`Deleted ${asset.name}`);
      onDelete?.(asset.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLocalDeleting(false);
    }
  }

  const main = v?.main_artifact;
  const glb = main && main.kind === "mesh.glb" ? url(libraryUrl(asset.id, v!.version, main.path)) : null;
  const thumb = v?.thumbnail?.kind === "image.png" ? url(libraryUrl(asset.id, v!.version, v!.thumbnail.path)) : null;
  return (
    <Link href={url(`/assets/${asset.id}`)} className={cn("group grid overflow-hidden rounded-lg border bg-card transition hover:border-primary/50", selected ? "ring-2 ring-primary" : "border-border")}>
      {loading && <div className="absolute inset-0 bg-background/60 z-10" />}
      <div className="aspect-[4/3] bg-muted/30">
        {loading ? (
          <div className="pointer-events-none flex h-full flex-col items-center justify-center gap-1 text-muted-foreground">
            <Loader2 className="animate-spin size-8" />
          </div>
        ) : thumb ? (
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
        {onSelect && (
          <input type="checkbox" checked={selected} onChange={(e) => onSelect(asset.id, e.target.checked)}
            className="absolute left-2 top-2 size-4" aria-label={`Select ${asset.name}`} />
        )}
        <button type="button" onClick={(e) => { e.stopPropagation(); deleteAsset(); }} disabled={deleting || localDeleting || !onDelete}
          className="absolute right-2 top-2 size-6 opacity-0 group-hover:opacity-100 transition hover:bg-destructive/10"
          title="Delete asset">
          {localDeleting ? <Loader2 className="animate-spin size-4" /> : <Trash2 size={16} strokeWidth={2} />}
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
