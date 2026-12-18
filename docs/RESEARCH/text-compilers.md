# Text-to-asset compilers: KILN, PAGAN, SEGAN

Researched 2026-12-18. Sources: the three sites' home, `/docs/` and `/docs/reference/` pages, and for
KILN the installed package. Vendor claims are marked as such.

All three come from one author (Lukas Golino) and share one design. An agent writes YAML source files and
the tool compiles them deterministically and offline into game files. There is no model and no weights,
so the licence question is the tool's code licence and its output terms. Each has a CLI (`--json` on every
command), a Python API and a stdio MCP server (`<tool> mcp --project <dir>`).

| | KILN | PAGAN | SEGAN |
|---|---|---|---|
| Site | https://kiln3d.dev/ | https://pagan.top/ | https://segan.top/ |
| PyPI / version seen | `kiln-gen` 0.35.0 | `pagan-gen` 0.22.1 | `segan-gen` 0.17.1 |
| Makes | stylised 3D models: GLB with parts, skins, clips, variants, LODs; Godot 4 `.tscn` | pixel-art sprite sheets (PNG), tilesets, bitmap fonts, voxel models as sprites or GLB; Godot `.tres` | synth SFX and looping music: WAV (loop points), OGG, Godot `.tres`/`.import`, stems |
| Source | `models/<name>.kiln.yaml` | `sprites/*.sprite.yaml`, `models/*.model.yaml`, `palettes/*.pal.yaml` | `sfx/*.sfx.yaml`, `music/*.song.yaml`, `kits/*.kit.yaml` |
| Code licence | Apache-2.0 (**verified**: installed LICENSE + NOTICE) | Apache-2.0 (site; LICENSE not read) | Apache-2.0 (site; LICENSE not read) |
| Output terms | "Who owns the models? You do." (site) | "Who owns the art? You do." (site) | "The sound is yours." (site) |
| Network | only `kiln pack mirror` (CC0 packs) | none stated | `segan sounds` (Freesound, `FREESOUND_API_KEY`), `segan samples fetch` (sample libraries) |
| Hardware | CPU only; Blender only for FBX/BLEND/OBJ import | CPU; Xvfb for `--engine` previews (reference) | CPU |
| OS | not stated; **run on macOS arm64** | not stated; not run | not stated; not run |

## Measured (KILN only)

2026-12-18, MacBook M1 Pro 16 GB, macOS, kiln-gen 0.35.0 (pipx, Python 3.15.3): `init --style soft_toy`,
`new model pilot --template bean`, `build`: 2.3 s, 0.28 GB peak (KILN's own report), one GLB the stdlib
reader parses with no errors. KILN requires a source's `name:` to equal its file name (error E003).

## Licence notes

- Imported material keeps its own licence. KILN imports CC0 packs and Poly Pizza (CC0 or CC BY) and says it
  refuses NC/ND/"no AI" licences. SEGAN's Freesound search returns only CC0 and CC BY (vendor claim). Sample
  libraries (VSCO2, VCSL, Karoryfer, Neosound) were not checked one by one.
- Apollo's providers never run the network commands. A SEGAN source that mentions samples or Freesound gets
  an `unknown` licence record until someone checks `segan sounds credits`.
- No EU or regional restriction is stated on any of the three sites.

## Not the same as

`instruktlabs/kiln` (Node, MIT, superseded by Greenware) and `blender-kiln` / Kiln Studio (a Claude Code
plugin driving Blender). See `candidates-3d.md` §3.2 and §3.4. Apollo looks for KILN only as `kiln-gen`.
