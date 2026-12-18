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

