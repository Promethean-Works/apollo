"""AI models the game may not use: it will be sold, in Europe too, so no pipeline may run them.

Licences read from each model's Hugging Face page on 2026-12-16. This list only
stops known bad models: a model that is not here has not been approved, so check
its licence and record it in docs/07-production/asset-register.md.
"""

import hashlib
import json
import re
from pathlib import Path

BLOCKED_MODELS = (
    (r"musicgen", "MusicGen is CC-BY-NC 4.0"),
    (r"audiogen", "AudioGen is CC-BY-NC 4.0"),
    (r"audioldm2", "AudioLDM2 is CC-BY-NC-SA 4.0"),
    (r"foley-?gen", "no public FoleyGen model was found, so its licence is unknown"),
    (r"qwen-?(image-?)?(edit-?)?2\.1", "Qwen-Image-2.1 is under the Qwen Research License"),
    (r"flux(\.?1)?-?dev|^dev$", "FLUX.1-dev is under a non-commercial licence"),
    (r"flux\.?2?-?klein-?(base-?)?9b", "FLUX.2 klein 9B is under a non-commercial licence (4B is Apache-2.0)"),
    (r"hunyuan", "Tencent's Hunyuan licence does not cover the EU, the UK or South Korea"),
    (r"sdxl-?turbo", "SDXL Turbo is under Stability AI's non-commercial licence"),
)


class BlockedModelError(RuntimeError):
    """The model's licence does not allow its output in a commercial game."""


def require_commercial(model: str) -> None:
    """Raise BlockedModelError if `model` (a name or Hugging Face id) may not be used."""
    name = model.lower().replace("_", "-").replace(" ", "-")
    for pattern, reason in BLOCKED_MODELS:
        if re.search(pattern, name):
            raise BlockedModelError(f"model '{model}' is blocked: {reason}. See tools/lib/licences.py")


def require_commercial_record(model: Path) -> dict:
    """Check the .provenance.json that AssetFurnace writes beside each file; returns it.

    Covers models made outside our pipelines, such as through AssetFurnace's MCP server.
    """
    path = model.with_suffix(".provenance.json")
    if not path.exists():
        raise BlockedModelError(f"{model.name} has no {path.name}: nobody can tell which AI made it")
    record = json.loads(path.read_text())
    if record["output"].get("sha256") != hashlib.sha256(model.read_bytes()).hexdigest():
        raise BlockedModelError(f"{path.name} describes another file than {model.name}")
    _require_clear(record)
    # The picture a model was made from has its own licence, and its own record if AssetFurnace drew it
    for key, value in record.items():
        if key.endswith("input") and isinstance(value, dict) and value.get("path"):
            picture = Path(value["path"]).with_suffix(".provenance.json")
            if picture.exists():
                _require_clear(json.loads(picture.read_text()))
    return record


def _require_clear(record: dict) -> None:
    require_commercial(record["backend"])
    for part in record.get("components", []):
        require_commercial(part["component"])
    label = record.get("output", {}).get("classification")
    if label != "commercial-clear":
        raise BlockedModelError(f"{record['backend']} is '{label}', not 'commercial-clear': "
                                f"{record.get('license', {}).get('name', 'unknown licence')}")
