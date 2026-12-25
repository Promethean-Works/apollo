"""Pictures for a front + back build. Run in the AI venv (NumPy, Pillow).

    views.py rig <front.png> <back.png> <engine views folder> <paint folder> [<right.png> [<left.png>]]
    views.py grey <cutout.png> <out.png>

`rig` puts each cut-out on a transparent square and writes the cameras: front and back half a turn
apart, and with a right side also the sides (the left one is the right one mirrored unless given).
The sides only shape the model; the paint folder holds the front and the back.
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
# Degrees about the vertical axis, in the order the engine expects. The subject faces the front camera.
SIDES = {"front": 0, "right": 270, "back": 180, "left": 90}
VIEW_SIZE = 768
GREY = 236


def cut_out(path: Path) -> Image.Image:
    image = Image.open(path)
    rgba = image.convert("RGBA")
    if rgba.getchannel("A").getextrema()[0] > 128:
        raise SystemExit(f"{path.name} still has its background: a cut-out with transparency is needed")
    return rgba


def crop(rgba: Image.Image) -> Image.Image:
    box = rgba.getchannel("A").point(lambda a: 255 if a > 128 else 0).getbbox()
    return rgba.crop(box) if box else rgba


def pad_views(cuts: dict, size: int) -> dict:
    """Each subject centred on a transparent square.

    Front and back: each picture's longer side fills 90%. With sides: one shared height, so a long
    side is not drawn as large as a narrow front, which would build a short model.
    """
    subjects = {side: crop(cut) for side, cut in cuts.items()}
    if "right" in subjects:
        height = 0.9 * size / max(max(s.width, s.height) / s.height for s in subjects.values())
        scales = {side: height / s.height for side, s in subjects.items()}
    else:
        scales = {side: 0.9 * size / max(s.width, s.height) for side, s in subjects.items()}
    out = {}
    for side, subject in subjects.items():
        resized = subject.resize((max(1, round(subject.width * scales[side])),
                                  max(1, round(subject.height * scales[side]))), Image.LANCZOS)
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        canvas.paste(resized, ((size - resized.width) // 2, (size - resized.height) // 2), resized)
        out[side] = canvas
    return out


def turn(degrees: float) -> np.ndarray:
    c, s = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    return np.round(np.array([[c, -s, 0, 0], [s, c, 0, 0], [0, 0, 1.0, 0], [0, 0, 0, 1.0]]), 12)


def write_views(pictures: dict, folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    frames = []
    for side, degrees in SIDES.items():
        if side not in pictures:
            continue
        name = f"view_{degrees:03d}.png"
        pictures[side].save(folder / name)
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
    if len(argv) > 5:
        cuts["right"] = cut_out(Path(argv[5]))
        cuts["left"] = (cut_out(Path(argv[6])) if len(argv) > 6
                        else cuts["right"].transpose(Image.Transpose.FLIP_LEFT_RIGHT))
    write_views(pad_views(cuts, VIEW_SIZE), engine_views)
    # Pixel Match reads copies at the pictures' own size, framed the same way; never the sides.
    large = pad_views(cuts, max(VIEW_SIZE, *(n for cut in cuts.values() for n in cut.size)))
    write_views({side: large[side] for side in ("front", "back")}, paint_views)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
