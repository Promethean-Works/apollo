# 2D image generation & processing — candidate research

Research date: **2026-12-18**. Scope: a local-first, cross-platform (Windows / Linux / macOS) studio that has to run on NVIDIA CUDA, AMD ROCm, Apple Silicon (MPS/MLX) and CPU-only machines. Reference dev machine: MacBook Pro M1 Pro with 16 GB unified memory. The user is in Portugal (EU), and outputs ship in a **commercial game**.

Nothing was installed, downloaded or run. All findings come from primary web sources fetched on the research date, unless a claim is labelled otherwise.

**Evidence labels**
- **VERIFIED**: read on the primary source (URL given) on 2026-12-18.
- **OFFICIAL CLAIM**: the vendor or author says so; not independently checked.
- **INDEPENDENT**: third-party reporting (press, aggregators).
- **UNVERIFIED**: from prior knowledge or inference. Confidence is given as H, M or L.

---

## 0. TL;DR

| Workflow | Top pick (local, default) | Runner-up | Notes |
|---|---|---|---|
| Execution backend | **ComfyUI** (HTTP + WS API, headless) | **stable-diffusion.cpp `sd-server`** (single binary; Vulkan/Metal/CUDA/CPU) | The studio should sit behind a backend adapter. mflux is an optional fast path on macOS. |
| Concept art | **FLUX.2 klein 4B** (Apache-2.0) | **Z-Image-Turbo** (Apache-2.0); **ERNIE-Image** (Apache-2.0, heavier) | FLUX 3 Image Klein is better but revenue-capped (<US$5M) and heavy, so offer it only as opt-in. |
| Edit / reference consistency | **FLUX.2 klein 4B** (multi-reference edit) on small hardware; **Qwen-Image-Edit-2511** (Apache-2.0, 20B) on ≥16 GB VRAM | FLUX 3 Image Klein (opt-in, licence-gated) | Qwen-Image-**2.1** is research-only and **disqualified**. |
| Sprites / pixel art | FLUX.2 klein 4B or Z-Image-Turbo → **deterministic pixelisation** (PixelOE-style downscale + palette quantise) → bg removal → **free-tex-packer-core** | Edit model for pose and variant consistency | Never ML-upscale pixel art; use nearest-neighbour integer scaling. |
| Textures / materials | Generation model + **seam-fix pass** (offset + inpaint, or circular padding) + **in-house height/normal derivation** (Sobel); **DeepBump** (GPL-3) as an optional external tool | Material Palette (research code, old stack) | There is no strong, permissive, maintained albedo→PBR model. |
| Background removal | **BiRefNet** (MIT code and weights) via rembg/ONNX or ComfyUI | rembg `isnet-anime` / `isnet-general-use` | **RMBG-2.0 is CC BY-NC, so disqualified. rembg's default model is `bria-rmbg`, so the studio must override it.** |
| Upscaling | **Real-ESRGAN ncnn-vulkan** (portable, any GPU) for general and stylised art | **SeedVR2** (Apache-2.0) for top quality on big GPUs | Pixel art: nearest-neighbour only. |
| Image utilities | **sharp/libvips** (Node, fits the Next.js stack) + **oxipng** | Pillow (Python workers), ImageMagick CLI | |

**Disqualified** (details in §6): FLUX.2 dev, FLUX.2 klein 9B, Qwen-Image-2.1, Qwen-Image-2.0 (no open weights), MiniMax H3 / P-H3-Image (EU excluded), BRIA RMBG-2.0 (and rembg's `bria-rmbg` default), Fooocus (frozen), and DirectML as a Windows AMD/Intel path in ComfyUI (removed).

**Allowed, but revenue-capped** (fine for a small studio today; must be tracked): FLUX 3 Image Klein (<US$5M), SD 3.5 (<US$1M), Ideogram 4.6 dev (<US$1M), Krea 2 (<US$1M, plus a content-filter obligation). None of these should be a default. Each should be an opt-in adapter that shows its licence to the user.

---

## 1. Execution backends

### 1.1 ComfyUI (Comfy-Org/ComfyUI) — recommended primary backend
- **URLs:** https://github.com/Comfy-Org/ComfyUI · releases https://github.com/Comfy-Org/ComfyUI/releases · API routes https://docs.comfy.org/development/comfyui-server/comms_routes · Desktop https://docs.comfy.org/installation/desktop/windows
- **Latest release:** **v0.49.0, 15 Dec (2026)**. The cadence is roughly weekly: v0.48.0 on 9 Dec, v0.47.0 on 2 Dec, v0.46.0 on 18 Nov. VERIFIED (releases page; the year is inferred from the cadence and today's date).
- **Licence:** GPL-3.0. VERIFIED (repo). Apollo should talk to it **over HTTP as a separate process** and must not import or link its code. That keeps Apollo's own licence unaffected. (UNVERIFIED legal reading, M.) Generated images are not covered by the GPL.
- **API:** VERIFIED (docs):
  - `POST /prompt` queues a workflow in API JSON form. `GET /prompt` returns queue status.
  - `GET /history` and `/history/{prompt_id}`.
  - `/ws` is a WebSocket that emits `status`, `execution_start`, `execution_cached`, `executing`, `progress` and `executed`.
  - `GET /object_info[/{class}]` returns the node schema, which lets Apollo check installed nodes and models before submitting.
  - `GET /view` fetches outputs. `POST /upload/image` uploads inputs.
  - `/queue`, `/interrupt` and `/free` (unload models).
  - The repo also ships `openapi.yaml`. VERIFIED (README).
- **Flags:** `--offline` disables paid API nodes and keeps ComfyUI offline. `--disable-partner-nodes` and `--disable-all-custom-nodes` also exist. VERIFIED (README). `--listen` and `--cpu` are documented on the startup-flags page (UNVERIFIED that the names are unchanged, H).
- **OS and accelerators:** VERIFIED (README): NVIDIA CUDA (cu130+ for 20-series and newer), **AMD ROCm on Linux and Windows**, Intel Arc, Apple Silicon, Ascend, Cambricon and Iluvatar. Requires Python 3.12–3.14 and Torch ≥2.7.
  - **DirectML support was removed in v0.46.0.** VERIFIED (release title "Remove directml support"). AMD users on Windows must use the ROCm-on-Windows build.
  - Recent releases contain MPS fixes (v0.47.0, v0.48.0). VERIFIED.
  - CPU-only works but is very slow for DiT models. (UNVERIFIED, H.)
- **Desktop app:** Windows 10+ x64/ARM64, macOS 13+ on Apple Silicon, Linux x64 (Ubuntu 22.04+). Needs at least 4.85 GB of disk per build. VERIFIED (docs). It is a convenient way for end users to install ComfyUI. Apollo can also manage a portable or venv install.
- **Model coverage:** the broadest of any backend. Day-0 support is typical for FLUX.2/3, Qwen-Image(-Edit), Z-Image, ERNIE-Image (VERIFIED for ERNIE: https://docs.comfy.org/catalog/models/baidu/ernie-image.md) and SeedVR2 (https://docs.comfy.org/tutorials/utility/seedvr2).
- **Security risk: high, and must be designed for.**
  - April 2026: a cryptomining botnet scanned exposed ComfyUI instances and **used ComfyUI-Manager to install malicious node packs**. It exploited CVE-2025-67303 in Manager (fixed in Manager v3.38 with core ≥0.3.76). INDEPENDENT (CSA https://labs.cloudsecurityalliance.org/research/csa-research-note-ai-workload-exposure-cryptomining-20260408/, Censys https://censys.com/blog/comfyui-servers-cryptomining-proxy-botnet/, The Hacker News).
  - Earlier malicious Registry node packs: Comfy's post-mortem https://blog.comfy.org/p/upscaler-4k-malicious-node-pack-post.
  - Snyk shows custom nodes run arbitrary Python: https://snyk.io/articles/hacking-comfyui-through-custom-nodes.
  - **Policy for Apollo:**
    1. Bind to 127.0.0.1 only.
    2. Do not ship or enable Manager by default.
    3. Pin an allow-list of custom nodes to exact commits, with hashes.
    4. Launch with `--offline`.
    5. Verify `/object_info` before running anything.
    6. Load model files as safetensors/GGUF only, never pickle `.ckpt`/`.pt`.
- **Memory:** model-dependent. ComfyUI offloads aggressively and runs GGUF via the ComfyUI-GGUF custom node (UNVERIFIED that it is still needed in late 2026, M).
- **Install complexity:** medium. Python plus the right Torch wheel per accelerator. The Desktop app makes this easy.
- **Maintenance risk:** low. Funded org, weekly releases.
- **Feasibility:** M1 16 GB ✅ (MPS, slower than MLX). Windows + NVIDIA 8–12 GB ✅ (best-supported path). CPU-only ⚠️ (works; minutes per image even for small models).
- **Role:** **primary execution backend** for generation, edit, upscale and complex graphs. Apollo stores versioned API-format workflow JSON per pipeline.

### 1.2 stable-diffusion.cpp (leejet) — recommended portable backend
- **URLs:** https://github.com/leejet/stable-diffusion.cpp · server https://github.com/leejet/stable-diffusion.cpp/blob/master/examples/server/README.md
- **Status:** the latest news entry is 2026-12-10 (Day-0 Ideogram 4.6 dev support). Pre-built binaries are on Releases. VERIFIED (README). The exact version tag was not captured.
- **Licence:** MIT. VERIFIED.
- **Backends:** CPU (AVX/AVX2/AVX512), CUDA, **Vulkan**, **Metal**, OpenCL, SYCL. ROCm is not listed, but Vulkan covers AMD on both Windows and Linux. VERIFIED.
- **Models:** SD1.x/2.x/XL, SD3/3.5, FLUX.1 dev/schnell, **FLUX.2 dev/klein**, **Qwen-Image (incl. 2.1 and Edit)**, **Z-Image**, Chroma, plus video models. VERIFIED. GGUF quantisation is native.
- **API:** `sd-server` serves a native async API at `/sdcpp/v1/...`, an **OpenAI-compatible API** at `/v1/...` and an **A1111-compatible API** at `/sdapi/v1/...`. It also has a Web UI, `--api-key`, CORS control, a job queue and `--weight-residency-ttl`. It listens on 127.0.0.1:1234 by default. VERIFIED (server README).
- **Strengths:** one native binary with no Python. It is the only backend that covers **AMD and Intel on Windows** without ROCm (through Vulkan), and it runs CPU-only well with quantised models. (UNVERIFIED performance, M.)
- **Weaknesses:** fewer graph features than ComfyUI (no arbitrary node graphs), and it depends heavily on one lead maintainer.
- **Feasibility:** M1 16 GB ✅ (Metal + GGUF). Windows + NVIDIA 8–12 GB ✅. Windows AMD/Intel ✅ (Vulkan). CPU-only ✅ (the best CPU option).
- **Role:** **fallback and "any hardware" backend**, and the default for machines where ComfyUI/Torch is awkward (AMD on Windows, Intel, CPU-only).

### 1.3 mflux (filipstrand/mflux) — macOS fast path
- **URL:** https://github.com/filipstrand/mflux
- **Licence:** MIT. VERIFIED.
- **Models:** Z-Image, Krea 2, **FLUX.2 Klein**, **FLUX 3 Image Klein**, Ideogram 4/4.6, **ERNIE-Image**, FIBO 2, Qwen Image 2.1, SeedVR2 (upscale) and others. FLUX.1 and Qwen Image are listed as legacy. VERIFIED (README).
- **Quantisation:** 8-bit (`-q 8`). Has a CLI and a Python API. VERIFIED. It mentions Float16 compute on M1-family GPUs. No benchmark numbers are published, and the release version was not captured.
- **OS:** macOS on Apple Silicon only, built on MLX.
- **Feasibility:** M1 16 GB ✅ for 4–6B models at q8. (UNVERIFIED that peak memory stays under ~12 GB, M.)
- **Role:** optional **Apple-only accelerated adapter**. MLX is usually faster than PyTorch MPS. (INDEPENDENT/UNVERIFIED, M.)

### 1.4 Hugging Face diffusers
- **URL:** https://github.com/huggingface/diffusers/releases
- **Latest:** **v0.43.0, 12 Nov (2026)**. VERIFIED. Recent pipelines: FLUX.3 Image Klein and Bria Fibo 2.0 (v0.42.0), Qwen-Image 2.1 (v0.41.0), MiniMax-H3-Image and P-H3-Image (v0.43.0). ERNIE-Image has a pipeline (https://huggingface.co/docs/diffusers/main/en/api/pipelines/ernie_image).
- **Licence:** Apache-2.0. (UNVERIFIED, H.)
- **Accelerators:** CUDA, ROCm, MPS and CPU through PyTorch. Supports CPU offload.
- **Role:** a library for **custom Python workers** that ComfyUI does not cover well, such as BiRefNet scripts and seam-fix experiments. Not a user-facing backend.

### 1.5 InvokeAI
- **URL:** https://github.com/invoke-ai/InvokeAI/releases
- **Latest:** **7.0.0, 6 Dec 2026**. VERIFIED. Requires Python 3.12 and adds a native Windows ARM64 install. Beta 2 fixed ROCm VAE decodes for Qwen-Image-2.1. Lincoln Stein is releasing; the company or funding status was not stated on the page.
- **Licence:** Apache-2.0. (UNVERIFIED, H.)
- **Strengths:** an excellent canvas and inpainting UX.
- **Weaknesses:** the automation API is less documented than ComfyUI's.
- **Role:** an artist-facing companion app, **not** Apollo's backend.

### 1.6 Fooocus — not recommended
- "Limited long-term support (LTS) with bug fixes only… no current plans to migrate to or incorporate newer model architectures." Last release is v2.5.x. VERIFIED (https://github.com/lllyasviel/Fooocus). SDXL-only, so it misses the FLUX.2 and Z-Image generation. **Disqualified on maturity.**

### 1.7 Draw Things
- https://drawthings.ai covers iOS, iPadOS and macOS only. Free local edition, Draw Things+ at US$8.99/month for cloud compute. It says it "runs offline". VERIFIED. The site does not document an API. (An HTTP/gRPC API exists in-app: UNVERIFIED, M.)
- Apple-only and proprietary. **Reference only.** It could be an optional user tool on Mac.

---

## 2. Generation and edit models

Licence column: **weights** licence, and whether **outputs** can be used commercially in a game by an EU studio.

| Model | Params | Weights licence | Commercial game use (EU) | Verified at |
|---|---|---|---|---|
| **FLUX.1-schnell** | 12B | Apache-2.0 | ✅ | VERIFIED https://huggingface.co/black-forest-labs/FLUX.1-schnell (1–4 steps) |
| **FLUX.2 klein 4B** | 4B | Apache-2.0 | ✅ | VERIFIED https://huggingface.co/black-forest-labs/FLUX.2-klein-4B (T2I + multi-reference edit; ~13 GB VRAM at bf16, RTX 3090/4070+) |
| FLUX.2 klein 9B | 9B | FLUX Non-Commercial | ❌ **DQ** | VERIFIED (same card) |
| FLUX.2 dev | 32B | FLUX Non-Commercial | ❌ **DQ** (the card says outputs are OK commercially, but using the model for a commercial project under an NC licence is a risk we will not take) | VERIFIED https://huggingface.co/black-forest-labs/FLUX.2-dev |
| **FLUX 3 Image Klein** (+Base) | 5.6B (+Qwen3-VL-4B encoder, Apache-2.0) | **FLUX Kommunity License v1.0** | ⚠️ Commercial **output generation** allowed for users with <US$5M gross annual revenue incl. affiliates. No EU exclusion stated. | VERIFIED https://huggingface.co/black-forest-labs/flux-3-image-klein. Released 2026-10-15 (INDEPENDENT, VentureBeat). Peak VRAM 31 GB bf16 / 26 GB fp8 on B200; 16 steps distilled; up to 10 references; bbox layout; prompt upsampler recommended (+~28 GB). |
| **Qwen-Image-Edit-2511** | ~20B | Apache-2.0 | ✅ | VERIFIED https://huggingface.co/Qwen/Qwen-Image-Edit-2511 (multi-image, character consistency, built-in relight/new-view LoRAs) |
| Qwen-Image (original / 2512) | 20B | Apache-2.0 | ✅ | UNVERIFIED for 2512 (H for the original). INDEPENDENT: VentureBeat calls 2512 open source. |
| Qwen-Image-2.0 | — | Proprietary / API only | ❌ **DQ** (no weights) | INDEPENDENT (the-decoder, Feb 2026) |
| Qwen-Image-2.1 | 7B DiT | **Qwen Research License**: "research or evaluation purposes only"; commercial use needs a separate licence | ❌ **DQ** | VERIFIED https://huggingface.co/Qwen/Qwen-Image-2.1/blob/main/LICENSE |
| **Z-Image-Turbo** | 6B | Apache-2.0 | ✅ | VERIFIED https://huggingface.co/Tongyi-MAI/Z-Image-Turbo (8 steps, no CFG, "fits comfortably within 16G VRAM"). Z-Image base is released; Z-Image-Edit and Omni-Base were "not yet released" per the card. |
| **ERNIE-Image** (+Turbo) | 8B | Apache-2.0 | ✅ | VERIFIED via HF card tag (search) https://huggingface.co/baidu/ERNIE-Image. Released 2026-04-15; ~24 GB VRAM (INDEPENDENT, Gigazine). Strong text rendering per Baidu (OFFICIAL CLAIM). |
| HiDream-I1 Full | 17B | MIT (transformer); FLUX-schnell VAE Apache-2.0; **Llama-3.1-8B text encoder under the Llama 3.1 Community License** | ✅ with Llama obligations (attribution, AUP) | VERIFIED https://huggingface.co/HiDream-ai/HiDream-I1-Full. Very heavy. |
| SD 3.5 (Large/Medium) | 8B / 2.5B | Stability Community License | ⚠️ Licence **terminates above US$1M annual revenue**; user owns outputs | VERIFIED https://stability.ai/community-license-agreement |
| Ideogram 4.6 dev | 9.3B | "Ideogram 4.6 Non-Commercial", which allows commercial use under US$1M total revenue (incl. clients you work for); no hosted API use | ⚠️ revenue-capped; gated | VERIFIED https://huggingface.co/ideogram-ai/Ideogram-4.6-Dev. bf16 38 GB; fp8/nf4 fit 24 GB. |
| Krea 2 (Raw/Turbo) | 12B | Krea 2 Community License v1 (2026-06-22) | ⚠️ <US$1M trailing revenue; **must implement content filters**; worldwide, no EU exclusion; user owns outputs | VERIFIED https://krea.ai/krea-2-licensing |
| MiniMax-H3-Image / P-H3-Image | — | MiniMax H3 Community License | ❌ **DQ**: excludes **EU**, US, UK and KR | INDEPENDENT (several aggregators incl. https://rits.shanghai.nyu.edu/ai/minimax-ships-h3-weights-with-the-us-and-eu-excluded/). Licence text not read. |
| Lumina-Image 2.0 | 2.6B | Apache-2.0 | ✅ | UNVERIFIED (M). Not checked this session. |

### Notes per serious candidate

**FLUX.2 klein 4B: default generator and editor.**
- Apache-2.0, with T2I and multi-reference editing in a single model.
- Distilled, so it needs few steps. ~13 GB at bf16 (VERIFIED). GGUF Q8/Q4 builds should run on 8 GB GPUs and on M1 16 GB. (UNVERIFIED, M–H.)
- Runs on ComfyUI, sd.cpp and mflux (VERIFIED support in sd.cpp and mflux).
- Text rendering is weak (VERIFIED card caveat). That does not matter much for game art.
- M1 16 GB ✅ · 8–12 GB NVIDIA ✅ (quantised) · CPU ⚠️ (sd.cpp GGUF: minutes per image, UNVERIFIED).

**Z-Image-Turbo: second default.**
- Apache-2.0, 6B, 8 steps. Good photoreal and illustration quality per broad community reporting. (INDEPENDENT/UNVERIFIED, M.)
- Supported in ComfyUI, sd.cpp and mflux.
- It is a good alternate "style family" for diversity. Edit variants were not yet released when the card was read, which is a gap.

**Qwen-Image-Edit-2511: high-end consistency editor.**
- Apache-2.0, ~20B, plus a Qwen2.5-VL text encoder. (UNVERIFIED encoder size, M.)
- Best open option for character and sheet consistency, multi-image composition and material swaps (VERIFIED feature list).
- Too heavy for M1 16 GB even at Q4: the DiT is ~11–12 GB plus the encoder. ⚠️ (UNVERIFIED, M.)
- Feasible on 12 GB NVIDIA with GGUF Q4 + offload; comfortable at 16–24 GB.
- **Version pinning matters.** Qwen-Image-2.1 changed to a research licence, so Apollo must pin repo + revision hash for every model.

**FLUX 3 Image Klein: opt-in "pro" model.**
- Best feature set: 10 references, bbox layout, and both distilled and undistilled checkpoints.
- The licence is acceptable only while revenue is under US$5M, and it is **not** blanket permission for commercial fine-tuning or distribution (VERIFIED card).
- Heavy: 25–31 GB peak on a B200 in official figures. Not a default for 8–16 GB machines unless community quantisations prove otherwise (gap).

**ERNIE-Image: Apache-2.0 alternative with strong in-image text** (signage, UI mock-ups). Around 24 GB is reported. ✅ on 24 GB NVIDIA; quantised on 12 GB ⚠️; M1 16 GB ⚠️ via mflux q8 (UNVERIFIED).

---

## 3. Processing tools

### 3.1 Background removal
| Tool | Code licence | Weights licence | Integration | Verdict |
|---|---|---|---|---|
| **BiRefNet** (ZhengPeng7) | MIT | Author: "released weights may be used commercially" under MIT | PyTorch; **ONNX for all v1 weights** (2024-08-19 release); variants lite-2K, HR (2048²), matting, HR-matting, dynamic (256–2304). SDPA update Sep 2025. BiRefNet-V2 is in a separate repo. | ✅ **Top pick.** VERIFIED https://github.com/ZhengPeng7/BiRefNet |
| **rembg** (danielgatis) | MIT | Per model; README warns bria-rmbg needs a paid BRIA agreement, and ben3 is under the DINOv3 License | Python lib + CLI + **HTTP server** (`rembg s`, `/api/remove`, `--no-ui`, cloud models off by default); onnxruntime CUDA/ROCm; CoreML not mentioned | ✅ as a **wrapper**, using `birefnet-general`, `birefnet-general-lite`, `isnet-anime` or `isnet-general-use`. ⚠️ **Default model is `bria-rmbg`, so Apollo must always pass an explicit model.** VERIFIED https://github.com/danielgatis/rembg |
| BRIA RMBG-2.0 | — | **CC BY-NC 4.0**; commercial use needs a BRIA agreement | — | ❌ **DQ** VERIFIED https://huggingface.co/briaai/RMBG-2.0 |
| SAM-family (via rembg `sam`) | Apache-2.0 (UNVERIFIED, H) | — | click/box prompts | Optional, for interactive matting |

Hardware: BiRefNet-lite runs on CPU through ONNX in seconds per 1024² image (UNVERIFIED, M). The README notes ONNX is 75–90% slower than PyTorch on GPU (VERIFIED). All targets are feasible. On Mac, onnxruntime CoreML EP or PyTorch MPS would need testing (gap).

For sprites, add **alpha clean-up**: threshold or erode the matte edge, use rembg's colour decontamination (`dc=true`, VERIFIED), then trim.

### 3.2 Upscaling
| Tool | Licence | Notes | Verdict |
|---|---|---|---|
| **Real-ESRGAN ncnn-vulkan** | BSD-3-Clause repo; weights carry no separate licence (UNVERIFIED that weights are BSD, M) | Portable binaries for Win/Linux/macOS, "Intel/AMD/Nvidia GPU", no CUDA/PyTorch. Models: x4plus, x4plus-anime, animevideov3. Last binary build is **2022-04-24**, so the project is stale but stable. Tiling can cause slight block inconsistencies. | ✅ **Default general upscaler** (any GPU, tiny). VERIFIED https://github.com/xinntao/Real-ESRGAN |
| **SeedVR2** (ByteDance Seed) | Apache-2.0 weights and ComfyUI node (INDEPENDENT + Comfy docs) | 3B/7B diffusion restoration/upscale for images and video. ComfyUI tutorial exists; also in mflux. Heavy. | ✅ **High-quality option** on ≥12 GB GPU / Mac via mflux (UNVERIFIED memory) |
| Community ESRGAN weights (e.g. 4x-UltraSharp) | Often CC BY-NC-SA or unclear | — | ❌ default-exclude unless the licence is checked per file (UNVERIFIED, M) |
| Upscayl (app) | AGPL-3.0 (UNVERIFIED, H) | GUI around ncnn models | Reference only |
| **Pixel art** | — | Nearest-neighbour integer scaling (sharp/Pillow) | ✅ Always. Never ML-upscale pixel art. |

### 3.3 Seamless / tileable textures
- **Approach A: circular padding.** Set conv layers (UNet and/or VAE) to `padding_mode='circular'`. This is the classic "tiling" trick in A1111 and ComfyUI tiling nodes. It works reliably for UNet models. DiT-based models (FLUX/Z-Image) only get partial wrap from VAE circular padding, because attention is not toroidal. (UNVERIFIED, M.)
- **Approach B: offset-and-inpaint seam fix (model-agnostic).** Roll the image by half its size, mask a cross-shaped seam band, inpaint with the same model or an edit model, then roll back. It works with any model that inpaints and is easy to express as a ComfyUI graph or with sharp+inpaint. **Recommended default.**
- **Approach C: classical synthesis.** Histogram-preserving blending or texture quilting on the result, implemented in-house.
- Always render a **3×3 tile preview** for QA.

### 3.4 PBR map derivation (albedo → height / normal / roughness / AO)
| Tool | Licence | Status | Verdict |
|---|---|---|---|
| **In-house heuristics** (luma→height, Sobel→normal, roughness from inverted, contrast-adjusted luma, AO from height cavity) | Ours | Deterministic, instant, any hardware | ✅ **Default baseline**. Low physical accuracy but predictable; matches what Materialize/AwesomeBump-style tools do. |
| **DeepBump** | **GPL-3.0** | ONNX models (`deepbump256.onnx`, `upscale256.onnx`) for albedo→normal, normal→height, curvature. CLI + Blender add-on. Small repo (22 commits); training code not released. | ✅ Optional, run as a **separate process/CLI**. Do not bundle it into proprietary code. GPL does not affect generated maps. VERIFIED https://github.com/HugoTini/DeepBump |
| Material Palette (CVPR'24) | MIT code; uses SD-1.5 (CreativeML Open RAIL-M) | Research code pinned to PyTorch 1.13 and diffusers 0.19; its SD-1.5 base was removed from HF | ⚠️ Not recommended (maintenance) VERIFIED https://github.com/astra-vision/MaterialPalette |
| Materialize (Bounding Box) | GPL-3.0 | Unity desktop app; repo has 2 commits; no CLI documented | ⚠️ Manual tool only VERIFIED https://github.com/BoundingBoxSoftware/Materialize |

Gap: no permissively licensed, maintained, cross-platform ML model for albedo→full PBR was found this session. Candidates to check next: StableMaterials, MatFusion, "Material Anything", and CHORD/Ubisoft-style SVBRDF models.

### 3.5 Pixel-art workflow
1. Generate at normal resolution with FLUX.2 klein 4B / Z-Image-Turbo. Pixel-art LoRAs are optional; check each LoRA's licence, since community LoRAs inherit the base model licence plus the author's terms.
2. **Deterministic pixelisation:** a PixelOE-style contrast-aware downscale with outline expansion (exists as a ComfyUI node in lf-nodes: https://comfy.icu/node/LF_PixelOE; PixelOE licence UNVERIFIED), or k-centroid downscale.
3. **Palette quantisation** to a project palette (e.g. a `.hex`/`.gpl` file) with Pillow `quantize(palette=…)` or our own k-means.
   - ⚠️ **libimagequant/pngquant are GPL-3** (or commercially licensed). Avoid linking them in proprietary code. (UNVERIFIED, H.)
4. Background removal (isnet-anime or BiRefNet), plus hard alpha thresholding: pixel art wants binary alpha.
5. Nearest-neighbour preview scaling.
6. Retro Diffusion's `pixel-art-fixer` repo and the SD-πXL paper exist as references (https://github.com/Retro-Diffusion/). Licences were not checked.

### 3.6 Sprite sheet / atlas packing
| Tool | Licence | Notes | Verdict |
|---|---|---|---|
| **free-tex-packer-core** | MIT | Node API (`packAsync`); MaxRects/Optimal packers; trim, rotation, extrude, padding, duplicate detection, POT; exporters for Pixi, Phaser 3, Godot atlas/tileset, Unity3D, Unreal, Spine, Cocos2d, Starling, JSON hash/array, plus custom Mustache templates. Last commit date not captured. | ✅ **Top pick**: native to the Next.js/Node stack. VERIFIED https://github.com/odrick/free-tex-packer-core |
| TexturePacker CLI | Proprietary, paid (UNVERIFIED, H) | Industry standard, many engine formats | Opt-in adapter if the user owns a licence |
| Own MaxRects in TS | Ours | ~300 LOC | Fallback |

### 3.7 General image utilities
- **sharp** (libvips; Apache-2.0 binding, libvips LGPL-2.1+): fast, prebuilt for Win/Linux/macOS x64+arm64. Best fit for the Next.js server. (UNVERIFIED licences, H.)
- **Pillow** (MIT-CMU/HPND): for Python workers. (UNVERIFIED, H.)
- **ImageMagick** (ImageMagick License, Apache-style): a capable CLI, but larger, with a history of CVEs. Use it only if needed. (UNVERIFIED, H.)
- **oxipng** (MIT): lossless PNG optimisation, single binary for all OSes. (UNVERIFIED, H.)

---

## 4. Commercial opt-in adapters (cloud; off by default)
| Service | Output terms (brief) | Cost | Evidence |
|---|---|---|---|
| OpenAI GPT Image 2.x | OpenAI terms assign outputs to the user (UNVERIFIED for 2026 wording, M) | Token-billed: listed at $8 in / $30 out per M tokens; roughly **$0.03–0.21 per 1024² image** by quality; Batch API is 50% off. gpt-image-1 retired 2026-10-23; 1.5 and 1-mini shut down 2026-12-01. | INDEPENDENT (developersdigest, wireflow) + OpenAI pricing page via search. Per-image numbers not confirmed on the primary page. |
| Google Gemini / Imagen image APIs | Outputs carry SynthID watermark (UNVERIFIED, M) | Per-image pricing | UNVERIFIED. Not checked this session. |
| Scenario (game-focused, custom style training) | Commercial use on paid plans (UNVERIFIED, M) | Subscription/credits | UNVERIFIED |
| Leonardo.ai | Commercial use on paid plans; free-tier outputs public (UNVERIFIED, M) | Subscription/credits | UNVERIFIED |
| BFL API (FLUX 3) | Alternative for larger studios that exceed Kommunity limits | Per image | OFFICIAL CLAIM https://bfl.ai/models/flux-3-image-klein |

Policy: cloud adapters need an explicit per-project opt-in and a warning that prompts and reference images leave the machine. Show the terms link in the UI.

---

## 5. Hardware feasibility matrix (default stack)

| Component | M1 Pro 16 GB | Win + NVIDIA 8 GB | Win + NVIDIA 12 GB | Win AMD / Intel GPU | Linux AMD (ROCm) | CPU-only |
|---|---|---|---|---|---|---|
| FLUX.2 klein 4B | ✅ mflux q8 / sd.cpp Metal GGUF / ComfyUI MPS | ✅ GGUF Q4–Q8 | ✅ | ✅ sd.cpp Vulkan; ComfyUI ROCm-Windows on supported Radeon | ✅ ComfyUI ROCm | ⚠️ sd.cpp, slow |
| Z-Image-Turbo 6B | ✅ (q8) | ⚠️ Q4 | ✅ | ✅ sd.cpp Vulkan | ✅ | ⚠️ slow |
| Qwen-Image-Edit-2511 20B | ❌/⚠️ (Q3–Q4 + offload, likely swapping) | ❌ | ⚠️ Q4 + offload | ⚠️ | ⚠️ (16 GB+ cards) | ❌ |
| FLUX 3 Image Klein 5.6B | ⚠️ unknown quant footprint | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ❌ |
| BiRefNet (lite / general) | ✅ | ✅ | ✅ | ✅ ONNX CPU/DirectML-EP (UNVERIFIED) | ✅ | ✅ |
| Real-ESRGAN ncnn | ✅ (MoltenVK) | ✅ | ✅ | ✅ | ✅ | ⚠️ (ncnn CPU fallback, UNVERIFIED) |
| SeedVR2 3B | ⚠️ mflux | ⚠️ | ✅ | ⚠️ | ✅ | ❌ |
| sharp / oxipng / free-tex-packer / heuristics PBR | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

All memory and speed entries in this table are **UNVERIFIED (M)**: no benchmarks were run. A first spike should measure seconds per 1024² image and peak memory on the M1 Pro.

---

## 6. Disqualifiers applied

| Candidate | Reason | Evidence |
|---|---|---|
| FLUX.2 dev | FLUX Non-Commercial licence | VERIFIED HF card |
| FLUX.2 klein 9B | FLUX Non-Commercial licence | VERIFIED HF card (4B page) |
| Qwen-Image-2.1 | Qwen Research License, "research or evaluation purposes only" | VERIFIED LICENSE file |
| Qwen-Image-2.0 | No open weights (API only) | INDEPENDENT |
| MiniMax-H3-Image / P-H3-Image | Licence excludes the EU | INDEPENDENT (multiple); licence text not read |
| BRIA RMBG-2.0 and rembg `bria-rmbg` | CC BY-NC 4.0 | VERIFIED |
| Fooocus | Frozen (bug-fix LTS), no new architectures | VERIFIED |
| DirectML path in ComfyUI | Removed in v0.46.0 | VERIFIED |
| Community upscaler weights with NC terms (e.g. 4x-UltraSharp) | Non-commercial (per-file check needed) | UNVERIFIED, M |
| Material Palette as a default | Unmaintained stack; base model removed (not licence-DQ) | VERIFIED |

Revenue-capped models (FLUX 3 Image Klein <$5M, SD 3.5 <$1M, Ideogram 4.6 dev <$1M, Krea 2 <$1M) are **not disqualified**, but they are **not defaults**. Apollo should keep a per-model licence record and require the user to confirm eligibility.

---

## 7. Scores (1–5; weights: quality 25, licence 15, hardware 15, integration 15, game-readiness 10, maturity 10, privacy 5, extensibility 5)

### 7.1 Backends
| Candidate | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Weighted** |
|---|---|---|---|---|---|---|---|---|---|
| **ComfyUI** | 5 | 4 | 4 | 5 | 4 | 5 | 4 | 5 | **4.55** |
| stable-diffusion.cpp | 4 | 5 | 5 | 4 | 3 | 3 | 5 | 3 | **4.10** |
| diffusers (custom workers) | 4 | 5 | 4 | 3 | 3 | 5 | 5 | 4 | **4.05** |
| InvokeAI | 4 | 5 | 4 | 3 | 4 | 4 | 5 | 3 | **4.00** |
| mflux (macOS only) | 4 | 5 | 2 | 3 | 3 | 4 | 5 | 3 | **3.60** |
| Draw Things | 4 | 2 | 2 | 1 | 3 | 4 | 5 | 1 | 2.75 |
| Fooocus | — | — | — | — | — | — | — | — | **DQ** |

### 7.2 Concept art (generation)
| Candidate | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Weighted** |
|---|---|---|---|---|---|---|---|---|---|
| **FLUX.2 klein 4B** | 4 | 5 | 4 | 5 | 4 | 4 | 5 | 5 | **4.40** |
| Z-Image-Turbo | 4 | 5 | 4 | 5 | 3 | 4 | 5 | 4 | **4.25** |
| FLUX.1-schnell | 3 | 5 | 3 | 5 | 3 | 5 | 5 | 4 | 3.95 |
| ERNIE-Image | 4 | 5 | 3 | 4 | 3 | 3 | 5 | 3 | 3.80 |
| FLUX 3 Image Klein (opt-in) | 5 | 3 | 2 | 4 | 5 | 3 | 5 | 3 | 3.80 |
| Ideogram 4.6 dev (opt-in) | 5 | 2 | 2 | 3 | 4 | 3 | 5 | 3 | 3.40 |
| HiDream-I1 | 4 | 4 | 1 | 4 | 3 | 3 | 5 | 3 | 3.35 |
| SD 3.5 / Krea 2 | 4 | 2 | 3 | 4 | 3 | 4 | 5 | 4 | ~3.45 |
| FLUX.2 dev / klein 9B / Qwen-Image-2.1 / H3 | — | ❌ | | | | | | | **DQ** |

### 7.3 Sprites / pixel art (pipeline; generation + edit + post)
| Candidate | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Weighted** |
|---|---|---|---|---|---|---|---|---|---|
| **FLUX.2 klein 4B + PixelOE-style pixelise + palette quantise + BiRefNet + free-tex-packer** | 4 | 5 | 4 | 4 | 5 | 3 | 5 | 5 | **4.25** |
| Qwen-Image-Edit-2511 for pose/variant sheets (high-end) | 5 | 5 | 2 | 4 | 5 | 4 | 5 | 4 | **4.25** |
| Z-Image-Turbo + same post chain | 4 | 5 | 4 | 4 | 4 | 3 | 5 | 4 | 4.10 |
| Native pixel models (Pixelot, LiliPixel) | 3 | ? | 5 | 2 | 4 | 2 | 5 | 2 | ~3.2 (licences unchecked) |

### 7.4 Textures / materials
| Candidate | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Weighted** |
|---|---|---|---|---|---|---|---|---|---|
| **Gen model + offset/inpaint seam fix + in-house PBR heuristics** | 3 | 5 | 5 | 5 | 4 | 4 | 5 | 4 | **4.25** |
| In-house heuristics alone (from supplied albedo) | 2 | 5 | 5 | 5 | 3 | 5 | 5 | 4 | 4.00 |
| DeepBump (external CLI) | 3 | 3 | 5 | 4 | 4 | 2 | 5 | 2 | 3.50 |
| Material Palette | 3 | 4 | 2 | 2 | 3 | 2 | 5 | 3 | 2.85 |
| Materialize | 3 | 3 | 2 | 1 | 4 | 1 | 5 | 1 | 2.40 |

### 7.5 Background removal
| Candidate | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Weighted** |
|---|---|---|---|---|---|---|---|---|---|
| **BiRefNet** (via rembg/ONNX or ComfyUI) | 4 | 5 | 5 | 5 | 4 | 4 | 5 | 4 | **4.50** |
| rembg isnet-anime / isnet-general | 3 | 4 | 5 | 5 | 4 | 4 | 5 | 3 | 4.05 |
| RMBG-2.0 | — | ❌ | | | | | | | **DQ** |

### 7.6 Upscaling
| Candidate | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Weighted** |
|---|---|---|---|---|---|---|---|---|---|
| **SeedVR2** (big GPUs / Mac via mflux) | 5 | 5 | 2 | 4 | 3 | 4 | 5 | 3 | **4.00** |
| **Real-ESRGAN ncnn-vulkan** (default on any hardware) | 3 | 4 | 5 | 4 | 4 | 3 | 5 | 2 | 3.75 |
| Nearest-neighbour (pixel art) | 5* | 5 | 5 | 5 | 5 | 5 | 5 | 1 | 4.8* (*pixel art only) |

Recommended role split: Real-ESRGAN ncnn is the **default**, because it runs everywhere. SeedVR2 is the **quality tier** when the hardware probe allows it.

---

## 8. Architecture implications for Apollo
1. **Backend adapter interface** (`generate`, `edit`, `inpaint`, `upscale`, `removeBg`), with these implementations:
   - `comfyui` over HTTP/WS
   - `sdcpp` (`sd-server`, OpenAI/A1111/native APIs)
   - `mflux` (CLI subprocess, macOS)
   - `onnx-worker` (BiRefNet, DeepBump)
   - `cloud-*` (opt-in)
2. **Hardware probe at startup** that detects CUDA/VRAM, ROCm, Metal/unified memory, Vulkan and CPU. It recommends a backend and quantisation, and hides models that cannot fit.
3. **Model registry with licence metadata:** HF repo + revision hash, file SHA-256, licence id, commercial flag, revenue cap, EU-excluded flag and text-encoder licences. Apollo refuses to run DQ models in "commercial" projects. This also protects against silent licence changes such as Qwen 2.1.
4. **ComfyUI hardening:** see §1.1. Localhost only, `--offline`, no Manager, pinned node allow-list, safetensors/GGUF only.
5. **Deterministic post-processing** (pixelise, palette, seam fix, PBR heuristics, packing) belongs in Node/TS (sharp, free-tex-packer-core) so it works identically on every OS without a GPU.

---

## 9. Open gaps
1. **No benchmarks were run.** Seconds per image and peak memory on the M1 Pro 16 GB, 8–12 GB NVIDIA and CPU for FLUX.2 klein 4B, Z-Image-Turbo and Qwen-Image-Edit-2511 (GGUF quants) are all UNVERIFIED.
2. **FLUX Kommunity License full text** was not read. Still to confirm: how "revenue" is measured, the fine-tuning and LoRA terms, any EU clause, output ownership and attribution.
3. **MiniMax H3 licence text** was not read. The EU exclusion rests on INDEPENDENT sources only.
4. **Qwen-Image-2512 licence** was not confirmed on its card; it is assumed Apache-2.0 like 2509/2511.
5. **Z-Image-Edit / Omni-Base** release status as of December 2026 is unknown (the card said "not yet released").
6. **Real-ESRGAN weights licence:** BSD-3 is assumed from the repo, with no explicit weights statement.
7. **PixelOE and Retro-Diffusion pixel-art-fixer licences** were not checked. Native pixel models (Pixelot, LiliPixel) were not checked either.
8. **Permissive ML albedo→PBR model:** none found. StableMaterials, MatFusion and Material Anything still need checking.
9. **ComfyUI ROCm-on-Windows:** the supported GPU list and the Intel XPU/CPU-only install details were not read (docs/installation.md).
10. **sd.cpp** exact release tag, and per-model feature parity (inpaint, ref-edit for FLUX.2 klein and Qwen-Edit), were not verified.
11. **ONNX Runtime on macOS** (CoreML EP) performance for BiRefNet is untested.
12. **Commercial API terms** (Google, Scenario, Leonardo) were not checked this session. OpenAI per-image prices come from secondary sources.
13. **Lumina-Image 2.0, HiDream-E1 and other edit models** (e.g. JoyAI-Image-Edit-Plus, Bria Fibo 2.0) were not evaluated.
14. **Seamless tiling with DiT models** (circular padding effectiveness) is unverified and needs a spike.
