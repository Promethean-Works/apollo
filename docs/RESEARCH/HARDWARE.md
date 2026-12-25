# Hardware and runtime compatibility

Baseline 2026-12-18. Apollo targets Windows, Linux and macOS on any hardware (ADR 0002).

## 1. Machine classes

| Class | Example | Notes |
|---|---|---|
| A16 | Apple M1 Pro, 16 GB unified (reference machine) | GPU can wire ≈ 65–75 % of RAM; heavy models compete with the OS and apps |
| A32+ | Apple Silicon 32 GB+ | AssetFurnace's recommended Mac size |
| N8–12 | Windows/Linux + NVIDIA 8–12 GB | most common gaming PC |
| N24+ | Linux + NVIDIA 24 GB+ | needed by official Python TRELLIS.2/Pixal3D, Hunyuan (blocked anyway), character ML |
| R | Linux + AMD (ROCm) / Windows + AMD (Vulkan, ROCm-for-Windows) | GGML/Vulkan runtimes are the reliable path |
| C | CPU only, 16 GB RAM | procedural + processing fully viable; generation overnight-class |

## 2. Feasibility matrix (main providers)

| Provider | A16 | N8–12 | N24+ | R | C | Evidence |
|---|---|---|---|---|---|---|
| Blender headless (process, procedural, Rigify, flipbooks) | ✅ | ✅ | ✅ | ✅ | ✅ | installed here (5.3.0); CPU |
| Godot headless import check | ✅ | ✅ | ✅ | ✅ | ✅ | installed here (4.7.2) |
| AssetFurnace Pixal3D C++ | ✅ **511 s measured** | ✅ (claim) | ✅ | ✅ Linux ROCm (claim) | ❌ | MEASURED HERE / OFFICIAL CLAIM |
| trellis.cpp | ⚠️ res 512, slow (est.) | ✅ res 512, maybe 1024 at 12 GB | ✅ | ✅ ROCm/Vulkan | ⚠️ very slow | OFFICIAL CLAIM / UNVERIFIED |
| Official TRELLIS.2 / Pixal3D (Python) | ❌ | ❌ | ✅ | ❌ | ❌ | VERIFIED (CUDA-only deps) |
| FLUX.2 klein 4B (mflux 4-bit) | ✅ (weights cached here) | ✅ (sd.cpp/ComfyUI) | ✅ | ✅ (Vulkan) | ⚠️ minutes/image | OFFICIAL CLAIM |
| BiRefNet (ONNX) | ✅ | ✅ | ✅ | ✅ | ✅ | OFFICIAL CLAIM |
| ACE-Step 1.5 | ⚠️ installed here; MPS OOM reported on 16 GB (5–10 min/track after workaround) | ✅ | ✅ | ✅ (claim) | ⚠️ slow | INDEPENDENT / OFFICIAL CLAIM |
| Kokoro-82M (ONNX) | ✅ | ✅ | ✅ | ✅ | ✅ | OFFICIAL CLAIM |
| UniRig / SkinTokens / Kimodo | ❌ | ⚠️ UniRig 8 GB | ✅ | ❌ | ❌ | VERIFIED (CUDA-only deps) |
| ffmpeg, pyloudnorm, PyMusicLooper, jsfxr | ✅ | ✅ | ✅ | ✅ | ✅ | |

✅ works · ⚠️ works with limits · ❌ not feasible

## 3. Rules the registry applies

- Memory minimums come from measured runs or upstream docs, never from weight file sizes.
- On unified memory, usable GPU memory is taken as 65 % of RAM (conservative).
- One heavy job at a time per machine (existing heavy lane); a model run and a Blender bake do not overlap.

## 4. Measured runs

Every real run quoted in docs or UI is listed here.

| Date | Machine | Provider / model / version | Params | Time | Peak mem | Output / validation |
|---|---|---|---|---|---|---|
| (before 2026-12-18) | M1 Pro 16 GB, macOS | AssetFurnace 0.7.0 → Pixal3D C++ (pixal3d-sv Q8_0) | res 1024, 8 steps, seed 42, matted | 511 s | not recorded | `~/assetfurnace/test_character.glb` (sha256 0d2081ed…); classified commercial-clear by AssetFurnace; not yet validated by Apollo |
| 2026-12-18 | M1 Pro 16 GB, macOS 27.3 | `prop-3d` pipeline: Blender 5.3.0 procedural crate → Blender processing → Godot 4.7.2 import check | recipe crate, seed 1, height 1.0 m, budget 20000 | 5.6 s wall (CLI run) | not recorded | 188 triangles, 1.0 m, origin at base; all checks pass; level `exported` |
| 2026-12-18 | same | same pipeline, started from the web UI | recipe crate, seed 1 | generate 1.64 s, process 1.23 s, Godot 3.49 s | not recorded | level `exported`; package GLB 12 KB |
| 2026-12-18 | same | Blender procedural providers run directly | barrel, rock | not recorded | not recorded | barrel 3052 → 3000 triangles (decimated to the test budget); rock 1280; both 1.0 m; Godot loaded both with matching AABB |
| 2026-12-18 | same | `prop-3d` with KILN (kiln-gen 0.35.0) source, skinned mesh | `bean` example | not recorded | not recorded | v0001 failed height validation (true: 1.46 m reading was a reader bug, fixed); v0003 passed to `exported` |
| 2026-12-18 | same | `prop-3d` pipeline: AssetFurnace 0.7.0 → Pixal3D C++ (pixal3d-sv Q8_0) image-to-3D → Blender processing → Godot 4.7.2 import check | source=image, test_lantern.png, seed 42, height 1.0 m, budget 20000 | 604.84 s wall (source 581.74 s, process 13.24 s, Godot 8.36 s) | not recorded | `/tmp/apollo-c6-lib/lantern-prop-076553/v0001`, level `exported`; Godot passed (1 warning); licences recorded: AssetFurnace Apache-2.0, Pixal3D MIT + DINOv3 conditional, imported file unknown |
| 2026-12-25 | same | `prop-3d` pipeline: Apollo's `pixal3d` provider (pixal3d.cpp c89126d, step patch) → Blender processing | source=image, test_lantern.png, seed 42, 8 steps | source 578.22 s, cutout 4.88 s, process 20.42 s | not recorded | raw mesh matches the AssetFurnace run of the same picture: 931,006 triangles, 606,631 vertices, same size and texture byte counts |
| 2026-12-25 | same | `prop-sheet-3d`: `pixal3d` → `blender-props` | four props in one 1024 px picture (FLUX.2 klein, seed 7), Pixal3D seed 7 | source 659.73 s, cutout 9.11 s, split and clean 47.19 s | not recorded | 4 loose parts → 4 upright props at 5,000 triangles each; no engine import check |
| 2026-12-25 | same | `character-3d`: `pixal3d` → `blender-process` → `skintokens` → `kiln-motions` | adventurer in an A pose (FLUX.2 klein, seed 11), 30,000 triangles, four motions | source 417.15 s, process 25.78 s, rig 117.79 s, motions 52.59 s | not recorded | Godot import check passed |
| 2026-12-19 | M1 Pro 16 GB, macOS 27.3 | `prop-3d` pipeline: Blender 5.3.0 procedural crate → Godot 4.7.2 import check (CLI `benchmark run prop-3d`) | recipe crate, seed 1, height 1.0 m, budget 5000 | 7.62 s wall | 829.55 MiB peak child RSS | level `exported`, validation passed; `benchmark_baseline.json` |
| 2026-12-19 | M1 Pro 16 GB, macOS 27.3 | `prop-3d` pipeline: Blender 5.3.0 procedural barrel → Godot 4.7.2 import check (CLI `benchmark run prop-3d --param recipe=barrel`) | recipe barrel, seed 1, height 1.0 m, budget 5000 | 7.18 s wall | 830.62 MiB peak child RSS | level `exported`, validation passed; `benchmark_baseline.json` |

## 5. Gaps

- No measured runs yet for trellis.cpp, ACE-Step on this machine, FLUX.2 klein via mflux, Windows, NVIDIA, AMD.
- Windows code paths in `tools.core.hardware` / `procs` / `locate` are implemented but unverified.
