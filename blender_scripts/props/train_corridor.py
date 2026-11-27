"""Art Deco 1920s Ghost Train Side Corridor ("O Corredor do Vagão") for Expresso do Além.

Connects seamlessly to Cabin Nº 13's right-wall sliding doorway at:
  - Doorway X = +5.65 .. +5.85, Z = +2.25 .. +4.15, Floor Y = -1.25

Corridor spatial bounds (Three.js world coordinates inside carriageGroup):
  - X: +5.82 (inner compartment partition wall) .. +9.65 (outer panoramic window wall)
  - Z: -15.5 (North vestibule gangway door toward Locomotive) .. +15.5 (South gangway door)
  - Y: -1.25 (mahogany floor + crimson Art Deco runner) .. +4.65 (vaulted carriage ceiling)

Interactive Inscryption-style nodes (prefixed with 'Interact_' for raycast inspection):
  - 'Interact_Manifest_*'     (Z =  0.0, X = 5.90): Illuminated Brass Passenger Manifest & Clue
  - 'Interact_Door12_*'       (Z = -3.2, X = 5.88): Cabine XII Door (mysterious silhouette glow)
  - 'Interact_Door11_*'       (Z = -9.6, X = 5.88): Cabine XI Chained/Sealed Door
  - 'Interact_Door14_*'       (Z = +9.6, X = 5.88): Cabine XIV Steward's Compartment Door
  - 'Interact_Safe_*'         (Z = +6.4, X = 6.28): 3-Dial Brass Safe Puzzle ('Safe_Door_Pivot')
  - 'Interact_Gramophone_*'   (Z = -6.4, X = 9.05): Corridor Console + Horn Gramophone ('Corridor_Record')
  - 'Interact_Clock_*'        (Z = +12.6, X = 5.90): Eternal Midnight Railway Clock ('Clock_Pendulum')
  - 'Interact_GangwayNorth_*' (Z = -15.4, X = 7.75): Iron Vestibule Door toward the Locomotive
  - 'Interact_GangwaySouth_*' (Z = +15.4, X = 7.75): Rear Baggage Car Vestibule Door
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
    """Convert Three.js (X right, Y up, Z toward player/south) -> Blender (X, -Z, Y)."""
    return (x, -z, y)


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
    vertices: int = 20,
    axis: str = "Y",
    rot_t3=(0.0, 0.0, 0.0),
    bevel: float = 0.0,
    parent=None,
):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=height,
        location=t3(*center_t3),
    )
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
    if bevel > 0.0:
        add_bevel(obj, width=bevel, segments=2)
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def create_lathe(name: str, profile_rz, center_t3, mat, segments: int = 24, axis: str = "Y", rot_t3=(0.0, 0.0, 0.0), parent=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = t3(*center_t3)

    bm = bmesh.new()
    rings = []
    for r, h in profile_rz:
        if r <= 1e-5:
            rings.append([bm.verts.new((0.0, 0.0, h))])
        else:
            ring = []
            for i in range(segments):
                ang = (2.0 * math.pi * i) / segments
                ring.append(bm.verts.new((r * math.cos(ang), r * math.sin(ang), h)))
            rings.append(ring)

    for idx in range(len(rings) - 1):
        a, b = rings[idx], rings[idx + 1]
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


def create_bezel_ring(
    name: str,
    center_t3,
    r_inner: float,
    r_outer: float,
    z_depth: float,
    mat,
    segments: int = 32,
    parent=None,
):
    """Create a hollow, stepped Art Deco bezel ring oriented along the Three.js Z axis (zero center face)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    cx, cy, cz = center_t3
    rw = r_outer - r_inner
    hz = z_depth * 0.5
    profile = [
        (r_inner, -hz),
        (r_outer, -hz),
        (r_outer, hz * 0.35),
        (r_outer - rw * 0.24, hz),
        (r_inner + rw * 0.18, hz),
        (r_inner, hz * 0.30),
    ]

    bm = bmesh.new()
    loops = []
    for rp, dz in profile:
        ring = []
        for i in range(segments):
            ang = (2.0 * math.pi * i) / segments
            px = cx + rp * math.cos(ang)
            py = cy + rp * math.sin(ang)
            ring.append(bm.verts.new(t3(px, py, cz + dz)))
        loops.append(ring)

    n_prof = len(loops)
    for p_idx in range(n_prof):
        a = loops[p_idx]
        b = loops[(p_idx + 1) % n_prof]
        for i in range(segments):
            ni = (i + 1) % segments
            bm.faces.new((a[i], a[ni], b[ni], b[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def create_corridor_arch_rib(name: str, z_t3: float, x_left: float, x_right: float, spring_y: float, crown_y: float, thickness: float, depth_z: float, mat):
    """Create a vaulted ceiling rib spanning across the corridor from x_left to x_right."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    steps = 16
    half_d = depth_z * 0.5
    mid_x = (x_left + x_right) * 0.5
    half_span = (x_right - x_left) * 0.5

    rings = []
    for i in range(steps + 1):
        t = i / steps
        ang = math.pi * (1.0 - t)
        x = mid_x + math.cos(ang) * half_span
        y = spring_y + math.sin(ang) * (crown_y - spring_y)
        nx = math.cos(ang)
        ny = math.sin(ang)
        ox = x + nx * thickness
        oy = y + ny * thickness
        v0 = bm.verts.new(t3(x, y, z_t3 - half_d))
        v1 = bm.verts.new(t3(ox, oy, z_t3 - half_d))
        v2 = bm.verts.new(t3(ox, oy, z_t3 + half_d))
        v3 = bm.verts.new(t3(x, y, z_t3 + half_d))
        rings.append((v0, v1, v2, v3))

    for i in range(steps):
        a, b = rings[i], rings[i + 1]
        for k in range(4):
            nk = (k + 1) % 4
            bm.faces.new((a[k], a[nk], b[nk], b[k]))

    bm.faces.new(rings[0])
    bm.faces.new(tuple(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)
    return obj


def build():
    reset_scene()

    # =========================================================================
    # PBR Materials — Haunted 1920s Orient Express Corridor Palette
    # =========================================================================
    mahogany = make_pbr_material("Corridor_Mahogany", color=(0.14, 0.048, 0.032), metallic=0.06, roughness=0.34)
    dark_wood = make_pbr_material("Corridor_DarkWalnut", color=(0.060, 0.026, 0.020), metallic=0.04, roughness=0.52)
    panel_wood = make_pbr_material("Corridor_PanelWood", color=(0.092, 0.040, 0.028), metallic=0.05, roughness=0.44)
    brass = make_pbr_material("Corridor_Brass", color=(0.84, 0.64, 0.26), metallic=0.90, roughness=0.24)
    brass_aged = make_pbr_material("Corridor_BrassAged", color=(0.48, 0.34, 0.14), metallic=0.85, roughness=0.38)
    dark_iron = make_pbr_material("Corridor_DarkIron", color=(0.10, 0.10, 0.13), metallic=0.84, roughness=0.40)
    velvet = make_pbr_material("Corridor_Velvet", color=(0.19, 0.026, 0.055), metallic=0.02, roughness=0.86)
    velvet_dark = make_pbr_material("Corridor_VelvetDeep", color=(0.10, 0.015, 0.035), metallic=0.02, roughness=0.90)
    parchment = make_pbr_material(
        "Corridor_Parchment",
        color=(0.76, 0.66, 0.48),
        metallic=0.0,
        roughness=0.72,
        emission=(0.45, 0.34, 0.18),
        emission_strength=0.42,
    )
    amber_glow = make_pbr_material(
        "Corridor_AmberLamp",
        color=(0.98, 0.74, 0.36),
        metallic=0.02,
        roughness=0.22,
        emission=(0.98, 0.62, 0.22),
        emission_strength=1.65,
    )
    warm_silhouette = make_pbr_material(
        "Corridor_Door12Glow",
        color=(0.68, 0.42, 0.24),
        metallic=0.05,
        roughness=0.30,
        emission=(0.75, 0.38, 0.14),
        emission_strength=0.75,
    )
    ghost_cyan = make_pbr_material(
        "Corridor_GhostPorthole",
        color=(0.28, 0.56, 0.74),
        metallic=0.06,
        roughness=0.28,
        emission=(0.20, 0.48, 0.70),
        emission_strength=0.72,
    )
    frosted_slate = make_pbr_material(
        "Corridor_FrostedDoorGlass",
        color=(0.14, 0.20, 0.28),
        metallic=0.06,
        roughness=0.36,
        emission=(0.07, 0.13, 0.22),
        emission_strength=0.34,
    )
    night_glass = make_pbr_material(
        "Corridor_WindowGlass",
        color=(0.38, 0.58, 0.78),
        metallic=0.10,
        roughness=0.15,
        emission=(0.06, 0.12, 0.20),
        emission_strength=0.20,
        alpha=0.16,
    )
    crimson_seal = make_pbr_material(
        "Corridor_CrimsonSeal",
        color=(0.55, 0.05, 0.08),
        metallic=0.15,
        roughness=0.35,
        emission=(0.45, 0.04, 0.06),
        emission_strength=0.55,
    )

    # =========================================================================
    # 1. CORRIDOR FLOOR & ORNATE ART DECO RUNNER CARPET (Y = -1.25)
    # =========================================================================
    add_box("Corridor_Floor", (7.74, -1.32, 0.0), (4.10, 0.14, 31.4), dark_wood)
    # Crimson runner carpet + gold Art Deco side borders
    add_box("Corridor_RunnerMain", (7.75, -1.242, 0.0), (2.15, 0.018, 29.8), velvet)
    add_box("Corridor_RunnerInner", (7.75, -1.238, 0.0), (1.65, 0.016, 29.4), velvet_dark)
    for rx_trim in (6.74, 8.76):
        add_box(f"Corridor_RunnerGoldBorder_{rx_trim}", (rx_trim, -1.236, 0.0), (0.06, 0.016, 29.6), brass_aged)

    # Brass transverse carpet rods & diamond Art Deco medallions along the floor
    for rz in range(-14, 15, 4):
        add_cyl(f"Corridor_CarpetRod_{rz}", (7.75, -1.232, float(rz)), 0.014, 2.24, brass_aged, vertices=10, axis="X")
        if rz < 14:
            add_box(
                f"Corridor_CarpetDiamond_{rz}",
                (7.75, -1.233, float(rz) + 2.0),
                (0.42, 0.014, 0.42),
                brass_aged,
                rot_t3=(0.0, math.pi / 4.0, 0.0),
            )

    # =========================================================================
    # 2. INNER COMPARTMENT PARTITION WALL (X = +5.82, with Wide Open Cabin 13 Doorway!)
    # =========================================================================
    # Cabin 13 doorway opening is Z = +2.05 .. +4.35, Y = -1.25 .. +3.45
    # North wall segment: Z = -15.60 .. +2.05 (length 17.65, center -6.775)
    add_box("InnerWall_North", (5.84, 1.85, -6.775), (0.16, 6.3, 17.65), dark_wood)
    # South wall segment: Z = +4.35 .. +15.60 (length 11.25, center +9.975)
    add_box("InnerWall_South", (5.84, 1.85, 9.975), (0.16, 6.3, 11.25), dark_wood)
    # Header above Cabin 13 doorway: Z = +2.05 .. +4.35, Y = +3.45 .. +5.00
    add_box("InnerWall_Door13Header", (5.84, 4.22, 3.20), (0.16, 1.55, 2.30), dark_wood)

    # Wainscoting dado rails & baseboard on corridor face (X = +5.94)
    add_box("InnerWall_BaseboardN", (5.94, -1.08, -6.78), (0.08, 0.34, 17.60), mahogany, bevel=0.01)
    add_box("InnerWall_BaseboardS", (5.94, -1.08, 9.98), (0.08, 0.34, 11.20), mahogany, bevel=0.01)
    add_box("InnerWall_DadoN", (5.95, 1.05, -6.78), (0.09, 0.10, 17.60), mahogany, bevel=0.01)
    add_box("InnerWall_DadoBrassN", (5.99, 1.05, -6.78), (0.03, 0.04, 17.58), brass)
    add_box("InnerWall_DadoS", (5.95, 1.05, 9.98), (0.09, 0.10, 11.20), mahogany, bevel=0.01)
    add_box("InnerWall_DadoBrassS", (5.99, 1.05, 9.98), (0.03, 0.04, 11.18), brass)
    add_box("InnerWall_Cornice", (5.98, 3.82, 0.0), (0.20, 0.18, 31.2), mahogany, bevel=0.015)

    # Cabin 13 Corridor-Side Door Frame + Number Plaque ("CABINE XIII")
    add_box("Door13_CorrPlaque", (5.96, 3.68, 3.20), (0.06, 0.22, 0.68), brass, bevel=0.008)
    add_box("Door13_CorrPlaqueInlay", (5.99, 3.68, 3.20), (0.02, 0.15, 0.58), dark_wood)

    # Helper to build closed Compartment Doors (Cabine XI, XII, XIV) along X = +5.94
    def build_compartment_door(tag: str, center_z: float, glass_mat, chained: bool = False):
        # Outer mahogany casing
        add_box(f"{tag}_JambL", (5.96, 1.10, center_z - 0.96), (0.12, 4.70, 0.14), mahogany, bevel=0.012)
        add_box(f"{tag}_JambR", (5.96, 1.10, center_z + 0.96), (0.12, 4.70, 0.14), mahogany, bevel=0.012)
        add_box(f"{tag}_Lintel", (5.96, 3.48, center_z), (0.14, 0.16, 2.08), mahogany, bevel=0.012)
        add_box(f"{tag}_Plaque", (6.02, 3.68, center_z), (0.05, 0.22, 0.66), brass, bevel=0.008)

        # Recessed door leaf + upper glowing/frosted window (cleanly proud of InnerWall X=5.92!)
        add_box(f"{tag}_DoorLower", (5.95, -0.22, center_z), (0.08, 2.04, 1.78), panel_wood, bevel=0.01)
        add_box(f"{tag}_DoorStileL", (5.95, 2.10, center_z - 0.74), (0.08, 2.60, 0.30), panel_wood, bevel=0.01)
        add_box(f"{tag}_DoorStileR", (5.95, 2.10, center_z + 0.74), (0.08, 2.60, 0.30), panel_wood, bevel=0.01)
        add_box(f"{tag}_DoorTopRail", (5.95, 3.26, center_z), (0.08, 0.30, 1.18), panel_wood, bevel=0.01)
        add_box(f"{tag}_DoorGlass", (5.945, 1.96, center_z), (0.03, 2.28, 1.18), glass_mat)
        # Art Deco chevron/vertical brass window grille
        for gz in (-0.28, 0.0, 0.28):
            add_box(f"{tag}_Grille_{gz}", (5.978, 1.96, center_z + gz), (0.03, 2.26, 0.03), brass_aged)
        # Brass door handle
        add_box(f"{tag}_HandlePlate", (6.00, 0.88, center_z + 0.68), (0.03, 0.34, 0.08), brass, bevel=0.006)
        add_cyl(f"{tag}_HandleLever", (6.05, 0.90, center_z + 0.62), 0.018, 0.16, brass, vertices=12, axis="Z", bevel=0.004)

        if chained:
            # Crossed quarantine chains & crimson wax seal across Cabine XI!
            add_box(
                f"{tag}_Chain1",
                (6.03, 1.45, center_z),
                (0.045, 0.065, 2.15),
                brass_aged,
                bevel=0.008,
                rot_t3=(0.52, 0.0, 0.0),
            )
            add_box(
                f"{tag}_Chain2",
                (6.055, 1.45, center_z),
                (0.045, 0.065, 2.15),
                brass_aged,
                bevel=0.008,
                rot_t3=(-0.52, 0.0, 0.0),
            )
            add_cyl(f"{tag}_WaxSeal", (6.085, 1.45, center_z), 0.14, 0.04, crimson_seal, vertices=16, axis="X", bevel=0.006)

    build_compartment_door("Interact_Door12", center_z=-3.20, glass_mat=warm_silhouette, chained=False)
    build_compartment_door("Interact_Door11", center_z=-9.60, glass_mat=frosted_slate, chained=True)
    build_compartment_door("Interact_Door14", center_z=9.60, glass_mat=ghost_cyan, chained=False)

    # Fluted Mahogany Pilasters along the Inner Corridor Wall
    for idx, pz in enumerate([-13.2, -6.4, 0.0, 6.4, 13.2]):
        add_box(f"Inner_Pilaster_{idx}", (5.96, 1.85, pz), (0.14, 6.1, 0.28), mahogany, bevel=0.012)
        add_box(f"Inner_PilasterCap_{idx}", (6.00, 3.68, pz), (0.18, 0.14, 0.36), brass_aged, bevel=0.008)

    # =========================================================================
    # 3. EXTERIOR CORRIDOR WINDOW WALL & BRASS GUARDRAIL (X = +9.62)
    # =========================================================================
    # Lower wainscot (Y = -1.35 .. +0.85) & upper frieze (Y = +3.15 .. +4.65)
    add_box("OuterWall_Lower", (9.62, -0.25, 0.0), (0.28, 2.20, 31.4), dark_wood)
    add_box("OuterWall_Sill", (9.48, 0.86, 0.0), (0.38, 0.12, 31.0), mahogany, bevel=0.015)
    add_box("OuterWall_Upper", (9.62, 3.90, 0.0), (0.28, 1.52, 31.4), dark_wood)
    add_box("OuterWall_Header", (9.48, 3.14, 0.0), (0.36, 0.14, 31.0), mahogany, bevel=0.015)

    # Solid wooden piers at Z = -15, -9, -3, +3, +9, +15 (creating 5 panoramic windows at -12, -6, 0, +6, +12!)
    pier_zs = [-15.0, -9.0, -3.0, 3.0, 9.0, 15.0]
    for idx, wz in enumerate(pier_zs):
        pw = 1.25 if abs(wz) < 14.5 else 1.40
        add_box(f"OuterWall_Pier_{idx}", (9.56, 2.00, wz), (0.34, 2.36, pw), dark_wood, bevel=0.012)
        add_box(f"OuterWall_PierPanel_{idx}", (9.40, 2.00, wz), (0.08, 2.10, pw - 0.24), panel_wood, bevel=0.01)

        # Warm Art Deco Amber Wall Sconce on every pier facing into the corridor!
        add_box(f"CorrSconce_Plate_{idx}", (9.34, 2.55, wz), (0.05, 0.48, 0.22), brass_aged, bevel=0.008)
        add_box(f"CorrSconce_Shade_{idx}", (9.25, 2.58, wz), (0.14, 0.34, 0.16), amber_glow, bevel=0.012)
        add_box(f"CorrSconce_Band_{idx}", (9.18, 2.58, wz), (0.03, 0.03, 0.19), brass)

    # 5 Corridor Windows (glass panes + upper Deco transom bar + side velvet drapes)
    for w_idx, win_z in enumerate([-12.0, -6.0, 0.0, 6.0, 12.0]):
        add_box(f"CorrWindow_Glass_{w_idx}", (9.64, 2.00, win_z), (0.03, 2.22, 4.75), night_glass)
        add_box(f"CorrWindow_Transom_{w_idx}", (9.52, 2.76, win_z), (0.10, 0.06, 4.75), brass_aged)
        add_box(f"CorrWindow_CenterMullion_{w_idx}", (9.52, 2.00, win_z), (0.12, 2.22, 0.10), mahogany)
        # Velvet side curtains framing each corridor window
        for c_off in (-2.12, 2.12):
            add_cyl(f"CorrCurtain_{w_idx}_{c_off}", (9.38, 2.02, win_z + c_off), 0.09, 2.26, velvet_dark, vertices=12, axis="Y")

    # Continuous Polished Brass Corridor Guardrail across the windows (X = +9.28, Y = 1.12)
    add_cyl("Corridor_BrassHandrail", (9.28, 1.12, 0.0), 0.024, 29.6, brass, vertices=16, axis="Z")
    for bz in pier_zs:
        add_box(f"Corridor_RailBracket_{bz}", (9.40, 1.12, bz), (0.24, 0.05, 0.06), brass_aged, bevel=0.006)

    # =========================================================================
    # 4. VAULTED CORRIDOR CEILING & OVERHEAD LANTERNS (Watertight Curved Vault!)
    # =========================================================================
    create_corridor_arch_rib(
        "CorrCeiling_VaultShell",
        z_t3=0.0,
        x_left=5.82,
        x_right=9.66,
        spring_y=3.78,
        crown_y=4.62,
        thickness=0.22,
        depth_z=31.4,
        mat=panel_wood,
    )
    for r_idx, rz in enumerate(range(-15, 16, 3)):
        create_corridor_arch_rib(
            f"CorrCeiling_Rib_{r_idx}",
            z_t3=float(rz),
            x_left=5.88,
            x_right=9.56,
            spring_y=3.74,
            crown_y=4.56,
            thickness=0.10,
            depth_z=0.18,
            mat=mahogany,
        )
    for cx_trim in (6.85, 8.65):
        add_box(f"CorrCeiling_BrassStrip_{cx_trim}", (cx_trim, 4.38, 0.0), (0.05, 0.04, 31.1), brass_aged)

    # 3 Overhead Art Deco Ceiling Plafonnier Lanterns along corridor centerline (X = 7.75)
    for l_idx, lz in enumerate([-9.0, 0.0, 9.0]):
        add_cyl(f"CorrCeilingLamp_Rim_{l_idx}", (7.75, 4.52, lz), 0.36, 0.08, brass, vertices=16, axis="Y")
        add_cyl(f"CorrCeilingLamp_Glass_{l_idx}", (7.75, 4.44, lz), 0.28, 0.14, amber_glow, vertices=16, axis="Y")

    # =========================================================================
    # 5. NORTH & SOUTH VESTIBULE GANGWAY DOORS (Z = -15.45 & Z = +15.45)
    # =========================================================================
    # North End Wall & Heavy Iron Locomotive Gangway Door ('Interact_GangwayNorth_*')
    add_box("NorthEnd_Wall", (7.74, 1.85, -15.52), (4.05, 6.3, 0.24), dark_wood)
    add_box("Interact_GangwayNorth_Frame", (7.75, 1.05, -15.36), (2.10, 4.60, 0.14), brass_aged, bevel=0.015)
    add_box("Interact_GangwayNorth_Door", (7.75, 1.02, -15.32), (1.82, 4.42, 0.10), dark_iron, bevel=0.012)
    # Hollow stepped brass porthole bezel ring (zero overlapping backplate!) + 8 rivets + recessed spectral glass + crossbars
    create_bezel_ring(
        "Interact_GangwayNorth_PortholeRim",
        (7.75, 2.22, -15.242),
        r_inner=0.262,
        r_outer=0.375,
        z_depth=0.072,
        mat=brass,
        segments=32,
    )
    create_bezel_ring(
        "Interact_GangwayNorth_PortholeSeat",
        (7.75, 2.22, -15.248),
        r_inner=0.232,
        r_outer=0.266,
        z_depth=0.046,
        mat=brass_aged,
        segments=32,
    )
    for r_i in range(8):
        ang_r = (2.0 * math.pi * r_i) / 8.0
        rx_riv = 7.75 + 0.322 * math.cos(ang_r)
        ry_riv = 2.22 + 0.322 * math.sin(ang_r)
        add_cyl(f"Interact_GangwayNorth_Rivet_{r_i}", (rx_riv, ry_riv, -15.202), 0.014, 0.018, brass_aged, vertices=10, axis="Z")
    add_cyl("Interact_GangwayNorth_Porthole", (7.75, 2.22, -15.252), 0.240, 0.022, ghost_cyan, vertices=32, axis="Z")
    add_box("Interact_GangwayNorth_BarV", (7.75, 2.22, -15.226), (0.024, 0.49, 0.018), brass_aged, bevel=0.003)
    add_box("Interact_GangwayNorth_BarH", (7.75, 2.22, -15.222), (0.49, 0.024, 0.018), brass_aged, bevel=0.003)
    create_bezel_ring(
        "Interact_GangwayNorth_WheelRim",
        (8.28, 1.02, -15.215),
        r_inner=0.145,
        r_outer=0.205,
        z_depth=0.038,
        mat=brass,
        segments=24,
    )
    add_cyl("Interact_GangwayNorth_WheelHub", (8.28, 1.02, -15.235), 0.048, 0.075, brass_aged, vertices=14, axis="Z", bevel=0.005)
    for sp_ang in (0.0, math.pi / 2.0):
        add_box(
            f"Interact_GangwayNorth_WheelSpoke_{sp_ang:.2f}",
            (8.28, 1.02, -15.215),
            (0.32, 0.024, 0.022),
            brass_aged,
            rot_t3=(0.0, 0.0, sp_ang),
        )

    # South End Wall & Rear Baggage Vestibule Door ('Interact_GangwaySouth_*')
    add_box("SouthEnd_Wall", (7.74, 1.85, 15.52), (4.05, 6.3, 0.24), dark_wood)
    add_box("Interact_GangwaySouth_Frame", (7.75, 1.05, 15.36), (2.10, 4.60, 0.14), mahogany, bevel=0.015)
    add_box("Interact_GangwaySouth_Door", (7.75, 1.02, 15.32), (1.82, 4.42, 0.10), panel_wood, bevel=0.012)
    # Raised mahogany/brass window molding + frosted twilight glass cleanly proud of door surface (15.27)
    for side_s, sx_w in [("L", 7.24), ("R", 8.26)]:
        add_box(f"Interact_GangwaySouth_WinStile_{side_s}", (sx_w, 2.22, 15.245), (0.08, 1.24, 0.05), mahogany, bevel=0.008)
    for tb_s, sy_w in [("T", 2.80), ("B", 1.64)]:
        add_box(f"Interact_GangwaySouth_WinRail_{tb_s}", (7.75, sy_w, 15.245), (1.10, 0.08, 0.05), mahogany, bevel=0.008)
    add_box("Interact_GangwaySouth_Window", (7.75, 2.22, 15.254), (0.96, 1.10, 0.020), frosted_slate)
    for s_bar in (-0.24, 0.0, 0.24):
        add_box(f"GangwaySouth_Bar_{s_bar}", (7.75 + s_bar, 2.22, 15.230), (0.028, 1.10, 0.024), brass_aged, bevel=0.003)
    add_box("GangwaySouth_BarCross", (7.75, 2.22, 15.226), (0.96, 0.028, 0.024), brass_aged, bevel=0.003)

    # =========================================================================
    # 6. INSCRYPTION-STYLE INTERACTIVE PROPS & PUZZLES IN THE CORRIDOR!
    # =========================================================================

    # A. Illuminated Passenger Manifest & Clue Board (Z = 0.0, X = +6.04 — right opposite window!)
    add_box("Interact_Manifest_Frame", (6.05, 2.12, 0.0), (0.08, 1.18, 0.92), brass, bevel=0.01)
    add_box("Interact_Manifest_Backing", (6.08, 2.12, 0.0), (0.05, 1.04, 0.78), dark_wood)
    add_box("Interact_Manifest_Paper", (6.11, 2.16, -0.12), (0.02, 0.68, 0.42), parchment)
    add_box("Interact_Manifest_Note", (6.11, 1.96, 0.22), (0.02, 0.36, 0.24), parchment, rot_t3=(0.14, 0.0, 0.0))
    add_cyl("Interact_Manifest_Pin", (6.13, 2.10, 0.22), 0.022, 0.03, crimson_seal, vertices=12, axis="X")
    # Small brass picture-light hood above the manifest
    add_cyl("Manifest_LampHood", (6.18, 2.78, 0.0), 0.055, 0.46, brass, vertices=14, axis="Z")

    # B. 3-Dial Mechanical Brass Safe on Pedestal (Z = +6.40, X = +6.38 — Inscryption Safe Puzzle!)
    sx_safe, sz_safe = 6.38, 6.40
    add_box("Safe_Pedestal", (sx_safe, -0.52, sz_safe), (0.76, 1.46, 0.82), mahogany, bevel=0.02)
    add_box("Safe_PedestalTop", (sx_safe, 0.23, sz_safe), (0.84, 0.08, 0.90), brass_aged, bevel=0.01)
    # Heavy Riveted Dark-Iron & Brass Safe Body (Y = 0.27 .. 1.25)
    add_box("Interact_Safe_Body", (sx_safe, 0.76, sz_safe), (0.70, 0.98, 0.76), dark_iron, bevel=0.02)
    add_box("Interact_Safe_Crown", (sx_safe, 1.27, sz_safe), (0.76, 0.06, 0.82), brass, bevel=0.01)

    # Hinged Safe Door ('Safe_Door_Pivot' at front-right corner X = sx_safe + 0.35, Z = sz_safe - 0.34 so rotating Y swings it open into corridor!)
    safe_pivot = bpy.data.objects.new("Safe_Door_Pivot", None)
    safe_pivot.location = t3(sx_safe + 0.35, 0.76, sz_safe - 0.34)
    bpy.context.collection.objects.link(safe_pivot)

    add_box("Interact_Safe_Door", (0.02, 0.0, 0.34), (0.06, 0.84, 0.66), dark_iron, bevel=0.012, parent=safe_pivot)
    add_box("Interact_Safe_BrassTrim", (0.05, 0.0, 0.34), (0.02, 0.76, 0.58), brass_aged, bevel=0.006, parent=safe_pivot)
    # 3 Brass Combination Dials + Spoked Turn Handle on the Safe Door
    for d_idx, dz_dial in enumerate([0.16, 0.34, 0.52]):
        add_cyl(f"Interact_Safe_Dial_{d_idx}", (0.075, 0.14, dz_dial), 0.065, 0.035, brass, vertices=20, axis="X", parent=safe_pivot)
        add_cyl(f"Interact_Safe_Knob_{d_idx}", (0.095, 0.14, dz_dial), 0.035, 0.03, dark_iron, vertices=14, axis="X", parent=safe_pivot)
    add_cyl("Interact_Safe_HandleWheel", (0.085, -0.14, 0.34), 0.11, 0.03, brass, vertices=18, axis="X", parent=safe_pivot)

    # C. Antique Corridor Console Table + Spectral Horn Gramophone (Z = -6.0, X = +8.95)
    gx, gz = 8.95, -6.0
    add_box("Console_Top", (gx, 0.16, gz), (0.78, 0.08, 1.55), mahogany, bevel=0.015)
    add_box("Console_Trim", (gx - 0.39, 0.16, gz), (0.03, 0.045, 1.57), brass)
    for leg_z in (gz - 0.65, gz + 0.65):
        add_cyl(f"Console_Leg_{leg_z}", (gx - 0.26, -0.54, leg_z), 0.04, 1.40, mahogany, vertices=14, axis="Y")
        add_cyl(f"Console_Foot_{leg_z}", (gx - 0.26, -1.20, leg_z), 0.055, 0.08, brass_aged, vertices=14, axis="Y")

    # Ornate Gramophone Box + Spinning Vinyl ('Corridor_Record') + Flared Brass Horn
    add_box("Interact_Gramophone_Base", (gx - 0.04, 0.29, gz), (0.52, 0.18, 0.52), mahogany, bevel=0.015)
    add_box("Interact_Gramophone_Plinth", (gx - 0.04, 0.21, gz), (0.56, 0.04, 0.56), brass_aged, bevel=0.008)

    rec_root = bpy.data.objects.new("Corridor_Record", None)
    rec_root.location = t3(gx - 0.04, 0.395, gz)
    bpy.context.collection.objects.link(rec_root)
    add_cyl("Interact_Gramophone_Disc", (0.0, 0.0, 0.0), 0.21, 0.016, dark_iron, vertices=24, axis="Y", parent=rec_root)
    add_cyl("Interact_Gramophone_Label", (0.0, 0.009, 0.0), 0.065, 0.006, crimson_seal, vertices=18, axis="Y", parent=rec_root)

    # Curved Gramophone Brass Horn flaring toward the corridor
    horn_profile = [
        (0.035, 0.0),
        (0.048, 0.12),
        (0.085, 0.26),
        (0.165, 0.40),
        (0.310, 0.52),
        (0.295, 0.53),
        (0.155, 0.39),
        (0.035, 0.02),
    ]
    create_lathe(
        "Interact_Gramophone_Horn",
        horn_profile,
        (gx + 0.08, 0.48, gz),
        brass,
        segments=24,
        rot_t3=(0.0, 0.0, 0.92),
    )

    # D. Eternal Midnight Pendulum Wall Clock (Z = +12.6, X = +6.04)
    cx_clk, cy_clk, cz_clk = 6.02, 2.38, 12.60
    add_box("Interact_Clock_Case", (cx_clk, cy_clk - 0.32, cz_clk), (0.18, 1.55, 0.58), mahogany, bevel=0.015)
    add_cyl("Interact_Clock_Bezel", (cx_clk + 0.08, cy_clk + 0.12, cz_clk), 0.28, 0.06, brass, vertices=16, axis="X")
    add_cyl("Interact_Clock_Dial", (cx_clk + 0.10, cy_clk + 0.12, cz_clk), 0.23, 0.04, parchment, vertices=20, axis="X")
    # Hands frozen near Midnight
    add_box("Interact_Clock_Hand1", (cx_clk + 0.125, cy_clk + 0.20, cz_clk), (0.015, 0.15, 0.02), dark_iron)
    add_box("Interact_Clock_Hand2", (cx_clk + 0.125, cy_clk + 0.18, cz_clk + 0.03), (0.015, 0.11, 0.02), crimson_seal, rot_t3=(-0.25, 0.0, 0.0))

    pend_root = bpy.data.objects.new("Clock_Pendulum", None)
    pend_root.location = t3(cx_clk + 0.09, cy_clk - 0.20, cz_clk)
    bpy.context.collection.objects.link(pend_root)
    add_cyl("Interact_Clock_PendRod", (0.0, -0.32, 0.0), 0.010, 0.56, brass_aged, vertices=8, axis="Y", parent=pend_root)
    add_cyl("Interact_Clock_PendBob", (0.0, -0.60, 0.0), 0.095, 0.03, brass, vertices=18, axis="X", parent=pend_root)

    out_path = get_output_path("public/models/props/train_corridor.glb")
    export_glb(out_path)


if __name__ == "__main__":
    build()
