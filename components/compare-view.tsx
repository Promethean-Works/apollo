"use client";

import { Link2, Link2Off, Camera, CameraOff, Link } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FileTile } from "@/components/file-preview";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fileUrl } from "@/lib/files";
import type { ModelRound } from "@/lib/types";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";
import * as THREE from "three";

const ModelViewerThree = dynamic(() => import("@/components/model-viewer-three").then((m) => m.ModelViewerThree), {
  ssr: false,
  loading: () => <div className="checker h-[50vh] animate-pulse rounded-lg" />,
});

/** Two GLBs side by side; turning one turns the other while linked. */
function TwinViewers({ left, right, linked, onLinkChange }: { left: string; right: string; linked: boolean; onLinkChange: (v: boolean) => void }) {
  // Shared sync refs
  const cameraRef = useRef<{ position: THREE.Vector3; target: THREE.Vector3; zoom: number } | null>({
    position: new THREE.Vector3(0, 0, 3),
    target: new THREE.Vector3(0, 0, 0),
    zoom: 1,
  });
  const animationSyncRef = useRef<{ time: number; timeScale: number; playing: boolean; clipName: string | null } | null>({
    time: 0,
    timeScale: 1,
    playing: false,
    clipName: null,
  });
  const syncId = "compare-view-sync";

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="relative">
        <ModelViewerThree
          src={left}
          className="h-[50vh] w-full"
          showAnimationControls={false}
          showEnvironmentPicker={false}
          syncId={linked ? syncId : undefined}
          cameraRef={linked ? cameraRef : undefined}
          animationSyncRef={linked ? animationSyncRef : undefined}
        />
        {linked && <div className="absolute top-2 right-2"><Link className="size-4 text-emerald-400" /></div>}
      </div>
      <div className="relative">
        <ModelViewerThree
          src={right}
          className="h-[50vh] w-full"
          showAnimationControls={false}
          showEnvironmentPicker={false}
          syncId={linked ? syncId : undefined}
          cameraRef={linked ? cameraRef : undefined}
          animationSyncRef={linked ? animationSyncRef : undefined}
        />
      </div>
    </div>
  );
}

/** Two builds of a model, or a build against its concept: models, then sheets, side by side. */
export function CompareView({ rounds, refs }: { rounds: ModelRound[]; refs: string[] }) {
  const withModel = rounds.filter((r) => r.models[0]);
  const [left, setLeft] = useState(withModel[1]?.name ?? withModel[0]?.name ?? "");
  const [right, setRight] = useState(withModel[0]?.name ?? "");
  const [linked, setLinked] = useState(true);
  const CONCEPT = "concept";
  const L = withModel.find((r) => r.name === left);
  const R = withModel.find((r) => r.name === right);
  const pick = (value: string, set: (v: string) => void) => (
    <Select value={value} onValueChange={set}>
      <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
      <SelectContent>
        {refs.length > 0 && <SelectItem value={CONCEPT}>Concept</SelectItem>}
        {withModel.map((r) => <SelectItem key={r.name} value={r.name}>{r.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
  const sheetsOf = (side: string, round?: ModelRound) => (side === CONCEPT ? refs : round?.sheets ?? []);
  const sheetName = (p: string) => p.split("/").pop()!.replace(/^.*?(sheet|_)/, "");
  const ls = sheetsOf(left, L);
  const rs = sheetsOf(right, R);
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2 text-sm">
        {pick(left, setLeft)} <span className="text-muted-foreground">against</span> {pick(right, setRight)}
        <Button variant="outline" size="sm" onClick={() => setLinked(!linked)} className="ml-2">
          {linked ? <Link2 className="size-4 mr-1" /> : <Link2Off className="size-4 mr-1" />}
          {linked ? "Linked" : "Unlinked"}
        </Button>
      </div>
      {L && R ? (
        <TwinViewers
          left={fileUrl(L.models[0])}
          right={fileUrl(R.models[0])}
          linked={linked}
          onLinkChange={setLinked}
        />
      ) : (
        <p className="text-xs text-muted-foreground">Pick two builds to turn them together; the concept shows its pictures below.</p>
      )}
      <div className="grid gap-2">
        {Array.from({ length: Math.max(ls.length, rs.length) }, (_, i) => (
          <div key={i} className="grid grid-cols-2 gap-2">
            {ls[i] ? <FileTile path={ls[i]} caption={sheetName(ls[i])} onOpen={(p) => window.open(fileUrl(p), "_blank")} /> : <div />}
            {rs[i] ? <FileTile path={rs[i]} caption={sheetName(rs[i])} onOpen={(p) => window.open(fileUrl(p), "_blank")} /> : <div />}
          </div>
        ))}
      </div>
    </div>
  );
}
