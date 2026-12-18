# 3D asset generation & processing: candidate research

- **Date:** 2026-12-18
- **Scope:** Local-first, cross-platform (Windows / Linux / macOS) game-asset studio. It must run on NVIDIA CUDA, AMD ROCm, Apple Silicon and CPU-only machines.
- **Reference machine:** MacBook Pro M1 Pro, 16 GB unified memory.
- **User location:** Portugal (EU). Output goes into a commercial game.
- **Method:** Read primary sources (GitHub READMEs, release pages, Hugging Face model cards, licence texts) with web fetch. Nothing was installed, downloaded or run.

**Evidence labels**

- **VERIFIED:** I read the primary source; the URL is given.
- **OFFICIAL CLAIM:** The vendor or author states it, but I have not reproduced it.
- **INDEPENDENT:** A third-party write-up or review.
- **UNVERIFIED:** From memory or training data, or not confirmed.

**Overall confidence:** medium-high on licences and backend support, and medium on performance. None of the timings below were reproduced. Every one is the author's own measurement.

---

## 0. Key findings (TL;DR)

1. **The cross-platform route for state-of-the-art image-to-3D is now GGML, not PyTorch.**
   - `pwilkin/trellis.cpp` (MIT) is a C++/GGML port of TRELLIS.2-4B. It can also run Pixal3D and Direct3D-V3.
   - Backends: Vulkan, CUDA, ROCm/HIP, Metal and CPU.
   - Prebuilt binaries exist for Windows and Linux (CUDA and ROCm, plus Vulkan per the v0.6 and v0.8 notes). macOS builds from source.
   - Output is a UV-atlased PBR GLB, from a CLI or a resident HTTP job server.
   - Latest release: v0.8.1, 2026-09-25 (VERIFIED: https://github.com/pwilkin/trellis.cpp/releases).
   - This is the only candidate found that covers all four hardware classes with one codebase.
2. **The official Python TRELLIS.2 and Pixal3D are NVIDIA + Linux only** (24 GB for TRELLIS.2). The Mac PyTorch-MPS port (`trellis-mac`) needs 24 GB+ of unified memory, so it does **not** fit the 16 GB reference Mac.
3. **Every Tencent Hunyuan3D open-weight licence checked excludes the EU.**
   - VERIFIED for 2.0 and 2.1. The 2.1 Hugging Face card also sets `extra_gated_eu_disallowed`.
   - Omni and Part ship under "tencent-hunyuan-community" licences, so the same exclusion is likely (UNVERIFIED).
   - 2.5 and 3.x have no open weights; they are cloud-only.
   - **Result: Hunyuan3D is disqualified in every form, including the MLX ports, because they still use the Tencent weights.**
4. **Licence traps in otherwise-MIT pipelines:**
   - **RMBG-2.0** (BRIA, CC BY-NC 4.0) is used for background removal by the TRELLIS.2 reference pipeline and trellis-mac. It is non-commercial, so replace it with **BiRefNet** (MIT). trellis.cpp and AssetFurnace already do this.
   - **DINOv3** (Meta custom licence) is commercial-OK and worldwide. It requires shipping the licence text with redistributions and showing **"Built with DINOv3"**. It has trade-control and military-use exclusions and California governing law. This is acceptable, but it is an attribution obligation for the game and studio docs.
5. **Stability models (SF3D, SPAR3D, ReLi3D)** fall under the Stability Community Licence: free below **US$1M annual revenue**, registration required for commercial use, gated weights. Usable for a small studio, but conditional.
6. **AssetFurnace** (Bingeljell/image-to-3dlab, Apache-2.0, v0.7.0 of 2026-12-03) is the most complete end-to-end local product:
   - Image → 3D → finish → rig → animate → export, with an MCP server and `.provenance.json` licence sidecars.
   - Weaknesses: Windows is "limited testing", CPU is not mentioned, Mac recommends 32 GB, and it offers Tencent backends that must be hidden for EU users.

---

## 1. Image-to-3D / text-to-3D generators

### 1.1 trellis.cpp (pwilkin), the GGML port of TRELLIS.2, Pixal3D and Direct3D-V3

- **URLs:**
  - https://github.com/pwilkin/trellis.cpp
  - https://github.com/pwilkin/trellis.cpp/wiki
  - Weights: HF `ilintar/trellis2-gguf` and `ilintar/direct3d-v3-gguf`
- **Latest release:** v0.8.1, 2026-09-25. Earlier: v0.8.0 on 2026-09-24 (added Pixal3D) and v0.6.0 on 2026-08-19. (VERIFIED, releases page.)
- **Capabilities (VERIFIED, README and wiki):**
  - Image → textured GLB at 512, 1024 (default cascade) or 1536 resolution.
  - Multi-view input, up to 12 views.
  - Text → image via stable-diffusion.cpp (Z-Image), then → 3D.
  - `--refine-mesh`, and `--texture-mesh` to texture an arbitrary mesh.
  - Built-in GPU decimation.
  - xatlas UVs, or a faster `--box-uv` box projection.
  - Optional quad retopology (`--retopo`, build flag; pulls CGAL, LEMON and Boost).
  - WebP textures (PNG fallback build).
- **Integration:**
  - CLI: `trellis-cli in.png out.glb --res --faces --atlas --seed --steps --backend --require-gpu`
  - `trellis-server` HTTP API: `/health`, `/capabilities`, sync `/generate` and `/refine`, async `/jobs` (FIFO, results kept for 60 minutes).
  - "Trellis Studio" Tauri desktop app.
  - It is the `trellis` backend of AMD's Lemonade. (VERIFIED, README.)
- **Licences:**
  - Code: MIT (VERIFIED).
  - TRELLIS.2 weights: MIT (VERIFIED, https://huggingface.co/microsoft/TRELLIS.2-4B).
  - Pixal3D weights: MIT (VERIFIED, https://huggingface.co/TencentARC/Pixal3D).
  - DINOv3 encoder: Meta DINOv3 licence. Commercial OK, attribution required (VERIFIED, https://ai.meta.com/resources/models-and-libraries/dinov3-license/). trellis.cpp pulls it from an "ungated timm mirror", which does not change the licence.
  - BiRefNet matting: MIT (UNVERIFIED here, widely reported).
  - Direct3D-V3 weights licence: UNVERIFIED (gap).
  - z-image (text-to-image) licence: UNVERIFIED.
- **Output terms:** MIT and DINOv3 place no restriction on outputs.
- **Restrictions:** None geographic. DINOv3 trade-control and military-use exclusions apply.
- **OS and accelerators (VERIFIED):**
  - Prebuilt Windows x64 and Linux x64 for CUDA 13 and CUDA 12 legacy (Pascal/Volta), ROCm, and Vulkan.
  - macOS: Metal, built from source.
  - CPU fallback, described as "very slow, RAM-hungry".
  - Windows ARM64 with Qualcomm NPU.
- **Memory and disk (OFFICIAL CLAIM):**
  - The 1024 cascade "runs on a 16 GB card".
  - Apple M5 (24 GB) at res-512 peaked at 5.6 GB RSS.
  - About 16.5 GB of weights.
- **Performance (OFFICIAL CLAIM; author's timings, including model load, res 1024):**
  - RTX 5060 Ti (CUDA): 3:16 for a light input, 7:23 for a heavy one.
  - Strix Halo iGPU (Vulkan): 6:09 light, 12:39 heavy.
  - Apple M5: 9:21 at res 512.
  - The reference Python on the same NVIDIA GPU: 3:37 and 5:20. On the heavy input the port is slower than the Python.
- **Install complexity:**
  - Windows/Linux: low (unzip a binary, or a one-command installer).
  - macOS: medium (CMake build).
- **Maintenance risk:** medium. Mostly a single maintainer, a v0.x project, and very active through 2026.
- **Feasibility:**
  - **M1 Pro 16 GB:** res-512 is likely (5.6 GB peak on M5). Expect well over 10 minutes per asset, since the M1 Pro GPU is slower than the M5 (UNVERIFIED estimate). Res-1024 is possible but tight: unified memory is shared with the OS and the studio.
  - **Windows + NVIDIA 8–12 GB:** res-512 is likely fine. 1024 at 8 GB is UNVERIFIED; 12 GB is plausible given the 16 GB claim.
  - **CPU only:** works, but slow and RAM-heavy. Treat as a "last resort / overnight batch" mode.
- **Recommended role:** **primary local image-to-3D engine** across all platforms.
- **Confidence:** medium-high.

### 1.2 microsoft/TRELLIS.2 (official Python)

- **URLs:**
  - https://github.com/microsoft/TRELLIS.2
  - https://huggingface.co/microsoft/TRELLIS.2-4B
- **Latest:** no releases; 11 commits, dates not shown (VERIFIED).
- **Capabilities:** 4B model, 512³–1536³, GLB with PBR (base colour, roughness, metallic, opacity). Alpha is kept but exported OPAQUE.
- **Performance (OFFICIAL CLAIM, H100):** about 3 s at 512³, 17 s at 1024³, 60 s at 1536³.
- **Licence:**
  - Code and weights: MIT (VERIFIED).
  - nvdiffrast and nvdiffrec: NVIDIA licences, which restrict commercial use (UNVERIFIED in detail; Hi3DGen explicitly removed them for this reason).
  - Reference background removal uses RMBG-2.0 (CC BY-NC) (INDEPENDENT, via trellis-mac and AssetFurnace).
- **OS and accelerators:** Linux, NVIDIA, 24 GB+, CUDA 12.4. Dependencies FlexGEMM, CuMesh and nvdiffrast are CUDA-only (VERIFIED).
- **Non-CUDA paths:**
  - `shivampkumar/trellis-mac` (PyTorch MPS, MIT): needs M1+, 24 GB+ recommended, peak about 18 GB.
    - Author's timing on an M4 Pro 24 GB: 5m13s cold.
    - Hole filling is disabled.
    - Gated RMBG-2.0 is downloaded at runtime.
    - (VERIFIED, https://github.com/shivampkumar/trellis-mac)
  - `lyonsno/trellis2mlx`: MLX, work in progress, decoder not done (INDEPENDENT, via search).
  - trellis.cpp (§1.1) is the practical non-CUDA path.
- **Feasibility:**
  - M1 16 GB: no.
  - 8–12 GB NVIDIA on Windows: no.
  - CPU: no.
- **Role:** reference implementation only. Use it for quality A/B on a Linux 24 GB box or in the cloud.
- **Confidence:** high.

### 1.3 Pixal3D (TencentARC, SIGGRAPH 2026)

- **URLs:**
  - https://github.com/TencentARC/Pixal3D
  - https://huggingface.co/TencentARC/Pixal3D
  - C++ port weights: https://huggingface.co/mousebar01/Pixal3D.cpp-GGUF
- **Note on the brief:** `raven38/pixal3d-sv` returned **404**, and no `pixal3d-cpp` under that name was found. The known C++ routes are:
  - `mousebar01/Pixal3D.cpp`: the GitHub repo returned 404, but the HF weights card exists.
  - trellis.cpp `--model pixal3d`.
  - AssetFurnace's own "Pixal3D (C++/GGML)" backend.
- **Latest activity:** Sep 2026, multi-view inference code (`inference_mv.py`). May 2026, training code and an improved TRELLIS.2-based version. (VERIFIED.)
- **Capabilities:** pixel-aligned back-projection conditioning on a TRELLIS.2 backbone. Single-view and multi-view; GLB with PBR.
- **Licence:**
  - Code and weights: MIT. Third-party components are listed in NOTICE. (VERIFIED.)
  - DINOv3: Meta licence. The C++ port does not host DINOv3 "due to its upstream license" (VERIFIED, HF card).
  - Despite the TencentARC name, **this is not under a Tencent Hunyuan licence**, so there is no EU exclusion (VERIFIED).
- **OS and accelerators:** the official build follows the TRELLIS.2 install (CUDA, natten built per CUDA arch, optional flash_attn or SDPA). There is a low-VRAM mode; no figure is given.
- **AssetFurnace numbers (OFFICIAL CLAIM by AssetFurnace):**
  - The Pixal3D C++ backend runs on Mac, NVIDIA and AMD ROCm (Linux), with about 8.4 GB of weights.
  - M5 32 GB: about 6 minutes. RTX 4090: about 3 minutes.
- **Feasibility:**
  - M1 16 GB: via GGML, probably (UNVERIFIED).
  - Windows NVIDIA 8–12 GB: via trellis.cpp, probably.
  - CPU: slow.
- **Role:** alternative model inside the trellis.cpp engine. It may give better image fidelity than base TRELLIS.2 (OFFICIAL CLAIM, paper).
- **Confidence:** medium.

### 1.4 Tencent Hunyuan3D, all versions: **DISQUALIFIED (EU territorial exclusion)**

| Version | Weights open? | Licence | EU | Evidence |
|---|---|---|---|---|
| 2.0 (and 2mini, 2mv) | yes | Tencent Hunyuan 3D 2.0 Community Licence | **Excluded:** "Territory … excluding the European Union, United Kingdom and South Korea"; >1M MAU needs a licence | VERIFIED, https://raw.githubusercontent.com/Tencent-Hunyuan/Hunyuan3D-2/main/LICENSE |
| 2.1 (2025-06-13) | yes | Tencent Hunyuan 3D 2.1 Community Licence | **Excluded** (same wording, §5(c) says use outside Territory is unlicensed); HF card `extra_gated_eu_disallowed: true` | VERIFIED, https://raw.githubusercontent.com/Tencent-Hunyuan/Hunyuan3D-2.1/main/LICENSE |
| 2.5 | no (tech report only) | n/a, cloud | n/a | INDEPENDENT |
| Omni, Part (2025) | yes | tencent-hunyuan-community variants | Likely excluded | UNVERIFIED (LICENSE fetch 404) |
| 3.0 / 3.1 / 3.6 | no, hosted API only (Tencent Cloud Intl, Replicate) | Cloud ToS | Not assessed | INDEPENDENT |
| Hunyuan3D-MLX ports (Xiong, dgrauet) | code MIT | **weights still Tencent** | Excluded | VERIFIED via AssetFurnace matrix |

Technical notes, for completeness only. VRAM for 2.1: about 10 GB for shape, 21 GB for texture, 29 GB for both (VERIFIED, README). Its README claims macOS, Windows and Linux, but the install steps are CUDA-specific.

### 1.5 Stability AI: Stable Fast 3D (SF3D), SPAR3D, ReLi3D. **CONDITIONAL** (revenue cap)

- **URLs:**
  - https://github.com/Stability-AI/stable-fast-3d
  - https://github.com/Stability-AI/stable-point-aware-3d
  - https://huggingface.co/StabilityLabs/ReLi3D
- **Licence:** Stability AI Community Licence, last updated 2024-07-05 (VERIFIED, https://stability.ai/community-license-agreement).
  - Free below **US$1,000,000 annual revenue** (including affiliates). Above that the licence terminates and you need an enterprise licence.
  - **Registration with Stability is required for commercial use.**
  - You own the outputs.
  - Worldwide (trade controls only). **No EU exclusion.**
  - Weights are gated on HF (token required).
- **SF3D (VERIFIED, README):**
  - About 6 GB VRAM.
  - UV-unwrapped GLB with predicted material parameters; remesher option: none, triangle or quad.
  - MPS experimental (custom Metal texture baker, `PYTORCH_ENABLE_MPS_FALLBACK=1`). Tested on an M1 Max 64 GB; **recommends CPU under 32 GB unified memory.**
  - CPU fallback with `SF3D_USE_CPU=1`.
  - Windows experimental (needs VS2022).
- **SPAR3D (VERIFIED):**
  - About 10.5 GB, or about 7 GB in low-VRAM mode.
  - MPS experimental (macOS 15.2+); CPU "really slow".
  - Point-cloud-editable backs.
- **ReLi3D:** multi-view with poses → relightable UV mesh. Same Community licence (INDEPENDENT, via search).
- **Feasibility:**
  - M1 16 GB: SF3D on CPU is feasible (seconds to minutes; UNVERIFIED timing).
  - Windows NVIDIA 8 GB: SF3D yes; SPAR3D in low-VRAM mode yes.
  - CPU: SF3D yes.
- **Role:** optional **fast-preview / low-end fallback**, if the studio's legal stance accepts the revenue cap, registration and gating. Quality is clearly below TRELLIS.2 and Pixal3D (INDEPENDENT consensus; AssetFurnace calls it "fastest, lower fidelity").
- **Confidence:** high on the licence, medium on feasibility.

### 1.6 VAST TripoSR and TripoSG

- **TripoSR** (https://github.com/VAST-AI-Research/TripoSR)
  - MIT for code **and weights** (VERIFIED).
  - About 6 GB VRAM; under 0.5 s on an A100 (OFFICIAL CLAIM).
  - Old (2024), low quality, vertex-coloured marching-cubes mesh (UNVERIFIED detail).
  - Role: CPU-capable "instant blockout" fallback with the cleanest licence. Not game-ready without retopology and baking.
- **TripoSG** (https://github.com/VAST-AI-Research/TripoSG)
  - Code MIT. Weights licence not stated in the README (gap; the HF card is reported as MIT, UNVERIFIED).
  - CUDA GPU, 8 GB+ (VERIFIED).
  - 1.5B rectified-flow model, **geometry only** (GLB). Latest update 2025-04 (scribble model).
  - Role: optional high-quality geometry on NVIDIA, followed by texturing (for example trellis.cpp `--texture-mesh`).
  - Maintenance: stale since 2025.

### 1.7 Step1X-3D (StepFun)

- https://github.com/stepfun-ai/Step1X-3D
- Code Apache-2.0. Weights licence not stated separately in the README (gap).
- 27–29 GB VRAM for geometry + texture; about 152 s per run. CUDA 12.4. Last news 2025-06-26. (VERIFIED.)
- Role: none locally. Too heavy for every target box.

### 1.8 Direct3D-S2 (DreamTech)

- https://github.com/DreamTechAI/Direct3D-S2
- MIT. Geometry-only OBJ. 10 GB at 512 (low quality), about 24 GB at 1024. Tested on Ubuntu with CUDA. Last news 2025-06. (VERIFIED.)
- Its successor **Direct3D-V3** is available inside trellis.cpp as a refiner, textured by the TRELLIS.2 PBR stage (VERIFIED; weights licence UNVERIFIED).
- Role: use V3 through trellis.cpp, if its licence checks out.

### 1.9 Hi3DGen / Stable3DGen (Stable-X)

- https://github.com/Stable-X/Hi3DGen
- MIT code. Adapted from TRELLIS v1 with kaolin, nvdiffrast and flexicubes **removed so it can be used commercially** (VERIFIED). Weights licence and VRAM not stated.
- Geometry-focused (normal-bridged). CUDA (spconv, xformers).
- Role: none. Superseded by TRELLIS.2-family models.

### 1.10 Other 2026 models seen

- **AssetGen** (arXiv, May 2026): UV-textured mesh in about 30 s on an H100. Weights release not confirmed (INDEPENDENT; gap).
- **ReLi3D:** see §1.5.

---

## 2. AssetFurnace (Bingeljell/image-to-3dlab)

- **URLs:**
  - https://github.com/Bingeljell/image-to-3dlab
  - Releases: https://github.com/Bingeljell/image-to-3dlab/releases
- **Current release:** **0.7.0, 2026-12-03** (VERIFIED).
  - Builds from four pictures.
  - Source pictures and cameras are embedded in the GLB.
  - Outline check.
  - Cancel works.
  - Fix for the Linux-GPU rig step.
- **Earlier releases:**
  - 0.6.0 (2026-11-18): add-ons with Verified / Listed / Unknown trust labels and a local-vs-cloud flag.
  - 0.5.11 (2026-11-16): Roblox export and Unity Humanoid naming.
- **What it is:** local-first studio that goes sentence or image → textured, rigged, animated GLB. Licence Apache-2.0 (keep NOTICE). About 1.5k stars. (VERIFIED.)
- **Backend matrix (VERIFIED, README):**

| Backend | macOS (Apple Silicon) | NVIDIA | AMD ROCm | Windows | Weights licence |
|---|---|---|---|---|---|
| Pixal3D (C++/GGML) | yes | yes | yes (Linux) | via NVIDIA path; Windows "limited testing" | MIT + DINOv3 |
| TRELLIS.2 | yes (Metal port) | yes (Linux) | **no** (NVIDIA-only extensions) | **not yet** | MIT + DINOv3 (RMBG-2.0 excluded) |
| Hunyuan3D-MLX | yes | n/a | n/a | n/a | **Tencent (EU excluded)** |
| Hunyuan3D-2.1 | n/a | Linux, 24 GB+ | no | not yet | **Tencent (EU excluded)** |
| Stable Fast 3D | yes | n/a | n/a | n/a | Stability Community |

- **CPU-only:** not mentioned. Treat it as unsupported.
- **Install:**
  - Mac/Linux: `install.sh` via `curl | bash`. Flags `--yes`, `--dir`, `--dry-run`. It checks the machine, installs Python 3.11 and uv, and does not download weights without asking.
  - Windows: `install.ps1` via `irm | iex`, labelled "limited testing".
  - Needs Blender 4.2+, optional gltfpack, and full Xcode on Mac (for Metal kernels).
- **Hardware (OFFICIAL CLAIM):**
  - Mac: 32 GB recommended.
  - NVIDIA: 24 GB tested (the Pixal3D authors use 16 GB).
  - AMD: RX 7900 XTX and Ryzen AI Max+ 395 tested; the first Pixal3D build takes 10–20 minutes.
  - Disk: about 8.4 GB (Pixal3D) to 16.5 GB (TRELLIS.2) per backend.
- **Timings (OFFICIAL CLAIM):**
  - M5 MacBook 32 GB: text-to-image about 4.5 min, Pixal3D about 6 min, TRELLIS.2 15–35 min.
  - RTX 4090: Pixal3D about 3 min.
- **MCP server:** `lab mcp`, for example `claude mcp add assetfurnace -- ~/image-to-3dlab/lab mcp`.
  - Tools: generate image and 3D, check runs, inspect, retry, open studio, add-ons, about 40 Blender helpers (`blender_helpers`), and `status`.
  - Cannot download weights without consent; cannot delete or rename assets. (VERIFIED.)
- **Provenance:** a `.provenance.json` sidecar per run, holding input and output hashes, settings, a licence classification (for example `commercial-clear`) and component licences. `manifests/` holds reproducible run specs. (VERIFIED.) This is a good model for Apollo's own provenance format.
- **Privacy:** optional anonymous usage counter that can be turned off (VERIFIED). Disable it by default for Apollo.
- **Other:** retopology / "Finish", Pixel Match texture restoration, compression, prop sheets (9 props from one image), 21-move auto-rig and animation set, Roblox and Unity export.
- **Feasibility:**
  - M1 16 GB: Pixal3D GGML maybe; below the recommended spec (UNVERIFIED).
  - Windows NVIDIA 8–12 GB: Pixal3D only, limited testing.
  - CPU: no.
- **Maintenance risk:** medium. Very active (three releases in three weeks), small team, fast-moving surface.
- **Role:** **integration candidate / reference design**, either as an external tool driven over MCP or as a source of patterns (provenance, add-on trust labels, finishing steps). If adopted, **lock out the Hunyuan backends for EU users** (use its licence classification to filter).
- **Confidence:** medium-high.

---

## 3. Procedural / programmatic modelling

### 3.1 Blender (headless)

- **Version:** **Blender 5.3** is the current stable release (2026-11-10). 5.2 LTS (2026-07-14) is supported until July 2028. (INDEPENDENT/OFFICIAL, via the Blender developer release-notes index; the download page still highlights 5.2 LTS.)
- **Licence:** GPL. Outputs are not covered by the GPL (UNVERIFIED wording, long-standing Blender FAQ position).
- **Headless use:** `blender -b [file] -P script.py -- args` on all three OSes. `bpy` is also published as a pip module (UNVERIFIED for 5.3 wheels).
- **Cycles GPU backends:** CUDA/OptiX, HIP, Metal, oneAPI; CPU everywhere (UNVERIFIED for 5.3 specifics).
- **Built-in processing:** Decimate modifier; QuadriFlow and Voxel remesh; Smart UV / Lightmap Pack; Cycles texture baking (normal, AO, diffuse, etc.); glTF importer/exporter.
- **Role:** **the universal processing worker**, cross-platform and CPU-capable. Use it for retopology, UVs, baking, LOD export and format conversion.
- **Confidence:** high.

### 3.2 instruktlabs/kiln

- https://github.com/instruktlabs/kiln
- MIT. Node 22/24. The agent writes JavaScript against Kiln's geometry and material helpers; Kiln renders views, runs structural checks and exports GLB.
- Interfaces: CLI (`kiln`, `kiln-init`) and an MCP server (`kiln-mcp`).
- CPU rendering works with no GPU; an optional render service gives material-faithful views.
- 509 commits, about 375 stars.
- The README says **Greenware is its successor**; Kiln gets less development. (VERIFIED.)
- Role: no new adoption. Use Greenware instead.

### 3.3 instruktlabs/greenware

- https://github.com/instruktlabs/greenware
- **Licences:** core Apache-2.0; optional Blender add-on GPL-3.0+; showcase art CC0.
- Python 3.11+, on PyPI.
- **Interfaces:**
  - CLI: `greenware build | measure | check | picture | export | matrix`.
  - Python SDK.
  - MCP server: `greenware mcp --workspace`.
- Output: glTF/GLB bundles.
- **OS:** native wheels for Windows x64 and Linux x64. macOS gets a portable wheel; Apple Silicon passed earlier native builds; Intel Mac unverified.
- Early project (about 25 stars, 64 commits, no tagged releases). (VERIFIED.)
- Role: **procedural props, kits and scenes** (crates, modular walls, rocks with parameters), driven by Apollo's agents over MCP or Python. Good fit, but maturity risk.
- **Confidence:** medium.

### 3.3b KILN (kiln3d.dev), not the same project as 3.2 or 3.4

- https://kiln3d.dev/ · PyPI `kiln-gen` · Apache-2.0 (read in the installed package's LICENSE/NOTICE, 2026-12-18).
- Text (`.kiln.yaml`) compiled to stylised GLB, Godot scenes, LODs. CPU only, offline. Details and evidence:
  `docs/RESEARCH/text-compilers.md`. Built-in provider `kiln3d` (verified on macOS arm64).

### 3.4 blender-kiln (elithril/blender-kiln)

- A Claude Code plugin with skills plus Kiln Studio. Drives Blender through a Blender MCP server (ahujasid's or the official Blender Lab one).
- v3.0 adds Kiln Studio (INDEPENDENT, via emergent.sh, techbytes and mcpmarket). It is installed in this dev environment.
- Repo licence: **UNVERIFIED** (the repo page was not surfaced).
- Role: dev-time agent workflow for Blender, not a runtime dependency of the studio.

---

## 4. Processing tools (repair, decimation, retopology, UV, LOD, baking)

| Tool | Licence | Status | Interface | Platforms | Role |
|---|---|---|---|---|---|
| **meshoptimizer / gltfpack** (https://github.com/zeux/meshoptimizer) | MIT (UNVERIFIED on page; long-standing) | v1.3, released 25 Sep (VERIFIED; year not shown, assume 2026) | C/C++ lib, `gltfpack` CLI, JS/WASM | all, CPU | Simplification (`-si`, `-sp`), quantisation, meshopt compression, Basis/KTX2 textures; `clusterlod.h` for Nanite-style cluster LOD. **Primary LOD/decimation tool.** |
| **glTF-Transform** (https://github.com/donmccurdy/glTF-Transform) | MIT (UNVERIFIED this session) | v4.x (UNVERIFIED) | Node CLI and TS library | all, CPU | weld, simplify (via meshoptimizer), dedup, prune, resize, KTX2 (via toktx), Draco/meshopt; scriptable glTF pipeline and validation. **Primary glTF post-processor.** |
| **xatlas** (https://github.com/jpcy/xatlas), Python binding `mworchel/xatlas-python` | MIT (VERIFIED) | mature, low churn | C++, Python | all, CPU | UV atlas generation. Already vendored in trellis.cpp. |
| **Instant Meshes** (https://github.com/wjakob/instant-meshes) | BSD-3 (UNVERIFIED; LICENSE not read) | 2015-era, effectively unmaintained (94 open issues) | GUI; has a batch CLI mode (UNVERIFIED this session) | Win/macOS(Intel)/Linux binaries | Quad retopology. Run Intel builds under Rosetta on M1; prefer **QuadriFlow in Blender**, which is maintained and cross-platform. |
| **Blender QuadriFlow / Decimate / bake** | GPL | 5.3 | bpy headless | all | Retopology, UVs, baking high-to-low, normals. |
| **CuMesh** (TRELLIS.2 dependency) | n/a | n/a | n/a | **CUDA only** | Avoid in the cross-platform path. |
| **trellis.cpp built-ins** | MIT | v0.8.1 | CLI | all | GPU decimation (about 5 s for 5.4M → 300K faces on ROCm, OFFICIAL CLAIM), xatlas, optional quad retopology. |

**Suggested pipeline (cross-platform, CPU-capable):**

1. Generate (trellis.cpp, or a cloud adapter).
2. Blender headless: repair (merge by distance, recalculate normals, fill holes), optional QuadriFlow retopology, xatlas or Smart UV, bake high → low.
3. gltfpack or glTF-Transform: weld, LOD chain via simplify, KTX2 textures, meshopt compression.
4. glTF validator.
5. Provenance sidecar (AssetFurnace-style).

---

## 5. Commercial cloud references (optional, opt-in adapters only)

### Meshy

- **Docs:** https://docs.meshy.ai/api/pricing.md and https://docs.meshy.ai/api/remote-mcp.md
- **API:** needs a **Pro plan or higher**; credit-based (VERIFIED).
- **Credits per call (VERIFIED, meshy-7.5/7.1):**
  - Text- or image-to-3D: 20 (mesh only), 30 (2K/4K textures), 35 (8K).
  - Retexture: 10–15. Remesh: 5. Rig: 5.
  - The USD price per credit is not listed on the page (gap).
- **Remote MCP:** `https://mcp.meshy.ai/mcp`, Bearer API key or OAuth; the docs are inconsistent. The local npm MCP package stops working on 2027-03-15. meshy-7 as a 3D model retires on 2026-12-31. (INDEPENDENT/OFFICIAL via search over docs.meshy.ai.)
- **Output licence (OFFICIAL CLAIM, pricing page via search):**
  - Free plan: outputs are CC BY 4.0 and public.
  - Paid plans: private, full commercial use, user-owned.
  - The ToS (2026-03-07) reserves the right to change terms.
- **Privacy:** uploads go to a third-party cloud.

### Tripo

- https://developers.tripo3d.com/en/docs/billing
- Credit-based API. From **2026-12-01** the console shows prices in RMB at 1 credit = ¥0.07. Failed and cancelled tasks are not charged. (OFFICIAL, via search snippet.)
- Output licence and MCP: UNVERIFIED (gap).

### Hyper3D Rodin (Gen-2 / 2.5)

- https://hyper3d.ai/pricing
- Business tier includes a commercial licence (OFFICIAL, via search snippet).
- Resellers charge about US$0.40 per generation: fal.ai, Runware, Krea (INDEPENDENT).
- Direct API rate and Gen-2 licence wording: UNVERIFIED.

**Role:** behind an explicit opt-in adapter interface (same job contract as the trellis.cpp server: submit → poll → GLB + provenance). Record the plan tier in provenance, because Meshy's Free tier yields CC BY outputs.

---

## 6. Scoring (1–5, weighted)

Weights: quality 25%, licence 15%, hardware/cost 15%, integration 15%, game-readiness 10%, maturity 10%, privacy/offline 5%, extensibility 5%.

| Candidate | Qual | Lic | HW | Integ | Game | Mature | Priv | Ext | **Weighted** | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| **trellis.cpp** (TRELLIS.2 / Pixal3D / D3D-V3) | 5 | 4 | 4 | 5 | 4 | 3 | 5 | 4 | **4.35** | Recommended (primary local) |
| **AssetFurnace** (Pixal3D/TRELLIS.2 backends only) | 5 | 4 | 3 | 5 | 5 | 3 | 4 | 4 | **4.25** | Recommended (integrate / reference) |
| Meshy (cloud adapter) | 5 | 4 | 5 | 5 | 5 | 4 | 1 | 2 | 4.40 | Opt-in only (fails the local-first core) |
| Pixal3D official (Python) | 5 | 4 | 2 | 3 | 4 | 3 | 5 | 4 | 3.75 | NVIDIA-Linux reference |
| TRELLIS.2 official (Python) | 5 | 4 | 1 | 3 | 4 | 4 | 5 | 4 | 3.70 | NVIDIA-Linux reference (swap RMBG-2.0) |
| TripoSR | 2 | 5 | 5 | 3 | 2 | 4 | 5 | 3 | 3.45 | CPU blockout fallback |
| TripoSG | 4 | 4 | 3 | 3 | 2 | 3 | 5 | 3 | 3.40 | Optional NVIDIA geometry |
| Stable Fast 3D | 2 | 3 | 4 | 3 | 4 | 4 | 5 | 3 | 3.20 | Conditional (<$1M revenue, registration) |
| Step1X-3D | 4 | 4 | 1 | 3 | 3 | 2 | 5 | 3 | 3.10 | Not feasible locally |
| Direct3D-S2 | 4 | 4 | 2 | 2 | 2 | 2 | 5 | 3 | 3.00 | Superseded by V3 in trellis.cpp |
| Hi3DGen | 4 | 4 | 2 | 2 | 2 | 2 | 5 | 3 | 3.00 | Superseded |
| Greenware (procedural) | 3* | 5 | 5 | 5 | 4 | 2 | 5 | 5 | 4.10 | Recommended (procedural role) |
| Hunyuan3D (any) | — | **0** | — | — | — | — | — | — | — | **DISQUALIFIED** |

\* Greenware's quality is scored on a different axis: parametric and procedural fidelity, not photo-to-3D.

**Disqualifiers applied:**

- **Hunyuan3D 2.0 / 2.1 / 2mini / 2mv:** the licence does not apply in the EU (VERIFIED). **Omni / Part:** same licence family (UNVERIFIED). **MLX ports:** still Tencent weights. **2.5 / 3.x:** no open weights.
- **RMBG-2.0** (component): CC BY-NC 4.0, non-commercial.
- **nvdiffrast / nvdiffrec** (component): NVIDIA source-code licence, not for commercial redistribution (UNVERIFIED detail). Avoid bundling them.
- **Stability models:** *conditional*. Disqualified if revenue reaches $1M or more, or if registration is not acceptable.
- **Meshy Free tier:** outputs are CC BY, with attribution and public visibility. Paid tier only.

---

## 7. Feasibility summary by machine

| Machine | Image-to-3D path | Expected |
|---|---|---|
| **M1 Pro 16 GB** | trellis.cpp (Metal, source build) at res 512; Pixal3D via the same engine; SF3D on CPU as preview | Feasible but slow (estimated 10–30 min per asset; UNVERIFIED). Avoid trellis-mac (24 GB+) and AssetFurnace's TRELLIS.2 path (32 GB recommended). |
| **Windows + NVIDIA 8–12 GB** | trellis.cpp CUDA prebuilt at res 512 (12 GB may handle 1024); SF3D or SPAR3D low-VRAM | Feasible, minutes per asset. Official Python TRELLIS.2 / Pixal3D / Hunyuan are not feasible (24 GB, Linux). |
| **Linux + AMD ROCm** | trellis.cpp ROCm or Vulkan prebuilt; AssetFurnace Pixal3D | Feasible (Strix Halo 6–13 min at 1024, OFFICIAL CLAIM). |
| **CPU only** | trellis.cpp CPU (very slow, RAM-heavy); SF3D or TripoSR on CPU for previews; Greenware and Blender procedural | Generation is overnight-batch class. Procedural and processing are fully viable. |

---

## 8. Recommended roles

- **Primary local generator:** trellis.cpp (`trellis-server` job API), with TRELLIS.2 by default and Pixal3D as an option.
  - Ship BiRefNet, not RMBG-2.0.
  - Display "Built with DINOv3" and include the DINOv3 licence.
- **End-to-end reference / optional MCP integration:** AssetFurnace (finishing, rigging, provenance format). Filter out Tencent backends.
- **Procedural:** Greenware (Python + MCP), with Blender 5.x headless as the execution and processing worker.
- **Processing:** Blender (repair, QuadriFlow, UV, bake) + xatlas + meshoptimizer/gltfpack (LOD, compression) + glTF-Transform (pipeline and validation).
- **Low-end preview:** SF3D (if the Stability terms are accepted) or TripoSR (MIT).
- **Cloud opt-in:** Meshy (paid tier; API + remote MCP). Tripo and Rodin as secondary adapters.

---

## 9. Open gaps

1. Direct3D-V3 weights licence (used by trellis.cpp `--model direct3d`).
2. Z-Image licence (trellis.cpp text-to-image), and the BiRefNet licence confirmed from its primary source.
3. Real timings and peak memory for trellis.cpp on an **M1 Pro 16 GB** (Metal) and on an 8 GB NVIDIA card. Benchmark before committing.
4. Whether trellis.cpp ships Vulkan prebuilt archives in v0.8.1 (3 hidden assets), and whether macOS prebuilt binaries are planned.
5. Licence text for Hunyuan3D-Omni and Part (expected EU exclusion; not read).
6. Weights licences on the HF cards for TripoSG and Step1X-3D.
7. AssetFurnace on CPU-only and Windows in practice; whether its Pixal3D GGML backend is its own code or trellis.cpp / Pixal3D.cpp. The `raven38/pixal3d-sv` and `mousebar01/Pixal3D.cpp` repos returned 404.
8. Licence of the blender-kiln plugin repo; current glTF-Transform version; meshoptimizer v1.3 release year; Instant Meshes licence and CLI confirmed from the primary source.
9. Meshy USD price per credit and the full ToS output clause; Tripo and Rodin output licences and MCP availability.
10. AssetGen (May 2026) weights availability; any open model released Oct–Dec 2026 not caught by search.
11. nvdiffrast licence specifics, if any CUDA reference path is ever bundled.
