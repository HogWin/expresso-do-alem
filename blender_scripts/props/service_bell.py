"""Art Deco Brass Service Bell prop for Expresso do Além.

Scale matches Three.js scene3d.js:
  - Base diameter ~0.80, total height ~0.46
  - Pivot at bottom center (0, 0, 0)
  - Plunger mesh named 'Bell_Plunger' so scene3d.js animates triggerBellPress()
"""

import math
import os
import sys
import bmesh
import bpy

# Ensure blender_scripts/ is importable
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from utils import (
    add_bevel,
    assign_material,
    export_glb,
    get_output_path,
    make_pbr_material,
    reset_scene,
    set_smooth,
)


def create_lathe_mesh(name: str, profile_rz: list[tuple[float, float]], segments: int = 40):
    """Revolve a 2D (radius, z) profile around the Z axis."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        if r <= 1e-5:
            v = bm.verts.new((0.0, 0.0, z))
            rings.append([v])
        else:
            ring = []
            for i in range(segments):
                angle = (2.0 * math.pi * i) / segments
                ring.append(bm.verts.new((r * math.cos(angle), r * math.sin(angle), z)))
            rings.append(ring)

    for idx in range(len(rings) - 1):
        a = rings[idx]
        b = rings[idx + 1]
        if len(a) == 1 and len(b) == segments:
            for i in range(segments):
                bm.faces.new((a[0], b[(i + 1) % segments], b[i]))
        elif len(a) == segments and len(b) == 1:
            for i in range(segments):
                bm.faces.new((a[i], a[(i + 1) % segments], b[0]))
        elif len(a) == segments and len(b) == segments:
            for i in range(segments):
                ni = (i + 1) % segments
                bm.faces.new((a[i], a[ni], b[ni], b[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    return obj


def build():
    reset_scene()

    # Materials (Principled BSDF -> MeshStandardMaterial in Three.js)
    ebony_mat = make_pbr_material(
        "Ebony_Base",
        color=(0.06, 0.032, 0.028, 1.0),
        metallic=0.12,
        roughness=0.42,
    )
    brass_polished = make_pbr_material(
        "ArtDeco_Brass",
        color=(0.88, 0.68, 0.28, 1.0),
        metallic=0.92,
        roughness=0.20,
    )
    brass_dark = make_pbr_material(
        "ArtDeco_DarkBrass",
        color=(0.45, 0.31, 0.12, 1.0),
        metallic=0.88,
        roughness=0.36,
    )

    # 1. Stepped Art Deco Ebony Base
    base_profile = [
        (0.0, 0.0),
        (0.41, 0.0),
        (0.41, 0.022),
        (0.39, 0.032),
        (0.375, 0.032),
        (0.375, 0.062),
        (0.355, 0.075),
        (0.0, 0.075),
    ]
    base_obj = create_lathe_mesh("Bell_Base", base_profile, segments=40)
    assign_material(base_obj, ebony_mat)

    # 2. Decorative Brass Trim Ring around Base
    trim_profile = [
        (0.358, 0.060),
        (0.382, 0.060),
        (0.386, 0.068),
        (0.382, 0.076),
        (0.352, 0.076),
    ]
    trim_obj = create_lathe_mesh("Bell_TrimRing", trim_profile, segments=40)
    assign_material(trim_obj, brass_dark)

    # 3. Flared Art Deco Brass Bell Dome with subtle stepped collar
    dome_profile = [
        (0.325, 0.074),
        (0.342, 0.082),
        (0.345, 0.095),
        (0.335, 0.115),
        (0.320, 0.145),
        (0.312, 0.152),
        (0.318, 0.160),
        (0.295, 0.215),
        (0.255, 0.270),
        (0.195, 0.318),
        (0.125, 0.352),
        (0.075, 0.366),
        (0.072, 0.376),
        (0.052, 0.378),
        (0.0, 0.378),
    ]
    dome_obj = create_lathe_mesh("Bell_Dome", dome_profile, segments=48)
    assign_material(dome_obj, brass_polished)

    # 4. Finial Collar (dark brass socket for plunger)
    collar_profile = [
        (0.068, 0.366),
        (0.078, 0.374),
        (0.072, 0.390),
        (0.044, 0.394),
        (0.0, 0.394),
    ]
    collar_obj = create_lathe_mesh("Bell_Collar", collar_profile, segments=28)
    assign_material(collar_obj, brass_dark)

    # 5. Interactive Plunger Button (named 'Bell_Plunger' for Three.js animation)
    # Local origin sits at rest height (0, 0, 0.40) so scene3d.js can offset Y cleanly
    plunger_profile = [
        (0.0, -0.04),
        (0.028, -0.04),
        (0.028, 0.030),
        (0.068, 0.034),
        (0.074, 0.046),
        (0.066, 0.058),
        (0.040, 0.064),
        (0.0, 0.066),
    ]
    plunger_obj = create_lathe_mesh("Bell_Plunger", plunger_profile, segments=28)
    plunger_obj.location = (0.0, 0.0, 0.40)
    assign_material(plunger_obj, brass_polished)

    # 6. Four subtle Art Deco brass feet under the ebony base
    for i in range(4):
        angle = math.radians(45 + i * 90)
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=16,
            radius=0.042,
            depth=0.018,
            location=(0.35 * math.cos(angle), 0.35 * math.sin(angle), 0.009),
        )
        foot = bpy.context.active_object
        foot.name = f"Bell_Foot_{i + 1}"
        add_bevel(foot, width=0.003, segments=2)
        set_smooth(foot)
        assign_material(foot, brass_dark)

    out_path = get_output_path("public/models/props/service_bell.glb")
    export_glb(out_path)


if __name__ == "__main__":
    build()

