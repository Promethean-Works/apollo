"use client";

import { Box, Plus, Search, Trash2, List, Grid, X, Loader2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { AssetCard } from "@/components/studio/asset-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { usePoll } from "@/hooks/use-poll";
import { useProjectUrl } from "@/hooks/use-project-url";
import { cn } from "@/lib/utils";
import type { AssetSummary } from "@/lib/studio-types";

const FILTERS: { label: string; test: (a: AssetSummary) => boolean }[] = [
  { label: "All", test: () => true },
  { label: "Exported", test: (a) => a.latest_version?.level === "exported" },
  { label: "Needs work", test: (a) => !!a.latest_version && ["failed", "cancelled"].includes(a.latest_version.status) },
  { label: "Running", test: (a) => a.latest_version?.status === "running" },
  { label: "Rights unknown", test: (a) => a.latest_version?.licence === "unknown" },
];

const VIEWS = [
  { id: "grid", label: "Grid", icon: Grid },
  { id: "table", label: "List", icon: List },
] as const;

type View = (typeof VIEWS)[number]["id"];

export default function AssetsPage() {
  const url = useProjectUrl();
  const { data, error } = usePoll<{ library: string; assets: AssetSummary[] }>(url("/api/assets"), 6000);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(0);
  const assets = (data?.assets ?? []).filter((a) => FILTERS[filter].test(a) && `${a.name} ${a.category} ${a.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase()));
  const counts = (level: Level) => (data?.assets ?? []).filter((a) => (a.latest_version?.level ?? "draft") === level).length;

  const counts = useMemo(() => FILTERS.map((f, i) => ({
    ...f,
    count: assets.filter((a) => FILTERS[i].test(a)).length,
  })), [assets]);

  const someSelected = selected.size > 0;
  const allSelected = assets.length > 0 && selected.size === assets.length;

  const levelCounts = useMemo(() => ({
    exported: rawAssets.filter((a) => a.latest_version?.level === "exported").length,
  }), [rawAssets]);

  const openSingleDelete = (id: string) => { setConfirmTarget(id); setConfirmTargets([id]); setConfirmOpen(true); };
  const openBulkDelete = () => { setConfirmTarget(null); setConfirmTargets([...selected]); setConfirmOpen(true); };

  return (
    <>
      <PageHeader title="Assets" description={data
        ? `${assets.length} assets · ${levelCounts.exported} exported · library: ${data.library}`
        : "The asset library"}>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 border border-input rounded-lg bg-background p-0.5">
            {VIEWS.map((v) => (
              <Button key={v.id} size="sm" onClick={() => setView(v.id)} asChild={false}
                className={cn("radius-md px-2.5 py-1.5 text-xs font-medium", view === v.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted")}>
                <v.icon className="mr-1.5 size-4" /> {v.label}
              </Button>
            ))}
          </div>
          {someSelected && (
            <Button size="sm" variant="destructive" onClick={openBulkDelete} disabled={deleting.size > 0}
              className="ml-1">
              <Trash2 className="mr-2 size-4" /> Delete selected ({selected.size})
            </Button>
          )}
          <Button size="sm" asChild><Link href={url("/assets/new")}><Plus className="mr-2 size-4" /> New asset</Link></Button>
        </div>
      </PageHeader>
      <div className="grid gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, category, description, tags" className="pl-8" />
            {query && (
              <button type="button" onClick={() => setQuery("")}
                className="absolute right-2 top-2 size-6 text-muted-foreground hover:text-foreground" aria-label="Clear search">
                <X className="size-4" />
              </button>
            )}
          </div>
          {counts.map((f, i) => {
            const match = assets.filter((a) => FILTERS[i].test(a)).length;
            return (
              <button key={f.label} type="button" onClick={() => setFilter(i)}
                className={cn("rounded-full border px-3 py-1 text-xs transition", i === filter ? "border-primary bg-primary/15 text-primary" : "hover:border-primary/40")}>
                {f.label} <span className="text-[10px] opacity-70">{match}</span>
              </button>
            );
          })}
          {someSelected && <span className="text-xs font-medium text-muted-foreground">{selected.size} selected</span>}
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        {data && assets.length === 0 && <p className="text-sm text-muted-foreground">No assets match.</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {assets.map((a) => <AssetCard key={a.id} asset={a} />)}
        </div>
      </div>
    </>
  );
}

function RunStatusInline({ status, interrupted }: { status: string; interrupted?: boolean }) {
  const map: Record<string, { label: string; cls: string }> = {
    planned: { label: "Planned", cls: "bg-muted text-muted-foreground" },
    running: { label: "Running", cls: "bg-primary/15 text-primary border-primary/30" },
    completed: { label: "Completed", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
    failed: { label: "Failed", cls: "bg-destructive/15 text-red-300 border-destructive/40" },
    cancelled: { label: "Cancelled", cls: "bg-muted text-muted-foreground" },
    interrupted: { label: "Interrupted", cls: "bg-amber-500/10 text-amber-300 border-amber-500/30" },
  };
  const m = map[status] ?? map.planned;
  return (
    <Badge variant="outline" className={cn("text-xs gap-1.5 capitalize", m.cls)}>
      {status === "running" && <span className="size-1.5 animate-pulse rounded-full bg-primary" />}
      {interrupted && <span className="size-1.5 rounded-full bg-amber-400" />}
      {m.label}
    </Badge>
  );
}

