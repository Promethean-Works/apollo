        # models newly added to the deny-list
        blocked = ["bria-rmbg", "rmbg-2", "hy-motion", "AudioX", "tangoflux", "mmaudio", "woosh",
                   "thinksound", "f5-tts", "xtts-v2", "higgs audio", "vibevoice", "indextts",
                   "yue", "momask", "motiongpt", "t2m-gpt", "humanml3d", "kimodo-sMPLX-rp",
                   "gaea community", "tripo free", "meshy free"]
        for name in blocked:
            self.assertIsNotNone(licensing.check_model_name(name), f"{name!r} should be blocked")
        # clear models must not match
        clear = ["FLUX.2-klein-4B", "BiRefNet", "Kokoro-82M", "trellis.cpp", "Pixal3D", "blender"]
        for name in clear:
            self.assertIsNone(licensing.check_model_name(name), f"{name!r} should be clear")
class InterruptedTest(unittest.TestCase):
    """A version whose lock owner process is gone was interrupted, not still running."""

    def setUp(self):
        self.lib = Library(Path(tempfile.mkdtemp()))
        self.asset = self.lib.create("Interrupted")
        self.version = self.lib.new_version(self.asset["id"], "prop-3d", {"recipe": "crate"})["version"]

    def _lock(self, pid: str):
        (self.lib.version_dir(self.asset["id"], self.version) / ".lock").write_text(f"{pid} 0")

    def test_no_lock_is_not_interrupted(self):
        self.assertFalse(self.lib.interrupted(self.asset["id"], self.version))

    def test_dead_lock_owner_is_interrupted(self):
        self._lock("999999999")  # a pid that is not running
        self.assertTrue(self.lib.interrupted(self.asset["id"], self.version))

    def test_live_lock_owner_is_not_interrupted(self):
        import subprocess
        holder = subprocess.Popen(["sleep", "30"])
        try:
            self._lock(str(holder.pid))
            self.assertFalse(self.lib.interrupted(self.asset["id"], self.version))
        finally:
            holder.kill()
            holder.wait()

    def test_broken_lock_is_not_interrupted(self):
        (self.lib.version_dir(self.asset["id"], self.version) / ".lock").write_text("not a pid")
        self.assertFalse(self.lib.interrupted(self.asset["id"], self.version))

    def test_summary_reports_interrupted_latest(self):
        (self.lib.version_dir(self.asset["id"], self.version) / ".lock").write_text("999999999 0")
        summary = self.lib.summary(self.asset["id"])
        self.assertTrue(summary["latest_version"]["interrupted"])
        self.assertEqual(summary["latest_version"]["status"], "planned")

