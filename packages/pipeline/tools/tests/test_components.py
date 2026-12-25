"""The model and dependency manager: what it lists, and what it refuses to touch. No downloads."""

from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from tools.core import components
from tools.core import pixal3d_setup as pixal


class ComponentsTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.engine = Path(tmp.name) / "engine"
        (self.engine / "build").mkdir(parents=True)
        patched = mock.patch.dict(os.environ, {"APOLLO_PIXAL3D_DIR": str(self.engine)})
        patched.start()
        self.addCleanup(patched.stop)
        # Nothing here may probe this machine's Python or caches.
        for name, value in (("missing_python", []), ("_skintokens", components.Component("skintokens", "S", "model", ""))):
            fake = mock.patch.object(components, name, return_value=value)
            fake.start()
            self.addCleanup(fake.stop)

    def models(self):
        folder = self.engine / "models" / "pixal3d-sv"
        folder.mkdir(parents=True)
        (folder / pixal.MANIFEST).write_text(json.dumps({"files": [{"name": "a.gguf"}]}))
        return folder

    def test_a_set_counts_as_installed_only_when_whole_and_built(self):
        folder = self.models()
        self.assertFalse(components.get("pixal3d").installed)          # a file is missing
        (folder / "a.gguf").write_bytes(b"w")
        self.assertEqual(components.get("pixal3d").missing, "the engine is not built")
        pixal.cli_path().write_bytes(b"cli")
        self.assertTrue(components.get("pixal3d").installed)

    def test_what_depends_on_another_waits_for_it(self):
        with self.assertRaisesRegex(RuntimeError, "install Pixal3D first"):
            components.install("trellis2")

    def test_only_apollos_own_downloads_are_removed(self):
        folder = self.models()
        for other in ("blender", "flux2-klein"):
            with self.assertRaisesRegex(RuntimeError, "does not remove"):
                components.remove(other)
        self.assertFalse(components.remove("pixal3d").removable)
        self.assertFalse(folder.exists())

    def test_installing_runs_the_pinned_command(self):
        with mock.patch.object(components.subprocess, "run") as run, \
                mock.patch.object(components.shutil, "disk_usage", return_value=mock.Mock(free=10 ** 12)):
            components.install("pixal3d")
        argv = run.call_args.args[0]
        self.assertEqual(argv[2:], ["-m", "tools.core.pixal3d_setup", "--yes"])
        with mock.patch.object(components.shutil, "disk_usage", return_value=mock.Mock(free=10 ** 9)):
            with self.assertRaisesRegex(RuntimeError, "GB is free"):
                components.install("pixal3d")


if __name__ == "__main__":
    unittest.main()
