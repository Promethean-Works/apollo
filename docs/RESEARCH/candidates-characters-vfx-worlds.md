# Candidates: characters, rigging, animation, VFX/shaders, worlds, engine export, agent tooling

Research date: 2026-12-18. Scope: Apollo, a local-first game-asset studio that must run on **Windows, Linux and macOS**, on **NVIDIA CUDA, AMD ROCm, Apple Silicon (MPS/MLX) and CPU-only** hardware. The reference dev machine is a MacBook Pro M1 Pro with 16 GB. The user is in Portugal (EU), and outputs ship in a **commercial game**. Target engines are Godot 4.x (4.7.2 installed; the docs site now serves 4.8 as "stable") and Unreal Engine 5.x.

Nothing was installed, downloaded or run for this report. Every claim comes from web sources read on the date above.

## Evidence labels

- **VERIFIED**: read on a primary source (repo, model card, vendor docs, licence text) at the URL given.
- **OFFICIAL CLAIM**: the vendor says so, but it was not independently tested.
- **INDEPENDENT**: third-party reporting (press, forums, aggregators).
- **UNVERIFIED**: inference or memory, with a confidence level (low, med or high).

## Disqualifiers applied

| # | Rule |
|---|---|
| D1 | The licence excludes the EU (or Portugal) from its territory. |
| D2 | Non-commercial or research-only terms on code, weights, training data, or outputs that would ship. |
| D3 | The terms forbid the intended automated or ML use and no alternative path exists. |
| D4 | Cannot run locally on any of the three OSes and has no opt-in cloud path. (Applied softly: Windows-only GUI tools are kept as "optional manual tool" and never become a pipeline dependency.) |

### Disqualified candidates

| Candidate | Rule | Evidence |
|---|---|---|
| **Tencent HY-Motion 1.0** (text-to-motion) | D1 | The licence is "tencent-hunyuan-community" (VERIFIED, https://huggingface.co/tencent/HY-Motion-1.0). Its territory clause "does not apply in the European Union, the United Kingdom, and South Korea" (quoted in https://github.com/Tencent-Hunyuan/HY-Motion-1.0/issues/49). A maintainer referred licensing questions to hunyuan3d@tencent.com on 2026-05-25 and closed the issue; a later commenter reported no reply after three weeks. It also needs 24–26 GB of VRAM. **Disqualified for an EU user.** |
| **MoMask, MotionGPT/MotionGPT3, T2M-GPT and any model trained on HumanML3D, AMASS or KIT-ML** | D2 | The code is MIT, but the AMASS licence allows only "non-commercial scientific research, non-commercial education, or non-commercial artistic projects" and explicitly prohibits using the dataset "to train methods/algorithms/neural networks/etc. for commercial use" (VERIFIED, https://amass.is.tue.mpg.de/license.html). HumanML3D is derived from AMASS and HumanAct12 (INDEPENDENT, Motion-X paper https://arxiv.org/pdf/2307.00818). SMPL/SMPL-X body models carry their own academic licences (UNVERIFIED, high). The released weights are therefore tainted for commercial output. |
| **Kimodo-SMPLX-RP-v1** checkpoint | D2 | Released under the "NVIDIA Internal Scientific Research and Development Model License" (INDEPENDENT via search of https://huggingface.co/nvidia/Kimodo-SMPLX-RP-v1). Use the SOMA checkpoints instead (below). |
| **Gaea Community Edition** | D2 | "Free for non-commercial use" (INDEPENDENT/OFFICIAL FAQ, https://quadspinner.com/Support/FAQ/Licensing). Paid Gaea tiers are not disqualified, but they are **Windows-only**, so they apply only as an optional manual tool. |
| **Mixamo as an automated pipeline stage** | D3 | Mixamo has no public API. The 2021 Additional Terms bar using Mixamo "to create, train, test, or otherwise improve any machine learning algorithms or AI systems" and forbid redistributing raw character or animation files (INDEPENDENT/OFFICIAL PDF, https://wwwimages2.adobe.com/content/dam/cc/en/legal/servicetou/Mixamo-Addl-Terms-en_US-20210623.pdf). Manual use, with assets embedded in a commercial game, is reported as allowed (INDEPENDENT, Adobe community FAQ). Apollo may import files the user downloads by hand, but it must not scrape or automate Mixamo. |
| **Tripo or Meshy free tiers for shipped assets** | D2 (soft) | Tripo free-plan output "does not support commercial use" (OFFICIAL CLAIM, tripo3d.ai blog). Meshy's free plan is CC BY 4.0 (attribution required), and its API requires the Pro plan (OFFICIAL, https://docs.meshy.ai/en/webapp/pricing, https://docs.meshy.ai/en/api/pricing). Paid tiers are allowed **opt-in only**. |

Use with care (not disqualified): **ModelsResource-trained models** (RigNet, and SkinTokens in part). ModelsResource is a community archive of ripped commercial game models, so the provenance of the training data is legally murky. The code and weights licences are permissive or GPL, and outputs are generally not considered derivative works of training data, but flag this to the user (UNVERIFIED legal view, med).

---

## 1. Auto-rigging and skinning

### 1.1 VAST-AI UniRig (SIGGRAPH '25)
- **URLs:** https://github.com/VAST-AI-Research/UniRig, weights at https://huggingface.co/VAST-AI/UniRig
- **Licence:** MIT for the code (VERIFIED) and MIT for the weights per HF metadata (VERIFIED). Trained on Articulation-XL2.0, which is Objaverse-derived with mixed per-asset licences (UNVERIFIED, med). No output terms are stated.
- **Last activity:** 36 commits and no releases. A date could not be read from the page. The README now points to **SkinTokens as its successor**, which signals reduced maintenance (VERIFIED).
- **Capabilities:** input .obj, .fbx, .glb or .vrm; skeleton prediction, then skinning; output FBX for the skeleton and skin, merged into a rigged .glb (VERIFIED). Only the Articulation-XL2.0 checkpoint is released; the Rig-XL/VRoid checkpoint is "planned" (VERIFIED).
- **Hardware:** "CUDA-enabled GPU with at least 8GB VRAM." Dependencies are spconv, torch_scatter/torch_cluster and flash_attn, all CUDA builds (VERIFIED). Mac/MPS, ROCm and CPU are not mentioned. spconv and flash_attn have no MPS backend (UNVERIFIED, high).
- **Install:** conda, Python 3.11, CUDA-matched wheels. Medium to high complexity.
- **Feasibility:** M1 16 GB: **no**, unless the sparse-conv dependencies are ported. Windows + NVIDIA: likely (Linux is the primary target). CPU-only: no.
- **Role:** fallback local auto-rigger on NVIDIA boxes, or remote worker. Superseded by SkinTokens on quality.

### 1.2 VAST-AI SkinTokens (arXiv 2602.04805, Feb 2026)
- **URLs:** https://github.com/VAST-AI-Research/SkinTokens, paper https://arxiv.org/abs/2602.04805
- **Licence:** MIT for the code (VERIFIED). The weights licence is **not stated** (gap). Training data is ArticulationXL 2.0, VRoid Hub and ModelsResource (VERIFIED), so there is a provenance caveat.
- **Last activity:** 4 commits, © 2026, no releases. Very young, so maintenance risk is high.
- **Capabilities:** a single autoregressive model for skeleton plus skin weights. It can also generate skin weights only for an existing skeleton (`--use_skeleton`). Output is a rigged .glb (VERIFIED). The paper claims a 98–133% improvement in skinning accuracy over prior SOTA (OFFICIAL CLAIM).
- **Hardware:** "NVIDIA GPU with at least 14 GB", CUDA ≥ 12.1, PyTorch 2.7, flash-attn (VERIFIED).
- **Integration:** a CLI with uv install. Community ComfyUI wrappers exist, including a "NoBlender" pure-Python fork (INDEPENDENT).
- **Feasibility:** M1: **no**. Windows + NVIDIA: needs ≥ 16 GB cards (4080/4090/5080+). flash-attn on Windows is painful (UNVERIFIED, high). CPU: no.
- **Role:** best-quality **local GPU or remote-worker** auto-rig. Pair it with the Blender fallback.

### 1.3 RigNet (2020)
- https://github.com/zhan-xu/RigNet. GPL-3.0 (VERIFIED). Last dated note is 2023-05; pinned to PyTorch 1.12, open3d 0.9 and g++ < 10 (VERIFIED). Trained on ModelsResource.
- **Role: none.** Legacy, with poor reproducibility. GPL-3 would also force Apollo to keep it in a separate process.

### 1.4 Blender Rigify plus automatic weights (baseline)
- Rigify is bundled with Blender (GPL; outputs belong to the user). Blender 5.3 has been stable since 2026-11-10, and 5.2 is LTS until July 2028 (INDEPENDENT, https://projects.blender.org/blender/blender-developer-docs/raw/branch/main/docs/release_notes/index.md, Phoronix).
- **How it works:** fit a metarig, which is semi-manual or can be scripted from landmark heuristics, then generate the rig and parent with automatic (heat) weights. Fully headless via `blender -b --python script.py` (UNVERIFIED, high; standard bpy usage).
- **Game-readiness:** Rigify rigs carry control/MCH bones. Exporting to engines needs deform-only export, or a "game rig" add-on (e.g. "Rigify to Unreal", CC) (UNVERIFIED, med).
- **Hardware:** any OS and any hardware, CPU only. Feasible everywhere.
- **Role:** universal **baseline / human-in-the-loop** rigger and the post-processing step for ML rigs (weight cleanup, bone renaming to UE Mannequin or Godot SkeletonProfileHumanoid names).

### 1.5 Reallusion AccuRIG 2
- Free; exports FBX, USD and iAvatar. A **free ActorCore account is required to export** (INDEPENDENT, https://www.cgchannel.com/2025/07/rig-and-animate-3d-characters-for-free-with-accurig-2-0/). Reallusion staff said it may be used commercially (INDEPENDENT, older forum post). ActorCore motions may only be used inside AccuRIG unless licensed (INDEPENDENT). Reallusion's Content EULA, updated 2026-11-01, restricts exporting *iContent* (VERIFIED existence, https://www.reallusion.com/Content/EULA/EULA.htm; its applicability to AccuRIG output is unclear).
- Windows GUI only, with no CLI or API (UNVERIFIED, high).
- **Role:** optional manual tool for Windows users. Not a pipeline dependency.

### 1.6 Mixamo
- Manual only (see D3). Its auto-rigger is good for humanoids. Cloud with an Adobe ID, no API.
- **Role:** "bring your own download" importer with a licence note shown in the UI.

### 1.7 Tripo and Meshy rigging APIs (opt-in cloud)
- **Meshy:** auto-rig costs 5 credits, a rigging check 1 credit, and animation 3 credits per action (max 10 per request). The API needs Pro+. Paid plans carry a "private license with full commercial use" (VERIFIED, https://docs.meshy.ai/en/api/pricing, https://docs.meshy.ai/en/webapp/pricing).
- **Tripo:** a `tripo-3d-rigging` task API exists (INDEPENDENT, Tencent Cloud TokenHub docs https://www.tencentcloud.com/document/product/1300/85826). Commercial rights by tier conflict across Tripo's own pages (OFFICIAL CLAIMs conflict). Check https://tripo3d.ai/terms.
- Data leaves the machine, and humanoid/quadruped templates only (UNVERIFIED, med).
- **Role:** **opt-in cloud** fallback for users without a ≥ 14 GB NVIDIA GPU. The record must keep the plan and account per asset.

### Rigging scores (1–5, weighted)

Weights: Quality 25, Licence 15, Hardware/cost 15, Integration 15, Game-readiness 10, Maturity 10, Privacy 5, Extensibility 5.

| Candidate | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Total** |
|---|---|---|---|---|---|---|---|---|---|
| Blender Rigify + auto weights (human-in-loop) | 3 | 5 | 5 | 4 | 3 | 5 | 5 | 5 | **4.15** |
| SkinTokens (local NVIDIA ≥ 14 GB / remote worker) | 5 | 3 | 2 | 4 | 3 | 2 | 5 | 4 | **3.55** |
| UniRig | 4 | 4 | 2 | 4 | 3 | 3 | 5 | 4 | **3.55** |
| Meshy/Tripo rig API (opt-in, paid) | 3.5 | 3 | 5 | 4 | 3 | 3 | 1 | 2 | **3.43** |
| Mixamo (manual import only) | 3.5 | 2 | 5 | 1 | 4 | 4 | 1 | 1 | **2.98** |
| AccuRIG (manual, Windows) | 4 | 3 | 2 | 1 | 4 | 4 | 3 | 1 | **2.90** |
| RigNet | 2 | 3 | 2 | 2 | 2 | 1 | 5 | 3 | **2.25** |

**Recommendation:** use the Blender bpy pipeline as the always-available default. Expose SkinTokens as an optional "GPU worker" backend (NVIDIA ≥ 14 GB, Linux or WSL2 preferred) and Meshy as an opt-in cloud backend. UniRig is a lower-VRAM (8 GB) alternative to SkinTokens.

---

## 2. Motion generation, libraries and retargeting

### 2.1 NVIDIA Kimodo
- **URLs:** docs at https://research.nvidia.com/labs/sil/projects/kimodo/docs/, paper at https://arxiv.org/abs/2603.15546. Checkpoints: https://huggingface.co/nvidia/Kimodo-SOMA-RP-v1, https://huggingface.co/nvidia/Kimodo-SOMA-SEED-v1.1, https://huggingface.co/nvidia/Kimodo-G1-RP-v1 (robot) and Kimodo-SMPLX-RP-v1 (disqualified).
- **Licence:** code is Apache-2.0 and checkpoints are licensed separately (VERIFIED, project_info). **SOMA-RP-v1** (released 2026-03-16, 282M parameters, trained on the proprietary Bones Rigplay dataset of about 700 h) and **SOMA-SEED-v1.1** (released 2026-04-10, trained on the public Bones-SEED dataset of 288 h) are both under the **NVIDIA Open Model License**, and both cards say "ready for commercial use" (VERIFIED).
- **Key OML terms** (INDEPENDENT summary of https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-license; read the full text before shipping):
  - perpetual, worldwide, royalty-free;
  - NVIDIA claims no ownership of outputs;
  - the licence **terminates if guardrails are bypassed**;
  - redistribution requires a Notice reading "Licensed by NVIDIA Corporation under the NVIDIA Open Model License";
  - the user indemnifies NVIDIA.
  - No territory exclusion was found. NVIDIA also published a newer "Open Model Agreement" dated 2026-04-02, so check which version the card links to.
- **Hidden dependency:** the text encoder is **meta-llama/Meta-Llama-3-8B-Instruct** (gated; needs HF approval and a token) (VERIFIED, installation page). The Llama 3 Community Licence permits commercial use below 700M MAU and has no EU exclusion for the text-only Llama 3 models (UNVERIFIED, high). It requires "Built with Meta Llama 3" attribution if redistributed, plus its AUP. At fp16 the encoder alone takes about 16 GB (UNVERIFIED, high), which dominates memory.
- **Outputs:** Kimodo NPZ and **BVH (SOMA models only, centimetres)**. The SOMA skeleton has 77 joints for export and 30 internally. There is also MuJoCo CSV for G1 and AMASS-NPZ for SMPL-X (VERIFIED, output_formats). There is no FBX or glTF, so the path is BVH → Blender → retarget → glTF.
- **Hardware/OS:** cards list Linux and Windows, tested on RTX 3090/4090/5090, A100, L40S, L4 and similar (VERIFIED). The docs say "developed and primarily tested on Linux" (VERIFIED). Mac/MPS and ROCm are not mentioned. On M1 16 GB, the 8B encoder plus the diffusion model will not fit in fp16. A 4-bit quantised encoder or precomputed text embeddings might work (UNVERIFIED, low).
- **Feasibility:** M1: **no** as shipped. Windows + NVIDIA (≥ 16–24 GB): yes. CPU: impractically slow (UNVERIFIED, med).
- **Role:** **best licence-clean text-to-motion** today. Offer it as an optional GPU or remote worker; the user must accept the Llama gate.

### 2.2 Other ML motion
- **HY-Motion:** disqualified (D1).
- **MoMask, MotionGPT, T2M-GPT and other HumanML3D models:** disqualified (D2).
- **Meshy animation API:** opt-in, preset action library (VERIFIED pricing).

### 2.3 Reusable animation libraries
| Library | Licence | Notes |
|---|---|---|
| **Quaternius Universal Animation Library 1** (120+ clips) and **UAL 2** (130+ clips) | **CC0 1.0** (VERIFIED, https://quaternius.itch.io/universal-animation-library, https://quaternius.com/packs/universalanimationlibrary2.html) | Universal humanoid rig with Godot, Unreal and Unity exports. Unreal files are GLB and need UE 5+. The free "Standard" tier is a subset; Pro and Source tiers are paid. Expect retarget work for the UE Mannequin (INDEPENDENT, Digital Production 2026-02-10). |
| Quaternius Universal Base Characters | CC0 (INDEPENDENT) | Matching base meshes. |
| Kenney animated character packs | CC0 (UNVERIFIED, high; standard Kenney licence) | Low-poly. |
| Mixamo | Adobe terms (manual only) | See D3. |
| Bones-SEED (NVIDIA, 288 h BVH) | Dataset licence **not verified** (gap) | Usable as a clip library if its licence allows commercial use; Kimodo docs have a loader page. |

### 2.4 Retargeting
- **Godot 4:** retargeting is built into the importer. Set a BoneMap with **SkeletonProfileHumanoid** on Skeleton3D in import settings; it auto-maps and has Fix Silhouette, Normalize Position Tracks and Overwrite Axis options. The humanoid profile expects a T-pose facing +Z, Y-up (VERIFIED, https://docs.godotengine.org/en/4.7/tutorials/assets_pipeline/retargeting_3d_skeletons.html). Import settings live in `.import` files and an `EditorScenePostImport` script, both of which Apollo can write (UNVERIFIED, high). Cost: free, all OSes.
- **UE IK Retargeter:** scriptable in Python through `unreal.IKRetargetBatchOperation`. Older versions use `duplicate_and_retarget`; newer docs use `run_batch_retarget` / `run_batch_retarget_with_results` with an inputs struct. A forum post reports that the API changed around 5.8 (VERIFIED existence, https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/IKRetargetBatchOperation). Retargeter assets can also be created in Python (VERIFIED, "Using Python to create and edit IK Retargeter assets").
- **Blender:** the Rokoko Studio Live plugin's retargeting "is not a paid feature" (INDEPENDENT/OFFICIAL support article, https://support.rokoko.com/hc/en-us/articles/4410463481489). Live streaming is paid. Whether a Rokoko login is required is UNVERIFIED (med), as is the plugin licence (gap). A pure bpy alternative is copy-rotation constraints plus bake, which is free and scriptable.

### Motion scores

| Candidate (role) | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Total** |
|---|---|---|---|---|---|---|---|---|---|
| Quaternius UAL1/2 + Kenney (CC0 library) | 3.5 | 5 | 5 | 4 | 5 | 4 | 5 | 3 | **4.28** |
| Kimodo SOMA-RP / SOMA-SEED (text-to-motion) | 4 | 4 | 2 | 4 | 3 | 3 | 5 | 4 | **3.55** |
| Meshy animate API (opt-in) | 3 | 3 | 5 | 4 | 3 | 3 | 1 | 2 | **3.30** |

| Retargeting | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Total** |
|---|---|---|---|---|---|---|---|---|---|
| Godot BoneMap / SkeletonProfileHumanoid | 3.5 | 5 | 5 | 4 | 5 | 4 | 5 | 4 | **4.33** |
| UE IK Retargeter (Python batch) | 4.5 | 4 | 3 | 4 | 5 | 4 | 5 | 4 | **4.13** |
| Blender bpy constraints / Rokoko plugin | 3.5 | 4 | 5 | 3 | 3 | 3 | 3 | 4 | **3.63** |

UE licence note: UE is free, with a 5% royalty above $1M gross per product (UNVERIFIED, high; current Epic EULA). That is not disqualifying.

---

## 3. Facial, blend shapes, hair and cloth (brief)

- **Blend shapes:** both engines take glTF morph targets. The ARKit 52-shape naming convention is the de facto interchange standard (UNVERIFIED, high). Godot imports glTF blend shapes natively; UE imports morph targets through FBX/Interchange.
- **Audio-to-face:** NVIDIA Audio2Face was open-sourced in 2025 with permissive code and NVIDIA-licensed weights (UNVERIFIED, med; licence not checked, gap). It is a candidate for a lipsync worker.
- **MetaHuman:** Epic relaxed MetaHuman licensing in 2025 to allow use outside UE (UNVERIFIED, med; check the MetaHuman EULA). Its output is UE-centric and heavy.
- **Hair:** Godot has no strand-hair system, so use hair cards (Blender particle hair → cards bake). UE has Groom (Alembic) (UNVERIFIED, high).
- **Cloth:** Godot has SoftBody3D for runtime; offline Blender cloth can be baked to bones or shape keys. UE has Chaos Cloth (UNVERIFIED, high).
- **Recommendation:** out of MVP scope beyond morph-target passthrough and validation (count, names, glTF-Validator).

---

## 4. VFX and shaders

### 4.1 Godot GPUParticles3D and the shading language
- Godot shaders (`.gdshader`) use Godot's own GLSL-like language, which is **not GLSL**. Godot transpiles it internally to GLSL→SPIR-V for Vulkan/Metal or to GLSL ES for Compatibility (UNVERIFIED, high).
- **Headless validation:**
  - `--check-only` works only with `--script` and parses GDScript only (VERIFIED, https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html). It gives false failures on scripts that reference autoloads or not-yet-imported `class_name`s (INDEPENDENT, measured on 4.7.2, https://forum.godotengine.org/t/things-that-exit-0-in-godot-4-headless-even-though-they-failed-measured-reproducible/145990).
  - `--headless` uses the dummy display and rendering drivers. Shader compilation with the dummy renderer probably **does not happen**, so headless runs cannot be trusted to surface shader errors (UNVERIFIED, med; needs a spike).
  - **Exit codes lie:** `--import` with syntax errors and `--editor --quit` with broken plugins both exit 0 on 4.7.2 (INDEPENDENT, same thread). Gate on the log: grep for `SCRIPT ERROR`, `SHADER ERROR` and `ERROR:`.
- **Validation options for Apollo, in recommended order:**
  1. Run Godot **non-headless with a real rendering driver** (`--rendering-driver vulkan|metal|d3d12`, or `--rendering-method gl_compatibility`) and a hidden or minimised window. A `SceneTree` script assigns each shader to a ShaderMaterial on a mesh in view, renders 2–3 frames, then quits; parse stderr. On Linux CI without a GPU, Mesa lavapipe/llvmpipe gives a CPU Vulkan/GL path (UNVERIFIED, med).
  2. A **Godot shader-language static linter**: the community Godot shader LSP/tree-sitter grammars give syntax checks only (UNVERIFIED, low; gap).
  3. **glslang / naga** cannot read `.gdshader`. They are useful only for raw GLSL/WGSL/SPIR-V that Apollo emits for other targets. naga-cli (MIT/Apache) validates WGSL, SPIR-V and GLSL 440+ (Vulkan semantics) via `naga file.wgsl` or `--bulk-validate`. The latest naga crate is 30.0.x and naga-cli is 29.0.3 (VERIFIED, https://docs.rs/crate/naga/latest, https://docs.rs/crate/naga-cli/latest). glslang (Khronos, BSD/Apache-style licence) has `glslangValidator`, which runs on all OSes (UNVERIFIED, high).
- **Role:** the agent writes `.gdshader` and particle `.tres` files; Apollo validates with option 1. All OSes, all GPUs.

### 4.2 Unreal Niagara automation
- Niagara's Python API is thin. Creating or editing systems from Python is limited, so templates plus parameter overrides are the realistic path (UNVERIFIED, med).
- **Epic's official Unreal MCP** (experimental, UE 5.8+; the docs page is now under the 5.9 docs) lists toolsets for **Niagara**, materials, PCG, Blueprints, Sequencer and automation tests (VERIFIED, https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-mcp-in-unreal-editor). This is the most promising automation surface.
- Headless: `UnrealEditor-Cmd <proj> -run=pythonscript -script=...` (UNVERIFIED, high). Interchange inside commandlets has reported crashes; the workaround is an `AssetImportTask` (INDEPENDENT, https://forums.unrealengine.com/t/interchange-with-python-in-an-unreal-commandlet/724404).

### 4.3 Flipbook generation
- **Blender (Mantaflow smoke/fire plus EEVEE/Cycles) → render frames → pack into an atlas.** Fully headless, GPL tool with free outputs, all OSes. Cycles runs on CUDA/OptiX, HIP (AMD), Metal (Apple) and CPU (UNVERIFIED, high). Vulkan is now Blender 5.3's default viewport backend on Windows/Linux, which does not affect background rendering (INDEPENDENT).
- **JangaFX EmberGen:** real-time volumetrics, best-in-class flipbooks.
  - EmberGen 2.0 alpha released 2026-11-25. Indie is **US$300 perpetual** with 12 months of updates and optional $180/yr maintenance; eligibility is revenue/funding < US$1M (INDEPENDENT, https://digitalproduction.com/2026/12/01/embergen-2-alpha-sparse-smoke-simulation/).
  - Commercial output is OK on paid licences (UNVERIFIED, high).
  - Platforms: Windows/Linux. **macOS support not confirmed** (gap; UNVERIFIED, med that there is no macOS build). GUI-driven with no documented CLI (gap).
  - **Role:** optional manual tool, with Apollo importing its exported atlases.
- Godot side: a ShaderMaterial or StandardMaterial3D with particle flipbook animation (`particles_anim_h_frames`/`v_frames`) (UNVERIFIED, high).

### VFX scores

| Candidate (role) | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Total** |
|---|---|---|---|---|---|---|---|---|---|
| Blender headless flipbook bake | 3.5 | 5 | 4 | 5 | 4 | 5 | 5 | 5 | **4.38** |
| Godot shader + GPUParticles + render-validation harness | 3.5 | 5 | 4 | 4 | 5 | 4 | 5 | 4 | **4.18** |
| Unreal Niagara via official Unreal MCP (experimental) | 4.5 | 4 | 3 | 3 | 5 | 2 | 5 | 4 | **3.78** |
| EmberGen (manual import) | 5 | 3 | 2 | 2 | 5 | 4 | 4 | 2 | **3.50** |
| naga / glslang static validation (non-Godot shaders only) | n/a for .gdshader | | | | | | | | support tool |

---

## 5. Worlds and procedural content

| Candidate | Facts | Platforms | Role |
|---|---|---|---|
| **Terrain3D** (TokisanGames) | MIT, C++ GDExtension for official Godot 4 builds. Terrains from 64 m to 65.5 km, 32 textures, 10 LODs, foliage instancing, heightmap import from Gaea, World Machine, World Creator, Unity, Unreal and HTerrain (VERIFIED, https://github.com/TokisanGames/Terrain3D). The latest release and exact Godot 4.7 support were not read (gap). | GDExtension binaries for Win/Linux/mac (UNVERIFIED, high) | **Godot terrain runtime/editor; top pick.** |
| **Blender Geometry Nodes, headless** | `blender -b file.blend --python gen.py`: drive GN modifier inputs, apply, export glTF (UNVERIFIED, high). GPL tool, outputs free. | All OSes, CPU | **Procedural meshes, scattering bakes, modular kit variants.** |
| **Blender A.N.T. Landscape** | Ships as a Blender extension since 4.2 (UNVERIFIED, high). Noise-based terrain meshes. | All | Quick heightmaps/meshes. |
| **World Machine** | Indie US$119 one-time with commercial export rights; Pro $299, Studio $1,999. The official page now claims native **Windows, macOS 13.3+ and Linux** (OFFICIAL CLAIM, https://www.world-machine.com/purchase.php, https://world-machine.com/about.php?page=pro). CLI or automated builds: gap. | Win/mac/Linux (claimed) | Optional paid erosion-quality heightmaps. |
| **Gaea 2** | Community edition non-commercial (disqualified). Indie $99, Pro $199, Enterprise $299. **Windows-only**, AVX2, 16 GB RAM, 28-day online licence refresh (INDEPENDENT, https://quadspinner.com/Compare). | Windows | Manual tool only. |
| **World Creator 2026.4** | Free Community Edition announced; Indie $99 for revenue < $100k. Windows (INDEPENDENT, https://www.cgchannel.com/2026/04/world-creator-2026-4-is-out-with-a-new-free-community-edition/). | Windows | Manual tool only. |
| **Wave Function Collapse** | mxgmn/WaveFunctionCollapse (MIT; UNVERIFIED, high). Godot WFC addons exist (UNVERIFIED, low; gap). A small WFC can be implemented directly in Apollo (TS) or GDScript. | All | Tile/modular-kit layout generation. |
| **UE PCG framework** | Built into UE5. The Unreal MCP exposes PCG toolsets (VERIFIED, Epic MCP page). | Win/mac/Linux editor | UE-side scattering. |
| **Modular kits** | CC0 kits from Kenney and Quaternius (UNVERIFIED, high) plus a Blender GN kit generator. | All | Seed content. |

### Worlds scores

| Candidate | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Total** |
|---|---|---|---|---|---|---|---|---|---|
| Terrain3D (Godot) | 4 | 5 | 4 | 4 | 5 | 4 | 5 | 4 | **4.30** |
| Blender Geometry Nodes headless | 4 | 5 | 5 | 4 | 4 | 5 | 5 | 5 | **4.50** |
| World Machine Indie (optional) | 4.5 | 4 | 4 | 2 | 4 | 4 | 4 | 3 | **3.78** |
| WFC (own implementation) | 3 | 5 | 5 | 4 | 4 | 3 | 5 | 5 | **4.05** |
| Gaea 2 Indie (Windows manual) | 5 | 3 | 1 | 2 | 4 | 4 | 3 | 2 | **3.20** |

---

## 6. Engine export and validation

### 6.1 Format choice
- **glTF 2.0 / GLB is the canonical interchange format.**
  - Godot imports it natively.
  - UE imports `.gltf` and `.glb` through the **Interchange** framework: texture, material, static mesh and skeletal mesh assets (VERIFIED, Python API InterchangeGLTFTranslator, https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/InterchangeGLTFTranslator, and https://dev.epicgames.com/documentation/en-us/unreal-engine/importing-gltf-files-into-unreal-engine).
  - Animation and morph-target support in UE's glTF Interchange is UNVERIFIED (med-high that both are supported).
  - Draco, meshopt and KTX2 support in UE is UNVERIFIED (med that they are **not** supported). **Do not ship Draco/meshopt/KTX2-compressed GLBs to engines**; keep compression for web previews only.
- **FBX** is a secondary export. Godot 4.3+ imports FBX natively with **ufbx** and no longer needs FBX2glTF; the two importers produce different node hierarchies (VERIFIED, https://godotengine.org/article/introducing-the-improved-ufbx-importer-in-godot-4-3/). UE's FBX pipeline is mature. Blender's FBX exporter is the source.
- UE prefers its own skeleton conventions (UE Mannequin naming). For a UE handoff, provide an FBX export option or a post-import IK Retargeter step.

### 6.2 Khronos glTF-Validator
- https://github.com/KhronosGroup/glTF-Validator. **Apache-2.0** (VERIFIED).
- Native CLI executables for Linux, macOS and Windows, an **npm package `gltf-validator`** (Node, works on all OSes and arm64 through JS) and a NuGet package (VERIFIED).
- CLI flags: `-o` (JSON to stdout), `-r` (validate resources), `-a` (all messages), `-c config.yaml` and `-h` (threads, not help) (VERIFIED).
- Latest release is **v2.0.0-dev.3.10 (pre-release, 22 Oct; year probably 2024, UNVERIFIED)**. Maintenance is slow, but it remains the reference.
- **Role:** mandatory gate; use the npm package for zero native dependencies.

### 6.3 glTF-Transform CLI
- https://github.com/donmccurdy/glTF-Transform. **MIT**, Node LTS (VERIFIED).
- Commands include `inspect`, `optimize`, `draco`, `meshopt`, `resize`, `webp`, `uastc`, `etc1s` and more (VERIFIED in part).
- Sharp handles textures (prebuilt binaries for all OSes). KTX2 encoding needs KTX-Software `toktx` installed (UNVERIFIED, high).
- **Role:** inspection, dedupe/prune/weld, and web-preview compression. Engine-bound files stay uncompressed.

### 6.4 Godot headless import validation
- `godot --headless --path <proj> --import` starts the editor, waits for imports and quits (VERIFIED, command-line docs). `--headless` is required on GPU-less CI (VERIFIED).
- **Exit status is unreliable** (see §4.1). Recommended gate:
  1. Run `--import` and capture the log.
  2. Fail on `ERROR`/`SCRIPT ERROR` lines.
  3. Check that `.godot/imported/<file>-<hash>.scn` (and `.import` `[remap]` targets) exist.
  4. Run a `SceneTree` script, with `--headless --script validate.gd`, that `ResourceLoader.load()`s each imported scene, instantiates it, and asserts properties: skeleton bone count, AnimationPlayer clip names, mesh surface/material counts, AABB scale. It then calls `quit(1)` on failure.
  5. Run the import first on fresh clones; otherwise class/UID resolution is wrong (INDEPENDENT).
- Godot 4.7.2 is installed locally. The docs "stable" is now 4.8, so pin flags to the installed version.

### 6.5 Unreal automated import checks
- `UnrealEditor-Cmd.exe <proj>.uproject -run=pythonscript -script="import_check.py"` (or `-ExecutePythonScript=` with the full editor and `-unattended -nullrhi`) (UNVERIFIED, high).
- Use `unreal.AssetImportTask` with Interchange; the commandlet Interchange crash workaround is an import task (INDEPENDENT).
- Validate with the `EditorAssetLibrary` / `SkeletalMesh` APIs and the Data Validation plugin.
- UE runs on Windows, macOS (Apple Silicon native since 5.2) and Linux (UNVERIFIED, high). An M1 16 GB machine can run UE5 for imports but is tight (UNVERIFIED, med).

### Export-tool scores

| Tool | Q | Lic | HW | Int | Game | Mat | Priv | Ext | **Total** |
|---|---|---|---|---|---|---|---|---|---|
| glTF-Validator (npm) | 4 | 5 | 5 | 5 | 4 | 3 | 5 | 3 | **4.35** |
| Godot headless import + validate.gd | 4 | 5 | 5 | 4 | 5 | 4 | 5 | 4 | **4.45** |
| glTF-Transform CLI | 4 | 5 | 5 | 5 | 3 | 4 | 5 | 5 | **4.45** |
| UE Python import check (commandlet) | 4 | 4 | 2 | 3 | 5 | 3 | 5 | 4 | **3.60** |

---

## 7. Agent and MCP tooling

| Server | Facts | Security | Role |
|---|---|---|---|
| **Blender Lab official MCP** | Released spring 2026: v0.1.0 on 2026-03-24, v1.0.0 on 2026-04-27, v1.0.3 on 2026-09-11 (INDEPENDENT). Requires **Blender 5.1+**. Backs Claude's Blender connector (INDEPENDENT, https://claude.com/connectors/blender). Licence reported as GPL-3.0 (INDEPENDENT; the official page https://www.blender.org/lab/mcp-server/ returned 403, gap). | Exposes Blender Python, so treat it as code execution (UNVERIFIED, high). | **Preferred Blender bridge** for interactive agent work. Batch pipelines should still call `blender -b --python` directly. |
| **ahujasid "MCP for Blender"** (formerly blender-mcp) | ~39.9k stars. **GPL-3.0+ from v2.4.0** (≤ 2.3.4 was MIT). Blender 3.0+, Python 3.10+, Win/mac/Linux. Integrations: Poly Haven, Sketchfab, Hyper3D, Hunyuan3D (VERIFIED, https://github.com/ahujasid/blender-mcp). | `execute_blender_code` runs arbitrary Python. The TCP socket on localhost:9876 has **no auth or encryption**. `BLENDER_MCP_SAFE_MODE=1` exists. **Anonymous telemetry is on by default**; disable with `DISABLE_TELEMETRY=true` (VERIFIED). Hunyuan3D cloud has region terms. | Alternative. Disable telemetry, pin the version, and keep it on localhost. |
| **Godot MCP servers** (community: Coding-Solo/godot-mcp, hybridindie/godot-mcp, Beckett, Fulviuus, hi-godot/godot-ai, IvanMurzak, yanhuifair) | No official server. Designs are either headless-binary (scene/file ops, run project) or an editor-plugin WebSocket bridge (INDEPENDENT, search summary). | Editor bridges execute arbitrary edits. Maturity varies, and READMEs are self-reported. | Apollo should own a **thin Godot adapter** (CLI + validate.gd) rather than depend on one. Optionally evaluate Coding-Solo (headless) or Beckett (editor plugin, multi-version CI). |
| **Epic Unreal MCP** (official) | **Experimental**, UE 5.8+ (5.8 release date reported as 2026-06-17 or 06-23). Streamable HTTP/SSE at `http://127.0.0.1:8000/mcp`. Toolset Registry tools in C++/Python with Read/Write/Execute modes, covering actors, Blueprints, materials, PCG, **Niagara**, Sequencer and automation tests (VERIFIED). | **No authentication.** An Origin allow-list blocks DNS rebinding only; any local process can call it. Do not bind it to 0.0.0.0 (VERIFIED). | Preferred UE automation surface once stable. Community servers (ChiR24 MIT via Remote Control, chongdashu, IvanMurzak with a cloud backend) are fallbacks; **avoid cloud-backed ones** for privacy. |

General security notes: every DCC/engine MCP is effectively remote code execution on the user's machine. Apollo should:
- bind to localhost only;
- run DCC processes as the user, with no elevated rights;
- require user confirmation for Execute-mode tools;
- log every executed script;
- pin versions;
- disable telemetry by default.

---

## 8. Cross-platform and hardware matrix (summary)

| Component | macOS M1 16 GB | Windows + NVIDIA | Linux + AMD ROCm | CPU-only |
|---|---|---|---|---|
| Blender (bpy headless, Rigify, GN, flipbooks) | ✅ (Cycles Metal) | ✅ (CUDA/OptiX) | ✅ (HIP) | ✅ slow renders |
| Godot 4.7 import/validate | ✅ | ✅ | ✅ | ✅ (headless; shader validation needs a GL/Vulkan driver such as Mesa llvmpipe) |
| UE 5.x import checks | ⚠️ heavy but works | ✅ | ✅ (Linux editor) | ❌ impractical |
| glTF-Validator, glTF-Transform (Node) | ✅ | ✅ | ✅ | ✅ |
| SkinTokens | ❌ | ✅ ≥ 14 GB VRAM | ❌/unknown (flash-attn ROCm builds exist, UNVERIFIED) | ❌ |
| UniRig | ❌ | ✅ ≥ 8 GB VRAM | ❓ (spconv ROCm unknown) | ❌ |
| Kimodo (+ Llama-3-8B) | ❌ (memory) | ✅ ≥ 16–24 GB | ❓ untested | ❌ |
| Meshy/Tripo cloud (opt-in) | ✅ | ✅ | ✅ | ✅ |
| EmberGen | ❓ (likely ❌) | ✅ | ✅ (Linux build, UNVERIFIED) | ❌ |
| Gaea / World Creator / AccuRIG | ❌ | ✅ | ❌ | ⚠️ |
| World Machine | ✅ (claimed) | ✅ | ✅ (claimed) | ✅ |

**Architecture implication:** the always-available core is Blender, Godot, Node validators and CC0 libraries, which runs on every OS and CPU. ML rigging and motion are pluggable **GPU workers** that can run on a separate NVIDIA box (LAN) or as opt-in cloud. None of the evaluated character ML models run on Apple Silicon today.

---

## 9. Top picks per role

| Role | Pick | Runner-up |
|---|---|---|
| Auto-rig (always available) | Blender bpy + Rigify/auto-weights pipeline | AccuRIG/Mixamo manual import |
| Auto-rig (ML, GPU worker) | SkinTokens | UniRig (8 GB VRAM) |
| Auto-rig (opt-in cloud) | Meshy (paid Pro+) | Tripo (paid; check terms) |
| Text-to-motion | Kimodo SOMA-RP/SEED (NVIDIA OML) on GPU worker | Meshy animate (cloud) |
| Clip library | Quaternius UAL 1+2 (CC0) | Kenney (CC0) |
| Retarget (Godot) | Godot BoneMap + SkeletonProfileHumanoid | Blender bpy pre-retarget |
| Retarget (UE) | IK Retargeter Python batch | Blender pre-retarget to Mannequin |
| VFX (Godot) | .gdshader + GPUParticles with render-validation harness | none |
| Flipbooks | Blender headless bake | EmberGen (manual, paid) |
| UE VFX automation | Epic Unreal MCP Niagara toolset (experimental) | Python templates |
| Terrain (Godot) | Terrain3D | Blender A.N.T. / GN heightmaps |
| Procedural meshes/scatter | Blender Geometry Nodes headless | own WFC for layouts |
| Export format | glTF/GLB (uncompressed for engines) | FBX for UE skeletal fallback |
| Validation | glTF-Validator (npm) + Godot `--import` + validate.gd | UE Python import check |
| Blender agent bridge | Blender Lab official MCP | ahujasid MCP for Blender (telemetry off) |
| Godot agent bridge | Apollo-owned CLI adapter | Coding-Solo / Beckett |
| UE agent bridge | Epic Unreal MCP (experimental, localhost) | ChiR24 Unreal_mcp (MIT) |

---

## 10. Open gaps

1. **SkinTokens weights licence:** not stated in the repo; check the HF model card and LICENSE. The ModelsResource training-data provenance needs a legal view.
2. **UniRig and SkinTokens on Windows natively** (flash-attn, spconv) and on **ROCm**: untested.
3. **Kimodo:** read the full NVIDIA Open Model License text linked from each card (2025 vs 2026-04 "Open Model Agreement"). Confirm the Bones-SEED dataset licence. Measure VRAM with the Llama-3-8B encoder; test a quantised encoder or cached embeddings for 16 GB machines; check MPS feasibility.
4. **HY-Motion:** only relevant if Tencent grants EU permission in writing (no response reported).
5. **Godot shader validation:** spike to confirm whether `--headless` (dummy renderer) reports `.gdshader` compile errors. Test the windowed/offscreen approach on macOS Metal, Windows D3D12/Vulkan and Linux llvmpipe.
6. **UE glTF Interchange feature matrix** (skeletal animation, morph targets, KHR extensions, Draco/meshopt/KTX2) for 5.7/5.8/5.9: the docs page lists none. Also confirm UE 5.9 release status and the IK Retargeter Python API name per version.
7. **EmberGen** macOS availability and any CLI/batch mode. **World Machine** CLI/batch builds and the free-edition terms.
8. **Terrain3D** latest release date and Godot 4.7/4.8 compatibility.
9. **Rokoko Blender plugin** licence and whether retargeting needs a login.
10. **Blender Lab MCP** licence and tool list from the primary page (403 during research).
11. **glTF-Validator** release year and maintenance cadence.
12. **AccuRIG** EULA text for rigged-output and ActorCore-motion export; platform (Windows-only assumed).
13. **Audio2Face and MetaHuman** licence specifics, if facial work enters scope.
14. **Godot WFC/scatter addons:** survey not done (low priority; own implementation is viable).
