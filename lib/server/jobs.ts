import "server-only";
import { createReadStream, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "fs";
import { spawn } from "child_process";
import path from "path";
import { projectConfigPath } from "@/lib/projects";
import { dataDir, repoRoot, TOOLS_PYTHONPATH, outputRoots } from "./paths";
import type { Job, JobKind, JobOutputs, OutputFile, FollowUp } from "@/lib/types";
import type { Lane } from "@/lib/lanes";

export function jobsDir(project = "default"): string {
  return path.join(dataDir(project), "jobs");
}

const WRAPPER = '"$@" > "$JOB_DIR/log" 2>&1; echo $? > "$JOB_DIR/exit"';

export function jobDir(id: string, project = "default"): string {
  return path.join(jobsDir(project), id);
}

function newId(): string {
  return crypto.randomUUID();
}

function alive(pid: number | undefined): boolean {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function writeRecord(job: Job, project: string): void {
  const dir = jobDir(job.id, project);
  writeFileSync(path.join(dir, "record.json"), JSON.stringify(job, null, 2));
}

export function tail(file: string, bytes = 8192): string {
  if (!existsSync(file)) return "";
  const size = statSync(file).size;
  const start = Math.max(0, size - bytes);
  const stream = createReadStream(file, { start, end: size - 1 });
  let out = "";
  return new Promise<string>((resolve) => {
    stream.on("data", (chunk) => (out += chunk.toString()));
    stream.on("end", () => resolve(out));
    stream.on("error", () => resolve(""));
  }) as unknown as string;
}

/** Start the process for a job that is ready to run. */
export function launch(job: Job, project: string, env: Record<string, string> = {}): Job {
  const dir = jobDir(job.id, project);
  writeFileSync(path.join(dir, "log"), "", { flag: "a" });
  const child = spawn("/bin/sh", ["-c", WRAPPER, "sh", ...job.argv], {
    cwd: repoRoot(project),
    detached: true,
    stdio: "ignore",
    env: {
      ...process.env,
      ...env,
      JOB_DIR: dir,
      STUDIO_JOB_DIR: dir,
      STUDIO_JOB_ID: job.id,
      STUDIO_URL: process.env.STUDIO_URL ?? `http://127.0.0.1:${process.env.STUDIO_PORT ?? process.env.PORT ?? "4850"}`,
      ...(job.threadId ? { STUDIO_THREAD_ID: job.threadId } : {}),
      ...(project !== "default" ? { PROJECT_CONFIG: projectConfigPath(project) } : {}),
      PYTHONPATH: TOOLS_PYTHONPATH,
      PYTHONUNBUFFERED: "1",
      FORCE_COLOR: "0",
    },
  });
  child.unref();
  job.pid = child.pid;
  job.startedAt = new Date().toISOString();
  job.status = "running";
  writeRecord(job, project);
  return job;
}

/** A heavy job is running now. */
export function heavyRunning(project = "default"): boolean {
  return allJobIds(project).some((id) => {
    const j = readJob(id, project, { light: true });
    return !!j && j.lane === "heavy" && j.status === "running";
  });
}

/** A heavy job is running or waiting: a new one must queue behind it. */
export function heavyBusy(project = "default", except?: string): boolean {
  return allJobIds(project).some((id) => {
    if (id === except) return false;
    const j = readJob(id, project, { light: true });
    return !!j && j.lane === "heavy" && (j.status === "running" || j.status === "queued");
  });
}

export async function startJob(opts: {
  kind: JobKind;
  title: string;
  argv: string[];
  lane: Lane;
  command?: string[];
  args?: string[];
  threadId?: string;
  then?: FollowUp[];
  parentId?: string;
  force?: boolean;
  env?: Record<string, string>;
  project?: string;
}): Promise<Job> {
  const projectName = opts.project ?? "default";
  const id = newId();
  const argv = opts.args ? [...(opts.command ?? []), ...opts.args] : opts.command ?? [];
  const job: Job = {
    id,
    kind: opts.kind,
    title: opts.title,
    argv,
    lane: opts.lane,
    threadId: opts.threadId,
    status: "queued",
    createdAt: new Date().toISOString(),
    then: opts.then ?? [],
    next: [],
    parentId: opts.parentId,
  };
  writeRecord(job, projectName);
  return job;
}

/** Start a queued job now, ahead of the heavy queue (the owner confirmed it). */
export function runQueuedNow(id: string, project = "default"): Job | null {
  const job = readJob(id, project);
  if (!job || job.status !== "queued") return null;
  return launch(job, project);
}

export function allJobIds(project = "default"): string[] {
  const dir = jobsDir(project);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => existsSync(path.join(dir, f, "record.json")));
}

export function readJob(id: string, project = "default", opts: { light?: boolean } = {}): Job | null {
  try {
    const raw = readFileSync(path.join(jobDir(id, project), "record.json"), "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function listJobs(project: string, filter?: { kind?: JobKind; limit?: number; threadId?: string }): Promise<Job[]> {
  const ids = allJobIds(project);
  const jobs = ids.map((id) => readJob(id, project)).filter((j): j is Job => !!j);
  jobs.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  let result = jobs;
  if (filter?.kind) result = result.filter((j) => j.kind === filter.kind);
  if (filter?.threadId) result = result.filter((j) => j.threadId === filter.threadId);
  if (filter?.limit) result = result.slice(0, filter.limit);
  return result;
}

export function logPath(id: string, project = "default"): string {
  return path.join(jobDir(id, project), "log");
}

/** Stop a running job and everything it started, or take a queued one out. Only on the owner's click. */
export async function cancelJob(id: string, project = "default"): Promise<Job | null> {
  const job = readJob(id, project);
  if (!job) return null;
  if (job.pid && alive(job.pid)) {
    try {
      process.kill(-job.pid);
    } catch {
      try { process.kill(job.pid); } catch {}
    }
  }
  job.status = "cancelled";
  job.endedAt = new Date().toISOString();
  writeRecord(job, project);
  return job;
}

export async function jobOutputs(job: Job, project = "default", _limit = 300): Promise<JobOutputs> {
  const roots = outputRoots(project);
  const rootList = Array.isArray(roots) ? roots : [roots];
  const out: OutputFile[] = [];
  for (const root of rootList) {
    const base = typeof root === "string" ? path.join(repoRoot(project), root) : root.absolute;
    if (!existsSync(base)) continue;
    for (const f of readdirSync(base)) {
      const full = path.join(base, f);
      const st = statSync(full);
      out.push({ path: full, size: st.size, mtime: st.mtimeMs.toString() });
    }
  }
  return { files: out, method: "scan" };
}
