"""Art Deco 1920s Ghost Train Cabin ("Expresso do Além") for Three.js.

Coordinate convention:
  Blender (X, Y, Z) with glTF +Y Up exports to Three.js (X, Z, -Y).
  So helper `t3(x, y, z)` converts Three.js world coordinates (x, y, z) -> Blender (x, -z, y).

Key Three.js anchors preserved from scene3d.js:
  - Tabletop top surface: Y = 0.0 (table spans X: -5..+5, Z: -2.5..+2.7)
  - Velvet playmat: centered at X = -0.38, Z = 0.12 (width 7.35, depth 3.35)
  - Interactive slots remain built in Three.js at Y = 0.02
  - Left panoramic window wall: X = -5.3, open from Y = 0.85..3.05, Z = -3.4..+3.4
  - Back wall: Z = -4.2 (behind Conductor at Z = -2.75)
  - Right wall: X = +5.6
  - Ceiling vault: Z = -4.2..+0.55 (kept clear of top-down Camera Mode 1 at Y=5.35, Z=2.35)
  - Banker's lamp: X = -4.25, Y = 0.0, Z = -1.55
  - Chandelier pivot: named 'Chandelier_Root' at Three.js (-0.2, 3.9, 0.15)
"""

import math
import os
import sys
import bmesh
import bpy
from mathutils import Vector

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
    """Convert Three.js (X right, Y up, Z toward player) to Blender (X right, Y forward, Z up)."""
    return (x, -z, y)


def add_box(name: str, center_t3, size_t3, mat, bevel: float = 0.0, rot_t3=(0.0, 0.0, 0.0), parent=None):
    """Create a box positioned and sized in Three.js coordinates (sx, sy_height, sz_depth)."""
    sx, sy, sz = size_t3
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=t3(*center_t3))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if any(rot_t3):
        # Convert simple Euler rotations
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
    bevel: float = 0.0,
    parent=None,
):
    """Create a cylinder oriented along Three.js axis ('X', 'Y', or 'Z')."""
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
    if bevel > 0.0:
        add_bevel(obj, width=bevel, segments=2)
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def create_lathe(name: str, profile_rz, center_t3, mat, segments: int = 28, parent=None):
    """Revolve a 2D (radius, height_y) profile around the vertical axis at center_t3."""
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
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def create_arch_rib(
    name: str,
    z_t3: float,
    x_left: float,
    x_right: float,
    spring_y: float,
    crown_y: float,
    thickness: float,
    depth_z: float,
    mat,
    parent=None,
):
    """Create a curved Art Deco carriage ceiling rib projecting inward from the barrel vault."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    steps = 28
    half_d = depth_z * 0.5
    mid_x = (x_left + x_right) * 0.5
    half_span = (x_right - x_left) * 0.5

    rings = []
    for i in range(steps + 1):
        t = i / steps
        ang = math.pi * (1.0 - t)  # pi (left) -> 0 (right)
        cx = math.cos(ang)
        sy = math.sin(ang)
        ox = mid_x + cx * half_span
        oy = spring_y + sy * (crown_y - spring_y)
        ix = mid_x + cx * (half_span - thickness)
        iy = (spring_y - thickness * 0.35) + sy * ((crown_y - thickness) - (spring_y - thickness * 0.35))
        v0 = bm.verts.new(t3(ix, iy, z_t3 - half_d))
        v1 = bm.verts.new(t3(ox, oy, z_t3 - half_d))
        v2 = bm.verts.new(t3(ox, oy, z_t3 + half_d))
        v3 = bm.verts.new(t3(ix, iy, z_t3 + half_d))
        rings.append((v0, v1, v2, v3))

    for i in range(steps):
        a = rings[i]
        b = rings[i + 1]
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
    if parent is not None:
        obj.parent = parent
    return obj


def create_barrel_vault_shell(
    name: str,
    z_start: float,
    z_end: float,
    x_left: float,
    x_right: float,
    spring_y: float,
    crown_y: float,
    thickness: float,
    mat,
    parent=None,
):
    """Create a solid, watertight barrel-vaulted carriage roof shell sealing the ceiling 100%."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    u_steps = 32
    mid_x = (x_left + x_right) * 0.5
    half_span = (x_right - x_left) * 0.5
    rise = crown_y - spring_y

    rings = []
    for i in range(u_steps + 1):
        t = i / u_steps
        ang = math.pi * (1.0 - t)
        cx = math.cos(ang)
        sy = math.sin(ang)
        ix = mid_x + cx * half_span
        iy = spring_y + sy * rise
        ox = mid_x + cx * (half_span + thickness)
        oy = spring_y + sy * (rise + thickness)
        v0 = bm.verts.new(t3(ix, iy, z_start))
        v1 = bm.verts.new(t3(ox, oy, z_start))
        v2 = bm.verts.new(t3(ox, oy, z_end))
        v3 = bm.verts.new(t3(ix, iy, z_end))
        rings.append((v0, v1, v2, v3))

    for i in range(u_steps):
        a = rings[i]
        b = rings[i + 1]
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
    if parent is not None:
        obj.parent = parent
    return obj


def create_tufted_backrest_bolster(
    name: str,
    cx: float,
    width: float,
    y_bot: float,
    y_top: float,
    z_back: float,
    mat,
    tuft_ys=(0.78, 1.32),
):
    """Create a plump, ergonomically S-curved vertical velvet channel bolster with button-tuft dimples."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    u_steps = 12
    v_steps = 26
    half_w = width * 0.5

    grid = []
    for iv in range(v_steps + 1):
        v = iv / v_steps
        y = y_bot + v * (y_top - y_bot)

        # Ergonomic S-curve spine in Z + rolled top headrest crest
        lumbar = 0.11 * math.sin(min(1.0, v * 1.65) * math.pi)
        recline = -0.09 * (v ** 1.35)
        top_roll = -0.14 * max(0.0, (v - 0.86) / 0.14) ** 2
        z_spine = z_back + 0.14 + lumbar + recline + top_roll

        # Cushion thickness tapers slightly toward top roll
        base_bulge = 0.165 * (1.0 - 0.22 * (v ** 2))
        if v > 0.88:
            t_cap = (v - 0.88) / 0.12
            base_bulge *= math.sqrt(max(0.02, 1.0 - t_cap * t_cap * 0.85))

        row = []
        for iu in range(u_steps + 1):
            u = (iu / u_steps) * 2.0 - 1.0  # -1 .. +1 across bolster width
            x = cx + u * half_w

            # Plump pillow cross-section across width
            pillow_u = max(0.0, math.cos(u * math.pi * 0.495)) ** 0.62

            # Tufting dimple pinch near the left/right creases at each button height
            pinch = 1.0
            for ty in tuft_ys:
                dy = (y - ty) / 0.085
                edge_weight = 0.35 + 0.65 * (abs(u) ** 1.4)
                pinch -= 0.32 * edge_weight * math.exp(-(dy * dy))

            z = z_spine + base_bulge * pillow_u * max(0.25, pinch)
            row.append(bm.verts.new(t3(x, y, z)))
        grid.append(row)

    # Front sculpted upholstery faces
    for iv in range(v_steps):
        for iu in range(u_steps):
            v0 = grid[iv][iu]
            v1 = grid[iv][iu + 1]
            v2 = grid[iv + 1][iu + 1]
            v3 = grid[iv + 1][iu]
            bm.faces.new((v0, v1, v2, v3))

    # Back sealing strip so mesh is solid from all angles
    b_bl = bm.verts.new(t3(cx - half_w, y_bot, z_back))
    b_br = bm.verts.new(t3(cx + half_w, y_bot, z_back))
    b_tr = bm.verts.new(t3(cx + half_w, y_top, z_back))
    b_tl = bm.verts.new(t3(cx - half_w, y_top, z_back))
    bm.faces.new((b_bl, b_tl, b_tr, b_br))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)
    return obj


def create_bullnose_seat_cushion(
    name: str,
    x_min: float,
    x_max: float,
    y_seat_top: float,
    z_back: float,
    z_front: float,
    thickness: float,
    mat,
):
    """Create a crowned luxury seat cushion with a rounded waterfall bullnose front roll."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    nx = 16
    # Profile around Z-Y cross-section from back bottom -> back top -> crowned top -> rounded bullnose front -> front bottom
    depth = abs(z_front - z_back)
    sign_z = 1.0 if z_front >= z_back else -1.0
    half_t = thickness * 0.5
    y_mid = y_seat_top - half_t

    profile_steps = []
    # 1. Back vertical edge
    profile_steps.append((0.0, -half_t, 0.0))
    profile_steps.append((0.0, half_t * 0.82, 0.0))
    # 2. Crowned top surface (8 segments)
    for i in range(1, 9):
        s = i / 8.0 * 0.86
        crown = math.sin((s / 0.86) * math.pi) * 0.052
        profile_steps.append((s, half_t * 0.88 + crown, crown))
    # 3. Rounded waterfall bullnose front roll (7 segments around semicircle)
    for i in range(8):
        ang = (math.pi * 0.5) - (i / 7.0) * math.pi
        s = 0.86 + 0.14 * math.cos(ang)
        py = half_t * 0.88 * math.sin(ang)
        profile_steps.append((s, py, 0.02 * max(0.0, math.cos(ang))))
    # 4. Bottom return to back
    profile_steps.append((0.0, -half_t, 0.0))

    rings = []
    for ix in range(nx + 1):
        tx = ix / nx
        x = x_min + tx * (x_max - x_min)
        # Side pillow taper near left/right seams of each seat cushion
        side_dome = math.sin(tx * math.pi) ** 0.35
        ring = []
        for s, py, crown_w in profile_steps:
            z = z_back + sign_z * (s * depth)
            y = y_mid + py * (0.82 + 0.18 * side_dome) + crown_w * side_dome
            ring.append(bm.verts.new(t3(x, y, z)))
        rings.append(ring)

    n_prof = len(profile_steps) - 1
    for ix in range(nx):
        for ip in range(n_prof):
            v0 = rings[ix][ip]
            v1 = rings[ix + 1][ip]
            v2 = rings[ix + 1][ip + 1]
            v3 = rings[ix][ip + 1]
            bm.faces.new((v0, v1, v2, v3))

    # End caps at x_min and x_max
    bm.faces.new(tuple(reversed(rings[0][:-1])))
    bm.faces.new(tuple(rings[-1][:-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)
    return obj


def create_scroll_armrest(
    name: str,
    x_center: float,
    thickness_x: float,
    z_back: float,
    z_front: float,
    y_bottom: float,
    y_arm_front: float,
    y_crest_back: float,
    mat,
):
    """Create a sweeping 1920s S-scroll carved mahogany side panel for the booth."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    steps = 20
    hx = thickness_x * 0.5
    sign_z = 1.0 if z_front >= z_back else -1.0
    span_z = abs(z_front - z_back)

    top_curve = []
    for i in range(steps + 1):
        t = i / steps  # 0 at back -> 1 at front
        z = z_back + sign_z * (t * span_z)
        # S-scroll curve from high backrest crest -> graceful dip -> rolled front armrest
        ease = 0.5 - 0.5 * math.cos(t * math.pi)
        dip = -0.16 * math.sin(t * math.pi)
        front_roll = 0.08 * math.sin(max(0.0, (t - 0.72) / 0.28) * math.pi)
        y = y_crest_back * (1.0 - ease) + y_arm_front * ease + dip + front_roll
        top_curve.append((y, z))

    left_verts = []
    right_verts = []
    for y_top, z in top_curve:
        v_bl = bm.verts.new(t3(x_center - hx, y_bottom, z))
        v_tl = bm.verts.new(t3(x_center - hx, y_top, z))
        v_tr = bm.verts.new(t3(x_center + hx, y_top, z))
        v_br = bm.verts.new(t3(x_center + hx, y_bottom, z))
        left_verts.append((v_bl, v_tl, v_tr, v_br))

    for i in range(steps):
        a = left_verts[i]
        b = left_verts[i + 1]
        for k in range(4):
            nk = (k + 1) % 4
            bm.faces.new((a[k], a[nk], b[nk], b[k]))

    bm.faces.new(left_verts[0])
    bm.faces.new(tuple(reversed(left_verts[-1])))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    add_bevel(obj, width=0.016, segments=2)
    set_smooth(obj)
    assign_material(obj, mat)
    return obj


def build():
    reset_scene()

    # =========================================================================
    # PBR Materials — 1920s Art Deco Ghost Train Palette
    # =========================================================================
    mahogany = make_pbr_material("Mahogany_Polished", color=(0.14, 0.048, 0.032), metallic=0.06, roughness=0.32)
    dark_wood = make_pbr_material("Walnut_Dark", color=(0.065, 0.028, 0.022), metallic=0.04, roughness=0.52)
    panel_wood = make_pbr_material("Walnut_Panel", color=(0.095, 0.042, 0.030), metallic=0.05, roughness=0.45)
    brass = make_pbr_material("Brass_ArtDeco", color=(0.82, 0.62, 0.25), metallic=0.88, roughness=0.25)
    brass_aged = make_pbr_material("Brass_Aged", color=(0.48, 0.34, 0.14), metallic=0.84, roughness=0.38)
    velvet = make_pbr_material("Velvet_Crimson", color=(0.18, 0.025, 0.055), metallic=0.02, roughness=0.86)
    velvet_dark = make_pbr_material("Velvet_Deep", color=(0.11, 0.016, 0.038), metallic=0.02, roughness=0.90)
    leather = make_pbr_material("Leather_Vintage", color=(0.14, 0.07, 0.04), metallic=0.05, roughness=0.58)
    emerald_glass = make_pbr_material(
        "Banker_EmeraldGlass",
        color=(0.07, 0.38, 0.20),
        metallic=0.05,
        roughness=0.18,
        emission=(0.08, 0.42, 0.22),
        emission_strength=1.1,
    )
    amber_glass = make_pbr_material(
        "ArtDeco_AmberGlass",
        color=(0.95, 0.72, 0.34),
        metallic=0.02,
        roughness=0.24,
        emission=(0.95, 0.60, 0.20),
        emission_strength=1.35,
    )
    frosted_glass = make_pbr_material(
        "Frosted_GhostGlass",
        color=(0.35, 0.45, 0.56),
        metallic=0.08,
        roughness=0.28,
        emission=(0.18, 0.24, 0.32),
        emission_strength=0.35,
        alpha=0.72,
    )
    crimson_enamel = make_pbr_material("Emergency_Crimson", color=(0.42, 0.04, 0.05), metallic=0.25, roughness=0.30)

    # =========================================================================
    # 1. ART DECO MAHOGANY TABLE & RECESSED PLAYMAT (Pullman Booth Style — Open Side & Booth Passage!)
    # =========================================================================
    # Anchored at left window wall (X=-5.06) and ending at X=+4.16 (leaves 1.22m side walkway!)
    # Depth spans Z=-1.86..+2.34 (leaves >1.08m open legroom/walkway in front of Conductor & Banquette!)
    tx, tz = -0.45, 0.24
    tw, td = 9.22, 4.20
    add_box("Table_Top", (tx, -0.14, tz), (tw, 0.28, td), mahogany, bevel=0.025)
    # Stepped lower apron under table
    add_box("Table_Apron", (tx, -0.38, tz), (tw - 0.62, 0.22, td - 0.62), dark_wood, bevel=0.015)
    # Brass edge trim strips around the tabletop perimeter
    add_box("Table_Trim_Front", (tx, -0.06, tz + td * 0.5 + 0.01), (tw + 0.06, 0.055, 0.04), brass, bevel=0.008)
    add_box("Table_Trim_Back", (tx, -0.06, tz - td * 0.5 - 0.01), (tw + 0.06, 0.055, 0.04), brass, bevel=0.008)
    add_box("Table_Trim_Left", (tx - tw * 0.5 - 0.01, -0.06, tz), (0.04, 0.055, td + 0.06), brass, bevel=0.008)
    add_box("Table_Trim_Right", (tx + tw * 0.5 + 0.01, -0.06, tz), (0.04, 0.055, td + 0.06), brass, bevel=0.008)

    # Art Deco brass corner plates on table surface
    for cx, cz in [(-4.76, -1.58), (3.86, -1.58), (-4.76, 2.06), (3.86, 2.06)]:
        add_box(f"Table_Corner_{cx}_{cz}", (cx, 0.004, cz), (0.38, 0.012, 0.38), brass_aged, bevel=0.004)

    # Heavy Art Deco pedestal legs tucked cleanly under table (ample knee & foot clearance!)
    for lx in (-3.35, 2.55):
        add_box(f"Table_Pedestal_{lx}", (lx, -1.15, tz), (0.52, 1.5, 2.30), dark_wood, bevel=0.02)
        add_box(f"Table_PedestalBrass_{lx}", (lx, -0.52, tz), (0.58, 0.08, 2.38), brass_aged, bevel=0.008)

    # Crimson Velvet Playmat + Ornate Brass Frame (aligned with BOARD_OFFSET_X = -0.58, center Z = 0.13)
    bx, bz = -0.58, 0.13
    add_box("Playmat_Velvet", (bx, 0.004, bz), (7.36, 0.018, 3.32), velvet)
    # Center divider & outer rails
    add_box("Board_Divider", (bx, 0.022, bz), (7.48, 0.044, 0.065), brass, bevel=0.008)
    add_box("Board_Rail_Top", (bx, 0.024, -1.53), (7.56, 0.052, 0.085), brass, bevel=0.01)
    add_box("Board_Rail_Bot", (bx, 0.024, 1.79), (7.56, 0.052, 0.085), brass, bevel=0.01)
    add_box("Board_Rail_Left", (bx - 3.74, 0.024, bz), (0.085, 0.052, 3.40), brass, bevel=0.01)
    add_box("Board_Rail_Right", (bx + 3.74, 0.024, bz), (0.085, 0.052, 3.40), brass, bevel=0.01)

    # Subtle Art Deco stepped medallions at playmat corners
    for mx in (bx - 3.74, bx + 3.74):
        for mz in (-1.53, 1.79):
            add_box(f"Board_Corner_{mx}_{mz}", (mx, 0.032, mz), (0.17, 0.06, 0.17), brass_aged, bevel=0.008)

    # =========================================================================
    # 2. LUXURY 3-BAY ART DECO PULLMAN BANQUETTES (Set Back for Generous Booth Passage!)
    # =========================================================================
    velvet_piping = make_pbr_material("Velvet_GoldPiping", color=(0.32, 0.055, 0.095), metallic=0.12, roughness=0.62)
    bw_dz = -0.28
    bench_cx = -0.20

    # --- A. Rear Banquette Carcass, Under-Seat Plinth & Steam-Heater Grilles ---
    add_box("Bench_RearBacking", (bench_cx, 0.82, -3.90 + bw_dz), (9.24, 2.65, 0.20), dark_wood, bevel=0.02)
    # Recessed under-seat mahogany plinth (extends down to cabin floor Y = -1.25!)
    add_box("Bench_Plinth", (bench_cx, -0.70, -3.18 + bw_dz), (9.10, 1.12, 0.96), dark_wood, bevel=0.015)
    add_box("Bench_PlinthBrassToe", (bench_cx, -1.21, -2.69 + bw_dz), (9.14, 0.06, 0.04), brass_aged, bevel=0.005)
    add_box("Bench_SeatApron", (bench_cx, -0.14, -2.72 + bw_dz), (9.16, 0.08, 0.08), mahogany, bevel=0.01)
    add_box("Bench_SeatApronBrass", (bench_cx, -0.14, -2.67 + bw_dz), (9.12, 0.032, 0.03), brass, bevel=0.004)

    # 3 Brass Art Deco Steam-Heater Grilles under the 3 bays
    for b_idx, gx in enumerate([-3.65, -0.20, 3.25]):
        gw = 1.35 if b_idx != 1 else 2.10
        add_box(f"Bench_HeaterFrame_{b_idx}", (gx, -0.58, -2.69 + bw_dz), (gw, 0.30, 0.04), brass_aged, bevel=0.006)
        add_box(f"Bench_HeaterCore_{b_idx}", (gx, -0.58, -2.70 + bw_dz), (gw - 0.08, 0.22, 0.03), panel_wood)
        for slat in (-0.06, 0.0, 0.06):
            add_box(f"Bench_HeaterSlat_{b_idx}_{slat}", (gx, -0.58 + slat, -2.675 + bw_dz), (gw - 0.10, 0.018, 0.02), brass)

    # --- B. 3-Bay Scalloped Channel-Tufted Velvet Backrest (Aligned with Back Wall Pilasters) ---
    bays = [
        ("Left", -4.62, -2.68, 5, 1.72, 1.88),
        ("Center", -2.52, 2.12, 9, 1.88, 2.14),
        ("Right", 2.28, 4.22, 5, 1.72, 1.88),
    ]
    tuft_rows_y = (0.76, 1.30)

    for bay_name, x0, x1, n_bolsters, y_edge, y_crown in bays:
        bay_w = x1 - x0
        bw = bay_w / n_bolsters
        for i in range(n_bolsters):
            u_norm = ((i + 0.5) / n_bolsters) * 2.0 - 1.0  # -1 .. +1 across bay
            arch_h = y_edge + (y_crown - y_edge) * math.cos(u_norm * math.pi * 0.5)
            bx_c = x0 + (i + 0.5) * bw
            mat_b = velvet if i % 2 == 0 else velvet_dark
            create_tufted_backrest_bolster(
                f"Bench_Bolster_{bay_name}_{i}",
                cx=bx_c,
                width=bw - 0.012,
                y_bot=0.12,
                y_top=arch_h,
                z_back=-3.76 + bw_dz,
                mat=mat_b,
                tuft_ys=tuft_rows_y,
            )

            # Brass & velvet button-tuft studs nestled in the valleys between bolsters
            if i < n_bolsters - 1:
                seam_x = x0 + (i + 1) * bw
                for r_idx, ty in enumerate(tuft_rows_y):
                    v_approx = (ty - 0.12) / (arch_h - 0.12)
                    z_valley = (-3.76 + bw_dz) + 0.18 + 0.11 * math.sin(min(1.0, v_approx * 1.65) * math.pi) - 0.09 * (v_approx ** 1.35)
                    add_cyl(
                        f"Bench_TuftRing_{bay_name}_{i}_{r_idx}",
                        (seam_x, ty, z_valley),
                        0.026,
                        0.018,
                        brass_aged,
                        vertices=14,
                        axis="Z",
                    )
                    add_cyl(
                        f"Bench_TuftBtn_{bay_name}_{i}_{r_idx}",
                        (seam_x, ty, z_valley + 0.010),
                        0.017,
                        0.014,
                        velvet_piping,
                        vertices=12,
                        axis="Z",
                    )

        # Stepped Art Deco Mahogany & Brass Crest Rail crowning each bay
        crest_steps = 12
        seg_w = bay_w / crest_steps
        for s_idx in range(crest_steps):
            su = ((s_idx + 0.5) / crest_steps) * 2.0 - 1.0
            cy = y_edge + (y_crown - y_edge) * math.cos(su * math.pi * 0.5)
            cx_seg = x0 + (s_idx + 0.5) * seg_w
            tilt_z = (y_crown - y_edge) * (math.pi * 0.5) * math.sin(su * math.pi * 0.5) / (bay_w * 0.5)
            add_box(
                f"Bench_CrestWood_{bay_name}_{s_idx}",
                (cx_seg, cy + 0.055, -3.78 + bw_dz),
                (seg_w + 0.02, 0.13, 0.28),
                mahogany,
                bevel=0.015,
                rot_t3=(0.0, 0.0, -tilt_z),
            )
            add_box(
                f"Bench_CrestBrass_{bay_name}_{s_idx}",
                (cx_seg, cy + 0.115, -3.68 + bw_dz),
                (seg_w + 0.015, 0.032, 0.06),
                brass,
                bevel=0.005,
                rot_t3=(0.0, 0.0, -tilt_z),
            )

        # Domed Bullnose Velvet Seat per Bay + Brass/Velvet Piping Welt
        create_bullnose_seat_cushion(
            f"Bench_SeatCushion_{bay_name}",
            x_min=x0 + 0.02,
            x_max=x1 - 0.02,
            y_seat_top=0.19,
            z_back=-3.68 + bw_dz,
            z_front=-2.66 + bw_dz,
            thickness=0.30,
            mat=velvet,
        )
        # Front piping cord along seat crown
        add_cyl(
            f"Bench_SeatPiping_{bay_name}",
            ((x0 + x1) * 0.5, 0.17, -2.74 + bw_dz),
            0.016,
            bay_w - 0.06,
            brass_aged,
            vertices=12,
            axis="X",
        )

    # Center Throne Crest Art Deco Medallion (behind Conductor's shoulders/head)
    add_box("Bench_ThroneCrown", (bench_cx, 2.24, -3.76 + bw_dz), (1.35, 0.14, 0.30), mahogany, bevel=0.02)
    add_box("Bench_ThroneBrassInlay", (bench_cx, 2.25, -3.60 + bw_dz), (1.10, 0.055, 0.04), brass, bevel=0.006)

    # --- C. Sculpted Mahogany & Brass Bay Dividers (at X = -2.60 and +2.20) ---
    for d_side, dx in [("L", -2.60), ("R", 2.20)]:
        create_scroll_armrest(
            f"Bench_BayDivider_{d_side}",
            x_center=dx,
            thickness_x=0.15,
            z_back=-3.86 + bw_dz,
            z_front=-2.72 + bw_dz,
            y_bottom=-0.12,
            y_arm_front=0.34,
            y_crest_back=1.94,
            mat=mahogany,
        )
        add_box(f"Bench_DividerCap_{d_side}", (dx, 1.97, -3.76 + bw_dz), (0.20, 0.08, 0.28), brass, bevel=0.01)
        add_cyl(f"Bench_DividerScroll_{d_side}", (dx, 0.32, -2.72 + bw_dz), 0.055, 0.17, brass_aged, vertices=16, axis="X")

    # --- D. Sweeping S-Scroll Outer Mahogany Armrests + Padded Velvet Arm Caps + Corner Bolster Pillows ---
    for side, sx, ax in [("L", -1, -4.74), ("R", 1, 4.34)]:
        create_scroll_armrest(
            f"Bench_OuterArm_{side}",
            x_center=ax,
            thickness_x=0.24,
            z_back=-3.88 + bw_dz,
            z_front=-2.64 + bw_dz,
            y_bottom=-1.24,
            y_arm_front=0.62,
            y_crest_back=1.82,
            mat=mahogany,
        )
        add_cyl(f"Bench_ArmScrollMedallion_{side}", (ax, 0.56, -2.64 + bw_dz), 0.095, 0.26, brass, vertices=18, axis="X")
        add_box(f"Bench_ArmBrassFront_{side}", (ax, -0.32, -2.63 + bw_dz), (0.26, 1.64, 0.04), brass_aged, bevel=0.008)
        add_box(
            f"Bench_ArmVelvetPad_{side}",
            (ax, 0.65, -3.12 + bw_dz),
            (0.20, 0.09, 0.78),
            velvet_dark,
            bevel=0.035,
            rot_t3=(-0.14, 0.0, 0.0),
        )

        px = ax - sx * 0.36
        bolster = add_cyl(
            f"Bench_CornerPillow_{side}",
            (px, 0.34, -3.08 + bw_dz),
            0.145,
            0.66,
            velvet_dark,
            vertices=22,
            axis="Z",
            bevel=0.03,
        )
        bolster.rotation_euler = (math.pi / 2.0 + 0.12, sx * 0.22, 0.0)
        add_cyl(
            f"Bench_PillowGoldCap_{side}",
            (px - sx * 0.07, 0.30, -2.76 + bw_dz),
            0.055,
            0.04,
            brass,
            vertices=16,
            axis="Z",
        )

    # --- E. Cabin Hardwood Floor, Carpet & Player-Side Banquette + Rear Cabin Wall ---
    # Cabin floor at Y = -1.25 (flush with Corridor floor!)
    add_box("Cabin_Floor", (0.15, -1.32, 0.42), (11.4, 0.14, 10.44), dark_wood)
    add_box("Cabin_FloorRug", (-0.15, -1.242, 0.35), (9.35, 0.018, 8.20), velvet_dark)
    add_box("Cabin_FloorRugTrim", (-0.15, -1.244, 0.35), (9.55, 0.012, 8.40), brass_aged)

    # Rear Cabin Wall behind the player (Z = +5.42 -> safely behind seated Camera Mode 0 at Z=4.45!)
    add_box("FrontPlayerWall_Main", (0.0, 2.15, 5.48), (11.6, 6.8, 0.28), dark_wood)
    add_box("FrontPlayerWall_Dado", (0.0, 1.12, 5.31), (11.1, 0.12, 0.10), mahogany, bevel=0.01)
    add_box("FrontPlayerWall_DadoBrass", (0.0, 1.12, 5.25), (11.0, 0.04, 0.04), brass)
    add_box("FrontPlayerWall_Cornice", (0.0, 3.92, 5.28), (11.2, 0.20, 0.22), mahogany, bevel=0.015)
    for idx, fpx in enumerate([-3.6, -1.0, 1.6, 4.1]):
        add_box(f"FrontPlayerWall_Panel_{idx}", (fpx, 2.48, 5.31), (1.95, 2.2, 0.08), panel_wood, bevel=0.015)

    # Player-side booth tucked against Z=+4.45..+5.30 on left/center (leaves X=+2.2..+5.3 aisle clear to walk to Door!)
    add_box("PlayerBench_Plinth", (-1.25, -0.72, 4.82), (6.50, 1.06, 0.92), dark_wood, bevel=0.015)
    add_box("PlayerBench_ApronBrass", (-1.25, -0.20, 4.35), (6.54, 0.04, 0.04), brass_aged, bevel=0.005)
    for pb_name, px0, px1 in [("Left", -4.40, -2.25), ("Center", -2.18, 1.88)]:
        create_bullnose_seat_cushion(
            f"PlayerBench_Seat_{pb_name}",
            x_min=px0,
            x_max=px1,
            y_seat_top=0.12,
            z_back=5.26,
            z_front=4.32,
            thickness=0.28,
            mat=velvet,
        )
    for side, sx_pos in [("L", -4.52), ("R", 1.98)]:
        add_box(f"PlayerBench_ArmLow_{side}", (sx_pos, -0.32, 4.80), (0.22, 1.55, 0.94), mahogany, bevel=0.025)
        add_cyl(f"PlayerBench_ArmScroll_{side}", (sx_pos, 0.36, 4.32), 0.080, 0.24, brass, vertices=16, axis="X")

    # =========================================================================
    # 3. BACK CABIN WALL (Z = -4.60) — ART DECO FOCAL ARCHITECTURE
    # =========================================================================
    add_box("BackWall_Main", (0.0, 2.05, -4.32 + bw_dz), (11.6, 6.8, 0.32), dark_wood)

    # Recessed Wainscoting Panels & Vertical Fluted Pilasters
    pilaster_xs = [-4.85, -2.60, 2.20, 4.55]
    for idx, px in enumerate(pilaster_xs):
        add_box(f"Back_Pilaster_{idx}", (px, 2.25, -4.08 + bw_dz), (0.34, 5.5, 0.22), mahogany, bevel=0.015)
        for rx in (-0.09, 0.0, 0.09):
            add_box(f"Back_PilasterRib_{idx}_{rx}", (px + rx, 2.25, -3.96 + bw_dz), (0.032, 4.8, 0.04), brass_aged)
        add_box(f"Back_Capital1_{idx}", (px, 3.85, -4.02 + bw_dz), (0.46, 0.14, 0.30), brass, bevel=0.01)
        add_box(f"Back_Capital2_{idx}", (px, 3.98, -4.00 + bw_dz), (0.56, 0.12, 0.34), brass_aged, bevel=0.01)

    # Horizontal Art Deco dado rail & cornice molding across back wall
    add_box("BackWall_Cornice", (0.0, 4.18, -4.04 + bw_dz), (11.2, 0.24, 0.36), mahogany, bevel=0.02)
    add_box("BackWall_CorniceBrass", (0.0, 4.06, -3.87 + bw_dz), (11.1, 0.05, 0.06), brass, bevel=0.008)
    add_box("BackWall_Dado", (0.0, 2.32, -4.12 + bw_dz), (11.2, 0.12, 0.14), brass_aged, bevel=0.008)

    # Central Art Deco Sunburst / Ghost Train Emblem Arch above the Conductor
    add_box("Emblem_Frame", (-0.20, 3.18, -4.10 + bw_dz), (3.8, 1.42, 0.14), panel_wood, bevel=0.015)
    add_box("Emblem_TrimTop", (-0.20, 3.88, -4.02 + bw_dz), (3.92, 0.06, 0.08), brass, bevel=0.008)
    add_box("Emblem_TrimBot", (-0.20, 2.48, -4.02 + bw_dz), (3.92, 0.06, 0.08), brass, bevel=0.008)

    # Sunburst radiating brass rays (classic 1920s Art Deco motif)
    sun_x, sun_y, sun_z = -0.20, 2.72, -4.00 + bw_dz
    for r_idx in range(-5, 6):
        angle = math.radians(r_idx * 15.5)
        ray_len = 0.92 if r_idx % 2 == 0 else 0.72
        rx = sun_x + math.sin(angle) * (ray_len * 0.5)
        ry = sun_y + math.cos(angle) * (ray_len * 0.5)
        ray = add_box(f"Sunburst_Ray_{r_idx}", (rx, ry, sun_z), (0.042, ray_len, 0.04), brass, bevel=0.005)
        ray.rotation_euler = (0.0, -angle, 0.0)

    # Central stepped Art Deco clock/crest medallion
    add_cyl("Emblem_DiscOuter", (sun_x, sun_y + 0.12, sun_z + 0.03), 0.30, 0.06, brass_aged, vertices=24, axis="Z")
    add_cyl("Emblem_DiscInner", (sun_x, sun_y + 0.12, sun_z + 0.06), 0.22, 0.05, amber_glass, vertices=24, axis="Z")
    add_box("Emblem_Hand1", (sun_x, sun_y + 0.20, sun_z + 0.095), (0.025, 0.16, 0.02), dark_wood)
    add_box("Emblem_Hand2", (sun_x + 0.06, sun_y + 0.12, sun_z + 0.095), (0.12, 0.025, 0.02), dark_wood)

    # Symmetrical Art Deco Wall Sconces (left & right of Conductor)
    for side, sx in [("L", -3.72), ("R", 3.38)]:
        add_box(f"Sconce_Backplate_{side}", (sx, 3.02, -4.11 + bw_dz), (0.30, 0.62, 0.06), brass_aged, bevel=0.01)
        add_box(f"Sconce_GlassMain_{side}", (sx, 3.04, -4.00 + bw_dz), (0.20, 0.44, 0.14), amber_glass, bevel=0.012)
        add_box(f"Sconce_GlassSideL_{side}", (sx - 0.12, 3.00, -4.03 + bw_dz), (0.08, 0.34, 0.10), amber_glass, bevel=0.008)
        add_box(f"Sconce_GlassSideR_{side}", (sx + 0.12, 3.00, -4.03 + bw_dz), (0.08, 0.34, 0.10), amber_glass, bevel=0.008)
        for by in (2.86, 3.04, 3.22):
            add_box(f"Sconce_Band_{side}_{by}", (sx, by, -3.93 + bw_dz), (0.28, 0.028, 0.03), brass)
        add_box(f"Sconce_Cap_{side}", (sx, 3.29, -4.00 + bw_dz), (0.26, 0.05, 0.18), brass, bevel=0.008)
        add_box(f"Sconce_Finial_{side}", (sx, 2.76, -4.00 + bw_dz), (0.14, 0.09, 0.12), brass, bevel=0.01)

    # Overhead Brass Luggage Rack (right side of back wall)
    rack_x, rack_y, rack_z = 3.38, 3.72, -3.65 + bw_dz
    for b_idx in range(4):
        add_cyl(
            f"LuggageRack_Bar_{b_idx}",
            (rack_x, rack_y, rack_z + b_idx * 0.14 - 0.21),
            0.016,
            2.05,
            brass,
            vertices=12,
            axis="X",
        )
    for bx_end in (rack_x - 0.98, rack_x + 0.98):
        add_box(f"LuggageRack_Bracket_{bx_end}", (bx_end, rack_y - 0.05, rack_z - 0.06), (0.06, 0.18, 0.66), brass_aged, bevel=0.008)
    add_box("Luggage_Valise", (rack_x + 0.08, rack_y + 0.20, rack_z - 0.02), (1.02, 0.36, 0.48), leather, bevel=0.025)
    for stx in (rack_x - 0.22, rack_x + 0.38):
        add_box(f"Luggage_Strap_{stx}", (stx, rack_y + 0.20, rack_z - 0.02), (0.06, 0.38, 0.50), brass_aged)

    # =========================================================================
    # 4. LEFT WALL — PANORAMIC ART DECO TRAIN WINDOW (X = -5.35, Sealed End-to-End!)
    # =========================================================================
    # Full cabin Z span is -4.78 .. +5.62 (center +0.42, length 10.40)
    add_box("LeftWall_Lower", (-5.35, -0.26, 0.42), (0.34, 2.22, 10.42), dark_wood)
    add_box("LeftWall_WindowSill", (-5.18, 0.86, 0.42), (0.48, 0.12, 10.24), mahogany, bevel=0.02)
    add_box("LeftWall_SillBrass", (-4.96, 0.87, 0.42), (0.04, 0.045, 10.14), brass, bevel=0.006)

    # Upper header above window (Y = 3.10..4.66, overlaps cleanly into Barrel Vault Ceiling!)
    add_box("LeftWall_Upper", (-5.35, 3.88, 0.42), (0.34, 1.56, 10.42), dark_wood)
    add_box("LeftWall_HeaderTrim", (-5.18, 3.12, 0.42), (0.44, 0.14, 10.24), mahogany, bevel=0.018)
    add_box("LeftWall_HeaderBrass", (-4.97, 3.10, 0.42), (0.04, 0.05, 10.14), brass, bevel=0.006)
    add_box("LeftWall_Cornice", (-5.18, 3.88, 0.42), (0.24, 0.18, 10.24), mahogany, bevel=0.015)

    # Solid side jambs sealing window opening (-3.32 .. +3.32) cleanly into BackWall & FrontPlayerWall!
    add_box("LeftWall_JambBack", (-5.35, 1.98, -4.06), (0.38, 2.32, 1.52), dark_wood)
    add_box("LeftWall_JambFront", (-5.35, 1.98, 4.48), (0.38, 2.32, 2.32), dark_wood)

    # Ornate Brass Window Mullions (vertical dividers with Deco corner brackets)
    for z_pos in (-2.25, 0.0, 2.25):
        add_box(f"Window_Mullion_{z_pos}", (-5.24, 1.98, z_pos), (0.24, 2.24, 0.14), mahogany, bevel=0.012)
        add_box(f"Window_MullionBrass_{z_pos}", (-5.11, 1.98, z_pos), (0.04, 2.20, 0.07), brass, bevel=0.006)
        # Deco stepped crown & base on mullion
        add_box(f"Window_MullionCap_{z_pos}", (-5.16, 2.98, z_pos), (0.26, 0.14, 0.24), brass_aged, bevel=0.008)
        add_box(f"Window_MullionBase_{z_pos}", (-5.16, 0.96, z_pos), (0.26, 0.12, 0.22), brass_aged, bevel=0.008)

    # Upper Deco transom horizontal bar across window
    add_box("Window_TransomBar", (-5.20, 2.74, 0.0), (0.14, 0.07, 6.8), brass_aged, bevel=0.006)
    # Vertical Art Deco grilles in the upper transom strip only (keeps main window clear!)
    for gz in (-3.0, -2.62, -1.50, -0.75, 0.75, 1.50, 2.62, 3.0):
        add_box(f"Window_TransomGrille_{gz}", (-5.20, 2.92, gz), (0.06, 0.34, 0.04), brass)

    # Curtain rod + Velvet Drapes pulled back at far edges of window
    add_cyl("Window_CurtainRod", (-4.94, 3.24, 0.0), 0.028, 7.6, brass, vertices=14, axis="Z")
    for side, cz in [("Back", -3.42), ("Front", 3.42)]:
        add_cyl(f"Window_RodFinial_{side}", (-4.94, 3.24, cz + (-0.42 if side == "Back" else 0.42)), 0.06, 0.08, brass, vertices=14, axis="Z")
        for fold in range(3):
            fz = cz + (fold - 1) * 0.14
            add_cyl(f"Curtain_Fold_{side}_{fold}", (-4.96 + (fold % 2) * 0.04, 2.02, fz), 0.11, 2.38, velvet, vertices=12, axis="Y")
        # Brass tie-back band
        add_box(f"Curtain_Tie_{side}", (-4.92, 1.48, cz), (0.24, 0.07, 0.46), brass_aged, bevel=0.01)

    # =========================================================================
    # 5. RIGHT CABIN WALL (X = +5.65) — WIDE DOORWAY TO CORRIDOR, MIRROR & BRAKE
    # =========================================================================
    # Wide doorway opening: Z = +2.05 .. +4.35 (2.30 units wide!), Y = -1.25 .. +3.45!
    # Back section of Right Wall (Z = -4.78 .. +2.05)
    add_box("RightWall_BackSec", (5.65, 2.10, -1.365), (0.34, 6.7, 6.84), dark_wood)
    # Front jamb section of Right Wall (Z = +4.35 .. +5.55)
    add_box("RightWall_FrontSec", (5.65, 2.10, 4.95), (0.34, 6.7, 1.20), dark_wood)
    # Header wall above Compartment Doorway (Z = +2.05 .. +4.35, Y = +3.45 .. +5.45)
    add_box("RightWall_DoorHeader", (5.65, 4.45, 3.20), (0.34, 2.00, 2.30), dark_wood)

    # Dado rail & brass strip on the solid back section (stops cleanly at doorway jamb Z=+2.00!)
    add_box("RightWall_Dado", (5.44, 1.12, -1.30), (0.12, 0.12, 6.60), mahogany, bevel=0.01)
    add_box("RightWall_DadoBrass", (5.38, 1.12, -1.30), (0.04, 0.045, 6.56), brass)
    add_box("RightWall_Cornice", (5.44, 3.92, 0.32), (0.24, 0.20, 10.00), mahogany, bevel=0.015)

    # Ornate Mahogany & Brass Compartment Doorway Casing (Z = +2.05 .. +4.35)
    add_box("Doorway_JambL", (5.65, 1.10, 2.02), (0.44, 4.72, 0.14), mahogany, bevel=0.015)
    add_box("Doorway_JambR", (5.65, 1.10, 4.38), (0.44, 4.72, 0.14), mahogany, bevel=0.015)
    add_box("Doorway_Lintel", (5.65, 3.50, 3.20), (0.48, 0.18, 2.54), mahogany, bevel=0.015)
    add_box("Doorway_LintelBrass", (5.41, 3.50, 3.20), (0.04, 0.06, 2.46), brass)
    add_box("Doorway_ThresholdBrass", (5.65, -1.24, 3.20), (0.46, 0.025, 2.32), brass_aged, bevel=0.005)

    # Overhead exposed brass sliding-door track on cabin side
    add_box("Door_TrackRail", (5.40, 3.64, 2.05), (0.06, 0.06, 4.65), brass_aged, bevel=0.006)

    # Animated Sliding Compartment Door ('Cabin_SlidingDoor' at rest covers Z = +2.05..+4.35; slides to Z - 2.22!)
    door_root = bpy.data.objects.new("Cabin_SlidingDoor", None)
    door_root.location = t3(5.43, 0.0, 3.20)
    bpy.context.collection.objects.link(door_root)

    # Door stiles & rails (leaving frosted glass upper window!)
    add_box("Interact_CabinDoor_Lower", (0.0, -0.22, 0.0), (0.09, 2.04, 2.26), mahogany, bevel=0.012, parent=door_root)
    add_box("Interact_CabinDoor_StileL", (0.0, 2.10, -0.94), (0.09, 2.62, 0.38), mahogany, bevel=0.012, parent=door_root)
    add_box("Interact_CabinDoor_StileR", (0.0, 2.10, 0.94), (0.09, 2.62, 0.38), mahogany, bevel=0.012, parent=door_root)
    add_box("Interact_CabinDoor_TopRail", (0.0, 3.26, 0.0), (0.09, 0.32, 1.52), mahogany, bevel=0.012, parent=door_root)
    add_box("Interact_CabinDoor_Glass", (0.0, 1.96, 0.0), (0.04, 2.28, 1.52), frosted_glass, parent=door_root)
    # Art Deco brass mullions & dual handles on sliding door
    for dz_bar in (-0.32, 0.0, 0.32):
        add_box(f"CabinDoor_Grille_{dz_bar}", (0.0, 1.96, dz_bar), (0.055, 2.26, 0.032), brass, parent=door_root)
    for side_x in (-0.065, 0.065):
        add_box(f"Interact_CabinDoor_Handle_{side_x}", (side_x, 0.88, 0.74), (0.04, 0.32, 0.07), brass, bevel=0.008, parent=door_root)

    # Recessed Wood Panels along solid part of Right Wall (Z = -2.6 and 0.0)
    for idx, pz in enumerate([-2.6, 0.0]):
        add_box(f"RightWall_Panel_{idx}", (5.46, 2.45, pz), (0.08, 2.2, 1.95), panel_wood, bevel=0.015)
        add_box(f"RightWall_PanelBrass_{idx}", (5.41, 2.45, pz), (0.03, 2.26, 2.01), brass_aged)

    # Art Deco Octagonal Mirror on Right Wall center panel (tagged for inspection!)
    add_cyl("Interact_CabinMirror_Frame", (5.38, 2.35, 0.0), 0.68, 0.08, brass, vertices=8, axis="X")
    add_cyl("Interact_CabinMirror_Glass", (5.35, 2.35, 0.0), 0.58, 0.05, frosted_glass, vertices=8, axis="X")

    # Vintage Train Emergency Brake Pull Handle (tagged for inspection!)
    add_box("Interact_Brake_Plate", (5.42, 2.55, -2.55), (0.06, 0.42, 0.24), brass_aged, bevel=0.008)
    add_cyl("Interact_Brake_Rod", (5.35, 2.40, -2.55), 0.018, 0.34, brass, vertices=10, axis="Y")
    add_cyl("Interact_Brake_Handle", (5.35, 2.22, -2.55), 0.042, 0.22, crimson_enamel, vertices=14, axis="Z")

    # =========================================================================
    # 6. WATERTIGHT COFFERED BARREL-VAULTED CARRIAGE CEILING ('Cabin_Ceiling_Group')
    # =========================================================================
    ceil_grp = bpy.data.objects.new("Cabin_Ceiling_Group", None)
    ceil_grp.location = (0.0, 0.0, 0.0)
    bpy.context.collection.objects.link(ceil_grp)

    # Solid curved barrel-vault roof shell spanning full cabin (-4.78..+5.62 in Z, -5.48..+5.76 in X)
    create_barrel_vault_shell(
        "Cabin_VaultShell",
        z_start=-4.78,
        z_end=5.62,
        x_left=-5.48,
        x_right=5.76,
        spring_y=3.88,
        crown_y=5.12,
        thickness=0.24,
        mat=panel_wood,
        parent=ceil_grp,
    )

    # 7 Arched Structural Mahogany & Brass Carriage Ribs across the full length of the cabin
    rib_zs = [-4.38, -2.78, -1.18, 0.42, 2.02, 3.62, 5.20]
    for idx, rz in enumerate(rib_zs):
        create_arch_rib(
            f"Ceiling_RibWood_{idx}",
            rz,
            x_left=-5.44,
            x_right=5.72,
            spring_y=3.88,
            crown_y=5.12,
            thickness=0.18,
            depth_z=0.22,
            mat=mahogany,
            parent=ceil_grp,
        )
        create_arch_rib(
            f"Ceiling_RibBrass_{idx}",
            rz,
            x_left=-5.38,
            x_right=5.66,
            spring_y=3.86,
            crown_y=5.06,
            thickness=0.19,
            depth_z=0.06,
            mat=brass_aged,
            parent=ceil_grp,
        )

    # 5 Longitudinal Coffered Mahogany Purlin Beams + Brass Trim running full length of vault
    mid_vx = 0.14
    half_vx = 5.58
    for b_idx, ang_deg in enumerate([142, 116, 90, 64, 38]):
        ang = math.radians(ang_deg)
        bx_p = mid_vx + math.cos(ang) * (half_vx - 0.06)
        by_p = 3.86 + math.sin(ang) * (1.24 - 0.06)
        roll_z = -(1.24 * math.cos(ang)) / (half_vx * max(0.25, math.sin(ang)))
        add_box(
            f"Ceiling_LongBeam_{b_idx}",
            (bx_p, by_p, 0.42),
            (0.22, 0.14, 10.28),
            dark_wood,
            bevel=0.01,
            rot_t3=(0.0, 0.0, roll_z),
            parent=ceil_grp,
        )
        add_box(
            f"Ceiling_LongBrass_{b_idx}",
            (bx_p, by_p - 0.072, 0.42),
            (0.05, 0.025, 10.24),
            brass_aged,
            rot_t3=(0.0, 0.0, roll_z),
            parent=ceil_grp,
        )

    # Recessed Art Deco Amber Clerestory Diffuser Panels in the central ceiling bays
    for p_idx, cz_bay in enumerate([-3.58, -1.98, 1.22, 2.82, 4.41]):
        for side_off, tilt_c in [(-0.92, 0.08), (1.18, -0.08)]:
            add_box(
                f"Ceiling_SkylightFrame_{p_idx}_{side_off}",
                (side_off, 5.01, cz_bay),
                (1.18, 0.05, 0.96),
                brass_aged,
                bevel=0.006,
                rot_t3=(0.0, 0.0, tilt_c),
                parent=ceil_grp,
            )
            add_box(
                f"Ceiling_SkylightGlass_{p_idx}_{side_off}",
                (side_off, 4.975, cz_bay),
                (1.02, 0.036, 0.80),
                amber_glass,
                rot_t3=(0.0, 0.0, tilt_c),
                parent=ceil_grp,
            )

    # Ornate Stepped Brass Ceiling Rose Medallion where the Chandelier mounts at (-0.20, 5.05, 0.15)
    add_cyl("Ceiling_ChandelierRoseOuter", (-0.20, 5.08, 0.15), 0.48, 0.06, mahogany, vertices=16, axis="Y", parent=ceil_grp)
    add_cyl("Ceiling_ChandelierRoseInner", (-0.20, 5.03, 0.15), 0.32, 0.06, brass, vertices=16, axis="Y", parent=ceil_grp)

    # =========================================================================
    # 7. ART DECO BANKER'S LAMP (Table Far-Left Corner: X=-4.68, Y=0, Z=-1.36)
    # =========================================================================
    lx, lz = -4.68, -1.36
    # Stepped octagonal/round heavy brass base
    base_profile = [
        (0.0, 0.0),
        (0.25, 0.0),
        (0.25, 0.032),
        (0.22, 0.055),
        (0.19, 0.058),
        (0.17, 0.095),
        (0.10, 0.115),
        (0.062, 0.145),
        (0.0, 0.145),
    ]
    create_lathe("BankerLamp_Base", base_profile, (lx, 0.0, lz), brass, segments=24)

    # Turned brass stem + collar + top finial
    stem_profile = [
        (0.045, 0.14),
        (0.034, 0.25),
        (0.052, 0.42),
        (0.032, 0.56),
        (0.042, 0.78),
        (0.055, 0.83),
        (0.0, 0.83),
    ]
    create_lathe("BankerLamp_Stem", stem_profile, (lx, 0.0, lz), brass_aged, segments=20)

    # Curved arm bracket holding the emerald glass shade
    add_box("BankerLamp_Arm", (lx + 0.08, 0.82, lz), (0.20, 0.045, 0.06), brass, bevel=0.006)
    # Classic emerald green glass shade (tilted slightly toward table)
    hood = add_cyl("BankerLamp_Shade", (lx + 0.14, 0.81, lz), 0.175, 0.44, emerald_glass, vertices=20, axis="Z")
    hood.scale = (1.15, 1.0, 0.72)
    hood.rotation_euler = (math.pi / 2.0, 0.22, 0.0)
    # Brass end caps on emerald shade
    for sz_cap in (-0.23, 0.23):
        cap = add_cyl(f"BankerLamp_Cap_{sz_cap}", (lx + 0.14, 0.81, lz + sz_cap), 0.18, 0.03, brass, vertices=20, axis="Z")
        cap.scale = (1.15, 1.0, 0.72)
    # Tiny brass pull-chain
    add_cyl("BankerLamp_Chain", (lx + 0.08, 0.62, lz + 0.06), 0.008, 0.22, brass, vertices=8, axis="Y")
    add_cyl("BankerLamp_ChainBead", (lx + 0.08, 0.50, lz + 0.06), 0.022, 0.045, brass, vertices=10, axis="Y")

    # =========================================================================
    # 8. OVERHEAD ART DECO SWAYING CHANDELIER (Anchored to Vault at Y = 5.00!)
    # =========================================================================
    chand_root = bpy.data.objects.new("Chandelier_Root", None)
    chand_root.location = t3(-0.20, 5.00, 0.15)
    bpy.context.collection.objects.link(chand_root)

    # Suspension rod from ceiling medallion (local Y=0) down to shade at world Y ~ 2.95 (local Y = -2.05)
    add_cyl("Chandelier_Canopy", (0.0, -0.05, 0.0), 0.18, 0.10, brass_aged, vertices=20, axis="Y", parent=chand_root)
    add_cyl("Chandelier_Rod", (0.0, -0.96, 0.0), 0.028, 1.88, brass, vertices=12, axis="Y", parent=chand_root)
    add_cyl("Chandelier_NodeUpper", (0.0, -0.58, 0.0), 0.065, 0.09, brass_aged, vertices=16, axis="Y", parent=chand_root)
    add_cyl("Chandelier_NodeLower", (0.0, -1.36, 0.0), 0.075, 0.11, brass, vertices=16, axis="Y", parent=chand_root)

    # Stepped Art Deco brass crown & tiered glass shade (world Y ~ 2.95 -> local Y = -2.05)
    dy = -1.10
    shade_profile = [
        (0.0, -0.72 + dy),
        (0.14, -0.74 + dy),
        (0.24, -0.80 + dy),
        (0.42, -0.84 + dy),
        (0.64, -0.92 + dy),
        (0.74, -1.04 + dy),
        (0.68, -1.08 + dy),
        (0.56, -1.02 + dy),
        (0.32, -0.96 + dy),
        (0.0, -0.95 + dy),
    ]
    create_lathe("Chandelier_BrassCrown", shade_profile, (0.0, 0.0, 0.0), brass, segments=8, parent=chand_root)

    # Inner glowing amber Art Deco diffuser bowl
    glass_profile = [
        (0.0, -1.24 + dy),
        (0.12, -1.22 + dy),
        (0.26, -1.16 + dy),
        (0.42, -1.08 + dy),
        (0.56, -1.00 + dy),
        (0.0, -0.94 + dy),
    ]
    create_lathe("Chandelier_AmberGlobe", glass_profile, (0.0, 0.0, 0.0), amber_glass, segments=8, parent=chand_root)

    # Bottom brass finial drop
    add_cyl("Chandelier_Finial", (0.0, -1.29 + dy, 0.0), 0.045, 0.10, brass, vertices=12, axis="Y", parent=chand_root)

    out_path = get_output_path("public/models/props/train_cabin.glb")
    export_glb(out_path)


if __name__ == "__main__":
    build()

