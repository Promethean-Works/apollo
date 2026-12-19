"""Validation: checks with severities, grouped into profiles. See docs/ASSET_QUALITY.md."""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Callable

from tools.core import glb

SCHEMA = "apollo.validation/1"
GODOT_EXTENSIONS = {"KHR_materials_emissive_strength", "KHR_texture_transform", "KHR_materials_unlit",
                    "KHR_mesh_quantization", "KHR_lights_punctual", "KHR_materials_transmission",
                    "KHR_materials_clearcoat", "KHR_materials_ior", "KHR_materials_specular",
                    "KHR_materials_sheen", "KHR_materials_volume", "KHR_texture_basisu", "EXT_texture_webp"}


@dataclass
class Check:
    id: str
    label: str
    severity: str        # error | warning | info
    status: str          # pass | fail | skip
    measured: Any = None
    expected: Any = None
    message: str = ""


@dataclass
class Report:
    profile: str
    target: str
    checks: list[Check] = field(default_factory=list)

    def add(self, *args, **kwargs) -> Check:
        c = Check(*args, **kwargs)
        self.checks.append(c)
        return c

    @property
    def passed(self) -> bool:
        return not any(c.severity == "error" and c.status == "fail" for c in self.checks)

    def counts(self) -> dict:
        out = {"error": 0, "warning": 0, "info": 0, "skipped": 0}
        for c in self.checks:
            if c.status == "skip":
                out["skipped"] += 1
            elif c.status == "fail" and c.severity in ("error", "warning"):
                out[c.severity] += 1
            elif c.severity == "info":
                out["info"] += 1
        return out

    def to_dict(self) -> dict:
        return {"schema": SCHEMA, "profile": self.profile, "target": self.target, "passed": self.passed,
                "counts": self.counts(), "checks": [asdict(c) for c in self.checks]}


def _ok(cond: bool) -> str:
    return "pass" if cond else "fail"


def _pow2(n: int | None) -> bool:
    return bool(n) and (n & (n - 1)) == 0


def validate_prop_3d(mesh: Path, params: dict, processing: dict | None = None) -> Report:
    r = Report("prop-3d", str(mesh))
    try:
        g = glb.read(mesh)
    except (glb.GlbError, ValueError, KeyError) as e:
        r.add("glb.parse", "Readable GLB 2.0", "error", "fail", message=str(e))
        return r
    r.add("glb.parse", "Readable GLB 2.0", "error", "pass", measured=g.generator)
    r.add("glb.structure", "No structural errors", "error", _ok(not g.errors), measured=len(g.errors),
          expected=0, message="; ".join(g.errors[:5]))
    r.add("mesh.present", "Has triangle meshes", "error", _ok(g.triangles > 0), measured=g.triangles, expected="> 0")
    r.add("mesh.finite", "No NaN/Inf positions", "error", _ok(g.non_finite_positions == 0),
          measured=g.non_finite_positions, expected=0)
    budget = params.get("max_triangles")
    if budget:
        r.add("mesh.triangles", "Triangle budget", "error", _ok(g.triangles <= int(budget)),
              measured=g.triangles, expected=f"<= {budget}")
    else:
        r.add("mesh.triangles", "Triangle budget", "info", "skip", measured=g.triangles, message="no budget set")
    prims = g.primitives
    no_normals = [p.mesh for p in prims if "NORMAL" not in p.attributes]
    r.add("mesh.normals", "Every primitive has normals", "warning", _ok(not no_normals),
          measured=len(prims) - len(no_normals), expected=len(prims), message=", ".join(no_normals[:5]))
    textured = any(m["base_color_texture"] or m["normal_texture"] for m in g.materials)
    no_uv = [p.mesh for p in prims if "TEXCOORD_0" not in p.attributes]
    r.add("mesh.uvs", "Every primitive has UVs", "error" if textured else "warning", _ok(not no_uv),
          measured=len(prims) - len(no_uv), expected=len(prims), message=", ".join(no_uv[:5]))
    no_mat = [p.mesh for p in prims if p.material is None]
    r.add("material.assigned", "Every primitive has a material", "warning", _ok(not no_mat),
          measured=len(g.materials), message=", ".join(no_mat[:5]))
    max_px = int(params.get("max_texture_px") or 2048)
    big = [f"{i.name or i.index}: {i.width}x{i.height}" for i in g.images
           if i.width and i.height and (max(i.width, i.height) > max_px or not (_pow2(i.width) and _pow2(i.height)))]
    r.add("texture.size", f"Textures <= {max_px}px and power of two", "warning", _ok(not big),
          measured=len(g.images), message="; ".join(big[:5]))
    external = [i.external_uri for i in g.images if i.external_uri]
    r.add("texture.external", "Self-contained (no external images)", "error", _ok(not external),
          measured=len(external), expected=0, message=", ".join(external[:5]))
    size = g.size
    if size:
        height = size[1]
        target = params.get("target_height_m")
        if target:
            t = float(target)
            r.add("scale.height", "Height matches target", "error", _ok(abs(height - t) <= 0.05 * t),
                  measured=round(height, 4), expected=f"{t} m ±5%")
        else:
            r.add("scale.height", "Plausible real-world size", "error", _ok(0.01 <= height <= 100),
                  measured=round(height, 4), expected="0.01–100 m")
        r.add("origin.base", "Sits on the floor (min Y = 0)", "warning",
              _ok(abs(g.bounds_min[1]) <= 0.01 * max(height, 1e-6)), measured=round(g.bounds_min[1], 5), expected=0)
        cx = (g.bounds_min[0] + g.bounds_max[0]) / 2
        cz = (g.bounds_min[2] + g.bounds_max[2]) / 2
        span = max(size[0], size[2], 1e-6)
        r.add("origin.centred", "Centred on the origin (XZ)", "warning",
              _ok(abs(cx) <= 0.05 * span and abs(cz) <= 0.05 * span), measured=[round(cx, 4), round(cz, 4)], expected=[0, 0])
    else:
        r.add("scale.height", "Has measurable bounds", "error", "fail", message="no bounds could be computed")
    unsupported = [e for e in g.extensions_required if e not in GODOT_EXTENSIONS]
    r.add("extensions.required", "Required extensions are supported", "error", _ok(not unsupported),
          measured=g.extensions_required, message=", ".join(unsupported))
    r.add("skin.absent", "Skins / joints", "info", "pass", measured={"skins": g.skins, "joints": g.joints})
    r.add("info.size", "Size (m, x/y/z)", "info", "pass", measured=size)
    r.add("info.counts", "Vertices / materials / textures", "info", "pass",
          measured={"vertices": g.vertices, "materials": len(g.materials), "images": len(g.images)})
    if processing:
        after = processing.get("after", {})
        r.add("processing.non_manifold", "Open or non-manifold edges (Blender)", "info", "pass",
              measured=after.get("open_or_non_manifold_edges"))
    return r


def validate_godot_import(report: dict, expected_height: float | None) -> Report:
    r = Report("godot-import", "godot")
    r.add("godot.import", "Godot imported the scene", "error", _ok(bool(report.get("imported_files"))),
          measured=report.get("imported_files"), message="the exit code is not trusted; the imported file is")
    load = report.get("load") or {}
    r.add("godot.load", "Scene loads and instantiates", "error", _ok(bool(load.get("loaded"))))
    r.add("godot.meshes", "Has MeshInstance3D nodes", "error", _ok(load.get("meshes", 0) > 0), measured=load.get("meshes"))
    if expected_height and load.get("aabb"):
        top = max(a[1] + a[4] for a in load["aabb"])
        bottom = min(a[1] for a in load["aabb"])
        h = top - bottom
        r.add("godot.aabb", "Engine height matches the GLB", "warning", _ok(abs(h - expected_height) <= 0.01 * max(expected_height, 1e-6)),
              measured=round(h, 4), expected=round(expected_height, 4))
    errs = report.get("errors") or []
    r.add("godot.errors", "No importer errors", "warning", _ok(not errs), measured=len(errs), message="; ".join(errs[:3]))
    return r


def validate_character_3d(mesh: Path, params: dict, processing: dict | None = None) -> Report:
    """Validation profile for a rigged character: like prop-3d, but skins are required."""
    r = Report("character-3d", str(mesh))
    try:
        g = glb.read(mesh)
    except (glb.GlbError, ValueError, KeyError) as e:
        r.add("glb.parse", "Readable GLB 2.0", "error", "fail", message=str(e))
        return r
    r.add("glb.parse", "Readable GLB 2.0", "error", "pass", measured=g.generator)
    r.add("glb.structure", "No structural errors", "error", _ok(not g.errors), measured=len(g.errors),
          expected=0, message="; ".join(g.errors[:5]))
    r.add("mesh.present", "Has triangle meshes", "error", _ok(g.triangles > 0), measured=g.triangles, expected="> 0")
    r.add("mesh.finite", "No NaN/Inf positions", "error", _ok(g.non_finite_positions == 0),
          measured=g.non_finite_positions, expected=0)
    budget = params.get("max_triangles")
    if budget:
        r.add("mesh.triangles", "Triangle budget", "error", _ok(g.triangles <= int(budget)),
              measured=g.triangles, expected=f"<= {budget}")
    else:
        r.add("mesh.triangles", "Triangle budget", "info", "skip", measured=g.triangles, message="no budget set")
    prims = g.primitives
    no_normals = [p.mesh for p in prims if "NORMAL" not in p.attributes]
    r.add("mesh.normals", "Every primitive has normals", "warning", _ok(not no_normals),
          measured=len(prims) - len(no_normals), expected=len(prims), message=", ".join(no_normals[:5]))
    textured = any(m["base_color_texture"] or m["normal_texture"] for m in g.materials)
    no_uv = [p.mesh for p in prims if "TEXCOORD_0" not in p.attributes]
    r.add("mesh.uvs", "Every primitive has UVs", "error" if textured else "warning", _ok(not no_uv),
          measured=len(prims) - len(no_uv), expected=len(prims), message=", ".join(no_uv[:5]))
    no_mat = [p.mesh for p in prims if p.material is None]
    r.add("material.assigned", "Every primitive has a material", "warning", _ok(not no_mat),
          measured=len(g.materials), message=", ".join(no_mat[:5]))
    max_px = int(params.get("max_texture_px") or 2048)
    big = [f"{i.name or i.index}: {i.width}x{i.height}" for i in g.images
           if i.width and i.height and (max(i.width, i.height) > max_px or not (_pow2(i.width) and _pow2(i.height)))]
    r.add("texture.size", f"Textures <= {max_px}px and power of two", "warning", _ok(not big),
          measured=len(g.images), message="; ".join(big[:5]))
    external = [i.external_uri for i in g.images if i.external_uri]
    r.add("texture.external", "Self-contained (no external images)", "error", _ok(not external),
          measured=len(external), expected=0, message=", ".join(external[:5]))
    size = g.size
    if size:
        height = size[1]
        target = params.get("target_height_m")
        if target:
            t = float(target)
            r.add("scale.height", "Height matches target", "error", _ok(abs(height - t) <= 0.05 * t),
                  measured=round(height, 4), expected=f"{t} m ±5%")
        else:
            r.add("scale.height", "Plausible real-world size", "error", _ok(0.01 <= height <= 100),
                  measured=round(height, 4), expected="0.01–100 m")
        r.add("origin.base", "Sits on the floor (min Y = 0)", "warning",
              _ok(abs(g.bounds_min[1]) <= 0.01 * max(height, 1e-6)), measured=round(g.bounds_min[1], 5), expected=0)
        cx = (g.bounds_min[0] + g.bounds_max[0]) / 2
        cz = (g.bounds_min[2] + g.bounds_max[2]) / 2
        span = max(size[0], size[2], 1e-6)
        r.add("origin.centred", "Centred on the origin (XZ)", "warning",
              _ok(abs(cx) <= 0.05 * span and abs(cz) <= 0.05 * span), measured=[round(cx, 4), round(cz, 4)], expected=[0, 0])
    else:
        r.add("scale.height", "Has measurable bounds", "error", "fail", message="no bounds could be computed")
    unsupported = [e for e in g.extensions_required if e not in GODOT_EXTENSIONS]
    r.add("extensions.required", "Required extensions are supported", "error", _ok(not unsupported),
          measured=g.extensions_required, message=", ".join(unsupported))
    # A character must be rigged: at least one skin.
    r.add("skin.present", "Has at least one skin (skeleton + skin weights)", "error",
          _ok(g.skins > 0), measured=g.skins, expected=">= 1")
    r.add("info.size", "Size (m, x/y/z)", "info", "pass", measured=size)
    r.add("info.counts", "Vertices / materials / textures / skins / joints", "info", "pass",
          measured={"vertices": g.vertices, "materials": len(g.materials), "images": len(g.images),
                    "skins": g.skins, "joints": g.joints})
    if processing:
        after = processing.get("after", {})
        r.add("processing.non_manifold", "Open or non-manifold edges (Blender)", "info", "pass",
              measured=after.get("open_or_non_manifold_edges"))
        rig = processing.get("rig", {})
        if rig:
            r.add("rig.bones", "Rig bones (Blender Rigify)", "info", "pass",
                  measured={"bones": rig.get("rig_bones"), "pose_bones": rig.get("rig_pose_bones")})
    return r


PROFILES: dict[str, Callable[..., Report]] = {"prop-3d": validate_prop_3d, "character-3d": validate_character_3d}


def write(report: Report, path: Path) -> dict:
    data = report.to_dict()
    path.write_text(json.dumps(data, indent=2))
    return data
