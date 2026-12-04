"""Eldritch 1920s Train Conductor ("O Bilheteiro") — True 1:1 Anatomical & Period-Authentic Sculpt.

Designed in true 1:1 cabin scale (origin Y = 0.0 corresponds to the mahogany tabletop surface
when placed at (-0.42, 0.0, -2.38), scale = 1.0):
  - Authentic 7.5-head gaunt human proportions (no crab/gorilla bowed arms, no bodybuilder V-chest,
    no cut-off waist cylinder).
  - Full-length 1920s railway double-breasted greatcoat draping from shoulders (y = 1.08, half-width 0.38)
    continuously down behind the mahogany table (to y = -0.85), complete with upturned storm collar,
    wide notched lapels, buttoned epaulets, turned-back cuffs, pocket flaps, and brass watch chain.
  - Anatomical gaunt cadaverous skull-face: sculpted brow ridge, nasal bridge & nose, sharp zygomatic
    cheekbones, hollow sunken cheeks, recessed dark orbital sockets with tiny bone-white pinpoint eyes,
    and a recessed shadowed mouth hollow inside a defined jaw & chin (no giant black sphere over the face).
  - Proportional 1920s railway peaked cap with saddle crown, piping, glossy leather visor, chin-strap
    with side brass buttons, and tarnished rectangular conductor badge plate.
  - Natural arm anatomy:
      * Right arm & bony hand gripping a substantial brushed-steel & brass 1920s Ticket Punch with
        return spring and open notched jaws angled diagonally across his lower chest.
      * Left arm & sculpted 5-fingered gaunt arachnid hand resting firmly on the mahogany table edge
        (y = 0.005, z = 0.62..0.76), cleanly behind the enemy card rail.
  - Refined upper-right Solar Eclipse & interlocking antique brass clockwork gears framed cleanly
    above-right of the cap and well below the cabin ceiling lamp, with a crisp luminous eclipse corona ring.

Preserved hierarchy for scene3d.js:
  - 'Head_Root', 'CosmicHalo_Outer', 'CosmicHalo_Inner', 'RightHand_Root', 'LeftHand_Root',
    'CosmicSoulOrb', 'Eye_Pinpoint_L/R', and 'Ghost_ShadowShroud*' prefix.
"""

import math
import os
import sys
import bmesh
import bpy
import mathutils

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
    """Convert Three.js local (x, y, z) -> Blender (x, -z, y) for +Y Up export."""
    return (x, -z, y)


def rot_from_t3(rx: float, ry: float, rz: float) -> tuple[float, float, float]:
    """Convert Three.js Euler (pitch X, yaw Y, roll Z) -> Blender XYZ Euler."""
    return (rx, -rz, ry)


def make_cloth_material(
    name: str,
    color=(0.082, 0.088, 0.102, 1.0),
    roughness: float = 0.82,
    metallic: float = 0.04,
    specular: float = 0.22,
    alpha: float = 1.0,
):
    mat = make_pbr_material(name, color=color, metallic=metallic, roughness=roughness, alpha=alpha)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = specular
        elif "Specular" in bsdf.inputs:
            bsdf.inputs["Specular"].default_value = specular
    return mat


def add_box(name: str, center_t3, size_t3, mat, bevel: float = 0.0, rot_t3=(0.0, 0.0, 0.0), parent=None):
    sx, sy, sz = size_t3
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=t3(*center_t3))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if any(rot_t3):
        obj.rotation_euler = rot_from_t3(*rot_t3)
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


def add_sphere(name: str, center_t3, scale_t3, mat, segments: int = 20, rings: int = 14, rot_t3=(0.0, 0.0, 0.0), parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments,
        ring_count=rings,
        radius=1.0,
        location=t3(*center_t3),
    )
    obj = bpy.context.active_object
    obj.name = name
    sx, sy, sz = scale_t3
    obj.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if any(rot_t3):
        obj.rotation_euler = rot_from_t3(*rot_t3)
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def add_torus(
    name: str,
    center_t3,
    major_r: float,
    minor_r: float,
    mat,
    axis: str = "Z",
    scale_xy=(1.0, 1.0),
    rot_t3=(0.0, 0.0, 0.0),
    parent=None,
):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=48,
        minor_segments=12,
        major_radius=major_r,
        minor_radius=minor_r,
        location=t3(*center_t3),
    )
    obj = bpy.context.active_object
    obj.name = name
    if scale_xy != (1.0, 1.0):
        obj.scale = (scale_xy[0], scale_xy[1], 1.0)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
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


def create_tube_curve(name: str, points_t3, radius: float, mat, taper_end: float = 1.0, smooth: bool = False, parent=None):
    curve_data = bpy.data.curves.new(name=name + "_Curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = 4
    curve_data.resolution_u = 14

    spline_type = "NURBS" if (smooth and len(points_t3) >= 3) else "POLY"
    spline = curve_data.splines.new(spline_type)
    spline.points.add(len(points_t3) - 1)
    n_pts = max(1, len(points_t3) - 1)
    for i, pt in enumerate(points_t3):
        if len(pt) == 4:
            bx, by, bz = t3(pt[0], pt[1], pt[2])
            rad_scale = pt[3]
        else:
            bx, by, bz = t3(*pt)
            rad_scale = 1.0 + (taper_end - 1.0) * (i / n_pts)
        spline.points[i].co = (bx, by, bz, 1.0)
        spline.points[i].radius = rad_scale

    if spline_type == "NURBS":
        spline.use_endpoint_u = True
        spline.order_u = min(3, len(points_t3))

    curve_obj = bpy.data.objects.new(name + "_CurveObj", curve_data)
    bpy.context.collection.objects.link(curve_obj)
    bpy.context.view_layer.objects.active = curve_obj
    curve_obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    mesh_obj = bpy.context.active_object
    mesh_obj.name = name
    set_smooth(mesh_obj)
    assign_material(mesh_obj, mat)
    bpy.ops.object.select_all(action="DESELECT")
    if parent is not None:
        mesh_obj.parent = parent
    return mesh_obj


# =============================================================================
# 1. Full-Length 1920s Greatcoat Torso & Tailored Anatomical Sleeves
# =============================================================================
# Continuous from y = -0.82 (deep below table surface) up to y = 1.18 (neck base)
# Natural gaunt human proportions: waist half-width 0.25, chest 0.31, shoulders 0.38
TORSO_SECTIONS = [
    (-0.82, 0.34, 0.22),
    (-0.45, 0.31, 0.20),
    (-0.10, 0.28, 0.19),
    (0.20, 0.26, 0.18),   # waist just above table
    (0.52, 0.29, 0.20),   # lower ribcage
    (0.82, 0.32, 0.21),   # upper chest
    (0.98, 0.33, 0.20),   # smooth deltoid transition (no sharp corner shelf!)
    (1.10, 0.24, 0.16),   # trapezius slope
    (1.19, 0.13, 0.12),   # collar/neck base
]


def torso_lean_z(y: float) -> float:
    """Natural forward hunch leaning over the booth table (+Z toward player)."""
    if y <= 0.0:
        return 0.02 * (y / 0.82)
    t = min(1.0, y / 1.19)
    return 0.28 * (t ** 1.35)


def torso_asym_x(y: float) -> float:
    """Subtle asymmetrical poise (right shoulder -X slightly raised/shifted)."""
    if y < 0.2:
        return 0.0
    t = min(1.0, (y - 0.2) / 0.95)
    return -0.018 * math.sin(t * math.pi * 0.85)


def sample_torso_dims(y: float) -> tuple[float, float]:
    if y <= TORSO_SECTIONS[0][0]:
        return TORSO_SECTIONS[0][1], TORSO_SECTIONS[0][2]
    if y >= TORSO_SECTIONS[-1][0]:
        return TORSO_SECTIONS[-1][1], TORSO_SECTIONS[-1][2]
    for i in range(len(TORSO_SECTIONS) - 1):
        y0, wx0, dz0 = TORSO_SECTIONS[i]
        y1, wx1, dz1 = TORSO_SECTIONS[i + 1]
        if y0 <= y <= y1:
            t = (y - y0) / (y1 - y0)
            s = t * t * (3.0 - 2.0 * t)
            return wx0 + s * (wx1 - wx0), dz0 + s * (dz1 - dz0)
    return 0.30, 0.20


def torso_front_z(x: float, y: float) -> float:
    wx, dz = sample_torso_dims(y)
    u = min(0.98, abs(x - torso_asym_x(y)) / max(1e-4, wx))
    n = 2.4
    return torso_lean_z(y) + dz * ((1.0 - (u ** n)) ** (1.0 / n))


def create_tailored_greatcoat(name: str, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    segs = 56
    v_steps = 42
    y_min = TORSO_SECTIONS[0][0]
    y_max = TORSO_SECTIONS[-1][0]
    n = 2.4

    rings = []
    for iv in range(v_steps + 1):
        y = y_min + (iv / v_steps) * (y_max - y_min)
        wx, dz = sample_torso_dims(y)
        lean_z = torso_lean_z(y)
        off_x = torso_asym_x(y)
        skirt_f = max(0.0, min(1.0, (0.25 - y) / 1.05))
        ring = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            ca, sa = math.cos(ang), math.sin(ang)
            # Heavy woolen vertical pleats on coat skirt + subtle chest drape folds
            pleat = (0.032 + 0.035 * skirt_f) * math.sin(6.0 * ang + y * 2.2) + 0.016 * math.cos(10.0 * ang - y * 3.0)
            if sa > 0.45 and y > 0.25:
                pleat *= 0.45  # keep double-breasted front panel crisp for buttons & lapels
            fold = 1.0 + pleat
            x = off_x + wx * fold * (abs(ca) ** (2.0 / n)) * (1.0 if ca >= 0 else -1.0)
            back_curve = 0.055 * math.sin(max(0.0, (y - 0.10) / 1.08) * math.pi) if (sa < 0 and y > 0.10) else 0.0
            z = lean_z + (dz * fold + back_curve) * (abs(sa) ** (2.0 / n)) * (1.0 if sa >= 0 else -1.0)
            y_asym = y + (0.026 * max(0.0, -ca) if y > 0.78 else 0.0) - (0.014 * max(0.0, ca) if y > 0.78 else 0.0)
            ring.append(bm.verts.new(t3(x, y_asym, z)))
        rings.append(ring)

    for iv in range(v_steps):
        a, b = rings[iv], rings[iv + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((a[i], a[ni], b[ni], b[i]))

    top_c = bm.verts.new(t3(torso_asym_x(y_max), y_max, torso_lean_z(y_max)))
    bot_c = bm.verts.new(t3(0.0, y_min, torso_lean_z(y_min)))
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((rings[-1][i], rings[-1][ni], top_c))
        bm.faces.new((rings[0][ni], rings[0][i], bot_c))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, max_angle_deg=48.0)
    assign_material(obj, mat)
    return obj


def create_tailored_sleeve(name: str, ctrl_pts_xyzr, coat_mat, cuff_mat, void_mat, brass_mat):
    """Anatomically proportioned heavy wool greatcoat sleeve with elbow creases & turned-back cuff."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    pts = [mathutils.Vector(t3(p[0], p[1], p[2])) for p in ctrl_pts_xyzr]
    rads = [p[3] for p in ctrl_pts_xyzr]

    dense_pts, dense_rads = [], []
    sub = 10
    n_seg = len(pts) - 1
    for i in range(n_seg):
        p0 = pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(n_seg, i + 2)]
        r1, r2 = rads[i], rads[i + 1]
        steps = sub if i < n_seg - 1 else sub + 1
        for s in range(steps):
            t = s / sub
            t2 = t * t
            t3_p = t2 * t
            pos = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3_p
            )
            dense_pts.append(pos)
            dense_rads.append(r1 + (r2 - r1) * (t * t * (3.0 - 2.0 * t)))

    bm = bmesh.new()
    ring_segs = 32
    rings = []
    up_ref = mathutils.Vector((0.0, 0.0, 1.0))
    total_rings = len(dense_pts)

    for idx, pos in enumerate(dense_pts):
        u_along = idx / max(1, total_rings - 1)
        if idx == 0:
            tangent = (dense_pts[1] - dense_pts[0]).normalized()
        elif idx == total_rings - 1:
            tangent = (dense_pts[-1] - dense_pts[-2]).normalized()
        else:
            tangent = (dense_pts[idx + 1] - dense_pts[idx - 1]).normalized()

        side = tangent.cross(up_ref)
        side = mathutils.Vector((1.0, 0.0, 0.0)) if side.length < 1e-4 else side.normalized()
        binorm = side.cross(tangent).normalized()

        # Realistic wool compression folds concentrated at elbow bend (u ~ 0.48)
        elbow_env = math.exp(-(((u_along - 0.48) / 0.22) ** 2))
        bunch = 1.0 + 0.055 * math.sin(u_along * 32.0) * elbow_env
        r = dense_rads[idx] * bunch
        ring = []
        for k in range(ring_segs):
            ang = (2.0 * math.pi * k) / ring_segs
            crease = 1.0 + min(1.0, u_along / 0.20) * (
                0.045 * math.sin(4.0 * ang + u_along * 8.0)
                + 0.025 * math.cos(7.0 * ang - u_along * 5.0)
            )
            v_pos = pos + (side * math.cos(ang) + binorm * math.sin(ang)) * (r * crease)
            ring.append(bm.verts.new(v_pos))
        rings.append((ring, pos, tangent, side, binorm, r))

    for idx in range(len(rings) - 1):
        a, b = rings[idx][0], rings[idx + 1][0]
        for k in range(ring_segs):
            nk = (k + 1) % ring_segs
            bm.faces.new((a[k], a[nk], b[nk], b[k]))

    root_c = bm.verts.new(rings[0][1])
    for k in range(ring_segs):
        nk = (k + 1) % ring_segs
        bm.faces.new((rings[0][0][nk], rings[0][0][k], root_c))

    end_ring, end_pos, end_tan, end_side, end_bin, end_r = rings[-1]
    lip_ring = []
    for k in range(ring_segs):
        ang = (2.0 * math.pi * k) / ring_segs
        v_pos = end_pos - end_tan * 0.035 + (end_side * math.cos(ang) + end_bin * math.sin(ang)) * (end_r * 0.62)
        lip_ring.append(bm.verts.new(v_pos))
    for k in range(ring_segs):
        nk = (k + 1) % ring_segs
        bm.faces.new((end_ring[k], end_ring[nk], lip_ring[nk], lip_ring[k]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, max_angle_deg=48.0)
    assign_material(obj, coat_mat)

    # Turned-back heavy cuff band near wrist for authentic 1920s railway uniform look
    cuff_mesh = bpy.data.meshes.new(name + "_TurnedCuff")
    cuff_obj = bpy.data.objects.new(name + "_TurnedCuff", cuff_mesh)
    bpy.context.collection.objects.link(cuff_obj)
    bm_c = bmesh.new()
    c_start = max(0, len(rings) - 8)
    c_rings_out, c_rings_in = [], []
    for r_i in range(c_start, len(rings)):
        _, r_pos, _, r_side, r_bin, r_rad = rings[r_i]
        ro, ri = [], []
        for k in range(ring_segs):
            ang = (2.0 * math.pi * k) / ring_segs
            dir_v = r_side * math.cos(ang) + r_bin * math.sin(ang)
            ro.append(bm_c.verts.new(r_pos + dir_v * (r_rad * 1.13)))
            ri.append(bm_c.verts.new(r_pos + dir_v * (r_rad * 0.98)))
        c_rings_out.append(ro)
        c_rings_in.append(ri)
    for idx in range(len(c_rings_out) - 1):
        for k in range(ring_segs):
            nk = (k + 1) % ring_segs
            bm_c.faces.new((c_rings_out[idx][k], c_rings_out[idx][nk], c_rings_out[idx + 1][nk], c_rings_out[idx + 1][k]))
    for k in range(ring_segs):
        nk = (k + 1) % ring_segs
        bm_c.faces.new((c_rings_in[0][k], c_rings_out[0][k], c_rings_out[0][nk], c_rings_in[0][nk]))
        bm_c.faces.new((c_rings_out[-1][k], c_rings_in[-1][k], c_rings_in[-1][nk], c_rings_out[-1][nk]))
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    bm_c.to_mesh(cuff_mesh)
    bm_c.free()
    set_smooth(cuff_obj, max_angle_deg=42.0)
    assign_material(cuff_obj, cuff_mat)

    # Cuff button on outer edge
    _, btn_pos, _, btn_side, btn_bin, btn_rad = rings[max(0, len(rings) - 4)]
    out_dir = -btn_side if "R" in name else btn_side
    b_world = btn_pos + (out_dir * 0.7 + btn_bin * 0.7).normalized() * (btn_rad * 1.15)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.011, location=b_world)
    b_obj = bpy.context.active_object
    b_obj.name = name + "_CuffBtn"
    set_smooth(b_obj)
    assign_material(b_obj, brass_mat)

    # Dark inner cuff void cap
    void_mesh = bpy.data.meshes.new(name + "_VoidCap")
    void_obj = bpy.data.objects.new(name + "_VoidCap", void_mesh)
    bpy.context.collection.objects.link(void_obj)
    bm_v = bmesh.new()
    vc = bm_v.verts.new(end_pos - end_tan * 0.045)
    vr = [
        bm_v.verts.new(end_pos - end_tan * 0.032 + (end_side * math.cos((2.0 * math.pi * k) / ring_segs) + end_bin * math.sin((2.0 * math.pi * k) / ring_segs)) * (end_r * 0.64))
        for k in range(ring_segs)
    ]
    for k in range(ring_segs):
        bm_v.faces.new((vr[k], vr[(k + 1) % ring_segs], vc))
    bmesh.ops.recalc_face_normals(bm_v, faces=bm_v.faces)
    bm_v.to_mesh(void_mesh)
    bm_v.free()
    assign_material(void_obj, void_mat)
    return obj


def create_lower_shadow_shroud(shroud_mat):
    """Subtle dark shadow hem strictly at the bottom of the greatcoat (y = -0.72..-1.15, deep below tabletop!)."""
    mesh = bpy.data.meshes.new("Ghost_ShadowShroud")
    obj = bpy.data.objects.new("Ghost_ShadowShroud", mesh)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, shroud_mat)

    bm = bmesh.new()
    color_layer = bm.loops.layers.color.new("Col")
    segs = 44
    v_steps = 12
    rings, alphas = [], []
    for iv in range(v_steps + 1):
        v = iv / v_steps
        y = -0.72 - v * 0.42
        wx = 0.35 * (1.0 + v * 0.25)
        dz = 0.22 * (1.0 + v * 0.20)
        ring, ra = [], []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            rx = math.cos(ang) * wx
            rz = math.sin(ang) * dz
            ring.append(bm.verts.new(t3(rx, y, rz)))
            ra.append(max(0.0, (1.0 - v) ** 1.6) * 0.85)
        rings.append(ring)
        alphas.append(ra)

    for iv in range(v_steps):
        ra_r, rb_r = rings[iv], rings[iv + 1]
        aa, ab = alphas[iv], alphas[iv + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            f = bm.faces.new((ra_r[i], ra_r[ni], rb_r[ni], rb_r[i]))
            for lp, av in zip(f.loops, (aa[i], aa[ni], ab[ni], ab[i])):
                lp[color_layer] = (0.015, 0.015, 0.02, av)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    return obj


def create_conformal_patch(name: str, quad_xy_grid, z_offset_front: float, thickness: float, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    rows = len(quad_xy_grid)
    cols = len(quad_xy_grid[0])

    front_v, back_v = [], []
    for r in range(rows):
        f_row, b_row = [], []
        for c in range(cols):
            x, y = quad_xy_grid[r][c]
            zf = torso_front_z(x, y) + z_offset_front
            zb = zf - thickness
            f_row.append(bm.verts.new(t3(x, y, zf)))
            b_row.append(bm.verts.new(t3(x, y, zb)))
        front_v.append(f_row)
        back_v.append(b_row)

    for r in range(rows - 1):
        for c in range(cols - 1):
            bm.faces.new((front_v[r][c], front_v[r][c + 1], front_v[r + 1][c + 1], front_v[r + 1][c]))
            bm.faces.new((back_v[r][c + 1], back_v[r][c], back_v[r + 1][c], back_v[r + 1][c + 1]))
    for c in range(cols - 1):
        bm.faces.new((back_v[0][c], front_v[0][c], front_v[0][c + 1], back_v[0][c + 1]))
        bm.faces.new((front_v[-1][c], back_v[-1][c], back_v[-1][c + 1], front_v[-1][c + 1]))
    for r in range(rows - 1):
        bm.faces.new((front_v[r][0], back_v[r][0], back_v[r + 1][0], front_v[r + 1][0]))
        bm.faces.new((back_v[r][-1], front_v[r][-1], front_v[r + 1][-1], back_v[r + 1][-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, max_angle_deg=38.0)
    assign_material(obj, mat)
    return obj


# =============================================================================
# 2. Anatomical Gaunt Cadaverous Skull-Face & Proportional 1920s Peaked Cap
# =============================================================================
def create_anatomical_gaunt_head(name: str, skin_mat, void_mat, parent=None):
    """Sculpted gaunt cadaverous head with real cheekbones, brow ridge, nose bridge, jaw & recessed dark cavities."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent

    bm = bmesh.new()
    segs = 64
    v_steps = 44

    # Realistic human/gaunt skull vertical profile: height ~0.33m, half-width ~0.125m
    profile = [
        (-0.180, 0.000, 0.025),  # chin tip underside
        (-0.168, 0.042, 0.045),  # bony chin
        (-0.125, 0.078, 0.032),  # lower jaw / mandible
        (-0.065, 0.102, 0.020),  # mid-jaw / hollow cheek zone
        (-0.010, 0.122, 0.012),  # zygomatic arch (cheekbone level)
        (0.035, 0.124, 0.008),   # orbital / eye socket level
        (0.068, 0.126, 0.010),   # brow ridge / temple
        (0.115, 0.124, -0.005),  # forehead / cranium
        (0.155, 0.092, -0.012),  # upper skull dome
        (0.172, 0.000, -0.015),  # skull apex
    ]

    def sample_skull(vn: float):
        y_t = profile[0][0] + vn * (profile[-1][0] - profile[0][0])
        for i in range(len(profile) - 1):
            y0, r0, z0 = profile[i]
            y1, r1, z1 = profile[i + 1]
            if y0 <= y_t <= y1:
                t = (y_t - y0) / max(1e-5, y1 - y0)
                s = t * t * (3.0 - 2.0 * t)
                return y_t, r0 + s * (r1 - r0), z0 + s * (z1 - z0)
        return y_t, 0.10, 0.0

    rings = []
    for iv in range(v_steps + 1):
        vn = iv / v_steps
        y, rad, z_off = sample_skull(vn)
        if rad <= 1e-4:
            rings.append([bm.verts.new(t3(0.0, y, z_off))])
            continue

        ring = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            sx = math.sin(ang)  # -1..+1 left-right
            cz = math.cos(ang)  # +1 front, -1 back of skull
            rx = sx * rad * 0.92
            rz = cz * rad * 1.12 + z_off

            if cz > 0.0:
                front = cz ** 0.85
                abs_x = abs(sx)

                # 1. Prominent brow ridge (+Z projection)
                brow = 0.022 * math.exp(-(((y - 0.056) / 0.018) ** 2)) * math.exp(-((abs_x / 0.68) ** 2))

                # 2. Nasal bridge & gaunt skeletal nose (+Z projection along centerline x ~ 0)
                nose_y = math.exp(-(((y - 0.005) / 0.036) ** 2))
                nose_tip = 0.012 * math.exp(-(((y - (-0.018)) / 0.016) ** 2))
                nose_x = math.exp(-((abs_x / 0.16) ** 2))
                nose = (0.026 * nose_y + nose_tip) * nose_x

                # 3. Sharp zygomatic cheekbones (+X/+Z)
                zyg = 0.020 * math.exp(-(((y - (-0.004)) / 0.024) ** 2)) * math.exp(-(((abs_x - 0.56) / 0.18) ** 2))

                # 4. Subtle recessed orbital eye sockets (-Z carve aligned with eyes)
                eye_sock = -0.028 * math.exp(-(((y - 0.012) / 0.024) ** 2)) * math.exp(-(((abs_x - 0.38) / 0.18) ** 2))

                # 5. Sunken hollow cadaverous cheeks (-Z & -X carve below cheekbones, NO screaming mouth hole!)
                cheek_hollow = -0.024 * math.exp(-(((y - (-0.068)) / 0.046) ** 2)) * math.exp(-(((abs_x - 0.48) / 0.22) ** 2))

                # 6. Smooth shadowed lower face & jawline ridge (+Z)
                chin = 0.014 * math.exp(-(((y - (-0.158)) / 0.022) ** 2)) * math.exp(-((abs_x / 0.36) ** 2))

                rz += (brow + nose * 0.55 + zyg + eye_sock + cheek_hollow + chin) * front
                rx += sx * (0.008 * zyg - 0.010 * abs(cheek_hollow)) * front

            ring.append(bm.verts.new(t3(rx, y, rz)))
        rings.append(ring)

    for idx in range(len(rings) - 1):
        a, b = rings[idx], rings[idx + 1]
        if len(a) == 1 and len(b) == segs:
            for i in range(segs):
                bm.faces.new((a[0], b[(i + 1) % segs], b[i]))
        elif len(a) == segs and len(b) == 1:
            for i in range(segs):
                bm.faces.new((a[i], a[(i + 1) % segs], b[0]))
        elif len(a) == segs and len(b) == segs:
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((a[i], a[ni], b[ni], b[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, max_angle_deg=40.0)
    assign_material(obj, skin_mat)

    # Clean dark shadow face without screaming mouth hole
    for side, sx in [("L", -1), ("R", 1)]:
        add_sphere(f"Head_EyeSocketVoid_{side}", (sx * 0.046, 0.010, 0.106), (0.022, 0.015, 0.016), void_mat, segments=14, rings=10, parent=parent)

    return obj


def create_conductor_peaked_cap(cap_grp, coat_mat, band_mat, visor_mat, brass_mat):
    """Authentic 1920s Station-Master / Train Conductor Peaked Cap proportioned to skull."""
    mesh = bpy.data.meshes.new("Cap_SlouchedCrown")
    obj = bpy.data.objects.new("Cap_SlouchedCrown", mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = cap_grp

    bm = bmesh.new()
    segs = 48
    profile = [
        (0.136, 0.062),
        (0.142, 0.072),
        (0.144, 0.112),
        (0.172, 0.152),
        (0.184, 0.176),
        (0.145, 0.186),
        (0.065, 0.182),
        (0.000, 0.178),
    ]

    rings = []
    for r, h in profile:
        if r <= 1e-5:
            rings.append([bm.verts.new(t3(0.0, h, 0.015))])
            continue
        ring = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            sx, cz = math.sin(ang), math.cos(ang)
            # Classic 1920s saddle peak: higher at front (+cz), slightly slouched asymmetrically
            saddle_y = 0.0
            if h > 0.115:
                tf = (h - 0.115) / 0.072
                saddle_y = tf * (0.022 * max(0.0, cz) - 0.012 * sx + 0.006 * math.cos(2.0 * ang))
            rx = sx * r * 0.94
            rz = cz * r * 1.08 + (0.016 * max(0.0, (h - 0.11) / 0.07) if cz > 0 else 0.0)
            ring.append(bm.verts.new(t3(rx, h + saddle_y, rz)))
        rings.append(ring)

    for idx in range(len(rings) - 1):
        a, b = rings[idx], rings[idx + 1]
        if len(a) == segs and len(b) == 1:
            for i in range(segs):
                bm.faces.new((a[i], a[(i + 1) % segs], b[0]))
        else:
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((a[i], a[ni], b[ni], b[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, max_angle_deg=44.0)
    assign_material(obj, coat_mat)

    # Stiff dark band + brass chin-strap side buttons + leather chin strap
    add_cyl("Cap_Band", (0.0, 0.092, 0.004), 0.146, 0.044, band_mat, vertices=40, axis="Y", parent=cap_grp)
    for side, sx in [("L", -1), ("R", 1)]:
        add_cyl(f"Cap_SideBtn_{side}", (sx * 0.138, 0.082, 0.018), 0.009, 0.008, brass_mat, vertices=12, axis="X", parent=cap_grp)

    strap_pts = []
    for i in range(17):
        u = (i / 16.0) * 2.0 - 1.0
        ang = u * math.radians(72.0)
        strap_pts.append((math.sin(ang) * 0.149 * 0.95, 0.078 - 0.005 * math.cos(u * math.pi * 0.5), math.cos(ang) * 0.149 * 1.08 + 0.004))
    create_tube_curve("Cap_ChinStrap", strap_pts, radius=0.0048, mat=visor_mat, smooth=True, parent=cap_grp)

    # Curved tarnished brass Conductor Badge Plate flush on front band
    p_mesh = bpy.data.meshes.new("Cap_TarnishedPlate")
    p_obj = bpy.data.objects.new("Cap_TarnishedPlate", p_mesh)
    bpy.context.collection.objects.link(p_obj)
    p_obj.parent = cap_grp
    bm_p = bmesh.new()
    pu_steps = 10
    pv_vals = [0.082, 0.096, 0.110]
    f_grid, b_grid = [], []
    for pv in pv_vals:
        fr, br = [], []
        for iu in range(pu_steps + 1):
            u = (iu / pu_steps) * 2.0 - 1.0
            ang = u * math.radians(20.0)
            fr.append(bm_p.verts.new(t3(math.sin(ang) * 0.153 * 0.95, pv, math.cos(ang) * 0.153 * 1.08 + 0.004)))
            br.append(bm_p.verts.new(t3(math.sin(ang) * 0.145 * 0.95, pv, math.cos(ang) * 0.145 * 1.08 + 0.004)))
        f_grid.append(fr)
        b_grid.append(br)
    for r in range(2):
        for c in range(pu_steps):
            bm_p.faces.new((f_grid[r][c], f_grid[r][c + 1], f_grid[r + 1][c + 1], f_grid[r + 1][c]))
            bm_p.faces.new((b_grid[r][c + 1], b_grid[r][c], b_grid[r + 1][c], b_grid[r + 1][c + 1]))
    for c in range(pu_steps):
        bm_p.faces.new((b_grid[0][c], f_grid[0][c], f_grid[0][c + 1], b_grid[0][c + 1]))
        bm_p.faces.new((f_grid[-1][c], b_grid[-1][c], b_grid[-1][c + 1], f_grid[-1][c + 1]))
    for r in range(2):
        bm_p.faces.new((f_grid[r][0], b_grid[r][0], b_grid[r + 1][0], f_grid[r + 1][0]))
        bm_p.faces.new((b_grid[r][-1], f_grid[r][-1], f_grid[r + 1][-1], b_grid[r + 1][-1]))
    bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
    bm_p.to_mesh(p_mesh)
    bm_p.free()
    add_bevel(p_obj, width=0.0015, segments=1)
    assign_material(p_obj, brass_mat)

    # Curved glossy-worn dark leather Visor angled down over the brow
    v_mesh = bpy.data.meshes.new("Cap_Visor")
    v_obj = bpy.data.objects.new("Cap_Visor", v_mesh)
    bpy.context.collection.objects.link(v_obj)
    v_obj.parent = cap_grp
    bm_v = bmesh.new()
    u_steps, v_steps = 26, 6
    top_g, bot_g = [], []
    for iv in range(v_steps + 1):
        v = iv / v_steps
        rt, rb = [], []
        for iu in range(u_steps + 1):
            u = (iu / u_steps) * 2.0 - 1.0
            ang = u * math.radians(66.0)
            crescent = math.cos(u * math.pi * 0.5) ** 0.80
            proj = v * 0.082 * crescent
            r = 0.142 + proj
            x = math.sin(ang) * r * 0.95
            z = math.cos(ang) * r * 1.08 + 0.004
            y = 0.072 - proj * 0.34 + 0.004 * math.cos(u * math.pi * 0.5)
            rt.append(bm_v.verts.new(t3(x, y + 0.0035, z)))
            rb.append(bm_v.verts.new(t3(x, y - 0.0035, z)))
        top_g.append(rt)
        bot_g.append(rb)
    for iv in range(v_steps):
        for iu in range(u_steps):
            bm_v.faces.new((top_g[iv][iu], top_g[iv][iu + 1], top_g[iv + 1][iu + 1], top_g[iv + 1][iu]))
            bm_v.faces.new((bot_g[iv][iu + 1], bot_g[iv][iu], bot_g[iv + 1][iu], bot_g[iv + 1][iu + 1]))
    for iu in range(u_steps):
        bm_v.faces.new((top_g[-1][iu + 1], top_g[-1][iu], bot_g[-1][iu], bot_g[-1][iu + 1]))
    bmesh.ops.recalc_face_normals(bm_v, faces=bm_v.faces)
    bm_v.to_mesh(v_mesh)
    bm_v.free()
    set_smooth(v_obj)
    assign_material(v_obj, visor_mat)


# =============================================================================
# 3. Eclipse Corona & Proportioned Antique Clockwork Gears
# =============================================================================
def create_feathered_accretion_disk(name: str, inner_r: float, outer_r: float, z_pos: float, mat, parent=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent

    bm = bmesh.new()
    cl = bm.loops.layers.color.new("Col")
    segs = 64
    r_steps = 8
    rings, alphas = [], []
    for ir in range(r_steps + 1):
        u = ir / r_steps
        ring, ra = [], []
        for k in range(segs):
            ang = (2.0 * math.pi * k) / segs
            swirl = 1.0 + 0.05 * math.sin(3.0 * ang - u * 4.0)
            rad = (inner_r + u * (outer_r - inner_r)) * swirl
            ring.append(bm.verts.new(t3(math.cos(ang) * rad, math.sin(ang) * rad, z_pos)))
            rim_glow = math.sin(min(1.0, u / 0.14) * (math.pi * 0.5)) if u < 0.14 else (1.0 - (u - 0.14) / 0.86) ** 2.0
            ra.append(max(0.0, min(1.0, rim_glow * 0.65)))
        rings.append(ring)
        alphas.append(ra)

    for ir in range(r_steps):
        for k in range(segs):
            nk = (k + 1) % segs
            f = bm.faces.new((rings[ir][k], rings[ir][nk], rings[ir + 1][nk], rings[ir + 1][k]))
            for lp, av in zip(f.loops, (alphas[ir][k], alphas[ir][nk], alphas[ir + 1][nk], alphas[ir + 1][k])):
                lp[cl] = (0.12, 0.10, 0.09, av * 0.55)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)
    return obj


def create_spoked_clock_gear(
    name: str,
    center_t3,
    outer_r: float,
    inner_r: float,
    hub_r: float,
    thickness: float,
    teeth: int,
    missing_ranges_deg,
    mat,
    spokes: int = 6,
    rot_z: float = 0.0,
    parent=None,
):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = t3(*center_t3)
    if abs(rot_z) > 1e-5:
        obj.rotation_euler = (0.0, -rot_z, 0.0)

    bm = bmesh.new()
    steps = teeth * 4
    tooth_h = outer_r * 0.11
    hz = thickness * 0.5

    def is_missing(deg: float) -> bool:
        if not missing_ranges_deg:
            return False
        d = deg % 360.0
        return any(a0 <= d <= a1 for a0, a1 in missing_ranges_deg)

    if not missing_ranges_deg:
        f_out, f_in, b_out, b_in = [], [], [], []
        for idx in range(steps):
            ang = (2.0 * math.pi * idx) / steps
            r_o = outer_r + (tooth_h if (idx % 4) in (1, 2) else 0.0)
            ca, sa = math.cos(ang), math.sin(ang)
            f_out.append(bm.verts.new(t3(ca * r_o, sa * r_o, hz)))
            f_in.append(bm.verts.new(t3(ca * inner_r, sa * inner_r, hz)))
            b_out.append(bm.verts.new(t3(ca * r_o, sa * r_o, -hz)))
            b_in.append(bm.verts.new(t3(ca * inner_r, sa * inner_r, -hz)))
        for k in range(steps):
            nk = (k + 1) % steps
            bm.faces.new((f_in[k], f_out[k], f_out[nk], f_in[nk]))
            bm.faces.new((b_out[k], b_in[k], b_in[nk], b_out[nk]))
            bm.faces.new((f_out[k], b_out[k], b_out[nk], f_out[nk]))
            bm.faces.new((b_in[k], f_in[k], f_in[nk], b_in[nk]))
    else:
        seg_indices, curr_seg = [], []
        for i in range(steps + 1):
            deg = (360.0 * i) / steps
            if i < steps and not is_missing(deg):
                curr_seg.append(i)
            else:
                if len(curr_seg) >= 2:
                    seg_indices.append(curr_seg)
                curr_seg = []
        for seg in seg_indices:
            f_out, f_in, b_out, b_in = [], [], [], []
            for idx in seg:
                ang = (2.0 * math.pi * idx) / steps
                r_o = outer_r + (tooth_h if (idx % 4) in (1, 2) else 0.0)
                ca, sa = math.cos(ang), math.sin(ang)
                f_out.append(bm.verts.new(t3(ca * r_o, sa * r_o, hz)))
                f_in.append(bm.verts.new(t3(ca * inner_r, sa * inner_r, hz)))
                b_out.append(bm.verts.new(t3(ca * r_o, sa * r_o, -hz)))
                b_in.append(bm.verts.new(t3(ca * inner_r, sa * inner_r, -hz)))
            for k in range(len(seg) - 1):
                bm.faces.new((f_in[k], f_out[k], f_out[k + 1], f_in[k + 1]))
                bm.faces.new((b_out[k], b_in[k], b_in[k + 1], b_out[k + 1]))
                bm.faces.new((f_out[k], b_out[k], b_out[k + 1], f_out[k + 1]))
                bm.faces.new((b_in[k], f_in[k], f_in[k + 1], b_in[k + 1]))
            bm.faces.new((f_in[0], b_in[0], b_out[0], f_out[0]))
            bm.faces.new((f_out[-1], b_out[-1], b_in[-1], f_in[-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, max_angle_deg=35.0)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent

    add_torus(f"{name}_Hub", center_t3, hub_r, thickness * 0.55, mat, axis="Z", parent=parent)
    for sp_i in range(spokes):
        if is_missing((360.0 * sp_i) / spokes):
            continue
        ang_sp = math.radians((360.0 * sp_i) / spokes) + rot_z
        mid_r = (hub_r + inner_r) * 0.5
        spoke_len = inner_r - hub_r + 0.010
        sx_c = center_t3[0] + math.cos(ang_sp) * mid_r
        sy_c = center_t3[1] + math.sin(ang_sp) * mid_r
        add_box(
            f"{name}_Spoke_{sp_i}",
            (sx_c, sy_c, center_t3[2]),
            (spoke_len, 0.009, thickness * 0.80),
            mat,
            bevel=0.0015,
            rot_t3=(0.0, 0.0, ang_sp),
            parent=parent,
        )
    return obj


# =============================================================================
# 4. Anatomical Articulated Bony Fingers & Palms
# =============================================================================
def build_articulated_finger(
    prefix: str,
    root_pos_t3,
    lengths,
    pitches,
    yaw: float,
    skin_mat,
    claw_mat,
    parent,
    width_base: float = 0.022,
):
    curr = mathutils.Vector(root_pos_t3)
    cum_pitch = 0.0
    cy, sy = math.cos(yaw), math.sin(yaw)

    for seg_i, (seg_len, d_pitch) in enumerate(zip(lengths, pitches)):
        cum_pitch += d_pitch
        kn_r = width_base * (0.66 - seg_i * 0.11)
        add_sphere(
            f"{prefix}_Knuckle{seg_i}",
            (curr.x, curr.y, curr.z),
            (kn_r, kn_r * 0.90, kn_r * 1.06),
            skin_mat,
            segments=12,
            rings=8,
            parent=parent,
        )
        cp, sp = math.cos(cum_pitch), math.sin(cum_pitch)
        dir_local = mathutils.Vector((sy * cp, -sp, cy * cp)).normalized()
        nxt = curr + dir_local * seg_len

        r_start = width_base * (0.54 - seg_i * 0.09)
        r_end = width_base * (0.42 - seg_i * 0.07)
        mid = (curr + nxt) * 0.5
        create_tube_curve(
            f"{prefix}_Bone{seg_i + 1}",
            [
                (curr.x, curr.y, curr.z, 1.0),
                (mid.x, mid.y, mid.z, 0.86),
                (nxt.x, nxt.y, nxt.z, r_end / max(1e-4, r_start)),
            ],
            radius=r_start,
            mat=skin_mat,
            smooth=True,
            parent=parent,
        )
        curr = nxt

    claw_pitch = cum_pitch + 0.32
    cp, sp = math.cos(claw_pitch), math.sin(claw_pitch)
    claw_dir = mathutils.Vector((sy * cp, -sp, cy * cp)).normalized()
    p_mid = curr + claw_dir * 0.018
    claw_dir_tip = mathutils.Vector((sy * math.cos(claw_pitch + 0.22), -math.sin(claw_pitch + 0.22), cy * math.cos(claw_pitch + 0.22))).normalized()
    p_tip = p_mid + claw_dir_tip * 0.020
    create_tube_curve(
        f"{prefix}_Claw",
        [
            (curr.x, curr.y, curr.z, 1.0),
            (p_mid.x, p_mid.y, p_mid.z, 0.52),
            (p_tip.x, p_tip.y, p_tip.z, 0.06),
        ],
        radius=width_base * 0.30,
        mat=claw_mat,
        smooth=True,
        parent=parent,
    )


def create_sculpted_dorsal_palm(name: str, width_x: float, height_y: float, length_z: float, mat, parent):
    """Tapered trapezoidal bony dorsal hand (narrower at wrist, wider across MCP knuckles)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent

    bm = bmesh.new()
    z_steps = 8
    rad_segs = 20
    rings = []
    for iz in range(z_steps + 1):
        u = iz / z_steps
        z = -0.01 + u * length_z
        w = width_x * (0.68 + 0.34 * (u ** 0.75))
        h = height_y * (1.0 - 0.22 * u) * (1.0 if 0.08 < u < 0.94 else 0.72)
        y_arch = 0.008 * math.sin(u * math.pi)
        ring = []
        for k in range(rad_segs):
            ang = (2.0 * math.pi * k) / rad_segs
            ca, sa = math.cos(ang), math.sin(ang)
            ridge = 0.0025 * math.cos(ca * 12.0) if sa > 0.2 else 0.0
            rx = ca * w
            ry = y_arch + sa * h + ridge
            ring.append(bm.verts.new(t3(rx, ry, z)))
        rings.append(ring)

    for iz in range(z_steps):
        a, b = rings[iz], rings[iz + 1]
        for k in range(rad_segs):
            nk = (k + 1) % rad_segs
            bm.faces.new((a[k], a[nk], b[nk], b[k]))

    c0 = bm.verts.new(t3(0.0, 0.0, -0.012))
    c1 = bm.verts.new(t3(0.0, 0.0, -0.01 + length_z + 0.004))
    for k in range(rad_segs):
        nk = (k + 1) % rad_segs
        bm.faces.new((rings[0][nk], rings[0][k], c0))
        bm.faces.new((rings[-1][k], rings[-1][nk], c1))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, max_angle_deg=42.0)
    assign_material(obj, mat)
    return obj


def build():
    reset_scene()

    # =========================================================================
    # Materials — Authentic Dark Charcoal Wool & Cold Desiccated Corpse-Ash Skin
    # =========================================================================
    coat_wool = make_cloth_material(
        "Conductor_CoatWool",
        color=(0.036, 0.039, 0.047, 1.0),
        roughness=0.82,
        metallic=0.04,
        specular=0.24,
    )
    coat_lapel_dark = make_cloth_material(
        "Conductor_CollarVelvet",
        color=(0.018, 0.020, 0.026, 1.0),
        roughness=0.86,
        metallic=0.04,
        specular=0.18,
    )
    corpse_skin = make_cloth_material(
        "Conductor_CorpseSkin",
        color=(0.135, 0.128, 0.122, 1.0),
        roughness=0.72,
        metallic=0.02,
        specular=0.16,
    )
    claw_dark = make_pbr_material(
        "Claw_DarkKeratin",
        color=(0.032, 0.026, 0.024),
        metallic=0.25,
        roughness=0.34,
    )
    shroud_smoke = make_cloth_material(
        "Conductor_ShadowShroud",
        color=(0.015, 0.015, 0.020, 1.0),
        roughness=0.98,
        metallic=0.0,
        specular=0.02,
        alpha=0.85,
    )
    nt_sh = shroud_smoke.node_tree
    bsdf_sh = nt_sh.nodes.get("Principled BSDF")
    if bsdf_sh and "Alpha" in bsdf_sh.inputs:
        vc_sh = nt_sh.nodes.new("ShaderNodeVertexColor")
        vc_sh.layer_name = "Col"
        nt_sh.links.new(vc_sh.outputs["Color"], bsdf_sh.inputs["Base Color"])
        nt_sh.links.new(vc_sh.outputs["Alpha"], bsdf_sh.inputs["Alpha"])

    puncher_steel = make_pbr_material(
        "Puncher_RustedIron",
        color=(0.30, 0.25, 0.21),
        metallic=0.86,
        roughness=0.36,
    )
    brass_aged = make_pbr_material(
        "Conductor_AshBronze",
        color=(0.38, 0.26, 0.12),
        metallic=0.84,
        roughness=0.40,
    )
    visor_leather = make_cloth_material(
        "Cap_WeatheredVisor",
        color=(0.028, 0.026, 0.032, 1.0),
        roughness=0.34,
        metallic=0.08,
        specular=0.38,
    )
    void_shadow = make_cloth_material(
        "Abyssal_FaceShadow",
        color=(0.001, 0.001, 0.0015, 1.0),
        roughness=1.0,
        metallic=0.0,
        specular=0.0,
    )
    faint_clock_relic = make_pbr_material(
        "Forgotten_ClockRelic",
        color=(0.28, 0.19, 0.10),
        metallic=0.78,
        roughness=0.46,
        emission=(0.06, 0.04, 0.02),
        emission_strength=0.18,
        alpha=0.82,
    )
    eclipse_rim_mat = make_pbr_material(
        "Conductor_BoneEye_Rim",
        color=(0.95, 0.82, 0.58),
        metallic=0.0,
        roughness=0.20,
        emission=(0.95, 0.78, 0.48),
        emission_strength=2.8,
    )
    vortex_haze = make_pbr_material(
        "Eclipse_PaleCorona",
        color=(0.08, 0.07, 0.07),
        metallic=0.0,
        roughness=0.98,
        emission=(0.12, 0.09, 0.06),
        emission_strength=0.22,
        alpha=0.28,
    )
    nt_vh = vortex_haze.node_tree
    bsdf_vh = nt_vh.nodes.get("Principled BSDF")
    if bsdf_vh and "Alpha" in bsdf_vh.inputs:
        vc_vh = nt_vh.nodes.new("ShaderNodeVertexColor")
        vc_vh.layer_name = "Col"
        nt_vh.links.new(vc_vh.outputs["Color"], bsdf_vh.inputs["Base Color"])
        nt_vh.links.new(vc_vh.outputs["Alpha"], bsdf_vh.inputs["Alpha"])

    ghost_wisp_mat = make_pbr_material(
        "Forearm_GhostSmoke",
        color=(0.32, 0.35, 0.39),
        metallic=0.0,
        roughness=0.98,
        emission=(0.24, 0.26, 0.30),
        emission_strength=0.18,
        alpha=0.10,
    )
    bone_eye_glow = make_pbr_material(
        "Conductor_BoneEye",
        color=(0.98, 0.95, 0.86),
        metallic=0.0,
        roughness=0.15,
        emission=(0.98, 0.94, 0.84),
        emission_strength=3.5,
    )
    face_shadow_dark = make_cloth_material(
        "Conductor_DarkCharcoalFace",
        color=(0.015, 0.014, 0.018, 1.0),
        roughness=0.95,
        metallic=0.0,
        specular=0.04,
    )

    # =========================================================================
    # 1. FULL-LENGTH TAILORED 1920s GREATCOAT & ANATOMICAL SLEEVES
    # =========================================================================
    create_tailored_greatcoat("Coat_Torso", coat_wool)
    create_lower_shadow_shroud(shroud_smoke)

    # Inner dark shirt/tie + antique brass pin
    tie_grid = []
    for iv in range(6):
        v = iv / 5.0
        y = 0.78 + v * 0.36
        cw = 0.036 if v < 0.7 else 0.028
        tie_grid.append([(-cw, y), (0.0, y), (cw, y)])
    create_conformal_patch("Coat_Tie", tie_grid, z_offset_front=0.012, thickness=0.010, mat=visor_leather)
    add_sphere("Tie_BrassPin", (0.0, 1.00, torso_front_z(0.0, 1.00) + 0.020), (0.011, 0.014, 0.009), brass_aged, segments=12, rings=10)

    # Crisp Notched Greatcoat Lapels (clean clearance above chest curvature)
    for side, sx in [("L", -1), ("R", 1)]:
        lapel_grid = []
        rows_y = [0.52, 0.68, 0.82, 0.94, 1.04]
        for idx_y, y in enumerate(rows_y):
            t_l = idx_y / (len(rows_y) - 1)
            x_in = sx * (0.016 + t_l * 0.092)
            x_out = sx * (0.092 + t_l * 0.155)
            lapel_grid.append([(x_in + (ic / 4.0) * (x_out - x_in), y) for ic in range(5)])
        create_conformal_patch(f"Coat_Lapel_{side}", lapel_grid, z_offset_front=0.030, thickness=0.016, mat=coat_lapel_dark)
        rx_b, ry_b = sx * 0.20, 1.00
        add_cyl(f"Lapel_BadgePin_{side}", (rx_b, ry_b, torso_front_z(rx_b, ry_b) + 0.038), 0.009, 0.008, brass_aged, vertices=12, axis="Z")

    # Proportioned Upturned Storm Collar widened cleanly for the 1.22x scaled head
    collar_mesh = bpy.data.meshes.new("Coat_StormCollar")
    collar_obj = bpy.data.objects.new("Coat_StormCollar", collar_mesh)
    bpy.context.collection.objects.link(collar_obj)
    bm_c = bmesh.new()
    c_segs = 26
    collar_lean_z = torso_lean_z(1.14) + 0.02
    arc_angles = [math.radians(36.0 + (288.0 * i) / c_segs) for i in range(c_segs + 1)]
    b_in, b_out, t_in, t_out = [], [], [], []
    for ang in arc_angles:
        sx_a, cz_a = math.sin(ang), math.cos(ang)
        end_flare = 1.0 + 0.18 * max(0.0, cz_a)
        h_top = 1.26 - 0.045 * max(0.0, cz_a)
        h_bot = 1.10 - 0.050 * max(0.0, cz_a)
        b_in.append(bm_c.verts.new(t3(sx_a * 0.145, h_bot, collar_lean_z + cz_a * 0.145)))
        b_out.append(bm_c.verts.new(t3(sx_a * 0.162, h_bot, collar_lean_z + cz_a * 0.162)))
        t_in.append(bm_c.verts.new(t3(sx_a * 0.182 * end_flare, h_top, collar_lean_z + cz_a * 0.178 * end_flare + 0.01)))
        t_out.append(bm_c.verts.new(t3(sx_a * 0.200 * end_flare, h_top, collar_lean_z + cz_a * 0.196 * end_flare + 0.01)))
    for i in range(c_segs):
        bm_c.faces.new((b_out[i], b_out[i + 1], t_out[i + 1], t_out[i]))
        bm_c.faces.new((b_in[i + 1], b_in[i], t_in[i], t_in[i + 1]))
        bm_c.faces.new((t_out[i], t_out[i + 1], t_in[i + 1], t_in[i]))
    bm_c.faces.new((b_in[0], b_out[0], t_out[0], t_in[0]))
    bm_c.faces.new((b_out[-1], b_in[-1], t_in[-1], t_out[-1]))
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    bm_c.to_mesh(collar_mesh)
    bm_c.free()
    set_smooth(collar_obj, max_angle_deg=42.0)
    assign_material(collar_obj, coat_lapel_dark)

    # 6 Double-Breasted Domed Brass Buttons + Catenary Pocket-Watch Chain + Left Pocket Flap
    for row_idx, by in enumerate([0.18, 0.34, 0.50]):
        for side, bx in [("L", -0.078), ("R", 0.078)]:
            bz = torso_front_z(bx, by) + 0.012
            add_sphere(f"Coat_Button_{side}_{row_idx}", (bx, by, bz), (0.016, 0.016, 0.010), brass_aged, segments=14, rings=10)

    pocket_grid = [[(0.11 + ic * 0.032, 0.24), (0.11 + ic * 0.032, 0.285)] for ic in range(4)]
    pocket_grid_rc = [[pocket_grid[ic][ir] for ic in range(4)] for ir in range(2)]
    create_conformal_patch("Coat_PocketFlap_L", pocket_grid_rc, z_offset_front=0.014, thickness=0.010, mat=coat_lapel_dark)

    chain_pts = []
    for i in range(9):
        u = i / 8.0
        cx_p = 0.078 + u * 0.115
        cy_p = 0.34 - 0.075 * math.sin(u * math.pi) - u * 0.065
        cz_p = torso_front_z(cx_p, cy_p) + 0.018
        chain_pts.append((cx_p, cy_p, cz_p))
    create_tube_curve("Coat_WatchChain", chain_pts, radius=0.0042, mat=brass_aged, smooth=True)

    # Smooth Epaulets along natural trapezius/shoulder slope (NO sphere cannonballs!)
    for side, sx in [("L", -1), ("R", 1)]:
        y_ep = 1.035 if sx < 0 else 1.020
        z_sh = torso_lean_z(1.00) + 0.012
        add_box(
            f"Shoulder_Strap_{side}",
            (sx * 0.235, y_ep, z_sh),
            (0.165, 0.012, 0.048),
            coat_lapel_dark,
            bevel=0.004,
            rot_t3=(0.05, 0.0, sx * -0.28),
        )
        add_cyl(f"Shoulder_StrapBtn_{side}", (sx * 0.168, y_ep + 0.020, z_sh), 0.010, 0.008, brass_aged, vertices=12, axis="Y")

    # RIGHT ARM (-X, viewer's left): Smooth continuous curve from inside upper chest over shoulder & down
    create_tailored_sleeve(
        "Coat_Sleeve_R",
        [
            (-0.18, 0.99, 0.18, 0.090),
            (-0.31, 0.96, 0.21, 0.104),
            (-0.41, 0.80, 0.28, 0.098),
            (-0.48, 0.57, 0.38, 0.091),
            (-0.44, 0.42, 0.47, 0.083),
            (-0.38, 0.33, 0.53, 0.076),
        ],
        coat_mat=coat_wool,
        cuff_mat=coat_lapel_dark,
        void_mat=void_shadow,
        brass_mat=brass_aged,
    )

    # LEFT ARM (+X, viewer's right): Smooth continuous curve from inside upper chest over shoulder & down to table
    create_tailored_sleeve(
        "Coat_Sleeve_L",
        [
            (0.18, 0.97, 0.17, 0.088),
            (0.31, 0.94, 0.20, 0.102),
            (0.40, 0.77, 0.27, 0.096),
            (0.45, 0.52, 0.36, 0.088),
            (0.45, 0.33, 0.44, 0.081),
            (0.44, 0.20, 0.49, 0.075),
        ],
        coat_mat=coat_wool,
        cuff_mat=coat_lapel_dark,
        void_mat=void_shadow,
        brass_mat=brass_aged,
    )

    # =========================================================================
    # 2. SCULPTED HEAD (~1.22x), CAP & UNSCALED CENTERED ECLIPSE ('Head_Root')
    # =========================================================================
    head_root = bpy.data.objects.new("Head_Root", None)
    head_root.location = t3(0.0, 1.335, 0.35)
    bpy.context.collection.objects.link(head_root)

    # Sub-group scaling ONLY head, eyes & cap (~1.23x X/Z, 1.20x Y) while keeping Head_Root & CosmicHalo at 1.0x!
    head_sculpt_grp = bpy.data.objects.new("Head_SculptScaleGrp", None)
    head_sculpt_grp.parent = head_root
    head_sculpt_grp.scale = (1.23, 1.23, 1.20)
    bpy.context.collection.objects.link(head_sculpt_grp)

    create_anatomical_gaunt_head("Head_ShadowVoid", face_shadow_dark, void_shadow, parent=head_sculpt_grp)
    add_cyl("Head_GauntNeck", (0.0, -0.18, -0.015), 0.058, 0.16, face_shadow_dark, vertices=18, axis="Y", parent=head_sculpt_grp)

    # Ivory-white emissive pinpoint eyes positioned below visor shadow & in front of dark face surface
    for side, sx in [("L", -1), ("R", 1)]:
        add_sphere(
            f"Eye_IrisCore_{side}",
            (sx * 0.046, 0.006, 0.138),
            (0.016, 0.013, 0.014),
            bone_eye_glow,
            segments=16,
            rings=12,
            parent=head_sculpt_grp,
        )

    cap_grp = bpy.data.objects.new("Cap_Group", None)
    cap_grp.parent = head_sculpt_grp
    cap_grp.location = t3(0.0, 0.008, 0.006)
    cap_grp.rotation_euler = rot_from_t3(0.09, 0.0, 0.0)
    bpy.context.collection.objects.link(cap_grp)
    create_conductor_peaked_cap(cap_grp, coat_wool, coat_lapel_dark, visor_leather, brass_aged)

    # --- CENTERED SOLAR ECLIPSE & CLOCKWORK BEHIND HEAD (proportioned cleanly for 1.64x player-height body!) ---
    halo_outer = bpy.data.objects.new("CosmicHalo_Outer", None)
    halo_outer.parent = head_root
    halo_outer.location = t3(0.0, 0.21, -0.32)
    halo_outer.scale = (0.85, 0.85, 0.85)
    bpy.context.collection.objects.link(halo_outer)

    add_cyl("Eclipse_BlackDisc", (0.0, 0.0, -0.010), 0.235, 0.012, void_shadow, vertices=56, axis="Z", parent=halo_outer)
    add_torus("Eye_Pinpoint_EclipseRim", (0.0, 0.0, -0.008), 0.238, 0.006, eclipse_rim_mat, axis="Z", parent=halo_outer)
    create_feathered_accretion_disk("Eclipse_SmokyDisk", inner_r=0.23, outer_r=0.46, z_pos=-0.018, mat=vortex_haze, parent=halo_outer)

    # Clockwork gears balanced symmetrically around X = 0.0
    create_spoked_clock_gear("ClockRelic_Gear_UL1", (-0.23, 0.08, -0.026), 0.120, 0.090, 0.030, 0.012, 16, [], faint_clock_relic, spokes=6, rot_z=0.2, parent=halo_outer)
    create_spoked_clock_gear("ClockRelic_Gear_UR1", (0.23, 0.08, -0.026), 0.120, 0.090, 0.030, 0.012, 16, [(20, 75)], faint_clock_relic, spokes=6, rot_z=-0.3, parent=halo_outer)
    create_spoked_clock_gear("ClockRelic_Gear_TopC", (0.0, 0.25, -0.030), 0.110, 0.082, 0.026, 0.011, 14, [(120, 175)], brass_aged, spokes=5, rot_z=0.5, parent=halo_outer)

    halo_inner = bpy.data.objects.new("CosmicHalo_Inner", None)
    halo_inner.parent = head_root
    halo_inner.location = t3(0.0, 0.21, -0.32)
    halo_inner.scale = (0.85, 0.85, 0.85)
    bpy.context.collection.objects.link(halo_inner)

    create_spoked_clock_gear("ClockRelic_Gear_InnerL", (-0.16, 0.20, 0.004), 0.092, 0.068, 0.022, 0.010, 12, [], brass_aged, spokes=4, rot_z=0.35, parent=halo_inner)
    create_spoked_clock_gear("ClockRelic_Gear_InnerR", (0.16, 0.20, 0.004), 0.092, 0.068, 0.022, 0.010, 12, [(210, 270)], brass_aged, spokes=4, rot_z=-0.25, parent=halo_inner)

    # =========================================================================
    # 3. RIGHT HAND & ALIGNED TICKET PUNCH INSIDE CLOSED PALM ('RightHand_Root')
    # =========================================================================
    r_hand = bpy.data.objects.new("RightHand_Root", None)
    r_hand.location = t3(-0.32, 0.30, 0.58)
    bpy.context.collection.objects.link(r_hand)

    # Forearm emerging smoothly from Coat_Sleeve_R cuff (-0.38, 0.33, 0.53) into wrist joint (zero gap!)
    create_tube_curve(
        "RHand_BonyForearm",
        [(-0.08, 0.05, -0.06, 1.12), (-0.035, 0.02, -0.025, 0.94), (0.0, 0.0, 0.024, 0.88)],
        radius=0.038,
        mat=corpse_skin,
        smooth=True,
        parent=r_hand,
    )
    add_sphere("RHand_WristJoint", (0.0, 0.0, 0.020), (0.034, 0.024, 0.032), corpse_skin, segments=14, rings=10, parent=r_hand)

    # Sculpted Bony Right Hand angled so closed grip axis points diagonally up-right across chest
    r_pose = bpy.data.objects.new("RHand_PoseGrp", None)
    r_pose.parent = r_hand
    r_pose.location = t3(0.0, 0.0, 0.02)
    r_pose.rotation_euler = rot_from_t3(0.28, 0.22, 0.48)
    bpy.context.collection.objects.link(r_pose)

    create_sculpted_dorsal_palm("RHand_BonyPalm", 0.048, 0.020, 0.105, corpse_skin, r_pose)
    r_fingers = [
        ("Index", (-0.032, 0.004, 0.095), (0.058, 0.048, 0.038), (0.36, 1.05, 0.98), 0.04),
        ("Middle", (-0.010, 0.005, 0.100), (0.062, 0.050, 0.040), (0.38, 1.08, 1.00), 0.01),
        ("Ring", (0.013, 0.002, 0.095), (0.058, 0.048, 0.038), (0.40, 1.08, 1.00), -0.02),
        ("Pinky", (0.035, -0.002, 0.088), (0.050, 0.040, 0.032), (0.44, 1.10, 1.02), -0.06),
    ]
    for fname, rpos, lens, pitches, fyaw in r_fingers:
        build_articulated_finger(f"RHand_{fname}", rpos, lens, pitches, fyaw, corpse_skin, claw_dark, r_pose, width_base=0.018)
    # Thumb on radial/index side (-X) wrapping underneath the handles
    build_articulated_finger("RHand_Thumb", (-0.044, -0.006, 0.048), (0.048, 0.038, 0.030), (0.42, 0.72, 0.58), 0.36, corpse_skin, claw_dark, r_pose, width_base=0.020)

    # Ticket Punch nested cleanly inside the closed palm & curled fingers (zero finger penetration!)
    pliers = bpy.data.objects.new("Puncher_PliersGrp", None)
    pliers.parent = r_pose
    pliers.location = t3(0.0, -0.038, 0.096)
    bpy.context.collection.objects.link(pliers)

    add_cyl("Puncher_PivotPin", (0.062, 0.0, 0.0), 0.020, 0.034, brass_aged, vertices=18, axis="Z", bevel=0.003, parent=pliers)
    create_tube_curve(
        "Puncher_HandleUpper",
        [(0.062, 0.008, 0.0, 1.0), (-0.01, 0.012, 0.0, 0.95), (-0.08, 0.010, 0.0, 0.90), (-0.15, 0.004, 0.0, 0.80)],
        radius=0.011,
        mat=puncher_steel,
        smooth=True,
        parent=pliers,
    )
    create_tube_curve(
        "Puncher_HandleLower",
        [(0.062, -0.008, 0.0, 1.0), (-0.01, -0.010, 0.0, 0.95), (-0.08, -0.015, 0.0, 0.90), (-0.15, -0.022, 0.0, 0.80)],
        radius=0.011,
        mat=puncher_steel,
        smooth=True,
        parent=pliers,
    )
    add_cyl("Puncher_ReturnSpring", (-0.045, -0.003, 0.0), 0.006, 0.026, brass_aged, vertices=12, axis="Y", parent=pliers)

    # Open notched steel ticket-punching jaws emerging cleanly past the fist
    add_box("Puncher_UpperJaw", (0.135, 0.024, 0.0), (0.135, 0.024, 0.024), puncher_steel, bevel=0.004, rot_t3=(0.0, 0.0, 0.22), parent=pliers)
    add_box("Puncher_LowerJaw", (0.135, -0.022, 0.0), (0.135, 0.022, 0.024), puncher_steel, bevel=0.004, rot_t3=(0.0, 0.0, -0.20), parent=pliers)
    add_cyl("Puncher_ToothPin", (0.175, 0.016, 0.0), 0.0055, 0.020, brass_aged, vertices=10, axis="Y", parent=pliers)

    # =========================================================================
    # 4. GROUNDED ARACHNID LEFT HAND ON MAHOGANY TABLE EDGE ('LeftHand_Root')
    # =========================================================================
    # Placed at y = 0.02, z = 0.62 so arched fingers plant claws cleanly onto y = 0.004, z = 0.72..0.78!
    l_hand = bpy.data.objects.new("LeftHand_Root", None)
    l_hand.location = t3(0.44, 0.025, 0.53)
    bpy.context.collection.objects.link(l_hand)

    create_tube_curve(
        "LHand_BonyForearm",
        [(0.00, 0.19, -0.055, 1.15), (0.00, 0.10, -0.028, 0.95), (0.0, 0.035, -0.004, 0.84)],
        radius=0.038,
        mat=corpse_skin,
        smooth=True,
        parent=l_hand,
    )

    hand_pose = bpy.data.objects.new("LHand_PoseGrp", None)
    hand_pose.parent = l_hand
    hand_pose.location = t3(0.0, 0.028, 0.0)
    hand_pose.rotation_euler = rot_from_t3(0.10, -0.06, 0.0)
    bpy.context.collection.objects.link(hand_pose)

    create_sculpted_dorsal_palm("LHand_BonyPalm", 0.052, 0.018, 0.110, corpse_skin, hand_pose)

    # Arching spider-like bony fingers curving down so tips kiss the mahogany surface (y_local ~ -0.025 -> world Y ~ 0.003)
    l_fingers = [
        ("Index", (-0.036, 0.006, 0.102), (0.068, 0.052, 0.038), (-0.18, 0.58, 0.52), -0.26),
        ("Middle", (-0.011, 0.008, 0.108), (0.076, 0.058, 0.042), (-0.20, 0.60, 0.54), -0.06),
        ("Ring", (0.015, 0.006, 0.104), (0.070, 0.054, 0.040), (-0.18, 0.58, 0.52), 0.14),
        ("Pinky", (0.040, 0.003, 0.092), (0.058, 0.044, 0.034), (-0.14, 0.56, 0.50), 0.34),
    ]
    for fname, lpos, lens, pitches, fyaw in l_fingers:
        build_articulated_finger(f"LHand_{fname}", lpos, lens, pitches, fyaw, corpse_skin, claw_dark, hand_pose, width_base=0.019)

    build_articulated_finger("LHand_Thumb", (-0.052, 0.000, 0.048), (0.056, 0.044, 0.034), (0.05, 0.46, 0.42), -0.72, corpse_skin, claw_dark, hand_pose, width_base=0.020)

    # Preserved 'CosmicSoulOrb' node -> subtle motes near left hand
    soul_orb_grp = bpy.data.objects.new("CosmicSoulOrb", None)
    soul_orb_grp.parent = l_hand
    soul_orb_grp.location = t3(-0.02, 0.05, 0.10)
    bpy.context.collection.objects.link(soul_orb_grp)
    for m_i, (mx, my, mz) in enumerate([(-0.05, 0.03, 0.01), (0.06, 0.05, -0.02), (0.01, 0.06, 0.05)]):
        add_sphere(f"LHand_WispMote_{m_i}", (mx, my, mz), (0.0045, 0.0045, 0.0045), ghost_wisp_mat, segments=8, rings=6, parent=soul_orb_grp)

    out_path = get_output_path("public/models/props/conductor.glb")
    export_glb(out_path)


if __name__ == "__main__":
    build()
