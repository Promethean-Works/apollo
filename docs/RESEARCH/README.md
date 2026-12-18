# Research

Baseline date: **2026-12-18**. Method: four parallel research passes over primary sources (GitHub
repositories and releases, Hugging Face model cards, licence texts, official docs), plus inspection
of what is installed on the reference machine. Nothing was downloaded or run for the research
itself; local evidence comes from files already on the machine.

## Evidence labels (used in every file)

| Label | Meaning |
|---|---|
| **VERIFIED** | read in the primary source (URL given) on the baseline date |
| **OFFICIAL CLAIM** | stated by the project/vendor, not reproduced |
| **INDEPENDENT** | third-party measurement or report |
| **UNVERIFIED** | inference or estimate; treat as a hypothesis |
| **MEASURED HERE** | run on the reference machine, recorded in `HARDWARE.md` |

Each file also gives a confidence level per finding.

## Files

| File | Scope |
|---|---|
| [TOOLS_AND_MODELS.md](TOOLS_AND_MODELS.md) | consolidated rankings per role and the decisions they drive |
| [LICENSING.md](LICENSING.md) | code vs weights vs outputs; disqualified and conditional components |
| [HARDWARE.md](HARDWARE.md) | feasibility per machine class; measured runs |
| [candidates-3d.md](candidates-3d.md) | image/text-to-3D, procedural, processing, cloud references |
| [candidates-2d.md](candidates-2d.md) | image backends and models, background removal, upscaling, textures, sprites |
| [candidates-audio.md](candidates-audio.md) | music, SFX, speech, processing, engine formats |
| [candidates-characters-vfx-worlds.md](candidates-characters-vfx-worlds.md) | rigging, motion, retargeting, VFX/shaders, worlds, engine export, MCP bridges |

## Scoring

Weights (1–5 per criterion): output quality 25 %, licence 15 %, hardware feasibility/cost 15 %,
integration 15 %, game-readiness 10 %, maturity 10 %, privacy/offline 5 %, extensibility 5 %.
Disqualifiers override scores: non-commercial or EU-excluding weights, no viable integration, or
hardware no target machine class can supply.

## Refreshing

Licences change between versions of the same model (Qwen-Image 2.1 became research-only). Re-verify
a component's licence when its version changes, and record the date. Each candidates file ends
with its open gaps; close them before relying on the affected component.
