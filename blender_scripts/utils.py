"""Shared Blender (bpy) helpers for generating Three.js-ready GLB models for Expresso do Além."""

import math
import os
import sys
import bpy


def get_output_path(default_rel_path: str) -> str:
    """Read `-- --out <path>` CLI argument, falling back to default_rel_path."""
    argv = sys.argv
    if "--" in argv:
        extra = argv[argv.index("--") + 1 :]
        if "--out" in extra:
            idx = extra.index("--out")
            if idx + 1 < len(extra):
                return os.path.abspath(extra[idx + 1])
    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    return os.path.abspath(os.path.join(project_root, default_rel_path))


def reset_scene():
    """Remove all objects and orphan datablocks from the Blender scene."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_material(
    name: str,
    color=(0.8, 0.8, 0.8, 1.0),
    metallic: float = 0.0,
    roughness: float = 0.5,
    emission=None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
):
    """Create a Principled BSDF material compatible with Blender 3.6+ / 4.x and glTF 2.0."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nodes.new("ShaderNodeBsdfPrincipled")

    if len(color) == 3:
        color = (*color, alpha)
    else:
        color = (color[0], color[1], color[2], alpha)
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 0.999:
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "BLENDED"
        elif hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"

    if emission is not None and emission_strength > 0.0:
        if len(emission) == 3:
            emission = (*emission, 1.0)
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = emission
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    return mat


def assign_material(obj, mat):
    """Assign a single material to a mesh object."""
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def set_smooth(obj, max_angle_deg: float = 52.0):
    """Enable smooth shading while keeping crisp split normals across sharp (>max_angle_deg) edges."""
    if obj.type != "MESH" or not obj.data:
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    limit = math.radians(max_angle_deg)
    for edge in bm.edges:
        if len(edge.link_faces) == 2:
            edge.smooth = edge.calc_face_angle(0.0) <= limit
    bm.to_mesh(obj.data)
    bm.free()


def add_bevel(obj, width: float = 0.008, segments: int = 2):
    """Add a Bevel modifier for crisp Art Deco highlights."""
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30)
    return mod


PRESERVED_PREFIXES = (
    "Bell_Plunger",
    "Interact_CabinDoor",
    "Interact_CabinMirror",
    "Interact_Brake",
    "Interact_Manifest",
    "Interact_Safe",
    "Interact_Gramophone",
    "Interact_Clock",
    "Interact_Door12",
    "Interact_Door11",
    "Interact_Door14",
    "Interact_GangwayNorth",
    "Interact_GangwaySouth",
    "Table_Top",
    "PlayerBench_Seat",
    "Ghost_ShadowShroud",
    "Eye_Pinpoint",
)


def _classify_batch_tag(obj_name: str) -> str:
    for prefix in PRESERVED_PREFIXES:
        if obj_name.startswith(prefix):
            return prefix
    return "Static"


def optimize_scene_batches():
    """Bake modifiers and merge sibling static meshes to cut WebGL draw calls by ~85%."""
    bpy.ops.object.select_all(action="DESELECT")
    mesh_objs = [o for o in list(bpy.context.scene.objects) if o.type == "MESH"]

    # 1. Bake any active modifiers (e.g. Bevel) on individual meshes before joining
    for obj in mesh_objs:
        if len(obj.modifiers) > 0:
            bpy.context.view_layer.objects.active = obj
            obj.select_set(True)
            bpy.ops.object.convert(target="MESH")
            obj.select_set(False)

    # 2. Group meshes by (parent pointer, interaction/animation tag, transparency)
    buckets: dict[tuple, list] = {}
    for obj in [o for o in list(bpy.context.scene.objects) if o.type == "MESH"]:
        tag = _classify_batch_tag(obj.name)
        if tag == "Bell_Plunger":
            continue  # Keep plunger standalone with its exact local rest Y origin
        is_alpha = any(
            m
            and (
                getattr(m, "surface_render_method", None) == "BLENDED"
                or getattr(m, "blend_method", None) == "BLEND"
            )
            for m in obj.data.materials
        )
        key = (obj.parent.name if obj.parent else "", tag, is_alpha)
        buckets.setdefault(key, []).append(obj)

    # 3. Join each bucket of 2+ sibling meshes into a single multi-material mesh node
    merged_before = len(mesh_objs)
    for (parent_name, tag, is_alpha), group in buckets.items():
        if len(group) < 2:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        active = group[0]
        bpy.context.view_layer.objects.active = active
        for o in group:
            o.select_set(True)
        bpy.ops.object.join()
        suffix = "_Alpha" if is_alpha else ""
        if tag != "Static":
            active.name = f"{tag}_Batched{suffix}"
        elif parent_name:
            active.name = f"{parent_name}_Batched{suffix}"
        else:
            active.name = f"Scene_Static_Batched{suffix}"
        bpy.ops.object.select_all(action="DESELECT")

    merged_after = len([o for o in bpy.context.scene.objects if o.type == "MESH"])
    print(f"[blender] Optimized mesh nodes: {merged_before} -> {merged_after}")


def export_glb(filepath: str):
    """Optimize draw-call batches and export binary glTF 2.0 (.glb) ready for Three.js (+Y up)."""
    optimize_scene_batches()
    os.makedirs(os.path.dirname(os.path.abspath(filepath)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=True,
    )
    print(f"[blender] Exported GLB -> {filepath}")

