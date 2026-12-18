# Audio tool candidates: music, SFX, speech, processing

Research date: **2026-12-18**. Scope: a local-first, cross-platform studio (Windows, Linux, macOS) that has to run on NVIDIA CUDA, AMD ROCm, Apple Silicon (MPS/MLX) and CPU-only machines. Reference dev machine: MacBook Pro M1 Pro, 16 GB unified memory. Context: the user is in Portugal (EU) and outputs ship in a **commercial game**.

Nothing was installed, downloaded or run for this document. Every claim comes from desk research.

## Evidence labels

- **VERIFIED**: read on a primary source (repo README, model card, licence text, official docs) on 2026-12-18. The URL is given.
- **OFFICIAL CLAIM**: the vendor or authors say it, but nobody has measured it independently (speed, quality, "runs on X").
- **INDEPENDENT**: a third party reported it (blog, news, benchmark).
- **UNVERIFIED**: inferred or from memory/secondary aggregators. Confidence is given as H, M or L.

## Hard disqualifiers

1. Weights or outputs are non-commercial (CC-BY-NC, "research only", CPML and similar).
2. The licence territory excludes the EU, the UK or Portugal.
3. Commercial use by a *company* needs a negotiated licence that hasn't been obtained (treated as blocked until signed).
4. No feasible local path on at least two of the four accelerator classes (this gets a "conditional" label, not a hard block).

Revenue-capped licences (Stability Community < US$1M, MiniMax < US$20M) are **allowed with a flag**. The studio has to record which licence each asset came from, so an asset can be re-cleared if the cap is crossed.

---

## 1. Music

### 1.1 ACE-Step 1.5 (ACE Studio + StepFun): **top pick**

- **URLs:** https://github.com/ace-step/ACE-Step-1.5 · https://huggingface.co/ACE-Step/Ace-Step1.5 · paper https://arxiv.org/abs/2602.00744
- **Release:** v1.5 2026-01-28 (per the v1 repo news; the paper was submitted 2026-01-31). XL series with a 4B DiT released 2026-04-02. The repo has around 1,411 commits and no GitHub Releases. VERIFIED (README).
- **Licence:** code is MIT (VERIFIED, README). The weights card says MIT (VERIFIED, HF card). Outputs: the card says "You can strictly use the generated music for **commercial purposes**" (VERIFIED). Training data is claimed to be licensed tracks, royalty-free/public-domain music and MIDI-rendered synthetic audio (OFFICIAL CLAIM; no independent audit).
- **Capabilities (VERIFIED, README):**
  - Text plus lyrics to song, 10 s to 10 min.
  - Repaint (selective region regeneration), cover generation and reference audio.
  - Vocal2BGM, multi-track "Add Layer", and stem/track separation ("lego" task only on the base and XL-base DiTs).
  - BPM, key and time-signature control, LRC lyric timing, LoRA training, batches of up to 8.
  - "Extend" is documented in v1 (left/right extension). v1.5 lists repaint/cover but doesn't name "extend" explicitly; extension can be done as repaint on a padded region (UNVERIFIED, M).
  - **Native seamless-loop mode is not documented.** Use post-processing (§4.6).
- **Models:** DiT 2B (turbo / sft / base) and XL 4B (about 9 GB in bf16). LM planner 0.6B / 1.7B / 4B. VERIFIED.
- **OS/accelerators (VERIFIED, README):** CUDA (recommended), ROCm, Intel XPU, MPS, CPU. The macOS launch script uses **MLX** on Apple Silicon. Portable packages exist for Windows and macOS. Python 3.11–3.12, installed with `uv sync`. Interfaces: `uv run acestep` (Gradio on :7860) and `uv run acestep-api` (REST on :8001). There is also an AMD blog post on Ryzen AI and Radeon support (INDEPENDENT/vendor; page timed out when fetched, https://www.amd.com/en/blogs/2026/commercial-grade-ai-music-generation-on-amd-ryzen-ai-and-radeon-ace-step-1-5.html). Community MLX conversions exist, for example https://huggingface.co/thepatch/acestep-1.5-mlx (INDEPENDENT).
- **Memory:** "less than 4 GB of VRAM" (OFFICIAL CLAIM). Guide tiers: 2B turbo with CPU offload for 6 GB or less; XL needs at least 12 GB with offload and quantization, or 20 GB without offload. VERIFIED (README).
- **Performance:**
  - Under 2 s per song on an A100 and under 10 s on an RTX 3090 (OFFICIAL CLAIM).
  - **M2 MacBook Air 16 GB: about 5–10 min per track** with default settings. The first run failed with an MPS OOM and needed `PYTORCH_MPS_HIGH_WATERMARK_RATIO=0.0`, which removes the allocation cap and risks a system freeze (INDEPENDENT, https://en.bioerrorlog.work/entry/ace-step-15-local-m2-macbook, 2026-02-15). The default config there was probably not the 2B turbo + 0.6B LM combination that suits 16 GB.
  - v1 benchmark: M2 Max RTF 2.27× at 27 steps (VERIFIED, v1 README).
- **Feasibility:**
  - M1 Pro 16 GB: yes, with 2B turbo + 0.6B/1.7B LM via MLX. Expect minutes per song. Set memory guards; don't ship the watermark=0 hack as a default.
  - Win + NVIDIA 8–12 GB: yes, comfortably (2B; XL with offload at 12 GB).
  - CPU-only: officially supported but slow. Expect tens of minutes (UNVERIFIED, M).
- **Maintenance:** active, with a commercial backer (ACE Studio) and a fast cadence. Risk: moderate API churn.
- **Integration:** run as a sidecar process and call its REST API. Gradio for manual use. ComfyUI nodes also exist (UNVERIFIED, M).
- **Role:** the **primary music generator** (themes, combat loops after loop-processing, stingers via short durations, vocal tracks).

### 1.2 ACE-Step v1 (3.5B)

- **URL:** https://github.com/ace-step/ACE-Step · Code Apache-2.0 (VERIFIED). Weights: no separate licence on the README (UNVERIFIED; the HF card was historically Apache-2.0, M).
- Repaint, extend, edit (only_lyrics/remix), retake/variations. Benchmarks (VERIFIED): RTX 4090 34× RT, RTX 3090 12.8×, **M2 Max 2.27×** (27 steps). Uses at most 8 GB VRAM after the 2025-05 update. On macOS it needs `--bf16 false`.
- **Role:** superseded by 1.5. Keep only as a fallback if 1.5 regresses on some hardware.

### 1.3 Stable Audio 3 (Small music / Small SFX / Medium), Stability AI

- **URLs:** https://stability.ai/news-updates/meet-stable-audio-3-the-model-family-built-for-artistic-experimentation-with-open-weight-models · https://huggingface.co/collections/stabilityai/stable-audio-3 · https://huggingface.co/stabilityai/stable-audio-3-medium · paper https://arxiv.org/abs/2605.17991
- **Release:** 2026-05-20. HF repos updated 2026-10-06. VERIFIED.
- **Models (VERIFIED):** small-music 0.6B, small-sfx 0.6B, medium 2B. **Large 2.7B is not open** (API/enterprise only).
- **Licence:** Stability AI Community License plus **Gemma Terms of Use** for the bundled T5Gemma encoder. The repos are gated (login and acceptance required). VERIFIED. The Community License terms (VERIFIED, https://stability.ai/community-license-agreement):
  - Free commercial use for entities with **< US$1M annual revenue**; **registration with Stability is required** for commercial use.
  - You own the outputs.
  - The grant is worldwide (no EU carve-out).
  - The licence terminates if you cross the cap or sue Stability over IP.
  - It forbids using the materials or outputs to train other foundation models.
- **Training data:** about 1.28M recordings: about 806K licensed from AudioSparx plus about 473K Freesound CC0/CC-BY/CC-Sampling+. VERIFIED (card). This is the cleanest data story among the open audio models.
- **Capabilities:** Small music goes up to about 2 min; Medium up to 6:20 (VERIFIED, blog). Per-second variable length, **inpainting (single/multi-segment) and causal continuation**, LoRA training docs (VERIFIED). Loops are not mentioned.
- **OS/accel:** example code is CUDA fp16 with CPU fallback. "A few seconds on a MacBook Pro M4" (OFFICIAL CLAIM). MPS isn't named explicitly. Libraries: `stable-audio-3` and `stable-audio-tools`. Small models are marketed as on-device (phones and laptops).
- **Feasibility:** M1 16 GB likely yes for small/medium (UNVERIFIED, M). 8–12 GB NVIDIA yes. CPU: small models plausible.
- **Role:** **secondary music engine** (instrumental beds, inpainting/continuation for edits) and the **primary SFX engine** (small-sfx, see §2). Register with Stability before commercial use, and track the revenue cap.

### 1.4 Stable Audio Open 1.0 and Stable Audio Open Small

- **URLs:** https://huggingface.co/stabilityai/stable-audio-open-1.0 · https://huggingface.co/stabilityai/stable-audio-open-small
- **Licence:** Stability Community License (same terms as above). VERIFIED.
- **SAO 1.0:** about 1B params, up to 47 s, 44.1 kHz stereo. The card says it is better at SFX and field recordings than music, with no realistic vocals. Data is Freesound + FMA, CC0/CC-BY/CC-Sampling+. VERIFIED.
- **SAO Small:** 0.5B, up to 11 s stereo 44.1 kHz. Arm CPU optimised, with LiteRT builds for Arm's `audiogen` app. Paper dated 2025-05-13. VERIFIED.
- **Role:** superseded by SA3 for new work. SAO Small is still the **lightest CPU-only fallback** for short musical loops and one-shots. The tooling is mature (stable-audio-tools, diffusers for SAO 1.0, ComfyUI).

### 1.5 HeartMuLa-oss-3B

- **URLs:** https://huggingface.co/HeartMuLa/HeartMuLa-oss-3B · https://github.com/HeartMuLa/heartlib · paper arXiv 2601.10547 (2026-01-15)
- **Licence:** **Apache-2.0** for code and weights. It was relicensed on 2026-01-20 (VERIFIED on the card; the relicensing date is per the README via search, INDEPENDENT/M). The maintainers recommend the `happy-new-year` checkpoint with HeartCodec-oss-20260123.
- **Capabilities:** full songs with vocals from lyrics and tags, in multiple languages ("6 languages" tag). The card lists 4B params in F32. VERIFIED. VRAM and duration aren't published. A GGUF Q8 port exists (INDEPENDENT).
- **Feasibility:** unknown on MPS. On 16 GB probably needs quantisation (UNVERIFIED, L).
- **Role:** **watch-list alternative** song model with a clean licence. Training-data provenance isn't stated.

### 1.6 DiffRhythm (v1.2) and DiffRhythm 2

- **URLs:** https://github.com/ASLP-lab/DiffRhythm · https://github.com/xiaomi-research/diffrhythm2
- **Licence:** Apache-2.0 for code and weights, both versions. VERIFIED.
- **DiffRhythm v1.2** (2025-05-09): 1:35 base and 4:45 full. Minimum 8 GB VRAM with `--chunked`. "Can now run on macOS" (2025-03). Editing and continuation are claimed, but extension is still on the TODO list (VERIFIED: contradictory README).
- **DiffRhythm 2** (2025-10-30): semi-autoregressive. Inference script is Linux-only; no Gradio. VERIFIED.
- **Maintenance:** slow since 2025. Training data is undisclosed.
- **Role:** backup song generator only.

### 1.7 MiniMax-Music3 (conditional, not recommended for v1)

- **URLs:** https://huggingface.co/MiniMaxAI/MiniMax-Music3 · licence https://huggingface.co/MiniMaxAI/MiniMax-Music3/blob/main/LICENSE
- **Release:** weights 2026-08-13 (INDEPENDENT, multiple news reports).
- **Licence (VERIFIED):** MiniMax-Music3 Community License.
  - Free commercial use up to **US$20M** yearly revenue.
  - **Commercial products must prominently display "MiniMax-Music3" in their UI.** Whether that applies to a game that only ships the outputs is ambiguous; it should be treated as applying.
  - The AUP requires **disclosure of machine-generated content in public settings**.
  - No territorial exclusion.
- **Hardware (VERIFIED):** **inference requires CUDA**. Under 24 GB at full precision, about 22 GB with offload, "8 GB cards" with layer streaming. 32 kHz output, up to 5 min. The repo is about 57 GB (INDEPENDENT). There is a community MLX port (https://huggingface.co/mikoy92/MiniMax-Music3-MLX, INDEPENDENT).
- **Verdict:** possibly the best quality (INDEPENDENT arena claims), but CUDA-only, heavy, and carries the UI attribution clause. Offer it as an **opt-in adapter for big NVIDIA boxes** only.

### 1.8 Disqualified music models

| Model | Reason | Evidence |
|---|---|---|
| MusicGen / AudioGen (Meta) | Weights are CC-BY-NC | Known (brief) |
| AudioLDM2 | CC-BY-NC-SA | Known (brief) |
| **YuE / YuE2** | Weights are CC-BY-NC 4.0. The extra permission to monetise outputs covers only individuals "in an individual capacity" and explicitly does **not** cover companies, which must negotiate a licence. Disqualifier #3. It also needs 24 GB on Linux NVIDIA, with other platforms experimental | VERIFIED https://github.com/multimodal-art-projection/YuE/blob/main/MODEL_LICENSE |
| **SongGeneration / LeVo / LeVo 2 (Tencent)** | Secondary sources and a vllm-omni issue say the licence is academic/research/education only with no commercial use. The repo licence shows as NOASSERTION. The official repo returned 404 when fetched (2026-12-18) and the HF files are 401-gated, so the licence text itself **could not be read**. No territory clause found (the EU/UK/KR exclusion seen elsewhere belongs to the *Hunyuan* licence family). v2-large is 4B and needs 22–28 GB | INDEPENDENT https://github.com/vllm-project/vllm-omni/issues/3390, UNVERIFIED primary (M) |
| AudioX | CC-BY-NC, watermarked, "strictly non-commercial" | VERIFIED https://github.com/ZeyueT/AudioX |
| Stable Audio 3 Large | Not open-weight (enterprise/API only) | VERIFIED |

---

## 2. SFX, ambience, Foley

### 2.1 Stable Audio 3 Small SFX: **top AI pick**

- https://huggingface.co/stabilityai/stable-audio-3-small-sfx. 0.6B, gated, Community License plus Gemma terms.
- Training data: music was filtered out of the Freesound portion, plus licensed AudioSparx. Library: `stable-audio-3`, 8 inference steps in the example.
- "Mobile phones and consumer laptops" (OFFICIAL CLAIM). CUDA/CPU in the example code. VERIFIED, except the max duration, which isn't stated on the card.
- Inpainting/continuation is shared across the family, which is useful for variations and tails.
- Feasibility: M1 yes (UNVERIFIED, M), 8 GB NVIDIA yes, CPU plausible.

### 2.2 Stable Audio Open 1.0 / Small

See §1.4. SAO 1.0 is officially *best at SFX and field recordings* (up to 47 s, so good for ambience beds). SAO Small has 11 s, Arm/CPU-optimised one-shots. These are the **mature fallbacks**, with diffusers and ComfyUI support.

### 2.3 MOSS-SoundEffect v2.0 (OpenMOSS): **best permissive-licence AI SFX**

- https://huggingface.co/OpenMOSS-Team/MOSS-SoundEffect-v2.0 · code in https://github.com/OpenMOSS/MOSS-TTS (`moss_soundeffect_v2`).
- **Apache-2.0** (VERIFIED card metadata; full LICENSE file not read). 1.3B, 48 kHz, up to 30 s (default 10 s). VERIFIED.
- Release 2026-05-26 (INDEPENDENT blog). **Training data is not disclosed** (VERIFIED absence), which is a provenance risk even though the licence is permissive.
- Example code uses CUDA bf16 with torch.compile/Triton, so the first call compiles for several minutes. Community MLX ports exist: https://huggingface.co/mlx-community/MOSS-SoundEffect-v2.0-bf16 and a 4-bit build (INDEPENDENT). There is also a GGUF port (INDEPENDENT).
- **Role:** alternative SFX engine with no revenue cap. Use it when the studio's owner exceeds the Stability cap or doesn't want to register.

### 2.4 EzAudio

- https://github.com/haidog-yaqub/EzAudio (code MIT) · https://huggingface.co/OpenSound/EzAudio (card tag MIT). VERIFIED.
- Text-to-audio, **inpainting/editing with masks**, energy ControlNet. CUDA/CPU fallback. Last news 2025-05 (Interspeech).
- Training data is AudioSet-style with synthetic captions; licence implications are undocumented.
- **Role:** low priority. Usable under MIT, but there is data-provenance doubt and the maintenance is academic.

### 2.5 Procedural SFX (sfxr family): **top non-AI pick**

| Tool | Licence | Notes |
|---|---|---|
| jsfxr (chr15m) | **Unlicense** (public domain) | npm `jsfxr`. Presets: pickupCoin, laserShoot, explosion, powerUp, hitHurt, jump, blipSelect, synth, tone, click, random. Output as a WAV data URI or sample buffer (44.1 kHz). Parameters serialise to JSON or base58, so they can be stored as recipes. VERIFIED https://github.com/chr15m/jsfxr |
| bfxr2 (increpare) | **MIT** | 23 synths (Footsteppr, Boomr, Whooshr, Zappr, Birdr, …). Embeddable `bfxrlib.min.js`, still "BETA". The repo doesn't state ownership of generated sounds; deterministic synth output is normally the user's (UNVERIFIED, M). VERIFIED https://github.com/increpare/bfxr2 |
| ChipTone (SFB Games) | Free web tool with closed source | Not embeddable. Reference only (UNVERIFIED, M) |

- Runs in the browser and in Node, on any hardware, instantly, and deterministically.
- **Role:** UI blips, pickups, retro/stylised SFX, and placeholders. It can run **inside the Next.js app** with no Python sidecar, so it is the default SFX path on CPU-only machines.

### 2.6 Disqualified SFX models

| Model | Reason | Evidence |
|---|---|---|
| **TangoFlux** | Checkpoints are "non-commercial research use only", and also bound by the SAO and WavCaps licences | VERIFIED https://huggingface.co/declare-lab/TangoFlux |
| **MMAudio** | Code is MIT but the **weights are CC-BY-NC 4.0** | VERIFIED https://github.com/hkchengrex/MMAudio |
| **Woosh (Sony AI, 2026)** | Weights are CC-BY-NC (code is MIT/Apache) | VERIFIED https://github.com/SonyResearch/Woosh |
| **ThinkSound / PrismAudio** | The README says "Commercial use is NOT permitted", despite the Apache tag | VERIFIED https://github.com/FunAudioLLM/ThinkSound |
| **HunyuanVideo-Foley** | Tencent Hunyuan Community License: Territory "excluding the territory of the European Union, United Kingdom and South Korea" | VERIFIED https://huggingface.co/tencent/HunyuanVideo-Foley/blob/main/LICENSE |
| AudioX | CC-BY-NC | VERIFIED |
| AudioGen, AudioLDM2 | NC | Known |

---

## 3. Speech and dialogue

The language need is probably EN plus **European Portuguese**. That matters a lot: most models cover pt-BR at best.

### 3.1 Kokoro-82M: **default narrator/bark TTS; runs everywhere**

- https://huggingface.co/hexgrad/Kokoro-82M. **Weights are Apache-2.0** (VERIFIED). v1.0 was released 2025-01-27, with 54 voices and 8 languages (VERIFIED).
- Training data is claimed to be public domain, permissive and closed-TTS synthetic audio (OFFICIAL CLAIM). Note that synthetic data from closed providers could raise ToS questions for those providers, but that doesn't bind downstream users (UNVERIFIED, M).
- No voice cloning, and no explicit emotion control.
- ONNX port: https://github.com/thewh1teagle/kokoro-onnx (MIT), about 300 MB, or **about 80 MB quantised**, "near real-time on macOS M1" (OFFICIAL CLAIM). Runs on onnxruntime CPU and GPU (DirectML/CoreML/CUDA execution providers). A browser build, kokoro.js, also exists (UNVERIFIED, H).
- Feasibility: all four hardware classes. **This is the only speech model that is genuinely "any hardware".**
- **Role:** default TTS for placeholder VO, barks, UI and accessibility narration.

### 3.2 VoxCPM2 (OpenBMB): **top expressive/cloning pick**

- https://github.com/OpenBMB/VoxCPM. **Code and weights are Apache-2.0** (VERIFIED). Released 2026-04.
- 30 languages (Portuguese coverage needs checking, UNVERIFIED) and 9 Chinese dialects.
- Voice Design from a text description, controllable cloning with style instructions, and continuation cloning. VERIFIED.
- Device options `auto|cpu|mps|cuda`; `auto` picks MPS on Apple. About 8 GB VRAM. RTF about 0.30 on an RTX 4090. VERIFIED/OFFICIAL CLAIM. Python 3.10–3.12, CUDA 12 or later for the GPU path.
- **Role:** character voices (designed from a description, so no real-person cloning is needed), emotional lines. Fits M1 16 GB (UNVERIFIED, M) and 8–12 GB NVIDIA.

### 3.3 Qwen3-TTS (Alibaba)

- https://github.com/QwenLM/Qwen3-TTS · e.g. https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign. **Code and weights are Apache-2.0** (VERIFIED). Released 2026-01-22.
- 0.6B and 1.7B models. **Portuguese** is among 10 languages. VoiceDesign, CustomVoice with natural-language emotion instructions, 3-second cloning, and streaming at 97 ms latency (OFFICIAL CLAIM).
- Examples are CUDA, bf16 and FlashAttention2. **MPS and CPU are not documented** (VERIFIED absence), so it is weaker on Mac and AMD out of the box. Community MLX ports are likely to exist (UNVERIFIED, L).
- **Role:** top quality and control on NVIDIA. Co-equal with VoxCPM2; choose per backend.

### 3.4 Chatterbox family (Resemble AI): good, but **retired**

- https://github.com/resemble-ai/chatterbox · https://huggingface.co/ResembleAI/chatterbox. MIT code and weights (VERIFIED).
- **"As of August 2026, Chatterbox is retired research and is no longer maintained"** (VERIFIED).
- Variants (VERIFIED):
  - Turbo (350M, EN, paralinguistic tags like `[laugh]`).
  - **Nano (110M, about 3× realtime on 8 CPU cores)**.
  - Multilingual V3 (500M, 23 languages).
  - **Single Language Pack including Portugal Portuguese**.
- Every output carries an **imperceptible PerTh watermark**, which is acceptable for games but should be disclosed. Devices: cuda, mps, cpu.
- **Role:** the best pt-PT option found. Use it for pt-PT dialogue, pinned to a frozen version, accepting the maintenance risk.

### 3.5 Dia / Dia2 (Nari Labs)

- https://github.com/nari-labs/dia · https://github.com/nari-labs/dia2. Code is Apache-2.0. The weights licence isn't stated in the READMEs (HF cards historically Apache-2.0, UNVERIFIED M). English only.
- Dia 1.6B: 4.4 GB VRAM in bf16, RTF 1.5–2.2× on an RTX 4090, GPU-only, CPU "planned". Dia2 1B/2B, released 2025-11-19: CUDA 12.8 or later, CPU fallback, no MPS mentioned. VERIFIED.
- **Role:** multi-speaker dialogue with non-verbals, NVIDIA-only adapter.

### 3.6 Orpheus TTS (Canopy Labs)

- https://github.com/canopyai/Orpheus-TTS (Apache-2.0 code) · https://huggingface.co/canopylabs/orpheus-3b-0.1-ft (card says Apache-2.0, **gated**, base model Llama-3.2-3B-Instruct). VERIFIED.
- The Llama 3.2 Community License probably passes through: attribution, AUP, and a 700M-MAU clause. The EU restriction in Llama 3.2 applies to the *multimodal* models, not 1B/3B text (UNVERIFIED, M).
- llama.cpp/GGUF path for CPU and Metal. Last update 2025-05.
- **Role:** optional expressive EN adapter. Low priority.

### 3.7 Sesame CSM-1B

- https://huggingface.co/sesame/csm-1b. Apache-2.0, gated. The card frames it as "research and educational use" with prohibited uses (impersonation and so on). Base model only, with no fine-tuned voices; best with conversational context. EN only. VERIFIED.
- **Role:** not recommended (weak for authored VO).

### 3.8 Piper (OHF-Voice/piper1-gpl)

- https://github.com/OHF-Voice/piper1-gpl. The **engine is now GPL-3.0** (VERIFIED).
- Voice licences: "no licence grant of its own over voice models". Each voice's MODEL_CARD chain has to be followed, and some bases (e.g. **lessac: non-commercial corpus**) are restrictive (VERIFIED https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md).
- Very fast on CPU, including a Raspberry Pi (INDEPENDENT, H).
- **Role:** avoid as a default. Bundling it means GPL obligations for the studio unless it runs as a separate process (legal advice needed), and voice licences need per-voice audits.

### 3.9 Kyutai TTS 1.6B (EN/FR), conditional

- https://huggingface.co/kyutai/tts-1.6b-en_fr. **Weights CC-BY-4.0** (commercial use is allowed with attribution). Voice conditioning is limited to the pre-computed embeddings in the tts-voices repo, so arbitrary cloning isn't possible. CUDA example. VERIFIED.
- **Role:** optional. Attribution has to go in the game credits.

### 3.10 Disqualified speech models

| Model | Reason | Evidence |
|---|---|---|
| **XTTS-v2 (Coqui)** | Coqui Public Model License, non-commercial. Coqui shut down in early 2024, so a commercial licence can't be bought | VERIFIED licence tag https://huggingface.co/coqui/XTTS-v2. CPML terms and shutdown are INDEPENDENT/H |
| **F5-TTS** (pretrained) | "The pre-trained models are licensed under the CC-BY-NC license" (Emilia data) | VERIFIED https://github.com/SWivid/F5-TTS |
| **Higgs Audio v3** | "Research and Non-Commercial License". Production use needs a commercial licence. (v2 had a Llama-style community licence; it isn't covered here) | VERIFIED https://github.com/boson-ai/higgs-audio |
| **VibeVoice (Microsoft)** | Research only, and the README advises against commercial use | INDEPENDENT (M) |
| **IndexTTS 2 / 2.5 (bilibili)** | bilibili Model Use License. Commercial use is by email contact. Disqualifier #3 until cleared | VERIFIED https://github.com/index-tts/index-tts |

---

## 4. Processing and mastering

### 4.1 ffmpeg: **core of the pipeline**

- https://ffmpeg.org/ffmpeg-filters.html. `loudnorm` (EBU R128) and `silenceremove` are listed in the filter docs (VERIFIED in the TOC; option details below are INDEPENDENT/H from long-standing docs).
- **`loudnorm`:** `I` (integrated LUFS), `LRA`, `TP` (true peak), `print_format=json`. Two-pass use: the first pass measures, the second pass feeds `measured_I/LRA/TP/thresh` plus `offset` with `linear=true` for transparent gain.
- **`silenceremove`:** `start_periods`, `start_threshold`, `stop_periods`, `stop_threshold`, `detection=peak|rms`. Use it to trim generated SFX heads and tails.
- **`afade` / `acrossfade`** (VERIFIED): fade shapes (`curve`) and crossfade with overlap, used to build loop seams.
- Encoders: libvorbis (OGG Vorbis), libopus, PCM WAV, FLAC.
- **Licence:** LGPL-2.1+ by default; GPL if built with GPL components such as libx264. For audio-only needs (vorbis, opus, flac), an **LGPL build is sufficient**. Ship static binaries per OS or depend on a system install. Runs on all OSes and CPU-only.

### 4.2 pyloudnorm

- MIT. ITU-R BS.1770-4 meter plus normalisation in pure Python/numpy (INDEPENDENT/H; repo not re-fetched).
- Use it to verify the LUFS of short SFX, where ffmpeg's integrated measurement under about 3 s is unreliable (gating). Peak-normalise one-shots instead.

### 4.3 Loop-point detection

- **PyMusicLooper** (MIT; https://github.com/arkrow/PyMusicLooper, VERIFIED):
  - Beat-based candidate search, with `--brute-force` as an option.
  - Exports loop points in samples, seconds or timestamps; splits into intro/loop/outro; extends tracks.
  - **Writes RIFF `smpl` loop chunks into WAV**, which **Godot's "Detect from WAV" loop mode reads**.
  - Python 3.10–3.14; ffmpeg optional.
- Studio-side approach for AI music:
  1. Generate with ACE-Step at a target BPM and bar-quantised length.
  2. Find a candidate loop with PyMusicLooper (or by bar math from the known BPM).
  3. Make an equal-power crossfade seam (`acrossfade`), or render with a pre-roll and fold the tail onto the head.
  4. Write the `smpl` chunk (WAV) or set Godot `loop_offset` (OGG).
  5. Validate with a seam-RMS and spectral-flux check.

### 4.4 Stem separation

- **Demucs v4** (https://github.com/facebookresearch/demucs). MIT (VERIFIED). **Archived, "not maintained anymore"**; critical fixes go to https://github.com/adefossez/demucs.
  - htdemucs, htdemucs_ft (about 4× slower) and htdemucs_6s (piano weak).
  - 3–7 GB VRAM. CPU takes about 1.5× the track duration.
  - Weights were trained on MUSDB plus 800 songs. The repo says MIT, but the provenance of the training data is a residual risk (UNVERIFIED, M).
- **python-audio-separator** (https://github.com/nomadkaraoke/python-audio-separator). MIT (VERIFIED).
  - Wraps MDX, VR, Demucs and MDXC/RoFormer.
  - Backends: **CUDA, Apple CoreML/MPS (M1+, macOS Sonoma or later), DirectML on Windows AMD/Intel (experimental), CPU**. ROCm isn't mentioned.
  - **UVR model weight licences are not stated**; only credit to UVR is requested.
- **Role:** audio-separator is the separation front-end. Prefer Demucs weights for clear MIT status, and treat UVR/RoFormer weights as "credit required, licence unclear". In the game pipeline, separation mainly lets ACE-Step tracks be split into stems for adaptive music layers (ACE-Step 1.5 can also produce stems natively).

### 4.5 Noise reduction (mainly for recorded VO and Foley)

- **DeepFilterNet** (https://github.com/Rikorose/DeepFilterNet). **Code and weights dual MIT/Apache-2.0** (VERIFIED). Rust real-time binary, LADSPA plugin, Linux/macOS/Windows. The `deep-filter` binary accepts **48 kHz WAV only**. Maintenance looks slow (49 open PRs).
- **RNNoise** (Xiph). BSD-3. Tiny C library, CPU real-time. Lower quality than DeepFilterNet. ffmpeg has an `arnndn` filter that runs RNNoise models (INDEPENDENT/H).
- **sox**: GPL/LGPL. The last release, 14.4.2, dates from 2015; it is effectively unmaintained (INDEPENDENT/H). ffmpeg covers everything it does, so **don't depend on sox**.

### 4.6 Engine import targets

| Engine | Import formats | Notes |
|---|---|---|
| **Godot 4.8** | **WAV, Ogg Vorbis, MP3** (Opus isn't listed) | WAV import compression: PCM / IMA-ADPCM / **QOA (default)**. WAV loop modes: Detect-from-WAV, Forward, Ping-Pong, Backward, with begin/end in samples. Ogg/MP3 have loop toggle + `loop_offset` (seconds), forward-only, begin only, plus BPM/beat count/bar beats for interactive music. Recommendation: WAV for short repeated SFX, Ogg for music, VO and long ambience. VERIFIED https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_audio_samples.html |
| **Unreal Engine 5.9** | `.wav .ogg .flac .aif .opus .mp3` | **16- or 24-bit**, any sample rate, mono/stereo/4.0/5.1/7.1. Everything is converted to **16-bit WAV internally** with no dithering, so supply 16-bit. Runtime codecs are set per platform: **Bink Audio (default)**, ADPCM, PCM, Platform-specific. VERIFIED https://dev.epicgames.com/documentation/en-us/unreal-engine/importing-audio-files |

**Export recommendation:**
- Masters: **48 kHz, 24-bit WAV**, kept in the studio.
- Godot: Ogg Vorbis q6–q8 for music, VO and ambience; 16-bit WAV with `smpl` loop chunks for SFX.
- Unreal: 16-bit WAV, letting UE compress to Bink/ADPCM.
- Opus only for the web/other targets; Godot doesn't import it.

**Loudness targets (INDEPENDENT/M, industry practice):** about −16 to −18 LUFS integrated for music and VO in console and PC games (Sony ASWG-R001 suggests −24 LKFS for whole-game mixes). True peak at most −1 dBTP. Make these configurable per project.

---

## 5. Commercial services (opt-in adapters only, off by default)

- **ElevenLabs Music** (VERIFIED, https://elevenlabs.io/eleven-music-model-specific-terms, updated 2026-10-09):
  - Every self-serve plan **excludes "Studio Games"**. Only Enterprise Music allows them.
  - An **Indie Game** (lifetime revenue under US$500k, developer revenue under US$1M per year) is not a Studio Game, so it is allowed on paid plans.
  - If the game outgrows that, there is a 60-day grace period.
  - Building a music library from outputs isn't allowed.
- **ElevenLabs Sound Effects** (VERIFIED, https://elevenlabs.io/sound-effects-terms, 2026-10-09):
  - Commercial use is allowed in games where the plan permits it.
  - Output may only be used **combined with other material**: no standalone resale, sample packs or SFX libraries.
  - Free plan is non-commercial.
- **Suno / Udio** (INDEPENDENT news):
  - Suno settled with Warner in Nov 2025. Paid users get commercial rights but are "generally not considered the owner", have download caps, and tracks made without a subscription stay non-commercial permanently. UMG/Sony litigation is ongoing.
  - Udio moved to a UMG "walled garden" with downloads disabled.
  - **Not suitable as asset sources for a shipped game.**

---

## 6. Scoring

Weights: quality 25%, licence 15%, hardware/cost 15%, integration 15%, game-readiness 10%, maturity 10%, privacy/offline 5%, extensibility 5%. Scores run 1–5. Q = quality, L = licence, H = hardware/cost, I = integration, G = game-readiness, M = maturity, P = privacy/offline, E = extensibility. Quality scores for models I couldn't listen to are UNVERIFIED (based on papers and community reports).

### Music

| Rank | Candidate | Q | L | H | I | G | M | P | E | **Total** |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **ACE-Step 1.5 (2B turbo; XL on big GPUs)** | 4 | 5 | 4 | 4 | 4 | 4 | 5 | 5 | **4.25** |
| 2 | Stable Audio 3 Small/Medium | 4 | 3 | 4 | 3 | 4 | 3 | 5 | 4 | **3.65** |
| 3 | Stable Audio Open Small (CPU fallback) | 2 | 3 | 5 | 4 | 3 | 4 | 5 | 4 | **3.45** |
| 4 | Stable Audio Open 1.0 | 2 | 3 | 4 | 4 | 3 | 4 | 5 | 4 | **3.30** |
| 5 | HeartMuLa-oss-3B | 3 | 5 | 2 | 3 | 3 | 2 | 5 | 3 | **3.15** |
| 6 | DiffRhythm 1.2 / 2 | 3 | 4 | 3 | 3 | 2 | 2 | 5 | 3 | **3.05** |
| 7 | MiniMax-Music3 (opt-in, CUDA) | 5 | 2 | 1 | 2 | 3 | 3 | 5 | 2 | **2.95** |
| — | YuE/YuE2, SongGeneration/LeVo, MusicGen, AudioLDM2, AudioX | **Disqualified** | | | | | | | | |

### SFX / ambience

| Rank | Candidate | Q | L | H | I | G | M | P | E | **Total** |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **jsfxr / bfxr2 (procedural)** (style-limited complement) | 2 | 5 | 5 | 5 | 4 | 4 | 5 | 4 | **4.00** |
| 1 (AI) | **Stable Audio 3 Small SFX** | 4 | 3 | 5 | 3 | 4 | 3 | 5 | 4 | **3.80** |
| 3 | Stable Audio Open Small | 3 | 3 | 5 | 4 | 3 | 4 | 5 | 4 | **3.70** |
| 4 | Stable Audio Open 1.0 (ambience up to 47 s) | 3 | 3 | 4 | 4 | 3 | 4 | 5 | 4 | **3.55** |
| 5 | MOSS-SoundEffect v2.0 (Apache, no cap) | 4 | 4 | 3 | 3 | 4 | 2 | 5 | 3 | **3.50** |
| 6 | EzAudio | 3 | 3 | 3 | 3 | 3 | 2 | 5 | 3 | **3.00** |
| — | TangoFlux, MMAudio, Woosh, ThinkSound, HunyuanVideo-Foley (EU-excluded), AudioX, AudioGen | **Disqualified** | | | | | | | | |

### Speech

| Rank | Candidate | Q | L | H | I | G | M | P | E | **Total** |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Kokoro-82M (+ONNX)** | 4 | 5 | 5 | 5 | 3 | 4 | 5 | 3 | **4.35** |
| 2 | **VoxCPM2** | 4 | 5 | 4 | 4 | 5 | 3 | 5 | 4 | **4.20** |
| 3 | Qwen3-TTS | 5 | 5 | 3 | 3 | 5 | 3 | 5 | 4 | **4.15** |
| 4 | Chatterbox (Multilingual V3 / pt-PT pack / Nano) | 4 | 4 | 4 | 4 | 4 | 2 | 5 | 3 | **3.80** |
| 5 | Dia2 | 4 | 4 | 2 | 3 | 4 | 3 | 5 | 3 | **3.45** |
| 6 | Orpheus | 4 | 3 | 3 | 3 | 4 | 2 | 5 | 3 | **3.35** |
| 7 | Piper (GPL engine) | 2 | 2 | 5 | 4 | 2 | 4 | 5 | 3 | **3.15** |
| 8 | Sesame CSM-1B | 3 | 4 | 3 | 2 | 2 | 2 | 5 | 3 | **2.90** |
| — | XTTS-v2, F5-TTS weights, Higgs Audio v3, VibeVoice, IndexTTS2 (until licensed) | **Disqualified** | | | | | | | | |

### Processing

| Rank | Candidate | Q | L | H | I | G | M | P | E | **Total** |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **ffmpeg (LGPL build)** | 5 | 4 | 5 | 5 | 5 | 5 | 5 | 5 | **4.85** |
| 2 | pyloudnorm | 4 | 5 | 5 | 5 | 4 | 3 | 5 | 4 | **4.40** |
| 3 | PyMusicLooper | 3 | 5 | 5 | 4 | 5 | 3 | 5 | 4 | **4.10** |
| 4 | python-audio-separator | 5 | 3 | 4 | 4 | 3 | 4 | 5 | 4 | **4.05** |
| 5 | DeepFilterNet | 4 | 5 | 5 | 4 | 3 | 2 | 5 | 3 | **4.00** |
| 6 | Demucs v4 (archived) | 4 | 4 | 4 | 4 | 3 | 2 | 5 | 3 | **3.70** |
| 7 | RNNoise (via ffmpeg `arnndn`) | 3 | 5 | 5 | 3 | 2 | 3 | 5 | 2 | **3.55** |
| 8 | sox | 4 | 3 | 5 | 3 | 3 | 1 | 5 | 2 | **3.40** |

---

## 7. Recommended architecture (audio)

- **Adapter interface** per role (`music`, `sfx`, `speech`, `process`). Each adapter declares its licence ID, revenue cap and attribution text, and that metadata is stamped into every asset's provenance sidecar.
- **Backend selection:**
  - Probe the device (cuda / rocm / mps / mlx / cpu). Pick the model variant by available memory, e.g. ACE-Step 2B turbo + 0.6B LM at 16 GB or below.
  - **Cap MPS memory**: don't set `PYTORCH_MPS_HIGH_WATERMARK_RATIO=0.0` by default.
- **Python sidecars** managed with `uv` (ACE-Step already ships `uv` + REST), launched on demand and called over localhost HTTP. Procedural SFX (jsfxr/bfxr) and the export pipeline (ffmpeg) need no Python.
- **Defaults per hardware class:**

| Hardware | Music | SFX | Speech |
|---|---|---|---|
| M1 16 GB | ACE-Step 1.5 2B turbo (MLX); SA3 small | SA3 small-sfx; jsfxr | Kokoro; VoxCPM2 (MPS); Chatterbox pt-PT |
| Win + NVIDIA 8–12 GB | ACE-Step 1.5 2B (XL with offload at 12 GB) | SA3 small-sfx / MOSS-SFX v2 | Qwen3-TTS / VoxCPM2; Kokoro |
| CPU-only | SAO Small (11 s); ACE-Step CPU (slow, batch overnight) | jsfxr/bfxr; SAO Small | Kokoro ONNX; Chatterbox Nano |
| AMD ROCm (Linux) | ACE-Step 1.5 (ROCm officially listed) | SA3 (PyTorch ROCm, untested) | Kokoro ONNX; VoxCPM2 (untested) |
| AMD/Intel on Windows | ACE-Step (portable package; backend unclear) | audio-separator DirectML; Kokoro ONNX DirectML | Kokoro ONNX |

---

## 8. Open gaps

1. **SongGeneration / LeVo licence text** wasn't readable (repo 404, HF 401). The non-commercial conclusion rests on secondary sources.
2. **MiniMax-Music3 attribution clause**: does "commercial products must display MiniMax-Music3 in their UI" apply to a game that ships only the outputs? This needs legal reading.
3. **No measured M1 Pro 16 GB timings** for any generative model here. The only Mac data points are ACE-Step 1.5 on an M2 Air (5–10 min per track, needed the watermark hack) and ACE-Step v1 on an M2 Max. A local benchmark is needed (ACE-Step ships `profile_inference.py`).
4. **Stable Audio 3 small-sfx max duration and sample rate** aren't on the card, MPS support isn't explicitly confirmed, and the Gemma terms add-on hasn't been reviewed.
5. **MOSS-SoundEffect v2.0**: full LICENSE file and training-data provenance unread; Mac/CPU support relies on community MLX/GGUF ports.
6. **HeartMuLa**: VRAM, duration and Apple support unknown; training data undisclosed.
7. **Portuguese (pt-PT) quality** is unverified for Qwen3-TTS, VoxCPM2 and Chatterbox's pt-PT pack (VoxCPM2's language list wasn't fully read).
8. **Weights licences not stated in READMEs** for Dia/Dia2 and ACE-Step v1 (HF cards not re-read). Orpheus's Llama 3.2 pass-through terms haven't been reviewed.
9. **ROCm and Windows-AMD** paths are untested for everything except ACE-Step 1.5 (official) and audio-separator (DirectML, experimental). The AMD ACE-Step blog didn't load.
10. **UVR/RoFormer separation weights** have no clear licence. Demucs weights are MIT per the repo, but MUSDB provenance hasn't been reviewed.
11. **ffmpeg filter options** (loudnorm/silenceremove) were cited from long-standing docs, not re-read in full. pyloudnorm and RNNoise licences weren't re-fetched.
12. **Training-data copyright** for ACE-Step 1.5 ("licensed + royalty-free + synthetic") is self-reported. The EU AI Act transparency obligations for GPAI providers apply to the model vendors, not the studio, but should be considered alongside disclosure of AI content (e.g. the Steam AI disclosure form).
13. **ElevenLabs Sound Effects**: which plans count as "commercial" wasn't checked against the plan table.
