"use client";

import React, { useRef, useState, useEffect, Suspense, useMemo } from "react";
import { Canvas, useFrame, useThree, useLoader, extend } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  Html,
  ContactShadows,
  useGLTF,
  PerspectiveCamera,
} from "@react-three/drei";
import * as THREE from "three";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Play, Pause, RotateCcw, Expand, Minimize, Bone, Eye, EyeOff, Palette, Maximize2, Ruler, Scissors, Move, X, Grid, Box, Minus, Square, Camera, Circle, Timer, Download, StopCircle, RotateCcw as RotateIcon } from "lucide-react";
import {
  TurntableRecorderButton,
  TurntableRecorderButtonInner,
  type TurntableRecorderState,
  type TurntableConfig,
  type TurntableState,
} from "@/components/turntable/turntable-recorder";

// Skeleton and weight heatmap types
interface BoneInfo {
  name: string;
  index: number;
  parentIndex: number;
  children: number[];
}

interface SkeletonData {
  bones: BoneInfo[];
  boneTexture: THREE.DataTexture | null;
  boneMatrices: Float32Array | null;
}

interface WeightHeatmapData {
  weights: Float32Array; // per vertex, 4 weights max
  boneIndices: Float32Array; // per vertex, 4 bone indices max
}

// Measurement types
interface MeasurementPoint {
  position: THREE.Vector3;
  label: string;
}

interface SectionPlaneState {
  enabled: boolean;
  normal: THREE.Vector3;
  constant: number;
  axis: 'x' | 'y' | 'z';
}

// Debug view types
type DebugViewMode = 'none' | 'wireframe' | 'normals' | 'uv' | 'texelDensity';

interface DebugViewState {
  mode: DebugViewMode;
  opacity: number;
  wireframeColor: string;
  normalLength: number;
}

// Extend THREE with proper types
extend(THREE);

// Type augmentation for JSX elements used by @react-three/fiber
declare global {
  namespace JSX {
    interface IntrinsicElements {
      group: any;
      primitive: any;
    }
  }
}

interface ModelViewerThreeProps {
  src: string;
  className?: string;
  style?: React.CSSProperties;
  /** Initial camera distance multiplier */
  distance?: number;
  /** Show animation controls if model has animations */
  showAnimationControls?: boolean;
  /** Show environment picker */
  showEnvironmentPicker?: boolean;
  /** Show debug controls (skeleton, weight heatmap, wireframe) */
  showDebugControls?: boolean;
  /** Callback when model loads */
  onLoad?: (gltf: { scene: THREE.Group; animations: THREE.AnimationClip[]; cameras: THREE.Camera[]; skeleton: SkeletonData | null; weightHeatmap: WeightHeatmapData | null }) => void;
  /** Callback on error */
  onError?: (error: Error) => void;
  /** Sync group ID - viewers with same syncId share camera/animation state */
  syncId?: string;
  /** External camera ref for sync (position, target, zoom) */
  cameraRef?: React.RefObject<{ position: THREE.Vector3; target: THREE.Vector3; zoom: number } | null>;
  /** External animation ref for sync (time, timeScale, playing, clipName) */
  animationSyncRef?: React.RefObject<{ time: number; timeScale: number; playing: boolean; clipName: string | null } | null>;
}

// Environment presets
const ENVIRONMENTS = [
  { id: "neutral", name: "Neutral", preset: "neutral" },
  { id: "studio", name: "Studio", preset: "studio" },
  { id: "outdoor", name: "Outdoor", preset: "forest" },
  { id: "warehouse", name: "Warehouse", preset: "warehouse" },
] as const;

function ModelScene({
  src,
  distance = 1.5,
  onLoad,
  onError,
  animationRef,
  environment,
  backgroundColor,
  skeletonRef,
  weightHeatmapRef,
}: {
  src: string;
  distance: number;
  onLoad?: (gltf: { scene: THREE.Group; animations: THREE.AnimationClip[]; cameras: THREE.Camera[]; skeleton: SkeletonData | null; weightHeatmap: WeightHeatmapData | null }) => void;
  onError?: (error: Error) => void;
  animationRef: React.RefObject<AnimationControls | null>;
  environment: string;
  backgroundColor: string;
  skeletonRef: React.RefObject<SkeletonData | null>;
  weightHeatmapRef: React.RefObject<WeightHeatmapData | null>;
}) {
  const { scene, animations, cameras } = useGLTF(src, true);
  const { camera, gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    if (!scene) return;
    // Center and scale the model
    const box = new THREE.Box3().setFromObject(scene);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 1 / maxDim;

    scene.scale.setScalar(scale);
    scene.position.sub(center.clone().multiplyScalar(scale));

    groupRef.current?.add(scene);

    // Extract skeleton data
    const skeletonData = extractSkeletonData(scene);
    if (skeletonData) {
      skeletonRef.current = skeletonData;
    }

    // Extract weight heatmap data
    const weightData = extractWeightHeatmapData(scene);
    if (weightData) {
      weightHeatmapRef.current = weightData;
    }

    // Setup animations
    if (animations.length > 0 && animationRef.current) {
      animationRef.current.setAnimations(animations, scene);
    }

    onLoad?.({ scene, animations, cameras, skeleton: skeletonData, weightHeatmap: weightData });
  }, [scene, animations, cameras, onLoad, animationRef, skeletonRef, weightHeatmapRef]);

  useEffect(() => {
    if (!scene) return;
    return () => {
      groupRef.current?.remove(scene);
    };
  }, [scene]);

  useEffect(() => {
    gl.setClearColor(backgroundColor, 1);
  }, [backgroundColor, gl]);

  if (!scene) return null;

  // Use React.createElement to avoid JSX type issues with @react-three/fiber
  return React.createElement(
    "group",
    { ref: groupRef },
    React.createElement("primitive", { object: scene, dispose: null })
  );
}

function extractSkeletonData(root: THREE.Object3D): SkeletonData | null {
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) {
      skinnedMeshes.push(obj);
    }
  });

  if (skinnedMeshes.length === 0) return null;

  const skeleton = skinnedMeshes[0].skeleton;
  if (!skeleton) return null;

  const bones: BoneInfo[] = [];
  skeleton.bones.forEach((bone, index) => {
    const parentIndex = bone.parent && bone.parent instanceof THREE.Bone
      ? skeleton.bones.indexOf(bone.parent)
      : -1;
    const children: number[] = [];
    skeleton.bones.forEach((b, i) => {
      if (b.parent === bone) children.push(i);
    });
    bones.push({
      name: bone.name,
      index,
      parentIndex,
      children,
    });
  });

  return {
    bones,
    boneTexture: skeleton.boneTexture,
    boneMatrices: skeleton.boneMatrices,
  };
}

function extractWeightHeatmapData(root: THREE.Object3D): WeightHeatmapData | null {
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) {
      skinnedMeshes.push(obj);
    }
  });

  if (skinnedMeshes.length === 0) return null;

  // Use the first skinned mesh for weight data
  const mesh = skinnedMeshes[0];
  const geometry = mesh.geometry;

  const skinWeightAttr = geometry.getAttribute("skinWeight");
  const skinIndexAttr = geometry.getAttribute("skinIndex");

  if (!skinWeightAttr || !skinIndexAttr) return null;

  return {
    weights: skinWeightAttr.array as Float32Array,
    boneIndices: skinIndexAttr.array as Float32Array,
  };
}

// Animation controls hook
interface AnimationControls {
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  currentAction: THREE.AnimationAction | null;
  currentClip: string | null;
  setAnimations: (clips: THREE.AnimationClip[], root: THREE.Object3D) => void;
  play: (clipName?: string) => void;
  pause: () => void;
  stop: () => void;
  setTime: (time: number) => void;
  setTimeScale: (scale: number) => void;
  getDuration: (clipName: string) => number;
}

function useAnimationMixer(): AnimationControls {
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Map<string, THREE.AnimationAction>>(new Map());
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const currentClipRef = useRef<string | null>(null);
  const clockRef = useRef<THREE.Clock>(new THREE.Clock());
  const [, forceUpdate] = useState(0);

  const setAnimations = (clips: THREE.AnimationClip[], root: THREE.Object3D) => {
    if (mixerRef.current) {
      mixerRef.current.stopAllAction();
      actionsRef.current.forEach((action) => action.stop());
      actionsRef.current.clear();
    }
    mixerRef.current = new THREE.AnimationMixer(root);
    clips.forEach((clip) => {
      const action = mixerRef.current!.clipAction(clip);
      actionsRef.current.set(clip.name, action);
    });
    currentActionRef.current = null;
    currentClipRef.current = null;
    forceUpdate((n) => n + 1);
  };

  useFrame((_, delta) => {
    if (mixerRef.current) {
      mixerRef.current.update(delta);
    }
  });

  const play = (clipName?: string) => {
    if (!mixerRef.current) return;
    const name = clipName ?? currentClipRef.current ?? Array.from(actionsRef.current.keys())[0];
    if (!name) return;
    const action = actionsRef.current.get(name);
    if (!action) return;
    if (currentActionRef.current && currentActionRef.current !== action) {
      currentActionRef.current.fadeOut(0.3);
    }
    action.reset().fadeIn(0.3).play();
    currentActionRef.current = action;
    currentClipRef.current = name;
    forceUpdate((n) => n + 1);
  };

  const pause = () => {
    if (currentActionRef.current) {
      currentActionRef.current.paused = true;
    }
    forceUpdate((n) => n + 1);
  };

  const stop = () => {
    mixerRef.current?.stopAllAction();
    currentActionRef.current = null;
    currentClipRef.current = null;
    forceUpdate((n) => n + 1);
  };

  const setTime = (time: number) => {
    if (currentActionRef.current) {
      currentActionRef.current.time = time;
    }
  };

  const setTimeScale = (scale: number) => {
    if (mixerRef.current) {
      mixerRef.current.timeScale = scale;
    }
  };

  const getDuration = (clipName: string) => {
    const action = actionsRef.current.get(clipName);
    return action?.getClip().duration ?? 0;
  };

  return {
    mixer: mixerRef.current,
    actions: actionsRef.current,
    currentAction: currentActionRef.current,
    currentClip: currentClipRef.current,
    setAnimations,
    play,
    pause,
    stop,
    setTime,
    setTimeScale,
    getDuration,
  };
}

interface AnimationPanelProps {
  animationControls: AnimationControls;
  clips: string[];
}

function AnimationPanel({ animationControls, clips }: AnimationPanelProps) {
  const [playing, setPlaying] = useState(false);
  const [currentClip, setCurrentClip] = useState<string | null>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [timeScale, setTimeScale] = useState(1);

  useEffect(() => {
    if (clips.length > 0 && !currentClip) {
      setCurrentClip(clips[0]);
      setDuration(animationControls.getDuration(clips[0]));
    }
  }, [clips, animationControls, currentClip]);

  useEffect(() => {
    if (!animationControls.currentAction) return;
    const update = () => {
      setTime(animationControls.currentAction?.time ?? 0);
      setPlaying(!animationControls.currentAction?.paused);
      requestAnimationFrame(update);
    };
    update();
  }, [animationControls]);

  const handlePlay = () => {
    if (currentClip) {
      animationControls.play(currentClip);
      setPlaying(true);
    }
  };

  const handlePause = () => {
    animationControls.pause();
    setPlaying(false);
  };

  const handleClipChange = (clip: string) => {
    setCurrentClip(clip);
    setDuration(animationControls.getDuration(clip));
    animationControls.play(clip);
    setPlaying(true);
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setTime(newTime);
    animationControls.setTime(newTime);
  };

  if (clips.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 p-3 bg-card border rounded-lg">
      <div className="flex items-center gap-2">
        <Select value={currentClip ?? ""} onValueChange={handleClipChange}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Select animation" /></SelectTrigger>
          <SelectContent>
            {clips.map((clip) => (
              <SelectItem key={clip} value={clip}>{clip}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={playing ? handlePause : handlePlay} disabled={!currentClip}>
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>
        <Button variant="outline" size="icon" onClick={() => animationControls.stop()}>
          <RotateCcw className="size-4" />
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={0}
          max={duration}
          step={0.01}
          value={time}
          onChange={handleScrub}
          className="flex-1"
        />
        <span className="text-xs text-muted-foreground font-mono w-20 text-right">
          {time.toFixed(2)} / {duration.toFixed(2)}s
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Speed</span>
        <select
          value={timeScale}
          onChange={(e) => {
            const scale = parseFloat(e.target.value);
            setTimeScale(scale);
            animationControls.setTimeScale(scale);
          }}
          className="text-xs border rounded px-2 py-1 bg-background"
        >
          <option value={0.25}>0.25x</option>
          <option value={0.5}>0.5x</option>
          <option value={1}>1x</option>
          <option value={2}>2x</option>
        </select>
      </div>
    </div>
  );
}

interface ModelViewerThreeInnerProps extends ModelViewerThreeProps {
  setFullscreen?: (fullscreen: boolean) => void;
}

export function ModelViewerThreeInner({
  src,
  className,
  style,
  distance = 1.5,
  showAnimationControls = true,
  showEnvironmentPicker = true,
  showDebugControls = false,
  onLoad,
  onError,
  setFullscreen,
  syncId,
  cameraRef,
  animationSyncRef,
}: ModelViewerThreeInnerProps) {
  const animationRef = useRef<AnimationControls | null>(null);
  const skeletonRef = useRef<SkeletonData | null>(null);
  const weightHeatmapRef = useRef<WeightHeatmapData | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [environment, setEnvironment] = useState("neutral");
  const [backgroundColor, setBackgroundColor] = useState("#18181b");
  const [clips, setClips] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [fullscreen, setFullscreenState] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [showWeightHeatmap, setShowWeightHeatmap] = useState(false);
  const [showWireframe, setShowWireframe] = useState(false);
  const [selectedBone, setSelectedBone] = useState<string | null>(null);

  // Sync state
  const isSynced = !!syncId;
  const localCameraRef = useRef<{ position: THREE.Vector3; target: THREE.Vector3; zoom: number }>({
    position: new THREE.Vector3(0, 0, distance * 2),
    target: new THREE.Vector3(0, 0, 0),
    zoom: 1,
  });
  const localAnimationRef = useRef<{ time: number; timeScale: number; playing: boolean; clipName: string | null }>({
    time: 0,
    timeScale: 1,
    playing: false,
    clipName: null,
  });
  const lastSyncTime = useRef<number>(0);
  const isUpdatingFromSync = useRef(false);

  // Sync camera and animation to external refs (outgoing)
  useEffect(() => {
    if (!isSynced) return;

    const cameraSync = cameraRef?.current;
    const animSync = animationSyncRef?.current;
    if (!cameraSync && !animSync) return;

    const interval = setInterval(() => {
      if (isUpdatingFromSync.current) return;

      // Sync camera out
      if (cameraSync) {
        const { camera } = useThree();
        if (camera) {
          cameraSync.position.copy(camera.position);
          // OrbitControls target - use a fixed center
          cameraSync.target.set(0, 0, 0);
          cameraSync.zoom = camera.zoom;
        }
      }

      // Sync animation out
      if (animSync && animationRef.current) {
        animSync.time = animationRef.current.mixer?.time ?? 0;
        animSync.timeScale = animationRef.current.mixer?.timeScale ?? 1;
        animSync.playing = !!animationRef.current.currentAction?.isRunning();
        animSync.clipName = animationRef.current.currentClip;
      }
    }, 50);

    return () => clearInterval(interval);
  }, [isSynced, cameraRef, animationSyncRef]);

  // Apply external sync to this viewer (incoming)
  useEffect(() => {
    if (!isSynced) return;

    const cameraSync = cameraRef?.current;
    const animSync = animationSyncRef?.current;
    if (!cameraSync && !animSync) return;

    const interval = setInterval(() => {
      const { camera } = useThree();

      // Apply camera sync in
      if (cameraSync && camera) {
        isUpdatingFromSync.current = true;
        camera.position.lerp(cameraSync.position, 0.1);
        camera.lookAt(cameraSync.target);
        camera.zoom = cameraSync.zoom;
        camera.updateProjectionMatrix();
        isUpdatingFromSync.current = false;
      }

      // Apply animation sync in
      if (animSync && animationRef.current) {
        isUpdatingFromSync.current = true;
        if (animationRef.current.currentClip !== animSync.clipName && animSync.clipName) {
          animationRef.current.play(animSync.clipName);
        }
        if (animationRef.current.currentAction) {
          animationRef.current.currentAction.timeScale = animSync.timeScale;
          if (animSync.playing && !animationRef.current.currentAction.isRunning()) {
            animationRef.current.currentAction.play();
          } else if (!animSync.playing && animationRef.current.currentAction.isRunning()) {
            animationRef.current.currentAction.paused = true;
          }
        }
        isUpdatingFromSync.current = false;
      }
    }, 50);

    return () => clearInterval(interval);
  }, [isSynced, cameraRef, animationSyncRef]);

  // Measurement state
  const [measurementPoints, setMeasurementPoints] = useState<MeasurementPoint[]>([]);
  const [measurementMode, setMeasurementMode] = useState(false);
  const [measurementDistance, setMeasurementDistance] = useState<number | null>(null);

  // Section plane state
  const [sectionPlane, setSectionPlane] = useState<SectionPlaneState>({
    enabled: false,
    normal: new THREE.Vector3(0, 1, 0),
    constant: 0,
    axis: 'y',
  });
  const [sectionPlaneMode, setSectionPlaneMode] = useState(false);
  const sectionPlaneRef = useRef<THREE.Plane | null>(null);

  // Debug view state
  const [debugView, setDebugView] = useState<DebugViewState>({
    mode: 'none',
    opacity: 1.0,
    wireframeColor: '#ffffff',
    normalLength: 0.1,
  });

  // Turntable recorder state
  const [turntable, setTurntable] = useState<TurntableRecorderState>({
    state: 'idle',
    config: {
      duration: 4,
      fps: 30,
      resolution: { width: 512, height: 512 },
      format: 'gif',
      axis: 'y',
      direction: 'ccw',
      backgroundColor: '#18181b',
    },
    progress: 0,
    frames: [],
    error: null,
    resultUrl: null,
  });
  const turntableRef = useRef<{
    canvas: HTMLCanvasElement | null;
    recorder: MediaRecorder | null;
    animationFrameId: number | null;
    startTime: number;
    totalFrames: number;
    currentFrame: number;
  }>({
    canvas: null,
    recorder: null,
    animationFrameId: null,
    startTime: 0,
    totalFrames: 0,
    currentFrame: 0,
  });

  const handleLoad = (gltf: { scene: THREE.Group; animations: THREE.AnimationClip[]; cameras: THREE.Camera[]; skeleton: SkeletonData | null; weightHeatmap: WeightHeatmapData | null }) => {
    setClips(gltf.animations.map((a) => a.name));
    setLoaded(true);
    if (gltf.skeleton) skeletonRef.current = gltf.skeleton;
    if (gltf.weightHeatmap) weightHeatmapRef.current = gltf.weightHeatmap;
    onLoad?.(gltf);
  };

  const handleError = (e: Error) => {
    setError(e);
    onError?.(e);
  };

  // Measurement handlers
  const addMeasurementPoint = (position: THREE.Vector3) => {
    setMeasurementPoints((prev) => {
      const next = [...prev, { position, label: `Point ${prev.length + 1}` }];
      if (next.length === 2) {
        const dist = next[0].position.distanceTo(next[1].position);
        setMeasurementDistance(dist);
      } else if (next.length > 2) {
        // Keep only the last two points
        const dist = next[next.length - 1].position.distanceTo(next[next.length - 2].position);
        setMeasurementDistance(dist);
        return next.slice(-2);
      }
      return next;
    });
  };

  const toggleFullscreen = () => {
    const next = !fullscreen;
    setFullscreenState(next);
    setFullscreen?.(next);
  };

  // Environment background colors
  const envColors: Record<string, string> = {
    neutral: "#18181b",
    studio: "#1a1a2e",
    outdoor: "#0f172a",
    warehouse: "#111827",
  };

  useEffect(() => {
    setBackgroundColor(envColors[environment] ?? "#18181b");
  }, [environment]);

  if (error) {
    return (
      <div className={cn("flex items-center justify-center bg-muted rounded-lg", className)} style={{ minHeight: "300px" }}>
        <div className="text-center text-muted-foreground">
          <p>Failed to load model</p>
          <p className="text-xs font-mono">{error.message}</p>
        </div>
      </div>
    );
  }

  return (
      <div className={cn("relative overflow-hidden rounded-lg bg-card", className)} style={style}>
        <div className="absolute inset-0 z-0" style={{ backgroundColor }}>
        <Canvas
          ref={canvasRef}
          camera={{ position: [0, 0, distance * 2], fov: 45 }}
          gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
          style={{ width: "100%", height: "100%", display: "block" }}
        >
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>}>
            <ModelScene
              src={src}
              distance={distance}
              onLoad={handleLoad}
              onError={handleError}
              animationRef={animationRef}
              environment={environment}
              backgroundColor={backgroundColor}
              skeletonRef={skeletonRef}
              weightHeatmapRef={weightHeatmapRef}
            />
            <Environment preset={environment as "studio" | "forest" | "warehouse" | "apartment" | "city" | "dawn" | "lobby" | "night" | "park" | "sunset"} background={false} />
            <ContactShadows opacity={0.3} scale={10} />
            {measurementMode && <MeasurementTool
              points={measurementPoints}
              onAddPoint={addMeasurementPoint}
              onClear={() => {
                setMeasurementPoints([]);
                setMeasurementDistance(null);
              }}
              distance={measurementDistance}
            />}
            {sectionPlaneMode && <SectionPlaneTool
              plane={sectionPlane}
              onChange={setSectionPlane}
              planeRef={sectionPlaneRef}
            />}
            {debugView.mode !== 'none' && <DebugViewTool
              mode={debugView.mode}
              opacity={debugView.opacity}
              wireframeColor={debugView.wireframeColor}
              normalLength={debugView.normalLength}
            />}
            <TurntableRecorderButtonInner
              turntable={turntable}
              setTurntable={setTurntable}
              turntableRef={turntableRef}
              canvasRef={canvasRef}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* Overlay controls */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {/* Top bar */}
        <div className="absolute top-2 left-2 right-2 flex justify-between pointer-events-auto">
          {showEnvironmentPicker && (
            <div className="flex items-center gap-1">
              <Select value={environment} onValueChange={setEnvironment}>
                <SelectTrigger className="w-36 bg-background/80 backdrop-blur-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ENVIRONMENTS.map((env) => (
                    <SelectItem key={env.id} value={env.id}>{env.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {showDebugControls && (
            <div className="flex items-center gap-1 ml-auto">
              <div className="flex items-center gap-1 bg-background/80 backdrop-blur-sm rounded-lg p-1">
                {skeletonRef.current && (
                  <Button
                    variant={showSkeleton ? "default" : "outline"}
                    size="icon"
                    onClick={() => setShowSkeleton(!showSkeleton)}
                    aria-label="Toggle skeleton"
                    title="Skeleton"
                  >
                    <Bone className="size-4" />
                  </Button>
                )}
                {weightHeatmapRef.current && (
                  <Button
                    variant={showWeightHeatmap ? "default" : "outline"}
                    size="icon"
                    onClick={() => setShowWeightHeatmap(!showWeightHeatmap)}
                    aria-label="Toggle weight heatmap"
                    title="Weight Heatmap"
                    disabled={!weightHeatmapRef.current}
                  >
                    <Palette className="size-4" />
                  </Button>
                )}
                <Button
                  variant={showWireframe ? "default" : "outline"}
                  size="icon"
                  onClick={() => setShowWireframe(!showWireframe)}
                  aria-label="Toggle wireframe"
                  title="Wireframe"
                >
                  <Maximize2 className="size-4" />
                </Button>
                <Button
                  variant={measurementMode ? "default" : "outline"}
                  size="icon"
                  onClick={() => {
                    setMeasurementMode(!measurementMode);
                    if (!measurementMode) {
                      setMeasurementPoints([]);
                      setMeasurementDistance(null);
                    }
                  }}
                  aria-label="Toggle measurement tool"
                  title="Measure Distance"
                >
                  <Ruler className="size-4" />
                </Button>
                <Button
                  variant={sectionPlaneMode ? "default" : "outline"}
                  size="icon"
                  onClick={() => {
                    setSectionPlaneMode(!sectionPlaneMode);
                    if (!sectionPlaneMode) {
                      setSectionPlane((prev) => ({ ...prev, enabled: false }));
                    }
                  }}
                  aria-label="Toggle section plane"
                  title="Section Plane"
                >
                  <Scissors className="size-4" />
                </Button>
              </div>
              <div className="flex items-center gap-1 ml-2">
                {debugView.mode !== 'none' && (
                  <div className="flex items-center gap-1 bg-background/80 backdrop-blur-sm rounded-lg px-2 py-1">
                    <Select value={debugView.mode} onValueChange={(v: DebugViewMode) => setDebugView((prev) => ({ ...prev, mode: v }))}>
                      <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        <SelectItem value="wireframe">Wireframe</SelectItem>
                        <SelectItem value="normals">Normals</SelectItem>
                        <SelectItem value="uv">UV Checkerboard</SelectItem>
                        <SelectItem value="texelDensity">Texel Density</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="bg-background/80 backdrop-blur-sm"
                  onClick={toggleFullscreen}
                  aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                >
                  {fullscreen ? <Minimize className="size-4" /> : <Expand className="size-4" />}
                </Button>
              </div>
              <div className="flex items-center gap-1 ml-2">
                <TurntableRecorderButton
                  turntable={turntable}
                  setTurntable={setTurntable}
                />
              </div>
            </div>
          )}
        </div>

        {/* Debug panel: bone hierarchy */}
        {showDebugControls && showSkeleton && skeletonRef.current && (
          <div className="absolute top-12 left-2 w-64 max-h-80 overflow-auto bg-background/95 backdrop-blur-sm border rounded-lg p-2 pointer-events-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-sm">Bones ({skeletonRef.current.bones.length})</span>
              <Button variant="ghost" size="icon" onClick={() => setShowSkeleton(false)}>
                <EyeOff className="size-4" />
              </Button>
            </div>
            <BoneTreeDefinition bones={skeletonRef.current.bones} selectedBone={selectedBone} onSelect={setSelectedBone} />
          </div>
        )}

        {/* Bottom animation controls */}
        {showAnimationControls && clips.length > 0 && (
          <div className="absolute bottom-2 left-2 right-2 pointer-events-auto">
            <AnimationPanel animationControls={animationRef.current!} clips={clips} />
          </div>
        )}

        {/* Loading indicator */}
        {!loaded && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 pointer-events-none">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
          </div>
        )}
      </div>
    </div>
  );
}

export function ModelViewerThree({
  src,
  className,
  distance = 1.5,
  showAnimationControls = true,
  showEnvironmentPicker = true,
  showDebugControls = false,
  onLoad,
  onError,
  syncId,
  cameraRef,
  animationSyncRef,
}: ModelViewerThreeProps) {
  const [fullscreen, setFullscreen] = useState(false);
  const [fsSrc, setFsSrc] = useState(src);

  const handleFullscreenChange = (fs: boolean) => {
    setFullscreen(fs);
    if (fs) setFsSrc(src);
  };

  return (
    <>
      <ModelViewerThreeInner
        src={src}
        className={cn("w-full", fullscreen ? "fixed inset-0 z-50 h-screen w-screen rounded-none" : "", className)}
        distance={distance}
        showAnimationControls={showAnimationControls}
        showEnvironmentPicker={showEnvironmentPicker}
        showDebugControls={showDebugControls}
        onLoad={onLoad}
        onError={onError}
        setFullscreen={handleFullscreenChange}
        syncId={syncId}
        cameraRef={cameraRef}
        animationSyncRef={animationSyncRef}
        style={{ minHeight: "300px" }}
      />
      {fullscreen && (
        <div className="fixed inset-0 z-40 bg-black/90 flex items-center justify-center" onClick={() => setFullscreen(false)}>
            <ModelViewerThreeInner
              src={fsSrc}
              className="w-[90vw] h-[90vh] max-w-[1600px] max-h-[900px] rounded-lg"
              distance={distance}
              showAnimationControls={showAnimationControls}
              showEnvironmentPicker={showEnvironmentPicker}
              showDebugControls={showDebugControls}
              setFullscreen={handleFullscreenChange}
              syncId={syncId}
              cameraRef={cameraRef}
              animationSyncRef={animationSyncRef}
              style={{ minHeight: "300px" }}
            />
        </div>
      )}
    </>
  );
}

// BoneTree component for displaying bone hierarchy
function BoneTreeDefinition({
  bones,
  selectedBone,
  onSelect,
}: {
  bones: BoneInfo[];
  selectedBone: string | null;
  onSelect: (name: string | null) => void;
}) {
  if (!bones.length) return null;

  // Build tree structure
  const boneMap = new Map<number, BoneInfo>();
  bones.forEach((b) => boneMap.set(b.index, b));

  const roots = bones.filter((b) => b.parentIndex === -1);

  function renderBone(bone: BoneInfo, depth: number = 0) {
    const children = bone.children.map((i) => boneMap.get(i)!).filter(Boolean);
    const isSelected = selectedBone === bone.name;

    return (
      <div key={bone.name} className="pl-4">
        <div
          className={cn(
            "flex items-center gap-1 px-2 py-1 rounded text-xs cursor-pointer transition-colors",
            isSelected ? "bg-primary text-primary-foreground" : "hover:bg-accent"
          )}
          onClick={() => onSelect(isSelected ? null : bone.name)}
        >
          <span className="font-mono">{bone.name}</span>
          {children.length > 0 && <span className="text-muted-foreground">({children.length})</span>}
        </div>
        {children.map((child) => renderBone(child, depth + 1))}
      </div>
    );
  }

  return <div>{roots.map((root) => renderBone(root))}</div>;
}

// MeasurementTool component - click on model to place measurement points
function MeasurementTool({
  points,
  onAddPoint,
  onClear,
  distance,
}: {
  points: MeasurementPoint[];
  onAddPoint: (position: THREE.Vector3) => void;
  onClear: () => void;
  distance: number | null;
}) {
  const { camera, gl, raycaster, mouse, scene } = useThree();
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const canvas = gl.domElement;
      const rect = canvas.getBoundingClientRect();

      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(scene.children, true);

      if (intersects.length > 0) {
        const point = intersects[0].point.clone();
        onAddPoint(point);
        forceUpdate((n) => n + 1);
      }
    };

    const canvas = gl.domElement;
    canvas.addEventListener('click', handleClick);
    return () => canvas.removeEventListener('click', handleClick);
  }, [camera, gl, raycaster, mouse, scene, onAddPoint]);

  // Visual indicators for measurement points
  return React.createElement(
    React.Fragment,
    null,
    points.map((pt, i) =>
      React.createElement(MeasurementMarker, { key: i, position: pt.position, label: pt.label, index: i + 1 })
    ),
    distance !== null && points.length === 2 &&
      React.createElement(MeasurementLine, {
        start: points[0].position,
        end: points[1].position,
        distance,
      })
  );
}

function MeasurementMarker({ position, label, index }: { position: THREE.Vector3; label: string; index: number }) {
  return React.createElement(
    "group",
    { position: position.toArray() },
    React.createElement(
      "mesh",
      null,
      React.createElement("sphereGeometry", { args: [0.02, 16, 16] }),
      React.createElement("meshBasicMaterial", { color: "#3b82f6", transparent: true, opacity: 0.9 })
    ),
    React.createElement(
      "Html",
      { position: [0, 0.05, 0], transform: true, center: true },
      React.createElement(
        "div",
        { className: "text-xs font-mono text-blue-400 bg-black/50 px-1 py-0.5 rounded whitespace-nowrap" },
        label
      )
    )
  );
}

function MeasurementLine({ start, end, distance }: { start: THREE.Vector3; end: THREE.Vector3; distance: number }) {
  const midPoint = start.clone().lerp(end, 0.5);

  return React.createElement(
    React.Fragment,
    null,
    React.createElement("line2", {
      positions: [start.toArray(), end.toArray()],
      color: "#3b82f6",
      lineWidth: 3,
    }),
    React.createElement(
      "Html",
      { position: midPoint.toArray(), transform: true, center: true },
      React.createElement(
        "div",
        { className: "text-xs font-mono text-blue-400 bg-black/70 px-2 py-1 rounded border border-blue-500/30 whitespace-nowrap" },
        `${distance.toFixed(4)} m`
      )
    )
  );
}

// SectionPlaneTool component - slice through the model
function SectionPlaneTool({
  plane,
  onChange,
  planeRef,
}: {
  plane: SectionPlaneState;
  onChange: (updater: SectionPlaneState | ((prev: SectionPlaneState) => SectionPlaneState)) => void;
  planeRef: React.RefObject<THREE.Plane | null>;
}) {
  const { camera, gl, raycaster, mouse, scene } = useThree();
  const [dragging, setDragging] = useState(false);

  // Update the Three.js plane
  useEffect(() => {
    if (planeRef.current) {
      planeRef.current.normal.copy(plane.normal);
      planeRef.current.constant = plane.constant;
    } else {
      planeRef.current = new THREE.Plane().set(plane.normal, plane.constant);
    }
  }, [plane, planeRef]);

  // Apply clipping plane to all materials in the scene
  useEffect(() => {
    if (!plane.enabled || !planeRef.current) return;

    const applyClipping = (obj: THREE.Object3D) => {
      if (obj instanceof THREE.Mesh && obj.material) {
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        materials.forEach((mat) => {
          mat.clippingPlanes = [planeRef.current!];
          mat.clipIntersection = false;
          mat.clipShadows = true;
          mat.needsUpdate = true;
        });
      }
    };

    scene.traverse(applyClipping);
  }, [plane.enabled, planeRef, scene]);

  // Handle drag to move plane
  useEffect(() => {
    if (!plane.enabled) return;

    const canvas = gl.domElement;

    const handleMouseDown = (event: MouseEvent) => {
      setDragging(true);
    };

    const handleMouseMove = (event: MouseEvent) => {
      if (!dragging) return;

      const rect = canvas.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(scene.children, true);

      if (intersects.length > 0) {
        const point = intersects[0].point;
        const newConstant = plane.normal.dot(point);
        onChange((prev) => ({ ...prev, constant: newConstant }));
      }
    };

    const handleMouseUp = () => {
      setDragging(false);
    };

    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('mouseleave', handleMouseUp);

    return () => {
      canvas.removeEventListener('mousedown', handleMouseDown);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('mouseleave', handleMouseUp);
    };
  }, [plane.enabled, dragging, camera, gl, raycaster, mouse, scene, onChange]);

  // Scroll to move plane along normal
  useEffect(() => {
    if (!plane.enabled) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY > 0 ? -0.05 : 0.05;
      onChange((prev) => ({ ...prev, constant: prev.constant + delta * prev.normal.y }));
    };

    const canvas = gl.domElement;
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [plane.enabled, gl, onChange]);

  // Visual representation of the section plane
  if (!plane.enabled) return null;

  const planeSize = 10;
  const geometry = new THREE.PlaneGeometry(planeSize, planeSize, 1, 1);
  const material = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Create a quaternion to align the plane with the normal
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), plane.normal);
  const position = plane.normal.clone().multiplyScalar(-plane.constant);

  return React.createElement(
    "mesh",
    {
      geometry: geometry,
      material: material,
      position: position.toArray(),
      rotation: new THREE.Euler().setFromQuaternion(quaternion).toArray(),
    }
  );
}

// DebugViewTool component - applies debug visualization shaders
function DebugViewTool({
  mode,
  opacity,
  wireframeColor,
  normalLength,
}: {
  mode: DebugViewMode;
  opacity: number;
  wireframeColor: string;
  normalLength: number;
}) {
  const { scene, camera, gl } = useThree();
  const [, forceUpdate] = useState(0);

  // Store original materials
  const originalMaterialsRef = useRef<Map<THREE.Mesh, THREE.Material | THREE.Material[]>>(new Map());

  // Apply debug material based on mode
  useEffect(() => {
    if (mode === 'none') {
      // Restore original materials
      originalMaterialsRef.current.forEach((material, mesh) => {
        mesh.material = material;
      });
      originalMaterialsRef.current.clear();
      forceUpdate((n) => n + 1);
      return;
    }

    // Save original materials and apply debug materials
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!originalMaterialsRef.current.has(obj)) {
          originalMaterialsRef.current.set(obj, obj.material);
        }
      }
    });

    originalMaterialsRef.current.forEach((originalMaterial, mesh) => {
      const geometry = mesh.geometry;
      let debugMaterial: THREE.Material;

      switch (mode) {
        case 'wireframe': {
          const edges = new THREE.EdgesGeometry(geometry);
          const lineMaterial = new THREE.LineBasicMaterial({
            color: wireframeColor,
            transparent: true,
            opacity,
            depthTest: true,
          });
          // Create a wireframe mesh overlay
          const wireframe = new THREE.LineSegments(edges, lineMaterial);
          wireframe.position.copy(mesh.position);
          wireframe.rotation.copy(mesh.rotation);
          wireframe.scale.copy(mesh.scale);
          mesh.add(wireframe);
          // Keep original material visible but with reduced opacity
          if (Array.isArray(originalMaterial)) {
            mesh.material = originalMaterial.map((m) => {
              const mat = m.clone();
              mat.transparent = true;
              mat.opacity = 0.1;
              return mat;
            });
          } else {
            const mat = originalMaterial.clone();
            mat.transparent = true;
            mat.opacity = 0.1;
            mesh.material = mat;
          }
          return;
        }

        case 'normals': {
          // Create normal lines
          const normalGeometry = new THREE.BufferGeometry();
          const positions: number[] = [];
          const colors: number[] = [];

          if (geometry.attributes.position) {
            const posAttr = geometry.attributes.position;
            const normalAttr = geometry.attributes.normal;

            if (normalAttr) {
              for (let i = 0; i < posAttr.count; i++) {
                const vertex = new THREE.Vector3().fromBufferAttribute(posAttr, i);
                const normal = new THREE.Vector3().fromBufferAttribute(normalAttr, i);
                const end = vertex.clone().add(normal.clone().multiplyScalar(normalLength));

                positions.push(vertex.x, vertex.y, vertex.z);
                positions.push(end.x, end.y, end.z);

                // Color by normal direction (RGB = XYZ)
                colors.push((normal.x + 1) / 2, (normal.y + 1) / 2, (normal.z + 1) / 2);
                colors.push((normal.x + 1) / 2, (normal.y + 1) / 2, (normal.z + 1) / 2);
              }
            }
          }

          normalGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
          normalGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

          const normalMaterial = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity,
            depthTest: true,
          });

          const normalLines = new THREE.LineSegments(normalGeometry, normalMaterial);
          normalLines.position.copy(mesh.position);
          normalLines.rotation.copy(mesh.rotation);
          normalLines.scale.copy(mesh.scale);
          mesh.add(normalLines);

          // Keep original material visible but with reduced opacity
          if (Array.isArray(originalMaterial)) {
            mesh.material = originalMaterial.map((m) => {
              const mat = m.clone();
              mat.transparent = true;
              mat.opacity = 0.1;
              return mat;
            });
          } else {
            const mat = originalMaterial.clone();
            mat.transparent = true;
            mat.opacity = 0.1;
            mesh.material = mat;
          }
          return;
        }

        case 'uv': {
          // UV checkerboard shader
          const uvMaterial = new THREE.MeshBasicMaterial({
            transparent: true,
            opacity,
            side: THREE.DoubleSide,
          });
          uvMaterial.onBeforeCompile = (shader) => {
            shader.uniforms.uCheckerSize = { value: 10.0 };
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <common>',
              `
              #include <common>
              uniform float uCheckerSize;
              varying vec2 vUv;
            `
            ).replace(
              '#include <map_fragment>',
              `
              float checker = mod(floor(vUv.x * uCheckerSize) + floor(vUv.y * uCheckerSize), 2.0);
              vec3 checkerColor = vec3(checker);
              diffuseColor.rgb = mix(diffuseColor.rgb, checkerColor, 0.8);
            `
            );
          };
          mesh.material = uvMaterial;
          return;
        }

        case 'texelDensity': {
          // Texel density visualization - shows texels per meter
          const texelMaterial = new THREE.MeshBasicMaterial({
            transparent: true,
            opacity,
            side: THREE.DoubleSide,
          });
          texelMaterial.onBeforeCompile = (shader) => {
            shader.uniforms.uTexelDensity = { value: 1.0 };
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <common>',
              `
              #include <common>
              uniform float uTexelDensity;
              varying vec2 vUv;
            `
            ).replace(
              '#include <map_fragment>',
              `
              // Approximate texel density from UV derivatives
              vec2 dx = dFdx(vUv);
              vec2 dy = dFdy(vUv);
              float texelDensity = 1.0 / (length(dx) + length(dy) + 0.0001);
              // Color map: blue = low density, red = high density
              vec3 densityColor = mix(vec3(0.0, 0.0, 1.0), vec3(1.0, 0.0, 0.0), smoothstep(10.0, 500.0, texelDensity));
              diffuseColor.rgb = mix(diffuseColor.rgb, densityColor, 0.8);
            `
            );
          };
          mesh.material = texelMaterial;
          return;
        }
      }
    });

    forceUpdate((n) => n + 1);

    // Cleanup
    return () => {
      originalMaterialsRef.current.forEach((material, mesh) => {
        mesh.material = material;
        // Remove any added children (wireframe lines, normal lines)
        const childrenToRemove: THREE.Object3D[] = [];
        mesh.traverse((child) => {
          if (child instanceof THREE.LineSegments) {
            childrenToRemove.push(child);
          }
        });
        childrenToRemove.forEach((child) => mesh.remove(child));
      });
      originalMaterialsRef.current.clear();
      forceUpdate((n) => n + 1);
    };
  }, [mode, opacity, wireframeColor, normalLength, scene]);

  return null; // This component doesn't render anything itself
}
