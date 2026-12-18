"use client";

import { useState } from "react";
import { CommandForm } from "@/components/command-form";
import { JobView } from "@/components/job-view";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { usePoll } from "@/hooks/use-poll";
import type { CliCommand } from "@/lib/types";
import { cn } from "@/lib/utils";

function find(tree: CliCommand, path: string[]): CliCommand | null {
  let node: CliCommand | undefined = tree;
  for (const name of path) node = node?.commands.find((c) => c.name === name);
  return node ?? null;
}

/** Pick one of a few commands, fill it in, and watch its results right below. */
export function QuickCreate({ commands }: { commands: { path: string[]; label: string; note?: string }[] }) {
  const { data: tree } = usePoll<CliCommand>("/api/cli", 0);
  const [index, setIndex] = useState(0);
  const [jobId, setJobId] = useState<string | null>(null);
  const pick = commands[index];
  const command = tree ? find(tree, pick.path) : null;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,560px)_1fr]">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap gap-1.5">
            {commands.map((c, i) => (
              <button
                key={c.path.join(".")}
                type="button"
                onClick={() => setIndex(i)}
                className={cn("rounded-full border px-3 py-1 text-xs transition", i === index ? "border-primary bg-primary/15 text-primary" : "hover:border-primary/40")}
              >
                {c.label}
              </button>
            ))}
          </div>
          <CardTitle className="pt-2 font-mono text-sm">{pick.path.join(" ")}</CardTitle>
          <CardDescription>{pick.note ?? command?.help}</CardDescription>
        </CardHeader>
        <CardContent>
          {command && <CommandForm key={pick.path.join(".")} command={command} compact onStarted={(job) => setJobId(job.id)} runLabel="Make it" />}
        </CardContent>
      </Card>
      <div className="min-w-0">
        {jobId ? (
          <JobView id={jobId} compact />
        ) : (
          <div className="flex h-full min-h-60 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
            Results appear here as they are made
          </div>
        )}
      </div>
    </div>
  );
}
