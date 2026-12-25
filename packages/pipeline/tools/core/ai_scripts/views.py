"""Pictures for a front + back build. Run in the AI venv (NumPy, Pillow).

    views.py rig <front.png> <back.png> <engine views folder> <paint folder>
    views.py grey <cutout.png> <out.png>

`rig` puts each cut-out on a transparent square and writes the two cameras, half a turn apart.
Framing, cameras and the grey backdrop are adapted from image-to-3dlab (Apache-2.0, commit
019edc4, scripts/pixal3d_generate.py and image_to_3dlab/back_view.py); see THIRD_PARTY_NOTICES.md.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

FOV = 0.3490658503988659          # the 20 degree camera the weights are designed around
GAUGE_CAMERA = np.array([[1.0, 0.0, 0.0, 0.0], [0.0, 0.0, -1.0, -2.83564091],
                         [0.0, 1.0, 0.0, 0.0], [0.0, 0.0, 0.0, 1.0]])
SIDES = {"front": 0, "back": 180}   # degrees about the vertical axis
VIEW_SIZE = 768
GREY = 236


def cut_out(path: Path) -> Image.Image:
    image = Image.open(path)
    rgba = image.convert("RGBA")
    if rgba.getchannel("A").getextrema()[0] > 128:
        raise SystemExit(f"{path.name} still has its background: a cut-out with transparency is needed")
    return rgba


def pad_view(rgba: Image.Image, size: int) -> Image.Image:
    """The subject centred on a transparent square, its longer side at 90% of it."""
    box = rgba.getchannel("A").point(lambda a: 255 if a > 128 else 0).getbbox()
    subject = rgba.crop(box) if box else rgba
    scale = 0.9 * size / max(subject.width, subject.height)
    subject = subject.resize((max(1, round(subject.width * scale)), max(1, round(subject.height * scale))),
                             Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(subject, ((size - subject.width) // 2, (size - subject.height) // 2), subject)
    return canvas


def turn(degrees: float) -> np.ndarray:
    c, s = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    return np.round(np.array([[c, -s, 0, 0], [s, c, 0, 0], [0, 0, 1.0, 0], [0, 0, 0, 1.0]]), 12)


def write_views(cuts: dict, folder: Path, size: int) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    frames = []
    for side, degrees in SIDES.items():
        name = f"view_{degrees:03d}.png"
        pad_view(cuts[side], size).save(folder / name)
        frames.append({"file_path": name, "camera_angle_x": FOV,
                       "transform_matrix": (turn(degrees) @ GAUGE_CAMERA).tolist()})
    rig = {"camera_angle_x": FOV, "mesh_scale": 1, "frames": frames}
    (folder / "transforms.json").write_text(json.dumps(rig, indent=2) + "\n")


def main(argv: list[str]) -> int:
    if argv[0] == "grey":
        rgba = cut_out(Path(argv[1]))
        Image.alpha_composite(Image.new("RGBA", rgba.size, (GREY, GREY, GREY, 255)), rgba).convert("RGB").save(argv[2])
        return 0
    front, back, engine_views, paint_views = (Path(a) for a in argv[1:5])
    cuts = {"front": cut_out(front), "back": cut_out(back)}
    write_views(cuts, engine_views, VIEW_SIZE)
    # Pixel Match reads copies at the pictures' own size, framed the same way.
    write_views(cuts, paint_views, max(VIEW_SIZE, *(n for cut in cuts.values() for n in cut.size)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
