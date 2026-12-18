"use client";

import { useSearchParams } from "next/navigation";

/** Returns a function that appends ?project=<name> to an API URL when the page has one. */
export function useProjectUrl() {
  const params = useSearchParams();
  const project = params.get("project");
  return (url: string) => (project ? `${url}${url.includes("?") ? "&" : "?"}project=${project}` : url);
}
