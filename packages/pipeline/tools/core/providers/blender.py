"""Blender, headless: deterministic procedural props, and mesh processing for game engines.

Runs `blender -b --factory-startup --python <script> -- '<json>'`: no user add-ons or startup
scripts, only Apollo's own scripts in tools/core/blender_scripts/.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

from tools.core import locate, procs
from tools.core.licensing import LicenceRecord
from tools.core.providers import Capability, Provider, ProviderStatus, Requirements, StageContext, StageOutput

SCRIPTS = Path(__file__).resolve().parents[1] / "blender_scripts"
RECIPES = ("crate", "barrel", "rock", "pallet", "sack", "lantern", "crystal")

BLENDER_LICENCE = LicenceRecord(
    "Blender", "not-applicable", code_licence="GPL-2.0-or-later",
    output_terms="Output you create with Blender is yours (blender.org/about/license)",
    source_url="https://www.blender.org/about/license/", verified_on="2026-12-18")


def blender_exe() -> str | None:
    return locate.find("blender", env_var="APOLLO_BLENDER")


@lru_cache(maxsize=4)
def _version(exe: str) -> str | None:
    import subprocess
    try:
        out = subprocess.run([exe, "--version"], capture_output=True, text=True, timeout=60).stdout
    except (OSError, subprocess.SubprocessError):
        return None
    m = re.search(r"Blender (\d+\.\d+(?:\.\d+)?)", out)
    return m.group(1) if m else None


class _Blender(Provider):
    kind = "blender"
    homepage = "https://www.blender.org/"
    licences = [BLENDER_LICENCE]

    def detect(self) -> ProviderStatus:
        exe = blender_exe()
        if not exe:
            return ProviderStatus(False, missing=["Blender not found (install Blender 4.2+ or set APOLLO_BLENDER)"])
        version = _version(exe)
        if not version:
            return ProviderStatus(False, location=exe, missing=[f"{exe} did not report a version"])
        major, minor = (int(x) for x in version.split(".")[:2])
        if (major, minor) < (4, 2):
            return ProviderStatus(False, version, exe, [f"Blender {version} is older than 4.2"])
        return ProviderStatus(True, version, exe, message=f"Blender {version}")

    def _blend(self, ctx: StageContext, script: str, args: dict) -> dict:
        status = self.detect()
        if not status.installed:
            raise RuntimeError("; ".join(status.missing))
        report = ctx.work_dir / "blender-report.json"
        report.unlink(missing_ok=True)   # one stage may run several scripts: never read the last one's
        args = {**args, "report": str(report)}
        procs.run([status.location, "-b", "--factory-startup", "--python-exit-code", "1",
                   "--python", SCRIPTS / script, "--", json.dumps(args)],
                  ctx.log, cwd=ctx.work_dir, timeout_s=ctx.timeout_s, cancelled=ctx.cancelled)
        if not report.exists():
            raise RuntimeError(f"Blender ran {script} but wrote no report; see the log")
        return json.loads(report.read_text())


class BlenderProcedural(_Blender):
    id = "blender-procedural"
    name = "Blender procedural props"
    capabilities = [Capability("mesh.generate.procedural",
                               "Build a prop from a recipe, deterministically from a seed",
                               inputs={"recipe": "|".join(RECIPES), "seed": "int", "height_m": "float", "name": "text"},
                               outputs={"mesh": "mesh.glb"})]
    requirements = Requirements(min_memory_gb=2, disk_gb=1,
                                evidence="Blender's own minimums; recipes run on CPU in seconds")

    def run(self, ctx: StageContext) -> StageOutput:
        recipe = ctx.params.get("recipe") or "crate"
        if recipe not in RECIPES:
            raise ValueError(f"recipe {recipe!r}: choose one of {', '.join(RECIPES)}")
        seed = int(ctx.params.get("seed") or 1)
        out = ctx.work_dir / f"{recipe}.glb"
        report = self._blend(ctx, "procedural_prop.py", {
            "recipe": recipe, "seed": seed, "height_m": float(ctx.params.get("height_m") or 1.0),
            "name": ctx.params.get("name") or recipe, "output": str(out)})
        return StageOutput({"mesh": out, "report": ctx.work_dir / "blender-report.json"},
                           kinds={"mesh": "mesh.glb", "report": "report.json"},
                           metadata=report, model=f"recipe:{recipe}", seed=seed)


class BlenderThumbnail(_Blender):
    id = "blender-thumbnail"
    name = "Blender thumbnail render"
    capabilities = [Capability("render.preview.png",
                               "Render a square PNG thumbnail of a processed mesh with a camera and sun light",
                               inputs={"mesh": "mesh.glb", "size": "int"},
                               outputs={"png": "image.png"})]
    requirements = Requirements(min_memory_gb=2, disk_gb=1,
                                evidence="Blender's own minimums; a single off-screen render per version")

    def run(self, ctx: StageContext) -> StageOutput:
        out = ctx.work_dir / "preview.png"
        report = self._blend(ctx, "preview_thumbnail.py", {
            "input": str(ctx.inputs["mesh"]), "output": str(out),
            "size": int(ctx.params.get("size") or 512)})
        return StageOutput({"png": out}, kinds={"png": "image.png"},
                           metadata=report)


class BlenderLods(_Blender):
    id = "blender-lod"
    name = "Blender levels of detail"
    capabilities = [Capability("mesh.lod", "Make up to three lighter copies of a mesh for distance rendering",
                               inputs={"mesh": "mesh.glb", "levels": "int"},
                               outputs={"lod1": "mesh.glb", "report": "report.json"})]
    requirements = Requirements(min_memory_gb=2, disk_gb=1,
                                evidence="Blender's own minimums; memory grows with mesh size")

    def run(self, ctx: StageContext) -> StageOutput:
        levels = int(ctx.params.get("levels") or 2)
        outputs = {f"lod{n}": ctx.work_dir / f"lod{n}.glb" for n in range(1, levels + 1)}
        report = self._blend(ctx, "lod.py", {
            "input": str(ctx.inputs["mesh"]), "outputs": [str(p) for p in outputs.values()],
            "ratios": [0.5 ** n for n in range(1, levels + 1)]})
        return StageOutput({**outputs, "report": ctx.work_dir / "blender-report.json"},
                           kinds={**{k: "mesh.glb" for k in outputs}, "report": "report.json"}, metadata=report)


class BlenderProps(_Blender):
    """A prop sheet: split the mesh, then give each prop the single-prop cleanup."""

    id = "blender-props"
    name = "Blender prop sheet split"
    capabilities = [Capability("mesh.split-props",
                               "Split one mesh holding several props into upright, cleaned props with levels of detail",
                               inputs={"mesh": "mesh.glb", "max_triangles": "int", "target_height_m": "float",
                                       "lods": "int", "max_texture_px": "int", "upright": "bool"},
                               outputs={"prop_01": "mesh.glb", "report": "report.json"})]
    requirements = Requirements(min_memory_gb=4, disk_gb=1,
                                evidence="Blender's own minimums; memory grows with mesh size")

    def run(self, ctx: StageContext) -> StageOutput:
        split_dir = ctx.work_dir / "split"
        split_dir.mkdir(parents=True, exist_ok=True)
        split = self._blend(ctx, "split_props.py", {"input": str(ctx.inputs["mesh"]), "out_dir": str(split_dir)})
        tallest = max(p["height"] for p in split["props"])
        target = ctx.params.get("target_height_m")
        artifacts, props = {}, []
        for prop in split["props"]:
            name = prop["name"]
            out = ctx.work_dir / f"{name}.glb"
            # The height asked for is the tallest prop's; the others keep their size beside it.
            height = float(target) * prop["height"] / tallest if target else None
            processed = self._blend(ctx, "process_mesh.py", {
                "input": str(split_dir / f"{name}.glb"), "output": str(out),
                "max_triangles": int(ctx.params.get("max_triangles") or 5000), "target_height_m": height,
                "join": True, "make_uvs": True, "max_texture_px": int(ctx.params.get("max_texture_px") or 2048),
                "upright": bool(ctx.params.get("upright", True)), "square_up": True,
                "texture_format": ctx.params.get("texture_format") or "keep"})
            artifacts[name] = out
            levels = int(ctx.params.get("lods") or 0)
            if levels:
                lods = [ctx.work_dir / f"{name}_lod{n}.glb" for n in range(1, levels + 1)]
                self._blend(ctx, "lod.py", {"input": str(out), "outputs": [str(p) for p in lods],
                                            "ratios": [0.5 ** n for n in range(1, levels + 1)]})
                artifacts.update({p.stem: p for p in lods})
            props.append({"name": name, "height_m": height, "triangles": processed["after"]["triangles"],
                          "processing": processed})
        report = ctx.work_dir / "props.json"
        report.write_text(json.dumps({"loose_parts": split["loose_parts"], "props": props}, indent=2))
        return StageOutput({**artifacts, "report": report},
                           kinds={**{k: "mesh.glb" for k in artifacts}, "report": "report.json"},
                           metadata={"props": len(props)})


class BlenderProcessor(_Blender):
    id = "blender-process"
    name = "Blender mesh processing"
    capabilities = [Capability("mesh.process",
                               "Apply transforms, join, merge by distance, consistent normals, reduce to a budget "
                               "(rebuild and re-bake broken heavy meshes), "
                               "UVs if missing, scale to a height, origin at the base",
                               inputs={"mesh": "mesh.glb", "max_triangles": "int", "target_height_m": "float",
                                       "join": "bool", "make_uvs": "bool", "max_texture_px": "int",
                                       "upright": "bool"},
                               outputs={"mesh": "mesh.glb", "report": "report.json"})]
    requirements = Requirements(min_memory_gb=2, disk_gb=1,
                                evidence="Blender's own minimums; memory grows with mesh size")

    def run(self, ctx: StageContext) -> StageOutput:
        out = ctx.work_dir / "processed.glb"
        params = ctx.params
        report = self._blend(ctx, "process_mesh.py", {
            "input": str(ctx.inputs["mesh"]), "output": str(out),
            "max_triangles": int(params["max_triangles"]) if params.get("max_triangles") else None,
            "target_height_m": float(params["target_height_m"]) if params.get("target_height_m") else None,
            "join": bool(params.get("join", True)), "make_uvs": bool(params.get("make_uvs", True)),
            "max_texture_px": int(params.get("max_texture_px") or 2048),
            "upright": bool(params.get("upright")),
            "texture_format": params.get("texture_format") or "keep"})
        return StageOutput({"mesh": out, "report": ctx.work_dir / "blender-report.json"},
                           kinds={"mesh": "mesh.glb", "report": "report.json"}, metadata=report)
