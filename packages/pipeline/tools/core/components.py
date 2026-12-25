"""Every model, tool and dependency Apollo can use: whether it is here, what it costs, and how to
get or remove it. Behind the studio's "Models and dependencies" tab and `python -m tools component`.

Nothing here runs by itself. An install names its size, source and licence first, downloads only
after consent, and uses pinned revisions. Only what Apollo itself downloaded can be removed:
caches shared with other programs, and programs installed on the system, are left alone.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

from tools.core import hunyuan_setup as hunyuan
from tools.core import locate, optin
from tools.core import pixal3d_setup as pixal
from tools.core import realesrgan_setup as esrgan
from tools.core.storage import FileLock
from tools.lib.ai_defaults import autorig_py, hf_hub_cache, mlx_venv_python

HEADROOM_GB = 2      # free space kept beyond a download
FLUX = ("black-forest-labs/FLUX.2-klein-4B", "e7b7dc27f91deacad38e78976d1f2b499d76a294",
        ["tokenizer/*", "transformer/*", "text_encoder/*", "vae/*"])
BIREFNET = ("ZhengPeng7/BiRefNet", "ee8863f3d5a45cee9a24359528309b5b8b8ced06", None)
# import name -> pip name, for the AI environment the picture tools run in.
PYTHON = {"numpy": "numpy", "PIL": "pillow", "scipy": "scipy", "cv2": "opencv-python-headless",
          "torch": "torch", "transformers": "transformers", "timm": "timm", "kornia": "kornia",
          "mflux": "mflux", "huggingface_hub": "huggingface_hub", "trimesh": "trimesh", "rtree": "rtree"}
TOOLS = {
    # id: (name, what for, how to get it)
    "blender": ("Blender", "processes, rigs and renders every model", "https://www.blender.org/download/"),
    "godot": ("Godot", "checks that a model imports in the game engine", "https://godotengine.org/download/"),
    "ffmpeg": ("FFmpeg", "converts and measures audio", "https://ffmpeg.org/download.html"),
    "git": ("Git", "fetches the engine's source", "https://git-scm.com/downloads"),
    "cmake": ("CMake", "builds the engine", "https://cmake.org/download/"),
}


@dataclass
class Component:
    id: str
    name: str
    kind: str                          # "model" | "tool" | "python"
    purpose: str
    licence: str = ""
    source: str = ""
    size_gb: float | None = None       # what an install downloads
    installed: bool = False
    location: str = ""
    used_gb: float | None = None       # on disk now; files linked into two sets count in both
    needs: list[str] = field(default_factory=list)      # components to install first
    missing: str = ""
    installable: bool = False
    removable: bool = False
    hint: str = ""                     # what to do by hand when Apollo cannot
    terms: str = ""                    # to agree to before it can be installed or used
    agreed: str = ""                   # the country declared when agreeing


def _used(folder: Path) -> float | None:
    if not folder.is_dir():
        return None
    return round(sum(p.stat().st_size for p in folder.rglob("*") if p.is_file()) / 1e9, 2)


def _manifest_complete(folder: Path) -> bool:
    try:
        files = json.loads((folder / pixal.MANIFEST).read_text(encoding="utf-8"))["files"]
    except (OSError, ValueError, KeyError):
        return False
    return all((folder / Path(f["name"]).name).is_file() for f in files)


def _engine_models() -> list[Component]:
    sets = [
        ("pixal3d", "Pixal3D", "image-to-3D from one picture; also builds the engine", pixal.models_dir(),
         pixal.DOWNLOAD_GB, "Weights MIT; DINOv3 encoder: DINOv3 License; matting MIT",
         f"https://huggingface.co/{pixal.WEIGHTS_REPO}", []),
        ("pixal3d-multiview", "Pixal3D front and back", "builds from two or four pictures", pixal.mv_models_dir(),
         pixal.MV_DOWNLOAD_GB, "MIT; DINOv3 License", f"https://huggingface.co/{pixal.MV_REPO}", ["pixal3d"]),
        ("trellis2", "TRELLIS.2", "a second image-to-3D model", pixal.trellis_models_dir(),
         pixal.TRELLIS_DOWNLOAD_GB, "MIT; DINOv3 License", f"https://huggingface.co/{pixal.MATTE_REPO}", ["pixal3d"]),
    ]
    out = []
    for cid, name, purpose, folder, size, licence, source, needs in sets:
        complete = (all((folder / n).is_file() for n in pixal.TRELLIS_FILES) if cid == "trellis2"
                    else _manifest_complete(folder))
        built = pixal.cli_path().is_file()
        out.append(Component(cid, name, "model", purpose, licence, source, size, complete and built, str(folder),
                             _used(folder), needs, "" if complete and built else
                             ("the engine is not built" if complete else "weights not downloaded"),
                             installable=True, removable=folder.is_dir()))
    return out


def _snapshot(repo: str, revision: str) -> Path:
    return hf_hub_cache() / ("models--" + repo.replace("/", "--")) / "snapshots" / revision


def _hub_models() -> list[Component]:
    out = []
    for cid, name, purpose, (repo, revision, _), size, licence, probe in (
            ("flux2-klein", "FLUX.2 klein 4B", "draws concept, back and skin pictures", FLUX, 15.0, "Apache-2.0",
             "transformer/diffusion_pytorch_model.safetensors"),
            ("birefnet", "BiRefNet", "removes picture backgrounds", BIREFNET, 0.9, "MIT", "model.safetensors")):
        folder = _snapshot(repo, revision)
        here = (folder / probe).is_file()
        out.append(Component(cid, name, "model", purpose, licence, f"https://huggingface.co/{repo}", size, here,
                             str(folder), None, ["python-packages"], "" if here else "weights not downloaded",
                             installable=True,
                             hint="Kept in the Hugging Face cache, which other programs share: remove it there."))
    return out


def _skintokens() -> Component:
    script = autorig_py()
    here = False
    if script.is_file():
        try:
            here = subprocess.run([sys.executable, str(script), "status", "--quick"], capture_output=True,
                                  timeout=60).returncode == 0
        except (OSError, subprocess.SubprocessError):
            pass
    return Component("skintokens", "SkinTokens auto-rig", "model", "fits a skeleton to a character",
                     "MIT code and checkpoints", "https://huggingface.co/VAST-AI/SkinTokens", 5.6, here,
                     str(Path.home() / ".cache" / "blender-kiln" / "skintokens"), None, [],
                     "" if here else "not set up" if script.is_file() else "the blender-kiln plugin is not installed",
                     installable=script.is_file(), hint="" if script.is_file() else
                     "Install the blender-kiln plugin first.")


def _hunyuan() -> Component:
    agreed = optin.accepted("hunyuan3d")
    left = hunyuan.missing()
    folder = hunyuan.engine_dir()
    return Component("hunyuan3d", "Hunyuan3D 2.0", "model", "another image-to-3D model, not for the EU, UK or South Korea",
                     "Tencent Hunyuan Community License", optin.HUNYUAN3D.licence_url, hunyuan.DOWNLOAD_GB,
                     not left and bool(agreed), str(folder), _used(folder), ["python-packages"],
                     ", ".join(left), installable=bool(agreed) and bool(left), removable=folder.is_dir(),
                     hint="" if agreed else "Off. Agree to the licence before installing.",
                     terms=optin.HUNYUAN3D.terms, agreed=agreed["country"] if agreed else "")


def _esrgan() -> Component:
    here = esrgan.installed()
    return Component("realesrgan", "Real-ESRGAN x4plus", "model", "upscales the head crop for a hero face",
                     "BSD-3-Clause", "https://github.com/xinntao/Real-ESRGAN", 0.07, here, str(esrgan.folder()),
                     _used(esrgan.folder()), [], "" if here else "weights not downloaded",
                     installable=not here, removable=esrgan.weights().is_file())


def missing_python() -> list[str] | None:
    """Packages the AI environment lacks, or None when there is no such environment."""
    code = f"import importlib.util as u; print(','.join(m for m in {list(PYTHON)!r} if not u.find_spec(m)))"
    try:
        done = subprocess.run([mlx_venv_python(), "-c", code], capture_output=True, text=True, timeout=60, check=True)
    except (OSError, subprocess.SubprocessError):
        return None
    return [PYTHON[m] for m in done.stdout.strip().split(",") if m]


def _python() -> Component:
    missing = missing_python()
    return Component("python-packages", "AI Python packages", "python",
                     "what the picture tools run on: " + ", ".join(PYTHON.values()), "each package's own",
                     "https://pypi.org", None, missing == [], str(Path(mlx_venv_python())),
                     missing="no AI environment" if missing is None else ", ".join(missing),
                     installable=bool(missing),
                     hint="Create a Python environment at ~/.venv/mlx315 first." if missing is None else "")


def _tools() -> list[Component]:
    out = []
    for cid, (name, purpose, url) in TOOLS.items():
        found = locate.find(cid, env_var=f"APOLLO_{cid.upper()}")
        out.append(Component(cid, name, "tool", purpose, source=url, installed=bool(found), location=found or "",
                             missing="" if found else "not found on this machine",
                             hint="" if found else "Install it yourself; Apollo does not change the system."))
    return out


def catalog() -> list[Component]:
    return [*_engine_models(), _hunyuan(), *_hub_models(), _esrgan(), _skintokens(), _python(), *_tools()]


def get(component_id: str) -> Component:
    for c in catalog():
        if c.id == component_id:
            return c
    raise KeyError(f"no component {component_id!r}")


def _command(c: Component) -> list[str]:
    """The argv that installs `c`; its output is the progress log."""
    if c.id in ("pixal3d", "pixal3d-multiview", "trellis2"):
        flags = {"pixal3d-multiview": ["--multiview"], "trellis2": ["--trellis"]}.get(c.id, [])
        return [sys.executable, "-u", "-m", "tools.core.pixal3d_setup", "--yes", *flags]
    if c.id == "realesrgan":
        return [sys.executable, "-u", "-m", "tools.core.realesrgan_setup", "--yes"]
    if c.id == "hunyuan3d":
        return [sys.executable, "-u", "-m", "tools.core.hunyuan_setup", "--yes"]
    if c.id in ("flux2-klein", "birefnet"):
        repo, revision, patterns = FLUX if c.id == "flux2-klein" else BIREFNET
        code = ("import sys; from huggingface_hub import snapshot_download; "
                f"print(snapshot_download({repo!r}, revision={revision!r}, allow_patterns={patterns!r}))")
        return [mlx_venv_python(), "-u", "-c", code]
    if c.id == "skintokens":
        return [sys.executable, "-u", str(autorig_py()), "setup", "--yes"]
    if c.id == "python-packages":
        return [mlx_venv_python(), "-m", "pip", "install", *(missing_python() or [])]
    raise RuntimeError(f"Apollo does not install {c.name}: {c.hint or c.source}")


def install(component_id: str) -> Component:
    c = get(component_id)
    if not c.installable:
        if c.installed:
            return c
        raise RuntimeError(f"Apollo does not install {c.name}: {c.hint or c.source}")
    for need in c.needs:
        if not get(need).installed:
            raise RuntimeError(f"install {get(need).name} first")
    if c.size_gb:
        base = Path(c.location)
        while not base.exists():
            base = base.parent
        free = shutil.disk_usage(base).free / 1e9
        if not c.installed and free < c.size_gb + HEADROOM_GB:
            raise RuntimeError(f"{c.name} needs {c.size_gb:g} GB and {free:.0f} GB is free")
    env = os.environ.copy()
    if c.id in ("flux2-klein", "birefnet"):
        env.pop("HF_HUB_OFFLINE", None)
        env.pop("HF_HOME", None)          # the cache the providers read
    # One install at a time: two would write the same files and build the same engine.
    with FileLock(pixal.engine_dir().parent / ".install.lock"):
        subprocess.run(_command(c), check=True, env=env, cwd=Path(__file__).resolve().parents[2])
    return get(component_id)


def remove(component_id: str) -> Component:
    """Delete a model set Apollo downloaded. Files it shares with another set stay with that one."""
    c = get(component_id)
    if not c.removable:
        raise RuntimeError(f"Apollo does not remove {c.name}: {c.hint or 'it was not installed by Apollo'}")
    folder = Path(c.location).resolve()
    if c.id == "realesrgan":
        esrgan.weights().unlink()          # only the file Apollo downloaded, never its folder
        return get(component_id)
    if c.id == "hunyuan3d":
        if folder != hunyuan.engine_dir().resolve() or not (folder / "source" / ".git").is_dir():
            raise RuntimeError(f"{folder} is not a Hunyuan3D folder Apollo made: not removed")
    elif folder.parent != (pixal.engine_dir() / "models").resolve():
        raise RuntimeError(f"{folder} is outside Apollo's model folder: not removed")
    shutil.rmtree(folder)
    return get(component_id)
