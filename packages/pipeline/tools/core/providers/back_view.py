"""The back or the right side of a subject, drawn from its front picture by FLUX.2 Klein in edit mode.

The wording and the grey backdrop are adapted from image-to-3dlab (Apache-2.0, commit 019edc4,
image_to_3dlab/back_view.py), which drew them with Qwen-Image. Runs on cached weights only.
"""

from __future__ import annotations

from pathlib import Path

from tools.core import procs
from tools.core.providers import Capability, ProviderStatus, StageContext, StageOutput
from tools.core.providers.mflux import MfluxFlux2
from tools.lib.ai_defaults import default_ai_env, mflux_bin, mlx_venv_python

SCRIPT = Path(__file__).resolve().parents[1] / "ai_scripts" / "views.py"
EDIT_BINARY = "mflux-generate-flux2-edit"

# Name only what you want: naming a thing summons it, so no parts are named.
PROMPT = ("The same subject as in the reference image, seen from directly behind: the camera has "
          "moved 180 degrees around it. Same pose, same proportions, same size and same position "
          "in the frame. The view shows the back of exactly the parts that are in the reference "
          "and ends exactly where the reference ends. The outline matches the reference: the same "
          "width at every height, and every part at the same height and the same size as in the "
          "reference. Keep the colours, materials and design consistent with the reference. Flat "
          "even lighting, plain light grey background.")
SIDE_PROMPT = ("The side view from a turnaround sheet of the same subject as in the reference image: seen "
               "exactly from its right side, in strict profile, its front pointing to the right edge of the "
               "picture and its rear to the left edge, its whole length from front to rear visible, nothing of "
               "its front turned to the camera. Same pose, same proportions, same size and same height in the "
               "frame. Keep the colours, materials and design consistent with the reference. Flat even "
               "lighting, plain light grey background.")


class BackView(MfluxFlux2):
    id = "flux2-back-view"
    name = "FLUX.2 Klein views"
    capabilities = [Capability("image.draw-back", "Draw the back of a subject from its front picture",
                               inputs={"image": "image.png", "seed": "int"}, outputs={"image": "image.png"}),
                    Capability("image.draw-side", "Draw the right side of a subject from its front picture",
                               inputs={"image": "image.png", "seed": "int"}, outputs={"image": "image.png"})]

    def detect(self) -> ProviderStatus:
        exe = mflux_bin(EDIT_BINARY)
        if not Path(exe).exists():
            return ProviderStatus(False, missing=[f"MFLUX edit CLI not found at {exe}; install mflux "
                                                  "into ~/.venv/mlx315/bin"])
        return ProviderStatus(True, "0.23.0", exe, message="FLUX.2 edit ready")

    def run(self, ctx: StageContext) -> StageOutput:
        seed = int(ctx.params.get("seed") or 3)
        reference = ctx.work_dir / "reference.png"
        side = ctx.capability == "image.draw-side"
        out = ctx.work_dir / ("right.png" if side else "back.png")
        procs.run([mlx_venv_python(), SCRIPT, "grey", ctx.inputs["image"], reference], ctx.log,
                  cwd=ctx.work_dir, timeout_s=ctx.timeout_s, cancelled=ctx.cancelled)
        env = default_ai_env()
        env["HF_HUB_OFFLINE"] = "1"        # never a download from here
        procs.run([mflux_bin(EDIT_BINARY), "--image-paths", reference, "--prompt", SIDE_PROMPT if side else PROMPT, "--seed", str(seed),
                   "--steps", "4", "--output", out], ctx.log, cwd=ctx.work_dir, env=env,
                  timeout_s=ctx.timeout_s, cancelled=ctx.cancelled)
        if not out.exists():
            raise RuntimeError("the view was not drawn; see the log")
        return StageOutput({"image": out}, kinds={"image": "image.png"}, model="FLUX.2-klein-4B", seed=seed,
                           metadata={"steps": 4})
