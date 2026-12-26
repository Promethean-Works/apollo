# Licensing

Baseline 2026-12-18. **Not legal advice.** This records what the sources say so the owner can make
informed decisions; final clearance for a shipped game is the owner's responsibility.

## 1. Project constraints

- Output goes into a **commercial** game.
- The owner is in **Portugal (EU)**, and the game is sold in the EU.
- Therefore: non-commercial weights and licences excluding the EU are **disqualifying**.

## 2. Three layers, always separate

| Layer | Example | Why separate |
|---|---|---|
| Code | TRELLIS.2 code: MIT | does not cover the weights |
| Weights | DINOv3 encoder: DINOv3 License | can restrict use, territory, or require attribution |
| Outputs | Meshy free tier: CC BY | may require attribution or forbid commercial use even when the tool is free |

Apollo records all three per component (`LicenceRecord`, ADR 0004) and combines them per artifact
(worst-of, including parents).

## 3. Disqualified (blocking)

| Component | Reason | Evidence |
|---|---|---|
| Hunyuan3D 2.0 / 2.1 / 2mini / 2mv | Tencent Hunyuan Community License excludes EU, UK, South Korea | VERIFIED (licence text) |
| Hunyuan3D 2.0, opt-in exception | Offered only to people who declare a country outside those territories (owner, 2026-12-25); 2.0 LICENSE re-read the same day | VERIFIED (2.0 text) |
| Hunyuan3D Omni / Part; MLX ports of Hunyuan | same licence family / same weights | UNVERIFIED (Omni/Part text not read) |
| HY-Motion, HunyuanVideo-Foley | territory exclusion | VERIFIED (Foley), see detail |
| BRIA RMBG-2.0 (and rembg's default `bria-rmbg`) | CC BY-NC 4.0 | VERIFIED |
| FLUX.1-dev, FLUX.2 dev, FLUX.2 klein 9B | non-commercial | VERIFIED |
| Qwen-Image-2.1 | Qwen Research License | VERIFIED |
| SDXL Turbo | Stability non-commercial | earlier check (2026-12-16) |
| MusicGen, AudioGen, AudioLDM2, AudioX, TangoFlux, MMAudio, Woosh, ThinkSound | non-commercial weights | VERIFIED per detail file |
| F5-TTS, XTTS-v2, Higgs Audio v3, VibeVoice, IndexTTS2 | non-commercial or no commercial grant | VERIFIED per detail file |
| YuE / YuE2 | output permission for individuals only | VERIFIED |
| MoMask, MotionGPT, T2M-GPT and HumanML3D/AMASS-trained models | AMASS forbids commercial model training | VERIFIED (dataset terms) |
| Kimodo-SMPLX-RP | NVIDIA research licence | VERIFIED |
| Gaea Community edition | non-commercial | VERIFIED |
| Mixamo as an automated pipeline step | no API; terms prohibit ML use | VERIFIED |
| Tripo free tier, Meshy free tier outputs | non-commercial / CC BY | VERIFIED |

## 4. Conditional (allowed with conditions: opt-in, never default)

| Component | Condition |
|---|---|
| Stability AI Community License (SF3D, SPAR3D, SD 3.5, Stable Audio Open/3) | free commercial use under US$1M annual revenue; registration required |
| FLUX 3 Image Klein | revenue cap (US$5M) |
| Ideogram 4.6 dev, Krea 2 | revenue cap (US$1M); Krea 2 requires content filters |
| DINOv3 (in TRELLIS.2, Pixal3D) | commercial use allowed worldwide; ship "Built with DINOv3" and the licence text |
| NVIDIA Open Model License (Kimodo SOMA checkpoints) | read 2026-12-25 as a page summary: commercial use allowed, NVIDIA claims no ownership of outputs, worldwide; keep its notice. Counsel should read the full text before release |
| MiniMax-Music3 | may require naming it in the game UI |
| Chatterbox | outputs carry a watermark; project retired Aug 2026 |
| ElevenLabs Music self-serve | indie games only (< US$500k lifetime revenue) |

## 5. Clear (commercial, no known territorial limit)

ACE-Step 1.5 (MIT code+weights; outputs allowed per model card) · Kokoro-82M (Apache-2.0) ·
FLUX.2 klein 4B (Apache-2.0) · FLUX.1-schnell (Apache-2.0) · Z-Image-Turbo (Apache-2.0) ·
Qwen-Image-Edit-2511 (Apache-2.0) · BiRefNet (MIT) · trellis.cpp (MIT) · TRELLIS.2 code/weights (MIT, plus DINOv3 condition) ·
Pixal3D (MIT, plus DINOv3 condition) · TripoSR (MIT) · UniRig (MIT) · Quaternius animations (CC0) ·
Blender, Godot (tools; outputs belong to the user) · ffmpeg (LGPL build as an external process).

Each entry's URL and date are in the detail files. Entries become `commercial-clear` in Apollo's
provider records only with that URL and date filled in.

## 6. Tool licences that affect distribution (not outputs)

ComfyUI (GPL-3), DeepBump (GPL-3), Blender (GPL): run as separate processes; Apollo does not link
or bundle them. nvdiffrast/nvdiffrec (NVIDIA source licence): avoid bundling.

## 7. How Apollo enforces this

- `tools/lib/licences.py` name deny-list (to be extended: `rmbg`, `bria`, the audio and motion models above).
- Provider licence records; a blocking record is a warning: the provider is `unsupported` until the
  Apollo user approves it on Models and dependencies (ADR 0004, owner 2026-12-26).
- Imports default to `unknown`; user declarations are never shown as verified.
- Exports include `LICENSES.md` with every component and condition.
