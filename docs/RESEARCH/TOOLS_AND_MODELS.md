# Tools and models: consolidated rankings

Baseline 2026-12-18. Scores and evidence are in the per-area files; this page is the decision
summary. "Here" = M1 Pro 16 GB. Hardware classes: **A** Apple Silicon, **N** NVIDIA, **R** AMD,
**C** CPU only.

## 1. 3D generation and processing ([detail](candidates-3d.md))

| Role | Pick | Score | Licence | Runs on | Note |
|---|---|---|---|---|---|
| Primary local image-to-3D | **trellis.cpp** (pwilkin; TRELLIS.2-4B, Pixal3D, Direct3D-V3 in GGML) | 4.35 | MIT code; TRELLIS.2 MIT + DINOv3 | A N R C (+Vulkan) | CLI + HTTP job server; ~16.5 GB weights; here: res 512, est. 10–30 min (UNVERIFIED) |
| Working today here | **AssetFurnace → Pixal3D C++** | 4.25 | Apache-2.0 app; MIT + DINOv3 | A N R | **MEASURED HERE: 511 s** (one run, res 1024) |
| Procedural | **Greenware** (Kiln successor) + **Blender headless** | 4.10 | permissive (see detail) / GPL app, outputs yours | all, CPU | Blender scripts used for the first slice (deterministic, testable) |
| Processing | **Blender** (repair, QuadriFlow, UVs, bake) · **meshoptimizer/gltfpack** (LOD) · **glTF-Transform** · **xatlas** | — | GPL / MIT | all, CPU | |
| Low-end preview | TripoSR (MIT); SF3D if Stability terms accepted | 3.45 / 3.20 | MIT / conditional | C / A N C | |
| Cloud opt-in | **Meshy** (paid plan; API + remote MCP) · Tripo · Rodin | 4.40* | paid; free tier CC BY | remote | *scores high, but fails local-first; opt-in adapter only |
| Disqualified | **Hunyuan3D (all versions)**: EU excluded · RMBG-2.0 (component) | — | | | |

## 2. 2D images ([detail](candidates-2d.md))

| Role | Pick | Score | Licence | Runs on |
|---|---|---|---|---|
| Workflow backend | **ComfyUI** (separate process, HTTP API; hardened) | 4.55 | GPL-3 (process boundary) | N R A C |
| Backend on any hardware | **stable-diffusion.cpp `sd-server`** | 4.10 | MIT | CUDA, Vulkan (AMD/Intel), Metal, CPU |
| macOS fast path | mflux (MLX) | — | MIT | A |
| Concept art / general | **FLUX.2 klein 4B** (gen + multi-reference edit) · runner-up Z-Image-Turbo | — | Apache-2.0 | all (4-bit fits 16 GB) |
| Reference consistency (16 GB+ GPU) | Qwen-Image-Edit-2511 | — | Apache-2.0 | N (large) |
| Background removal | **BiRefNet** (ONNX) | — | MIT code + weights | all, CPU ok |
| Upscaling | **Real-ESRGAN ncnn-vulkan**; SeedVR2 for big machines | — | see detail (weights to verify) | any GPU vendor |
| Sprites / pixel art | FLUX.2 klein → deterministic pixelise/palette → BiRefNet → **free-tex-packer-core** (MIT) | — | | all |
| Textures | gen → offset-and-inpaint seam fix → derived normal/height in our code; DeepBump optional (GPL-3, external) | — | | all |
| Disqualified | FLUX.2 dev, FLUX.2 klein 9B, Qwen-Image-2.1 (research only), BRIA RMBG-2.0, MiniMax-H3 (EU, unread) | | | |
| Conditional (opt-in, not default) | SD 3.5, FLUX 3 Image Klein, Ideogram 4.6 dev, Krea 2 (revenue caps) | | | |

## 3. Audio ([detail](candidates-audio.md))

| Role | Pick | Score | Licence | Runs on |
|---|---|---|---|---|
| Music | **ACE-Step 1.5** (installed here) | 4.25 | MIT code + weights; outputs commercial per model card | CUDA, ROCm, XPU, MPS/MLX, CPU |
| Music runner-up | Stable Audio 3 Small/Medium | 3.65 | Stability Community (conditional) | |
| SFX default (any hardware) | **jsfxr / bfxr2** (procedural) | — | public domain / MIT | browser/Node, no GPU |
| SFX AI | Stable Audio 3 Small SFX (conditional) · MOSS-SoundEffect v2.0 (Apache-2.0, training data undisclosed) | 3.80 / — | | |
| Speech (any hardware) | **Kokoro-82M** (installed here) | — | Apache-2.0 | all, ONNX on CPU |
| Expressive speech | VoxCPM2 · Qwen3-TTS | — | Apache-2.0 | A N / N |
| Processing | **ffmpeg** (loudnorm, formats) · pyloudnorm · PyMusicLooper (loop markers Godot reads) · DeepFilterNet · audio-separator | — | LGPL / MIT / Apache | all |
| Disqualified | MusicGen/AudioGen, AudioLDM2, AudioX, TangoFlux, MMAudio, Woosh, ThinkSound, F5-TTS, XTTS-v2, Higgs Audio v3, VibeVoice, YuE (individuals only), HunyuanVideo-Foley (EU), IndexTTS2 | | | |
| Caution | Chatterbox (installed here): retired Aug 2026, watermarks every output | | | |

## 4. Characters, VFX, worlds, export ([detail](candidates-characters-vfx-worlds.md))

| Role | Pick | Score | Runs on |
|---|---|---|---|
| Auto-rig (always available) | **Scripted Blender Rigify + automatic weights** | 4.15 | all, CPU |
| Auto-rig ML | UniRig (MIT code+weights, 8 GB) · SkinTokens (MIT code, 14 GB+) | 3.55 | N only |
| Text-to-motion | NVIDIA Kimodo, commercial SOMA checkpoints only (gated Llama-3-8B encoder) | 3.55 | N only |
| Animation library | **Quaternius Universal Animation Library 1+2** (CC0) | 4.28 | — |
| Retargeting | **Godot humanoid bone map** · UE IK Retargeter batch (Python) | 4.33 / 4.13 | |
| VFX | **Blender headless flipbooks** · Godot shaders + GPUParticles with render check | 4.38 / 4.18 | all |
| Worlds | **Blender Geometry Nodes headless** · Terrain3D (MIT) | 4.50 / 4.30 | all |
| Export checks | **glTF-Validator** (Apache-2.0) · glTF-Transform · Godot import + script | 4.35–4.45 | all |
| MCP for agents | Blender Lab official MCP · Epic Unreal MCP (experimental) · thin Godot adapter of our own | | |
| Disqualified | HY-Motion (EU), MoMask/MotionGPT/T2M-GPT (AMASS/HumanML3D non-commercial), Kimodo-SMPLX-RP, Gaea Community, Mixamo as an automated step | | |

## 5. Decisions this research drives

1. First slice `prop-3d` uses Blender + Godot (all OSes, CPU) with Pixal3D via AssetFurnace as the
   first AI source (measured here). ADR 0005.
2. trellis.cpp is the next 3D provider: one engine for A/N/R/C. Benchmark at 512 here first.
3. Image generation: stable-diffusion.cpp as the any-hardware provider, mflux as the macOS fast path,
   ComfyUI as the power-user backend (hardened). FLUX.2 klein 4B the default model.
4. Background removal always BiRefNet with an explicit model; add `rmbg`/`bria` to the deny-list.
5. Audio: ACE-Step 1.5 (installed) + ffmpeg/pyloudnorm/PyMusicLooper; jsfxr for SFX anywhere.
6. Characters: scripted Rigify + CC0 animation retargeting on every machine; ML rigging/motion as
   optional NVIDIA workers.
7. Engine export: GLB without Draco/meshopt/KTX2 for engine-bound files; glTF-Validator as reference.
