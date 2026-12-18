"use client";

import React, { useRef, useState, useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Camera, Circle, Timer, Download, StopCircle, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Turntable recorder types
type TurntableState = 'idle' | 'recording' | 'processing' | 'complete';

interface TurntableConfig {
  duration: number; // seconds
  fps: number;
  resolution: { width: number; height: number };
  format: 'gif' | 'mp4';
  axis: 'x' | 'y' | 'z';
  direction: 'cw' | 'ccw';
  backgroundColor: string;
  startFrame?: number;
  endFrame?: number;
}

interface TurntableRecorderState {
  state: TurntableState;
  config: TurntableConfig;
  progress: number;
  frames: Blob[];
  error: string | null;
  resultUrl: string | null;
}

// TurntableRecorderButtonInner - runs inside Canvas, handles recording logic
export function TurntableRecorderButtonInner({
  turntable,
  setTurntable,
  turntableRef,
  canvasRef,
}: {
  turntable: TurntableRecorderState;
  setTurntable: React.Dispatch<React.SetStateAction<TurntableRecorderState>>;
  turntableRef: React.RefObject<{
    canvas: HTMLCanvasElement | null;
    recorder: MediaRecorder | null;
    animationFrameId: number | null;
    startTime: number;
    totalFrames: number;
    currentFrame: number;
  }>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}) {
  const { scene, camera, gl } = useThree();
  const [isRecording, setIsRecording] = useState(false);
  const framesRef = useRef<Blob[]>([]);
  const frameIntervalRef = useRef(0);
  const totalFramesRef = useRef(0);

  const startRecording = () => {
    const canvas = canvasRef.current || gl.domElement;
    if (!canvas || isRecording) return;

    const { duration, fps, format, axis, direction } = turntable.config;
    const totalFrames = Math.ceil(duration * fps);
    const frameInterval = 1000 / fps;

    framesRef.current = [];
    frameIntervalRef.current = frameInterval;
    totalFramesRef.current = totalFrames;

    setTurntable((prev) => ({
      ...prev,
      state: 'recording',
      progress: 0,
      frames: [],
      error: null,
      resultUrl: null,
    }));

    turntableRef.current = {
      canvas,
      recorder: null,
      animationFrameId: null,
      startTime: performance.now(),
      totalFrames,
      currentFrame: 0,
    };

    setIsRecording(true);

    // Capture frames using requestAnimationFrame
    const captureFrame = () => {
      const { currentFrame, totalFrames: total, startTime } = turntableRef.current;
      if (currentFrame >= total) {
        stopRecording();
        return;
      }

      const elapsed = performance.now() - startTime;
      const targetFrame = Math.floor(elapsed / frameIntervalRef.current);

      if (targetFrame > currentFrame && targetFrame < total) {
        // Rotate camera
        const angle = (targetFrame / total) * Math.PI * 2 * (direction === 'cw' ? -1 : 1);
        const axisVec = new THREE.Vector3(
          axis === 'x' ? 1 : 0,
          axis === 'y' ? 1 : 0,
          axis === 'z' ? 1 : 0
        );
        const quaternion = new THREE.Quaternion().setFromAxisAngle(axisVec, angle);

        // Apply rotation to camera position
        const originalPos = camera.position.clone();
        originalPos.applyQuaternion(quaternion);
        camera.position.copy(originalPos);
        camera.lookAt(0, 0, 0);

        // Render frame
        gl.render(scene, camera);

        // Capture frame
        canvas.toBlob((blob) => {
          if (blob) {
            framesRef.current.push(blob);
            setTurntable((prev) => ({
              ...prev,
              progress: (framesRef.current.length / total) * 100,
              frames: [...framesRef.current],
            }));
          }
        }, format === 'gif' ? 'image/gif' : 'video/webm');

        turntableRef.current.currentFrame = targetFrame;
      }

      if (isRecording) {
        turntableRef.current.animationFrameId = requestAnimationFrame(captureFrame);
      }
    };

    captureFrame();
  };

  const stopRecording = () => {
    if (turntableRef.current.animationFrameId) {
      cancelAnimationFrame(turntableRef.current.animationFrameId);
      turntableRef.current.animationFrameId = null;
    }
    setIsRecording(false);

    setTurntable((prev) => ({ ...prev, state: 'processing', progress: 100 }));

    // Process frames asynchronously
    const { format, fps } = turntable.config;

    (async () => {
      try {
        let resultUrl: string;

        if (format === 'gif') {
          // Create GIF using canvas frames
          const blob = new Blob(framesRef.current, { type: 'image/gif' });
          resultUrl = URL.createObjectURL(blob);
        } else {
          // Create WebM using MediaRecorder
          const stream = canvasRef.current?.captureStream(fps) || gl.domElement.captureStream(fps);
          const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });
          const chunks: BlobPart[] = [];

          let resolveRecording: () => void;
          const recordingPromise = new Promise<void>((resolve) => {
            resolveRecording = resolve;
          });

          recorder.ondataavailable = (e) => {
            if (e.data.size > 0) chunks.push(e.data);
          };

          recorder.onstop = () => {
            const blob = new Blob(chunks, { type: 'video/webm' });
            resultUrl = URL.createObjectURL(blob);
            resolveRecording!();
          };

          recorder.start(100);

          // Play back frames
          let frameIndex = 0;
          const playFrame = () => {
            if (frameIndex >= framesRef.current.length) {
              recorder.stop();
              return;
            }
            frameIndex++;
            requestAnimationFrame(playFrame);
          };
          playFrame();

          await recordingPromise;
        }

        setTurntable((prev) => ({
          ...prev,
          state: 'complete',
          resultUrl,
          progress: 100,
        }));
      } catch (err) {
        setTurntable((prev) => ({
          ...prev,
          state: 'idle',
          error: err instanceof Error ? err.message : 'Recording failed',
          progress: 0,
        }));
      }
    })();
  };

  const resetRecorder = () => {
    if (turntableRef.current.animationFrameId) {
      cancelAnimationFrame(turntableRef.current.animationFrameId);
      turntableRef.current.animationFrameId = null;
    }
    setIsRecording(false);
    framesRef.current = [];
  };

  // Handle recording state changes
  useEffect(() => {
    if ((turntable.state as TurntableState) === 'recording' && !isRecording) {
      startRecording();
    } else if ((turntable.state as TurntableState) !== 'recording' && isRecording) {
      stopRecording();
    }
  }, [turntable.state, isRecording]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (turntableRef.current.animationFrameId) {
        cancelAnimationFrame(turntableRef.current.animationFrameId);
      }
    };
  }, []);

  return null; // This component doesn't render UI
}

// TurntableRecorderButton - renders UI outside Canvas
export function TurntableRecorderButton({
  turntable,
  setTurntable,
}: {
  turntable: TurntableRecorderState;
  setTurntable: React.Dispatch<React.SetStateAction<TurntableRecorderState>>;
}) {
  const [showConfig, setShowConfig] = useState(false);

  const downloadResult = () => {
    if (turntable.resultUrl) {
      const a = document.createElement('a');
      a.href = turntable.resultUrl;
      a.download = `turntable_${Date.now()}.${turntable.config.format}`;
      a.click();
    }
  };

  const resetRecorder = () => {
    setTurntable((prev) => ({
      ...prev,
      state: 'idle',
      progress: 0,
      frames: [],
      error: null,
      resultUrl: null,
    }));
  };

  if ((turntable.state as TurntableState) === 'idle' && !showConfig) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className={cn("bg-background/80 backdrop-blur-sm")}
        onClick={() => setShowConfig(true)}
        aria-label="Turntable recorder"
        title="Turntable Recorder"
      >
        <Camera className="size-4" />
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-1 bg-background/80 backdrop-blur-sm rounded-lg p-1">
      {showConfig && (turntable.state as TurntableState) === 'idle' && (
        <div className="flex items-center gap-2 p-2 border-l">
          <div className="flex items-center gap-1">
            <label className="text-xs">Duration</label>
            <input
              type="number"
              min="1"
              max="30"
              value={turntable.config.duration}
              onChange={(e) => setTurntable((p) => ({ ...p, config: { ...p.config, duration: parseInt(e.target.value) } }))}
              className="w-16 text-xs px-1 py-0.5 bg-input border rounded"
            />
            <label className="text-xs">s</label>
          </div>
          <div className="flex items-center gap-1">
            <label className="text-xs">FPS</label>
            <input
              type="number"
              min="10"
              max="60"
              value={turntable.config.fps}
              onChange={(e) => setTurntable((p) => ({ ...p, config: { ...p.config, fps: parseInt(e.target.value) } }))}
              className="w-14 text-xs px-1 py-0.5 bg-input border rounded"
            />
          </div>
          <div className="flex items-center gap-1">
            <label className="text-xs">Format</label>
            <Select value={turntable.config.format} onValueChange={(v: 'gif' | 'mp4') => setTurntable((p) => ({ ...p, config: { ...p.config, format: v } }))}>
              <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="gif">GIF</SelectItem>
                <SelectItem value="mp4">MP4</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1">
            <label className="text-xs">Axis</label>
            <Select value={turntable.config.axis} onValueChange={(v: 'x' | 'y' | 'z') => setTurntable((p) => ({ ...p, config: { ...p.config, axis: v } }))}>
              <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="x">X</SelectItem>
                <SelectItem value="y">Y</SelectItem>
                <SelectItem value="z">Z</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1">
            <label className="text-xs">Dir</label>
            <Select value={turntable.config.direction} onValueChange={(v: 'cw' | 'ccw') => setTurntable((p) => ({ ...p, config: { ...p.config, direction: v } }))}>
              <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cw">CW</SelectItem>
                <SelectItem value="ccw">CCW</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" onClick={() => setTurntable((p) => ({ ...p, state: 'recording' }))} disabled={(turntable.state as TurntableState) === 'recording'}>
            <Circle className="size-3 mr-1" /> Record
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setShowConfig(false)}>
            <X className="size-4" />
          </Button>
        </div>
      )}

      {(turntable.state as TurntableState) === 'recording' && (
        <div className="flex items-center gap-2 px-2 py-1">
          <div className="relative w-32 h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-red-500 transition-all duration-100"
              style={{ width: `${turntable.progress}%` }}
            />
          </div>
          <span className="text-xs font-mono text-red-500">{Math.round(turntable.progress)}%</span>
          <span className="text-xs animate-pulse text-red-500">● REC</span>
          <Button variant="ghost" size="icon" onClick={resetRecorder} title="Cancel">
            <StopCircle className="size-4 text-red-500" />
          </Button>
        </div>
      )}

      {(turntable.state as TurntableState) === 'processing' && (
        <div className="flex items-center gap-2 px-2 py-1">
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary" />
          <span className="text-xs">Processing...</span>
        </div>
      )}

      {(turntable.state as TurntableState) === 'complete' && (
        <div className="flex items-center gap-1 px-2 py-1">
          <Button variant="ghost" size="icon" onClick={downloadResult} title="Download">
            <Download className="size-4 text-green-500" />
          </Button>
          <Button variant="ghost" size="icon" onClick={resetRecorder} title="New Recording">
            <RotateCcw className="size-4" />
          </Button>
        </div>
      )}

      {turntable.error && (
        <div className="flex items-center gap-1 px-2 py-1 text-red-500">
          <span className="text-xs">{turntable.error}</span>
          <Button variant="ghost" size="icon" onClick={resetRecorder}>
            <X className="size-3" />
          </Button>
        </div>
      )}
    </div>
  );
}

// Export types for use in model-viewer-three.tsx
export type { TurntableRecorderState, TurntableConfig, TurntableState };