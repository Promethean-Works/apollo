"use client";

import { Bot, Sparkles, Wrench } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ApprovalBadge, type ModelRow } from "@/components/approval-badge";
import { FileGrid } from "@/components/file-preview";
import { elapsed } from "@/components/job-view";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePoll } from "@/hooks/use-poll";
import type { Entry } from "@/lib/server/browse";
import type { Integration } from "@/lib/server/integrations";
import type { Job } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function Overview() {
  const params = useSearchParams();
  const project = params.get("project") ?? "";
  const proj = project ? `&project=${project}` : "";
  const { data: jobs } = usePoll<Job[]>(`/api/jobs?limit=12${proj}`, 4000);
  const { data: models } = usePoll<ModelRow[]>(`/api/models${proj ? `?project=${project}` : ""}`, 15000);
  const { data: tools } = usePoll<Integration[]>(`/api/integrations${proj ? `?project=${project}` : ""}`, 20000);
  const { data: recent } = usePoll<Entry[]>(`/api/recent${proj}`, 15000);
  const unreal = tools?.find((t) => t.id === "unreal");
  const waiting = models?.filter((m) => !m.approved && m.rounds.length) ?? [];
  const notes = models?.reduce((n, m) => n + (m.kilnOpenNotes ?? 0), 0) ?? 0;

  return (
    <>
      <PageHeader title="Overview" description="What is running, what waits for you, and what was made last">
        <Button size="sm" variant="outline" asChild><Link href={`/agents${proj ? `?project=${project}` : ""}`}><Bot /> Ask an agent</Link></Button>
        <Button size="sm" asChild><Link href={`/create${proj ? `?project=${project}` : ""}`}><Sparkles /> Create asset</Link></Button>
      </PageHeader>
      <div className="grid gap-4 p-4">
        <div className="flex flex-wrap gap-2">
          {tools?.filter((t) => !t.id.startsWith("agent-")).map((t) => (
            <Link key={t.id} href="/connected" title={t.detail} className="flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs hover:border-primary/50">
              <span className={cn("size-2 rounded-full", t.state === "running" ? "bg-emerald-400" : t.state === "installed" ? "bg-stone-500" : "bg-red-400")} />
              {t.name}
            </Link>
          ))}
        </div>
        {unreal?.state === "running" && (
          <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            The Unreal editor is open. Installs into unreal/game run through the editor and need it closed first.
          </p>
        )}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-sm">Latest jobs</CardTitle>
              <CardAction><Button size="sm" variant="ghost" asChild><Link href={`/jobs${proj ? `?project=${project}` : ""}`}>All jobs</Link></Button></CardAction>
            </CardHeader>
            <CardContent className="grid gap-1">
              {jobs?.length === 0 && <p className="text-sm text-muted-foreground">Nothing has run from the Studio yet.</p>}
              {jobs?.map((j) => (
                <Link key={j.id} href={j.kind === "agent" && j.threadId ? `/agents/${j.threadId}${proj}` : `/jobs/${j.id}${proj}`} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-accent">
                  {j.kind === "agent" ? <Bot className="size-4 shrink-0 text-muted-foreground" /> : <Wrench className="size-4 shrink-0 text-muted-foreground" />}
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{j.title}</span>
                  <span className="text-xs text-muted-foreground">{elapsed(j)}</span>
                  <StatusBadge status={j.status} />
                </Link>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Waiting for you</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {waiting.map((m) => (
                <Link key={m.name} href={`/models/${m.name}${proj}`} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent">
                  <span className="flex-1 truncate">{m.name}</span>
                  <ApprovalBadge model={m} />
                </Link>
              ))}
              {notes > 0 && <p className="px-2 text-xs text-amber-300">{notes} open note{notes > 1 ? "s" : ""} in Kiln Studio</p>}
              {models && !waiting.length && !notes && <p className="text-muted-foreground">Nothing to review.</p>}
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Made lately</CardTitle>
            <CardAction><Button size="sm" variant="ghost" asChild><Link href={`/library${proj ? `?project=${project}` : ""}`}>Library</Link></Button></CardAction>
          </CardHeader>
          <CardContent>
            <FileGrid files={(recent ?? []).map((f) => ({ path: f.path, size: f.size }))} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
