"use client";

import { Bot, Check, ExternalLink, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FileGrid, FileTile } from "@/components/file-preview";
import { InstallCard } from "@/components/install-card";
import { JobView } from "@/components/job-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { usePoll } from "@/hooks/use-poll";
import type { Integration } from "@/lib/server/integrations";
import type { ModelRow } from "@/components/approval-badge";
import type { FormValues } from "@/lib/types";
import { cn } from "@/lib/utils";
import { fileUrl } from "@/lib/files";
import dynamic from "next/dynamic";

const ModelViewerThree = dynamic(() => import("@/components/model-viewer-three").then((m) => m.ModelViewerThree), {
  ssr: false,
  loading: () => <div className="checker h-80 animate-pulse rounded-lg" />,
});

type Decisions = Partial<Record<"front" | "views" | "mesh", { at: string; file?: string; note?: string }>>;

/** An owner checkpoint: approve, or take it back. */
function CheckpointButton({ approved, onApprove, onUndo, label }: { approved: boolean; onApprove: () => void; onUndo: () => void; label: string }) {
  return approved ? (
    <Button size="sm" variant="ghost" className="text-emerald-300" onClick={onUndo} title="Take the approval back">
      <Check /> Approved: {label.toLowerCase()}
    </Button>
  ) : (
    <Button size="sm" onClick={onApprove}>
      <Check /> {label}
    </Button>
  );
}

const TYPES = ["prop", "hero prop", "character", "hero character"] as const;
const STORE = "studio.create.draft";

interface Draft {
  name: string;
  brief: string;
  type: (typeof TYPES)[number];
  height: string;
  candidates: string;
  mesh: string;
  jobs: Record<string, string>;
}

const EMPTY: Draft = { name: "", brief: "", type: "prop", height: "", candidates: "1", mesh: "", jobs: {} };

type Found = { path: string; kind: string; folder: string };

async function startJob(command: string[], values: FormValues): Promise<string> {
  const res = await fetch("/api/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ command, values }) });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body.id;
}

function Step({ n, title, description, done, children }: { n: number; title: string; description: React.ReactNode; done?: boolean; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[32px_1fr] gap-4">
      <div className="flex flex-col items-center">
        <div className={cn("flex size-8 items-center justify-center rounded-full border text-sm font-semibold", done ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300" : "border-primary/50 text-primary")}>
          {done ? <Check className="size-4" /> : n}
        </div>
        <div className="w-px flex-1 bg-border" />
      </div>
      <div className="grid min-w-0 gap-3 pb-8">
        <div>
          <h3 className="font-medium">{title}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * The project's default way to make a 3D model (CLAUDE.md, "Concept to model, then Kiln"):
 * concept views → raw model from AssetFurnace's Pixal3D → Kiln build → review → owner approval → install.
 * The owner looks at each result before the next step; nothing installs without their recorded approval.
 */
export function ModelWizard() {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved draft is only readable after mount
      setDraft({ ...EMPTY, ...JSON.parse(localStorage.getItem(STORE) ?? "{}") });
    } catch {
      /* new draft */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORE, JSON.stringify(draft));
  }, [draft, loaded]);

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const modelName = draft.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const assetName = modelName.replace(/-/g, "_");
  const isCharacter = draft.type.includes("character");
  const hero = draft.type.startsWith("hero");
  const assetCmd = ["asset", isCharacter ? "character" : "prop"];
  const ready = !!modelName && !!draft.brief.trim();

  const { data: found } = usePoll<Found[]>(assetName ? `/api/find?name=${assetName}` : null, 6000);
  const { data: models } = usePoll<ModelRow[]>("/api/models", 8000);
  const { data: tools } = usePoll<Integration[]>("/api/integrations", 30000);
  const kilnUrl = tools?.find((t) => t.id === "kiln")?.url;
  const model = models?.find((m) => m.name === modelName);
  const { data: decisions, reload: reloadDecisions } = usePoll<Decisions>(assetName ? `/api/decisions/${assetName}` : null, 0);
  const own = (found ?? []).filter((f) => f.path.split("/").pop()!.startsWith(`${assetName}_`) || f.path.split("/").pop()!.startsWith(`${assetName}.`));
  const conceptFile = (suffix: string) => own.find((f) => f.path.endsWith(`/${assetName}${suffix}`));
  const candidates = own
    .map((f) => ({ ...f, n: Number(f.path.match(new RegExp(`/${assetName}_cand(\\d+)_concept\\.png$`))?.[1] ?? 0) }))
    .filter((f) => f.n > 0)
    .sort((a, b) => a.n - b.n);
  const front = conceptFile("_concept.png");
  const sides = ["back", "left", "right"].map((v) => conceptFile(`_concept_${v}.png`)).filter((f): f is Found => !!f);
  const viewsSheet = conceptFile("_views_sheet.png");
  const meshes = own.filter((f) => f.kind === "model" && f.folder === "models");
  const sheets = own.filter((f) => f.kind === "image" && f.path.includes("mesh_sheet"));

  async function decideOn(checkpoint: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/decisions/${assetName}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ checkpoint, ...body }) });
    if (!res.ok) toast.error((await res.json()).error);
    await reloadDecisions();
  }

  async function run(step: string, command: string[], values: FormValues) {
    try {
      const id = await startJob(command, values);
      set({ jobs: { ...draft.jobs, [step]: id } });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  function agentHandoff() {
    const prompt = `Make this ${draft.type} with the project's default model pipeline ("Concept to model, then Kiln" in docs/06-technical/asset-pipeline.md, and the build-model skill).

Name: ${modelName}
Brief: ${draft.brief}
Height: ${draft.height || "(ask me)"} m

Stop and show me (with file paths) at each owner checkpoint: the concept views, the side views before the 3D run, the raw model before cleaning, and the review sheets. Never install before I approve it in Kiln Studio.`;
    router.push(`/agents?role=technical-artist&prompt=${encodeURIComponent(prompt)}`);
  }

  const jobBlock = (step: string) => (draft.jobs[step] ? <JobView key={draft.jobs[step]} id={draft.jobs[step]} compact /> : null);

  return (
    <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
      <Card className="h-fit xl:sticky xl:top-20">
        <CardHeader>
          <CardTitle className="text-sm">What to make</CardTitle>
          <CardDescription>Saved in this browser as you type</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="w-name">Name</Label>
            <Input id="w-name" value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="bronze-brazier" />
            {modelName && <p className="font-mono text-[11px] text-muted-foreground">model {modelName} · asset {assetName}</p>}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="w-brief">Brief</Label>
            <Textarea id="w-brief" rows={4} value={draft.brief} onChange={(e) => set({ brief: e.target.value })} placeholder="A bronze fire bowl on three legs, cinnabar red band around the rim" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Type</Label>
              <Select value={draft.type} onValueChange={(v) => set({ type: v as Draft["type"] })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="w-height">Height (m)</Label>
              <Input id="w-height" value={draft.height} onChange={(e) => set({ height: e.target.value })} inputMode="decimal" placeholder="1.1" />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-md border px-3 py-2">
            <Label htmlFor="w-cand" className="text-xs">3 front concepts to pick from</Label>
            <Switch id="w-cand" checked={draft.candidates === "3"} onCheckedChange={(on) => set({ candidates: on ? "3" : "1" })} />
          </div>
          <Button variant="outline" onClick={agentHandoff} disabled={!ready}>
            <Bot /> Let an agent run the steps
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDraft(EMPTY)}>Start a new one</Button>
        </CardContent>
      </Card>

      <div className={cn("min-w-0", !ready && "pointer-events-none opacity-50")}>
        <Step
          n={1}
          title="Front concept"
          done={!!decisions?.front || (!candidates.length && !!front)}
          description={draft.candidates === "3" ? "Three fronts from the brief (FLUX.2 klein). Pick the one to build from." : "The front from the brief (FLUX.2 klein), with its side views."}
        >
          <div>
            <Button size="sm" onClick={() => run("concepts", assetCmd, { prompt: draft.brief, name: assetName, concepts_only: true, hero, candidates: draft.candidates })}>
              <Play /> {front || candidates.length ? "Make new concepts" : "Make concepts"}
            </Button>
          </div>
          {jobBlock("concepts")}
          {candidates.length > 0 && (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {candidates.map((c) => (
                <div key={c.path} className={cn("grid gap-2 rounded-lg border p-2", decisions?.front?.note === `candidate ${c.n}` && "border-emerald-500/60")}>
                  <FileTile path={c.path} onOpen={(p) => window.open(fileUrl(p), "_blank")} />
                  <Button size="sm" variant={decisions?.front?.note === `candidate ${c.n}` ? "default" : "outline"} onClick={() => decideOn("front", { candidate: c.n })}>
                    <Check /> {decisions?.front?.note === `candidate ${c.n}` ? `Candidate ${c.n} chosen` : `Use candidate ${c.n}`}
                  </Button>
                </div>
              ))}
            </div>
          )}
          {!candidates.length && front && <FileGrid files={[{ path: front.path }]} />}
        </Step>

        <Step
          n={2}
          title="Side views"
          done={!!decisions?.views}
          description="Back and sides edited from the chosen front, so the 3D run does not invent them. Check they show the same thing from every side."
        >
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={sides.length ? "outline" : "default"} disabled={!front} onClick={() => run("views", assetCmd, { prompt: draft.brief, name: assetName, skip_concepts: true, concepts_only: true, hero })}>
              <Play /> {sides.length ? "Make the side views again" : "Make side views"}
            </Button>
            {sides.length > 0 && (
              <CheckpointButton
                approved={!!decisions?.views}
                onApprove={() => decideOn("views", { file: viewsSheet?.path ?? front?.path })}
                onUndo={() => decideOn("views", { undo: true })}
                label="The views are right"
              />
            )}
          </div>
          {jobBlock("views")}
          <FileGrid files={[...(viewsSheet ? [viewsSheet] : []), ...(front ? [front] : []), ...sides].map((f) => ({ path: f.path }))} />
        </Step>

        <Step n={3} title="Raw model" done={!!decisions?.mesh} description="AssetFurnace's Pixal3D builds the mesh from the approved views and stops at its contact sheet. Look at it before it is cleaned.">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={!decisions?.views} onClick={() => run("mesh", assetCmd, { prompt: draft.brief, name: assetName, skip_concepts: true, stop_after_sheet: true, hero })}>
              <Play /> Generate the raw model
            </Button>
            {meshes.length > 0 && (
              <CheckpointButton
                approved={!!decisions?.mesh}
                onApprove={() => decideOn("mesh", { file: draft.mesh || meshes[0].path })}
                onUndo={() => decideOn("mesh", { undo: true })}
                label="Worth cleaning in Kiln"
              />
            )}
          </div>
          {!decisions?.views && <p className="text-xs text-muted-foreground">Approve the side views first.</p>}
          {jobBlock("mesh")}
          {meshes[0] && <ModelViewerThree src={fileUrl(draft.mesh || meshes[0].path)} className="h-80" />}
          <FileGrid files={[...sheets.slice(0, 6), ...meshes.slice(0, 6)].map((f) => ({ path: f.path }))} />
        </Step>

        <Step n={4} title="Into Kiln" done={!!model} description="The raw mesh becomes a Kiln model: repaired, simplified, baked and checked in repeatable builds.">
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid min-w-64 flex-1 gap-1.5">
              <Label className="text-xs">Raw mesh</Label>
              <Select value={draft.mesh} onValueChange={(v) => set({ mesh: v })}>
                <SelectTrigger className="w-full font-mono text-xs"><SelectValue placeholder="Pick the raw GLB" /></SelectTrigger>
                <SelectContent>{meshes.map((m) => <SelectItem key={m.path} value={m.path} className="font-mono text-xs">{m.path.split("/").pop()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button size="sm" disabled={!draft.mesh || !draft.height || !!model || !decisions?.mesh} onClick={() => run("new", ["model", "new"], { name: modelName, type: draft.type, brief: draft.brief, height: draft.height, from_mesh: draft.mesh })}>
              <Play /> Start the model
            </Button>
          </div>
          {!draft.height && <p className="text-xs text-amber-300">Set the height first.</p>}
          {jobBlock("new")}
        </Step>

        <Step n={5} title="Build and check" done={!!model?.rounds.length} description="Each build goes into its own review/b<N>/ folder and is checked: limits, weights, floor, height, bakes, UVs.">
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={!model} onClick={() => run("build", ["model", "build"], { name: modelName, draft: true })}><Play /> Draft build</Button>
            <Button size="sm" disabled={!model} onClick={() => run("build", ["model", "build"], { name: modelName })}><Play /> Full build</Button>
          </div>
          {jobBlock("build")}
        </Step>

        <Step n={6} title="Review" description="Render the sheets, then let a fresh reviewer agent (knowing nothing of the build) judge them against the brief.">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={!model?.rounds.length} onClick={() => run("review", ["model", "review"], { name: modelName })}><Play /> Render review sheets</Button>
            <Button size="sm" variant="outline" disabled={!model} asChild>
              <Link href={`/models/${modelName}`}>Open the model</Link>
            </Button>
          </div>
          {jobBlock("review")}
        </Step>

        <Step n={7} title="Your approval in Kiln Studio" done={!!model?.approved} description="Turn it, compare builds and pin notes in Kiln Studio. When you approve, it is recorded with your words.">
          <div className="flex flex-wrap items-center gap-2">
            {kilnUrl ? (
              <Button size="sm" variant="outline" asChild>
                <a href={model?.kilnUrl ?? kilnUrl} target="_blank" rel="noreferrer"><ExternalLink /> Open in Kiln Studio</a>
              </Button>
            ) : (
              <Badge variant="outline">Kiln Studio is not running: start it with /kiln studio</Badge>
            )}
            {model?.kilnOpenNotes ? <Badge className="bg-amber-500/15 text-amber-300">{model.kilnOpenNotes} open notes</Badge> : null}
            <Button size="sm" variant="ghost" disabled={!model?.rounds.length} asChild>
              <Link href={`/tools?cmd=model.approve&prefill=${encodeURIComponent(JSON.stringify({ name: modelName, round: model?.rounds[0]?.slice(1) ?? "" }))}`}>Record approval…</Link>
            </Button>
          </div>
        </Step>

        <Step n={8} title="Install into Unreal" done={false} description="Imports the approved file into unreal/game through the editor, which must be closed, then takes a picture of it there.">
          {model ? <InstallCard model={model} /> : <p className="text-xs text-muted-foreground">After the model is approved.</p>}
        </Step>
      </div>
    </div>
  );
}
