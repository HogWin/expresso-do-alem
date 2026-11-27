"""Modular Evolving Exterior Landscape Setpieces ("Paisagens do Além") for Expresso do Além.

Exports `public/models/props/outside_scenery.glb` containing 9 named root groups centered at (0,0,0)
so Three.js (`scene3d.js`) can clone, scale, mirror, and stream them past BOTH sides of the train
as the landscape evolves over time across 4 supernatural biomes:

  - 'Track_CatenaryPole'      : Riveted 1920s Art Deco railway catenary mast + glowing signal lantern
  - 'Biome0_StationArch'      : Abandoned wrought-iron & stone station platform canopy + clock + lamp
  - 'Biome0_DeadCypress'      : Twisted spectral swamp tree + crooked wrought-iron cemetery fence + headstones
  - 'Biome1_ViaductPillar'    : Towering Gothic-Deco stone viaduct arch pier + warm signal braziers
  - 'Biome1_SunkenTower'      : Tilted half-submerged Art Deco clocktower / cathedral spire in the ash sea
  - 'Biome2_ObsidianSpire'    : Jagged cluster of giant faceted obsidian & glowing violet crystal monoliths
  - 'Biome2_RibArch'          : Colossal petrified bone/stone arch + rune-carved crimson obelisk
  - 'Biome3_AstralClockwork'  : Giant submerged brass & iron celestial gear-wheel + floating lantern shrine
  - 'Biome3_AstralBeacon'     : Tall marble & brass astral lighthouse with glowing turquoise star-core
"""

import math
import os
import sys
import bmesh
import bpy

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


def t3(x: float, y: float, z: float) -> tuple[float, float, float]:
    """Convert Three.js (X, Y up, Z) -> Blender (X, -Z, Y)."""
    return (x, -z, y)


def make_root(name: str):
    root = bpy.data.objects.new(name, None)
    root.location = (0.0, 0.0, 0.0)
    bpy.context.collection.objects.link(root)
    return root


def add_box(name: str, center_t3, size_t3, mat, bevel: float = 0.0, rot_t3=(0.0, 0.0, 0.0), parent=None):
    sx, sy, sz = size_t3
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=t3(*center_t3))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if any(rot_t3):
        rx, ry, rz = rot_t3
        obj.rotation_euler = (rx, -rz, ry)
    if bevel > 0.0:
        add_bevel(obj, width=bevel, segments=2)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def add_cyl(
    name: str,
    center_t3,
    radius: float,
    height: float,
    mat,
    vertices: int = 16,
    axis: str = "Y",
    r_top: float | None = None,
    rot_t3=(0.0, 0.0, 0.0),
    parent=None,
):
    if r_top is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=height, location=t3(*center_t3))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=r_top, depth=height, location=t3(*center_t3))
    obj = bpy.context.active_object
    obj.name = name
    if axis == "X":
        obj.rotation_euler = (0.0, math.pi / 2.0, 0.0)
    elif axis == "Z":
        obj.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    if any(rot_t3):
        rx, ry, rz = rot_t3
        obj.rotation_euler = (
            obj.rotation_euler.x + rx,
            obj.rotation_euler.y - rz,
            obj.rotation_euler.z + ry,
        )
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def add_ico(name: str, center_t3, scale_t3, mat, subdivisions: int = 1, rot_t3=(0.0, 0.0, 0.0), parent=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=1.0, location=t3(*center_t3))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (scale_t3[0], scale_t3[2], scale_t3[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if any(rot_t3):
        rx, ry, rz = rot_t3
        obj.rotation_euler = (rx, -rz, ry)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def add_torus(name: str, center_t3, major_r: float, minor_r: float, mat, axis: str = "Z", rot_t3=(0.0, 0.0, 0.0), parent=None):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=24,
        minor_segments=10,
        major_radius=major_r,
        minor_radius=minor_r,
        location=t3(*center_t3),
    )
    obj = bpy.context.active_object
    obj.name = name
    if axis == "Z":
        obj.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    elif axis == "X":
        obj.rotation_euler = (0.0, math.pi / 2.0, 0.0)
    if any(rot_t3):
        rx, ry, rz = rot_t3
        obj.rotation_euler = (
            obj.rotation_euler.x + rx,
            obj.rotation_euler.y - rz,
            obj.rotation_euler.z + ry,
        )
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def create_tube(name: str, pts_t3, r_start: float, r_end: float, mat, parent=None):
    """Create a tapered organic branch/arch mesh through 3D points."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    segs = 8
    rings = []
    n = len(pts_t3)
    for idx, (px, py, pz) in enumerate(pts_t3):
        t = idx / max(1, n - 1)
        r = r_start * (1.0 - t) + r_end * t
        ring = []
        for s in range(segs):
            ang = (2.0 * math.pi * s) / segs
            ox = r * math.cos(ang)
            oz = r * math.sin(ang)
            ring.append(bm.verts.new(t3(px + ox, py, pz + oz)))
        rings.append(ring)

    for i in range(n - 1):
        a, b = rings[i], rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((a[s], a[ns], b[ns], b[s]))

    tip = bm.verts.new(t3(*pts_t3[-1]))
    base = bm.verts.new(t3(*pts_t3[0]))
    for s in range(segs):
        ns = (s + 1) % segs
        bm.faces.new((rings[-1][s], rings[-1][ns], tip))
        bm.faces.new((rings[0][ns], rings[0][s], base))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def build():
    reset_scene()

    # Palette
    wrought_iron = make_pbr_material("Scenery_WroughtIron", color=(0.07, 0.08, 0.11), metallic=0.78, roughness=0.48)
    weathered_stone = make_pbr_material("Scenery_Stone", color=(0.14, 0.15, 0.19), metallic=0.05, roughness=0.86)
    dark_bark = make_pbr_material("Scenery_DeadWood", color=(0.08, 0.06, 0.07), metallic=0.02, roughness=0.92)
    aged_brass = make_pbr_material("Scenery_AgedBrass", color=(0.56, 0.42, 0.18), metallic=0.86, roughness=0.35)
    obsidian = make_pbr_material("Scenery_Obsidian", color=(0.04, 0.03, 0.07), metallic=0.35, roughness=0.18)
    pale_bone = make_pbr_material("Scenery_AncientBone", color=(0.42, 0.39, 0.36), metallic=0.04, roughness=0.72)

    glow_cyan = make_pbr_material(
        "Scenery_GlowCyan",
        color=(0.55, 0.90, 1.0),
        roughness=0.15,
        emission=(0.42, 0.85, 1.0),
        emission_strength=2.6,
    )
    glow_amber = make_pbr_material(
        "Scenery_GlowAmber",
        color=(1.0, 0.76, 0.36),
        roughness=0.20,
        emission=(1.0, 0.62, 0.20),
        emission_strength=2.5,
    )
    glow_violet = make_pbr_material(
        "Scenery_GlowViolet",
        color=(0.88, 0.36, 1.0),
        roughness=0.18,
        emission=(0.82, 0.22, 0.98),
        emission_strength=2.8,
    )
    glow_crimson = make_pbr_material(
        "Scenery_GlowCrimson",
        color=(1.0, 0.24, 0.30),
        roughness=0.20,
        emission=(0.98, 0.16, 0.22),
        emission_strength=2.6,
    )

    # =========================================================================
    # 0. SHARED TRACK CATENARY & SEMAPHORE SIGNAL POLE ('Track_CatenaryPole')
    # =========================================================================
    r_pole = make_root("Track_CatenaryPole")
    add_box("Pole_Plinth", (0.0, -1.1, 0.0), (0.52, 0.9, 0.52), weathered_stone, bevel=0.03, parent=r_pole)
    add_cyl("Pole_Mast", (0.0, 2.2, 0.0), 0.12, 6.2, wrought_iron, vertices=10, r_top=0.08, parent=r_pole)
    # Cantilever cross-arm reaching toward track (+X in local space; mirrored on right side!)
    add_box("Pole_Arm", (0.95, 4.55, 0.0), (2.1, 0.11, 0.11), wrought_iron, parent=r_pole)
    add_box("Pole_Brace", (0.65, 4.10, 0.0), (1.35, 0.07, 0.07), wrought_iron, rot_t3=(0.0, 0.0, 0.52), parent=r_pole)
    # Hanging Ghost Lantern + Semaphore Blade
    add_cyl("Pole_LanternCap", (1.65, 4.32, 0.0), 0.22, 0.12, aged_brass, vertices=10, r_top=0.05, parent=r_pole)
    add_ico("Pole_LanternOrb", (1.65, 4.12, 0.0), (0.16, 0.22, 0.16), glow_cyan, subdivisions=2, parent=r_pole)
    add_box("Pole_Semaphore", (-0.45, 3.35, 0.0), (0.85, 0.18, 0.05), aged_brass, rot_t3=(0.0, 0.0, -0.35), parent=r_pole)

    # =========================================================================
    # 1. BIOME 0A — ABANDONED ART DECO STATION CANOPY ARCH ('Biome0_StationArch')
    # =========================================================================
    r_st = make_root("Biome0_StationArch")
    add_box("St_Platform", (0.0, -1.15, 0.0), (3.6, 0.85, 6.4), weathered_stone, bevel=0.04, parent=r_st)
    add_box("St_PlatformEdge", (1.72, -0.74, 0.0), (0.20, 0.10, 6.42), aged_brass, parent=r_st)
    for sz in (-2.2, 2.2):
        add_cyl(f"St_Col_{sz}", (-0.3, 1.45, sz), 0.18, 4.5, wrought_iron, vertices=12, r_top=0.14, parent=r_st)
        add_box(f"St_ColBase_{sz}", (-0.3, -0.55, sz), (0.52, 0.45, 0.52), weathered_stone, bevel=0.02, parent=r_st)
        # Ornate station roof bracket
        add_box(f"St_RoofBeam_{sz}", (0.35, 3.72, sz), (3.1, 0.18, 0.18), wrought_iron, rot_t3=(0.0, 0.0, 0.12), parent=r_st)
    # Pitched station canopy roof + suspended station clock
    add_box("St_CanopyRoof", (0.35, 3.92, 0.0), (3.4, 0.12, 5.8), wrought_iron, rot_t3=(0.0, 0.0, 0.12), parent=r_st)
    add_cyl("St_ClockRim", (1.15, 3.12, 0.0), 0.44, 0.14, aged_brass, vertices=18, axis="X", parent=r_st)
    add_cyl("St_ClockFace", (1.15, 3.12, 0.0), 0.36, 0.16, glow_amber, vertices=18, axis="X", parent=r_st)
    # Lonely wrought-iron station bench
    add_box("St_BenchSeat", (0.35, -0.42, 0.0), (0.65, 0.08, 2.1), dark_bark, parent=r_st)
    add_box("St_BenchBack", (0.06, -0.08, 0.0), (0.08, 0.62, 2.1), dark_bark, rot_t3=(0.0, 0.0, 0.15), parent=r_st)

    # =========================================================================
    # 2. BIOME 0B — GNARLED SWAMP CYPRESS & IRON CEMETERY ('Biome0_DeadCypress')
    # =========================================================================
    r_tree = make_root("Biome0_DeadCypress")
    add_ico("Tree_Mound", (0.0, -1.25, 0.0), (2.4, 0.65, 2.6), dark_bark, subdivisions=2, parent=r_tree)
    # Twisted main trunk + 3 gnarled branches
    create_tube(
        "Tree_Trunk",
        [(0.0, -1.1, 0.0), (0.22, 0.4, -0.15), (-0.18, 1.9, 0.12), (0.15, 3.4, -0.08), (-0.10, 4.8, 0.05)],
        r_start=0.52,
        r_end=0.14,
        mat=dark_bark,
        parent=r_tree,
    )
    create_tube("Tree_Branch1", [(-0.12, 2.1, 0.10), (0.85, 3.1, 0.55), (1.65, 3.6, 0.85)], 0.22, 0.05, dark_bark, parent=r_tree)
    create_tube("Tree_Branch2", [(0.10, 2.8, -0.05), (-0.95, 3.9, -0.65), (-1.75, 4.6, -0.95)], 0.19, 0.04, dark_bark, parent=r_tree)
    create_tube("Tree_Branch3", [(0.05, 3.5, 0.0), (0.65, 4.6, -0.75), (1.15, 5.3, -1.10)], 0.15, 0.04, dark_bark, parent=r_tree)
    # Hanging ghostly wisp lantern from front branch
    add_ico("Tree_Wisp", (1.58, 3.15, 0.82), (0.16, 0.28, 0.16), glow_cyan, subdivisions=1, parent=r_tree)
    # Crooked cemetery iron fence + tilted headstones
    add_box("Grave_Stone1", (0.95, -0.55, -1.25), (0.18, 1.15, 0.62), weathered_stone, bevel=0.03, rot_t3=(0.12, 0.2, -0.08), parent=r_tree)
    add_box("Grave_Stone2", (-0.85, -0.65, 1.35), (0.16, 0.95, 0.54), weathered_stone, bevel=0.03, rot_t3=(-0.10, -0.15, 0.12), parent=r_tree)
    for fz in (-1.8, -1.2, -0.6, 0.6, 1.2, 1.8):
        add_cyl(f"Fence_Spike_{fz}", (1.55, -0.35, fz), 0.035, 1.45, wrought_iron, vertices=6, r_top=0.008, parent=r_tree)
    add_box("Fence_Rail", (1.55, 0.05, 0.0), (0.06, 0.06, 4.0), wrought_iron, parent=r_tree)

    # =========================================================================
    # 3. BIOME 1A — TOWERING GOTHIC-DECO VIADUCT PIER ('Biome1_ViaductPillar')
    # =========================================================================
    r_via = make_root("Biome1_ViaductPillar")
    add_box("Via_Base", (0.0, -0.8, 0.0), (2.4, 2.2, 2.6), weathered_stone, bevel=0.06, parent=r_via)
    add_box("Via_Shaft", (0.0, 2.8, 0.0), (1.85, 5.4, 2.05), weathered_stone, bevel=0.05, parent=r_via)
    add_box("Via_Capital", (0.0, 5.7, 0.0), (2.35, 0.55, 2.55), aged_brass, bevel=0.03, parent=r_via)
    # High viaduct arch wings spanning along Z
    for vz in (-2.1, 2.1):
        add_box(f"Via_ArchSpan_{vz}", (0.0, 5.15, vz), (1.55, 1.15, 2.4), weathered_stone, rot_t3=(0.28 if vz > 0 else -0.28, 0.0, 0.0), parent=r_via)
    # Glowing amber brazier sconce facing the train (+X)
    add_box("Via_Bracket", (1.15, 2.65, 0.0), (0.65, 0.14, 0.22), wrought_iron, parent=r_via)
    add_cyl("Via_Brazier", (1.42, 2.92, 0.0), 0.28, 0.48, glow_amber, vertices=8, r_top=0.36, parent=r_via)

    # =========================================================================
    # 4. BIOME 1B — SUNKEN TILTED ART DECO CLOCKTOWER ('Biome1_SunkenTower')
    # =========================================================================
    r_tow = make_root("Biome1_SunkenTower")
    tilt = (0.14, 0.08, -0.16)
    add_box("Tow_Body", (0.0, 1.2, 0.0), (2.8, 5.8, 2.8), weathered_stone, bevel=0.05, rot_t3=tilt, parent=r_tow)
    add_box("Tow_Tier2", (-0.35, 4.3, 0.28), (1.95, 2.4, 1.95), wrought_iron, bevel=0.04, rot_t3=tilt, parent=r_tow)
    add_cyl("Tow_Spire", (-0.58, 6.2, 0.45), 0.85, 2.4, aged_brass, vertices=4, r_top=0.02, rot_t3=tilt, parent=r_tow)
    # Glowing amber Gothic/Deco windows & sunken clock face
    add_cyl("Tow_Clock", (1.28, 2.6, 0.15), 0.72, 0.18, glow_amber, vertices=16, axis="X", rot_t3=tilt, parent=r_tow)
    for wy in (0.6, 1.5):
        for wz in (-0.65, 0.65):
            add_box(f"Tow_Win_{wy}_{wz}", (1.36, wy, wz), (0.12, 0.58, 0.28), glow_amber, rot_t3=tilt, parent=r_tow)

    # =========================================================================
    # 5. BIOME 2A — OBSIDIAN & VIOLET SIGIL CRYSTAL SPIRES ('Biome2_ObsidianSpire')
    # =========================================================================
    r_cry = make_root("Biome2_ObsidianSpire")
    add_ico("Cry_BaseRock", (0.0, -1.1, 0.0), (2.6, 0.9, 2.6), obsidian, subdivisions=1, parent=r_cry)
    spires = [
        ("Main", (0.0, 2.2, 0.0), 0.85, 6.8, (0.06, 0.0, -0.08), obsidian),
        ("Glow1", (0.85, 1.1, 0.65), 0.48, 4.2, (-0.18, 0.0, -0.24), glow_violet),
        ("Glow2", (-0.75, 0.8, -0.70), 0.44, 3.6, (0.22, 0.0, 0.20), glow_crimson),
        ("Side", (0.55, 0.4, -0.95), 0.52, 3.1, (0.15, 0.0, -0.18), obsidian),
    ]
    for sname, pos, rad, hgt, rot, smat in spires:
        add_cyl(f"Cry_{sname}", pos, rad, hgt, smat, vertices=6, r_top=0.03, rot_t3=rot, parent=r_cry)
    add_torus("Cry_HaloRing", (0.0, 3.8, 0.0), 1.35, 0.055, glow_violet, axis="Y", rot_t3=(0.25, 0.0, 0.18), parent=r_cry)

    # =========================================================================
    # 6. BIOME 2B — PETRIFIED LEVIATHAN RIB ARCH & OBELISK ('Biome2_RibArch')
    # =========================================================================
    r_rib = make_root("Biome2_RibArch")
    for rz_off, tilt_x in [(-1.4, 0.12), (0.0, 0.0), (1.4, -0.12)]:
        create_tube(
            f"Rib_Curve_{rz_off}",
            [
                (-1.2, -1.2, rz_off),
                (-1.5, 1.2, rz_off + tilt_x),
                (-0.6, 3.6, rz_off + tilt_x * 1.5),
                (1.1, 5.1, rz_off + tilt_x * 2.0),
                (2.4, 4.6, rz_off + tilt_x * 2.0),
            ],
            r_start=0.42,
            r_end=0.08,
            mat=pale_bone,
            parent=r_rib,
        )
    # Rune Obelisk in center
    add_cyl("Rib_Obelisk", (0.35, 1.1, 0.0), 0.48, 4.6, obsidian, vertices=4, r_top=0.22, parent=r_rib)
    add_box("Rib_RuneStrip", (0.72, 1.3, 0.0), (0.08, 2.8, 0.14), glow_crimson, parent=r_rib)

    # =========================================================================
    # 7. BIOME 3A — SUBMERGED CELESTIAL CLOCKWORK GEAR ('Biome3_AstralClockwork')
    # =========================================================================
    r_gear = make_root("Biome3_AstralClockwork")
    add_torus("Gear_OuterRim", (0.0, 1.6, 0.0), 3.1, 0.24, aged_brass, axis="X", rot_t3=(0.0, 0.18, 0.12), parent=r_gear)
    add_torus("Gear_InnerRim", (0.0, 1.6, 0.0), 1.45, 0.18, wrought_iron, axis="X", rot_t3=(0.0, 0.18, 0.12), parent=r_gear)
    for i in range(6):
        ang = (math.pi * i) / 6.0
        add_box(
            f"Gear_Spoke_{i}",
            (0.0, 1.6, 0.0),
            (0.16, 6.0, 0.22),
            aged_brass,
            rot_t3=(ang, 0.18, 0.12),
            parent=r_gear,
        )
    for t_idx in range(12):
        ang = (2.0 * math.pi * t_idx) / 12.0
        ty = 1.6 + 3.35 * math.cos(ang)
        tz = 3.35 * math.sin(ang)
        add_box(f"Gear_Tooth_{t_idx}", (0.0, ty, tz), (0.36, 0.38, 0.38), aged_brass, rot_t3=(ang, 0.0, 0.0), parent=r_gear)
    add_ico("Gear_CoreStar", (0.0, 1.6, 0.0), (0.55, 0.55, 0.55), glow_cyan, subdivisions=2, parent=r_gear)

    # =========================================================================
    # 8. BIOME 3B — ASTRAL LIGHTHOUSE BEACON ('Biome3_AstralBeacon')
    # =========================================================================
    r_bea = make_root("Biome3_AstralBeacon")
    add_cyl("Beacon_Base", (0.0, -0.5, 0.0), 1.45, 1.8, weathered_stone, vertices=8, r_top=1.15, parent=r_bea)
    add_cyl("Beacon_Tower", (0.0, 2.2, 0.0), 1.05, 3.8, weathered_stone, vertices=8, r_top=0.72, parent=r_bea)
    add_cyl("Beacon_Gallery", (0.0, 4.25, 0.0), 0.98, 0.32, aged_brass, vertices=12, parent=r_bea)
    # Armillary rings + glowing astral star core
    add_torus("Beacon_Ring1", (0.0, 5.15, 0.0), 0.82, 0.05, aged_brass, axis="Z", rot_t3=(0.35, 0.25, 0.0), parent=r_bea)
    add_torus("Beacon_Ring2", (0.0, 5.15, 0.0), 0.68, 0.045, aged_brass, axis="X", rot_t3=(-0.25, 0.0, 0.40), parent=r_bea)
    add_ico("Beacon_Star", (0.0, 5.15, 0.0), (0.38, 0.48, 0.38), glow_cyan, subdivisions=2, parent=r_bea)

    out_path = get_output_path("public/models/props/outside_scenery.glb")
    export_glb(out_path)


if __name__ == "__main__":
    build()

