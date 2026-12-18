"use client";

import { useEffect, useState, type DetailedHTMLProps, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string;
        "camera-controls"?: boolean;
        "auto-rotate"?: boolean;
        "shadow-intensity"?: string;
        exposure?: string;
        "environment-image"?: string;
        autoplay?: boolean;
        ar?: boolean;
      };
    }
  }
}

/** A GLB you can turn and zoom, with its animation playing. */
export function ModelViewer({ src, className, autoRotate = false }: { src: string; className?: string; autoRotate?: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    import("@google/model-viewer").then(() => setReady(true));
  }, []);
  if (!ready) return <div className={cn("checker animate-pulse rounded-lg", className)} />;
  return (
    <model-viewer
      src={src}
      camera-controls
      auto-rotate={autoRotate || undefined}
      autoplay
      shadow-intensity="1"
      exposure="1"
      environment-image="neutral"
      className={cn("checker block rounded-lg", className)}
      style={{ width: "100%" }}
    />
  );
}
