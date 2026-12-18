import React, { useRef, useState, useEffect, Suspense, useMemo } from "react";
import { Canvas, useFrame, useThree, useLoader, extend } from "@react-three/fiber";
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

  { id: "neutral", name: "Neutral", preset: "neutral" },
  animationRef,
  skeletonRef,
  weightHeatmapRef,
  animationRef: React.RefObject<AnimationControls | null>;
  skeletonRef: React.RefObject<SkeletonData | null>;
  weightHeatmapRef: React.RefObject<WeightHeatmapData | null>;
  const { scene, animations, cameras } = useGLTF(src, true);
    // Extract skeleton data
    if (skeletonData) {
      skeletonRef.current = skeletonData;
    }

    // Extract weight heatmap data
    if (weightData) {
      weightHeatmapRef.current = weightData;
    }
    // Setup animations
    if (animations.length > 0 && animationRef.current) {
      animationRef.current.setAnimations(animations, scene);
    }

  }, [scene, animations, cameras, onLoad, animationRef, skeletonRef, weightHeatmapRef]);
  const clockRef = useRef<THREE.Clock>(new THREE.Clock());
  const [, forceUpdate] = useState(0);
  const setAnimations = (clips: THREE.AnimationClip[], root: THREE.Object3D) => {
    forceUpdate((n) => n + 1);
  };
  const play = (clipName?: string) => {
    forceUpdate((n) => n + 1);
  };
  const pause = () => {
    forceUpdate((n) => n + 1);
  };
  const stop = () => {
    forceUpdate((n) => n + 1);
  };
  const setTime = (time: number) => {
  };
  const setTimeScale = (scale: number) => {
  };
  const getDuration = (clipName: string) => {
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
  const [currentClip, setCurrentClip] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
    if (clips.length > 0 && !currentClip) {
      setCurrentClip(clips[0]);
      setDuration(animationControls.getDuration(clips[0]));
    }
  }, [clips, animationControls, currentClip]);

  useEffect(() => {
    if (!animationControls.currentAction) return;
      setTime(animationControls.currentAction?.time ?? 0);
      setPlaying(!animationControls.currentAction?.paused);
      requestAnimationFrame(update);
    update();
  }, [animationControls]);
    setDuration(animationControls.getDuration(clip));
  const skeletonRef = useRef<SkeletonData | null>(null);
  const weightHeatmapRef = useRef<WeightHeatmapData | null>(null);
  const [backgroundColor, setBackgroundColor] = useState("#18181b");
        const { camera } = useThree();
          cameraSync.zoom = camera.zoom;
      const { camera } = useThree();
        camera.zoom = cameraSync.zoom;
        camera.updateProjectionMatrix();
  const handleLoad = (gltf: { scene: THREE.Group; animations: THREE.AnimationClip[]; cameras: THREE.Camera[]; skeleton: SkeletonData | null; weightHeatmap: WeightHeatmapData | null }) => {
    if (gltf.skeleton) skeletonRef.current = gltf.skeleton;
    if (gltf.weightHeatmap) weightHeatmapRef.current = gltf.weightHeatmap;
    onLoad?.(gltf);
  };
    onError?.(e);
  useEffect(() => {
    setBackgroundColor(envColors[environment] ?? "#18181b");
  }, [environment]);
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>}>
              animationRef={animationRef}
              skeletonRef={skeletonRef}
              weightHeatmapRef={weightHeatmapRef}
            <Environment preset={environment as "studio" | "forest" | "warehouse" | "apartment" | "city" | "dawn" | "lobby" | "night" | "park" | "sunset"} background={false} />
                {skeletonRef.current && (
                {weightHeatmapRef.current && (
                    disabled={!weightHeatmapRef.current}
        {showDebugControls && showSkeleton && skeletonRef.current && (
              <span className="font-medium text-sm">Bones ({skeletonRef.current.bones.length})</span>
            <BoneTreeDefinition bones={skeletonRef.current.bones} selectedBone={selectedBone} onSelect={setSelectedBone} />
        {showAnimationControls && clips.length > 0 && (
            <AnimationPanel animationControls={animationRef.current!} clips={clips} />
  const [, forceUpdate] = useState(0);
      forceUpdate((n) => n + 1);
    forceUpdate((n) => n + 1);

      originalMaterialsRef.current.forEach((material, mesh) => {
      originalMaterialsRef.current.clear();
      forceUpdate((n) => n + 1);