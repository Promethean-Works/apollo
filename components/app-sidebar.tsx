"use client";

import { Bot, Boxes, FolderTree, LayoutDashboard, ListChecks, Plug, Sparkles, Wrench } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { Notifier } from "@/components/notifier";
import { usePoll } from "@/hooks/use-poll";
import type { Job } from "@/lib/types";
import { ProjectSelector } from "@/components/project-selector";

const MAKE = [
  { href: "/create", label: "Create asset", icon: Sparkles },
  { href: "/agents", label: "Agents", icon: Bot },
  { href: "/tools", label: "All tools", icon: Wrench },
];
const SEE = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/jobs", label: "Jobs", icon: ListChecks },
  { href: "/models", label: "Models", icon: Boxes },
  { href: "/library", label: "Library", icon: FolderTree },
  { href: "/connected", label: "Connected tools", icon: Plug },
];

export function AppSidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const project = searchParams.get("project") ?? undefined;
  const proj = project ? `&project=${project}` : "";
  const { data: jobs } = usePoll<Job[]>(`/api/jobs?limit=30${proj}`, 4000);
  const running = jobs?.filter((j) => j.status === "running") ?? [];
  const queued = jobs?.filter((j) => j.status === "queued").length ?? 0;
  const runningTools = running.filter((j) => j.kind === "tool").length;
  const runningAgents = running.filter((j) => j.kind === "agent").length;
  const badge = (href: string) => (href === "/jobs" ? runningTools : href === "/agents" ? runningAgents : 0);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const group = (label: string, items: typeof MAKE) => (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton asChild isActive={active(item.href)} tooltip={item.label}>
                <Link href={item.href} {...(project ? { search: `project=${project}` } : {})}>
                  <item.icon />
                  <span>{item.label}</span>
                </Link>
              </SidebarMenuButton>
              {badge(item.href) > 0 && <SidebarMenuBadge className="text-primary">{badge(item.href)}</SidebarMenuBadge>}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link href="/" {...(project ? { search: `project=${project}` } : {})}>
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary font-semibold text-primary-foreground">Æ</div>
          <div className="grid leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold">Apollo</span>
            <span className="text-xs text-muted-foreground">{project ?? "default"}</span>
          </div>
        </Link>
        <div className="w-full px-1 py-2 border-b border-border">
          <ProjectSelector />
        </div>
      </SidebarHeader>
      <SidebarContent>
        {group("Make", MAKE)}
        {group("See", SEE)}
      </SidebarContent>
      <SidebarFooter className="flex-row items-center px-3 pb-3 text-[11px] text-muted-foreground group-data-[collapsible=icon]:hidden">
        <span className="flex-1">
          {running.length ? `${running.length} running` : "Nothing running"}
          {queued ? `, ${queued} waiting` : ""}
        </span>
        <Notifier />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
