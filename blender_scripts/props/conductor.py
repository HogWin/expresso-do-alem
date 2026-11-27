"""Art Deco 1920s Cosmic Ghost Conductor ("O Bilheteiro") for Expresso do Além.

Eldritch / Cosmic Entity inhabiting an aristocratic 1920s Orient Express uniform:
  - Heroic V-tapered silhouette (cinched waist -> broad epauletted shoulders) with zero chest overlaps.
  - Legless phantom lower body: flared tattered greatcoat tails dissolving into a swirling
    abyssal starfield vortex & glowing astral tendrils hovering above the cabin floor.
  - Anatomically proportional, commanding arms sweeping out to distinct elbows & flared velvet cuffs,
    with golden orbiting astrolabe wrist rings bridging a levitating void gap to expressive gloved hands.
  - Rotating dual-ring brass & starlight Astrolabe Eclipse Halo ('CosmicHalo_Outer' / 'CosmicHalo_Inner')
    behind his shrouded star-speckled void face and hypnotic glowing Inscryption eyes.

Named hierarchy preserved for scene3d.js real-time animations:
  - 'Head_Root' at local Three.js (0.0, 1.94, 0.05)
  - 'CosmicHalo_Outer' & 'CosmicHalo_Inner' under 'Head_Root'
  - 'RightHand_Root' at local Three.js (-0.60, 0.44, 0.72)
  - 'LeftHand_Root' at local Three.js (0.60, 0.50, 0.70)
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
    """Convert Three.js local (x, y, z) -> Blender (x, -z, y) for +Y Up export."""
    return (x, -z, y)


def make_void_material(name: str):
    """Zero-reflectance abyssal cosmic void material so light never washes out the shadow form."""
    mat = make_pbr_material(name, color=(0.004, 0.003, 0.010, 1.0), metallic=0.0, roughness=1.0)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.0
        elif "Specular" in bsdf.inputs:
            bsdf.inputs["Specular"].default_value = 0.0
    return mat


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
        rx, ry, rz = rot_t3
        obj.rotation_euler = (rx, -rz, ry)
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def add_torus(name: str, center_t3, major_r: float, minor_r: float, mat, axis: str = "Z", scale_xy=(1.0, 1.0), rot_t3=(0.0, 0.0, 0.0), parent=None):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=36,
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


def create_lathe(name: str, profile_rz, center_t3, mat, segments: int = 32, scale_xy=(1.0, 1.0), rot_t3=(0.0, 0.0, 0.0), parent=None):
    """Revolve (radius, height) around vertical Y axis at center_t3."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = t3(*center_t3)

    bm = bmesh.new()
    rings = []
    sx, sy_depth = scale_xy
    for r, h in profile_rz:
        if r <= 1e-5:
            rings.append([bm.verts.new((0.0, 0.0, h))])
        else:
            ring = []
            for i in range(segments):
                ang = (2.0 * math.pi * i) / segments
                ring.append(bm.verts.new((r * sx * math.cos(ang), r * sy_depth * math.sin(ang), h)))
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
    if any(rot_t3):
        rx, ry, rz = rot_t3
        obj.rotation_euler = (rx, -rz, ry)
    set_smooth(obj)
    assign_material(obj, mat)
    if parent is not None:
        obj.parent = parent
    return obj


def create_tube_curve(name: str, points_t3, radius: float, mat, taper_end: float = 1.0, parent=None):
    """Create a smooth beveled curve tube (with optional end taper) through 3D points in Three.js coords."""
    curve_data = bpy.data.curves.new(name=name + "_Curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = 4
    curve_data.resolution_u = 12

    spline = curve_data.splines.new("POLY")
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


def create_smooth_sleeve(name: str, ctrl_pts_xyzr, mat, void_mat):
    """Build a sculpted anatomical sleeve with variable radius, flared turnback cuff, and hollow cosmic interior."""
    import mathutils

    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    # Interpolate dense smooth centerline & radius via Catmull-Rom style subdivision
    pts = [mathutils.Vector(t3(p[0], p[1], p[2])) for p in ctrl_pts_xyzr]
    rads = [p[3] for p in ctrl_pts_xyzr]

    dense_pts = []
    dense_rads = []
    sub = 6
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
    ring_segs = 22
    rings = []
    up_ref = mathutils.Vector((0.0, 0.0, 1.0))

    for idx, pos in enumerate(dense_pts):
        if idx == 0:
            tangent = (dense_pts[1] - dense_pts[0]).normalized()
        elif idx == len(dense_pts) - 1:
            tangent = (dense_pts[-1] - dense_pts[-2]).normalized()
        else:
            tangent = (dense_pts[idx + 1] - dense_pts[idx - 1]).normalized()

        side = tangent.cross(up_ref)
        if side.length < 1e-4:
            side = mathutils.Vector((1.0, 0.0, 0.0))
        else:
            side.normalize()
        binorm = side.cross(tangent).normalized()

        r = dense_rads[idx]
        ring = []
        for k in range(ring_segs):
            ang = (2.0 * math.pi * k) / ring_segs
            v_pos = pos + (side * math.cos(ang) + binorm * math.sin(ang)) * r
            ring.append(bm.verts.new(v_pos))
        rings.append((ring, pos, tangent, side, binorm, r))

    for idx in range(len(rings) - 1):
        a = rings[idx][0]
        b = rings[idx + 1][0]
        for k in range(ring_segs):
            nk = (k + 1) % ring_segs
            bm.faces.new((a[k], a[nk], b[nk], b[k]))

    # Cap shoulder root
    root_c = bm.verts.new(rings[0][1])
    for k in range(ring_segs):
        nk = (k + 1) % ring_segs
        bm.faces.new((rings[0][0][nk], rings[0][0][k], root_c))

    # Cuff lip rolling inward into a hollow cosmic void recess
    end_ring, end_pos, end_tan, end_side, end_bin, end_r = rings[-1]
    lip_ring = []
    for k in range(ring_segs):
        ang = (2.0 * math.pi * k) / ring_segs
        v_pos = end_pos - end_tan * 0.04 + (end_side * math.cos(ang) + end_bin * math.sin(ang)) * (end_r * 0.78)
        lip_ring.append(bm.verts.new(v_pos))
    for k in range(ring_segs):
        nk = (k + 1) % ring_segs
        bm.faces.new((end_ring[k], end_ring[nk], lip_ring[nk], lip_ring[k]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)

    # Dark cosmic void disc recessed inside the open sleeve cuff
    void_mesh = bpy.data.meshes.new(name + "_VoidCap")
    void_obj = bpy.data.objects.new(name + "_VoidCap", void_mesh)
    bpy.context.collection.objects.link(void_obj)
    bm_v = bmesh.new()
    vc = bm_v.verts.new(end_pos - end_tan * 0.05)
    vr = []
    for k in range(ring_segs):
        ang = (2.0 * math.pi * k) / ring_segs
        vr.append(bm_v.verts.new(end_pos - end_tan * 0.038 + (end_side * math.cos(ang) + end_bin * math.sin(ang)) * (end_r * 0.80)))
    for k in range(ring_segs):
        nk = (k + 1) % ring_segs
        bm_v.faces.new((vr[k], vr[nk], vc))
    bmesh.ops.recalc_face_normals(bm_v, faces=bm_v.faces)
    bm_v.to_mesh(void_mesh)
    bm_v.free()
    set_smooth(void_obj)
    assign_material(void_obj, void_mat)

    return obj, end_pos, end_tan, end_side, end_bin, end_r


# =============================================================================
# V-Tapered Cosmic Aristocrat Torso Surface Helpers (Zero Front Clipping!)
# =============================================================================
TORSO_SECTIONS = [
    # (y_height, half_width_x, half_depth_z) — Cinched phantom waist -> Broad commanding shoulders!
    (0.48, 0.42, 0.24),
    (0.64, 0.41, 0.25),
    (0.88, 0.48, 0.28),
    (1.14, 0.58, 0.31),
    (1.38, 0.68, 0.31),
    (1.54, 0.72, 0.28),
    (1.64, 0.47, 0.22),
    (1.70, 0.24, 0.20),
]


def sample_torso_dims(y: float) -> tuple[float, float]:
    """Interpolate (half_width_x, half_depth_z) of Coat_Torso at height y."""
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
    return 0.54, 0.28


def torso_front_z(x: float, y: float) -> float:
    """Exact front Z coordinate of the superellipse Coat_Torso at (x, y)."""
    wx, dz = sample_torso_dims(y)
    u = min(0.98, abs(x) / max(1e-4, wx))
    n = 2.5
    return dz * ((1.0 - (u ** n)) ** (1.0 / n))


def create_tailored_torso(name: str, mat):
    """Build structured V-tapered superellipse torso mesh matching torso_front_z(x, y)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    segs = 36
    v_steps = 24
    y_min = TORSO_SECTIONS[0][0]
    y_max = TORSO_SECTIONS[-1][0]
    n = 2.5

    rings = []
    for iv in range(v_steps + 1):
        y = y_min + (iv / v_steps) * (y_max - y_min)
        wx, dz = sample_torso_dims(y)
        ring = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            ca, sa = math.cos(ang), math.sin(ang)
            x = wx * (abs(ca) ** (2.0 / n)) * (1.0 if ca >= 0 else -1.0)
            z = dz * (abs(sa) ** (2.0 / n)) * (1.0 if sa >= 0 else -1.0)
            ring.append(bm.verts.new(t3(x, y, z)))
        rings.append(ring)

    for iv in range(v_steps):
        a, b = rings[iv], rings[iv + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((a[i], a[ni], b[ni], b[i]))

    top_c = bm.verts.new(t3(0.0, y_max, 0.0))
    bot_c = bm.verts.new(t3(0.0, y_min, 0.0))
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((rings[-1][i], rings[-1][ni], top_c))
        bm.faces.new((rings[0][ni], rings[0][i], bot_c))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)
    return obj


def create_spectral_coat_vortex(coat_mat, void_mat, nebula_mat):
    """Build a legless phantom greatcoat skirt dissolving into a swirling cosmic void vortex."""
    # 1. Outer Tattered Billowing Greatcoat Tails (flares from cinched waist y=0.52 and dissolves into 7 points!)
    mesh = bpy.data.meshes.new("Ghost_CoatSkirt")
    obj = bpy.data.objects.new("Ghost_CoatSkirt", mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    segs = 56
    v_steps = 22
    n = 2.5

    outer_rings = []
    inner_rings = []
    for iv in range(v_steps + 1):
        v = iv / v_steps  # 0 at waist (y=0.52) -> 1 at tattered tips
        # Billows outward at hips, then tapers & curls forward into open booth air!
        flare = math.sin(v * math.pi * 0.62)
        taper = max(0.06, 1.0 - (v ** 1.65) * 0.92)
        wx = (0.42 + 0.25 * flare) * taper
        dz = (0.24 + 0.16 * flare) * taper

        # Drift forward (+Z) below seat height so it floats cleanly in front of the banquette!
        cz_drift = 0.28 * (v ** 1.35)
        cx_swirl = 0.05 * math.sin(v * 3.6)

        o_ring = []
        i_ring = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            ca, sa = math.cos(ang), math.sin(ang)
            # 7 jagged spectral tail points at lower hem + open front coat split
            tatter = (v ** 1.5) * (0.18 * math.sin(7.0 * ang + v * 1.8) + 0.08 * math.cos(3.0 * ang - 0.6))
            y = 0.52 - v * 1.42 + tatter

            # Subtle twist along the ghostly vortex
            ang_tw = ang + (v ** 1.6) * 0.45
            ca_t, sa_t = math.cos(ang_tw), math.sin(ang_tw)
            rx = cx_swirl + wx * (abs(ca_t) ** (2.0 / n)) * (1.0 if ca_t >= 0 else -1.0)
            rz = cz_drift + dz * (abs(sa_t) ** (2.0 / n)) * (1.0 if sa_t >= 0 else -1.0)

            thick = 0.022 * (1.0 - v * 0.65)
            ix = cx_swirl + max(0.02, wx - thick) * (abs(ca_t) ** (2.0 / n)) * (1.0 if ca_t >= 0 else -1.0)
            iz = cz_drift + max(0.02, dz - thick) * (abs(sa_t) ** (2.0 / n)) * (1.0 if sa_t >= 0 else -1.0)

            o_ring.append(bm.verts.new(t3(rx, y, rz)))
            i_ring.append(bm.verts.new(t3(ix, y + 0.005, iz)))
        outer_rings.append(o_ring)
        inner_rings.append(i_ring)

    for iv in range(v_steps):
        oa, ob = outer_rings[iv], outer_rings[iv + 1]
        ia, ib = inner_rings[iv], inner_rings[iv + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((oa[i], oa[ni], ob[ni], ob[i]))
            bm.faces.new((ia[ni], ia[i], ib[i], ib[ni]))

    # Stitch top waist rim & bottom tattered hem
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((inner_rings[0][i], outer_rings[0][i], outer_rings[0][ni], inner_rings[0][ni]))
        bm.faces.new((outer_rings[-1][i], inner_rings[-1][i], inner_rings[-1][ni], outer_rings[-1][ni]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, coat_mat)

    # 2. Inner Abyssal Shadow Funnel & Swirling Nebula Tendrils (no legs — pure cosmic mist!)
    void_pts = [
        (0.0, 0.48, 0.0, 1.0),
        (0.02, 0.14, 0.08, 0.78),
        (-0.03, -0.26, 0.18, 0.48),
        (0.04, -0.66, 0.25, 0.22),
        (0.0, -1.06, 0.28, 0.03),
    ]
    create_tube_curve("Ghost_AbyssCore", void_pts, radius=0.30, mat=void_mat)

    # 6 Spiralling Cosmic Nebula Ribbons trailing beneath the tattered coat-tails
    for t_idx in range(6):
        base_ang = (2.0 * math.pi * t_idx) / 6.0
        tendril_pts = []
        for s_i in range(6):
            sv = s_i / 5.0
            ang_s = base_ang + sv * 1.65
            rad_ring = (0.30 * (1.0 - sv * 0.78))
            tx = math.cos(ang_s) * rad_ring * 1.15
            tz = 0.26 * (sv ** 1.3) + math.sin(ang_s) * rad_ring * 0.85
            ty = 0.18 - sv * 1.26 - (t_idx % 2) * 0.08
            r_scale = max(0.08, 1.0 - sv * 0.88)
            tendril_pts.append((tx, ty, tz, r_scale))
        mat_use = nebula_mat if t_idx % 2 == 0 else void_mat
        create_tube_curve(f"Ghost_CosmicTendril_{t_idx}", tendril_pts, radius=0.055, mat=mat_use)


def create_conformal_patch(name: str, quad_xy_grid, z_offset_front: float, thickness: float, mat):
    """Build a solid curved cloth patch conforming cleanly to torso_front_z + z_offset."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    rows = len(quad_xy_grid)
    cols = len(quad_xy_grid[0])

    front_v = []
    back_v = []
    for r in range(rows):
        f_row = []
        b_row = []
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
        bm.faces.new((back_v[r][-1], front_v[r][-1], front_v[r + 1][-1], front_v[r + 1][-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)
    return obj


def create_crescent_visor(name: str, scale_xy, mat, parent=None):
    """Create a realistic curved front-only peaked cap visor (zero rear clipping)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    u_steps = 24
    v_steps = 6
    sx, sz_scale = scale_xy
    thick = 0.018

    top_grid = []
    bot_grid = []
    for iv in range(v_steps + 1):
        v = iv / v_steps
        r_inner = 0.366
        row_t = []
        row_b = []
        for iu in range(u_steps + 1):
            u = (iu / u_steps) * 2.0 - 1.0
            ang = u * math.radians(66.0)
            crescent = math.cos(u * math.pi * 0.5) ** 0.85
            proj = v * 0.175 * crescent
            r = r_inner + proj
            x = math.sin(ang) * r * sx
            z = math.cos(ang) * r * sz_scale
            y = 0.132 - proj * 0.34 + 0.012 * math.cos(u * math.pi * 0.5)
            row_t.append(bm.verts.new(t3(x, y + thick * 0.5, z)))
            row_b.append(bm.verts.new(t3(x, y - thick * 0.5, z)))
        top_grid.append(row_t)
        bot_grid.append(row_b)

    for iv in range(v_steps):
        for iu in range(u_steps):
            bm.faces.new((top_grid[iv][iu], top_grid[iv][iu + 1], top_grid[iv + 1][iu + 1], top_grid[iv + 1][iu]))
            bm.faces.new((bot_grid[iv][iu + 1], bot_grid[iv][iu], bot_grid[iv + 1][iu], bot_grid[iv + 1][iu + 1]))

    for iu in range(u_steps):
        bm.faces.new((top_grid[-1][iu + 1], top_grid[-1][iu], bot_grid[-1][iu], bot_grid[-1][iu + 1]))
        bm.faces.new((top_grid[0][iu], top_grid[0][iu + 1], bot_grid[0][iu + 1], bot_grid[0][iu]))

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

    # =========================================================================
    # Materials — Cosmic Entity / Aristocratic 1920s Ghost Conductor Palette
    # =========================================================================
    coat_wool = make_pbr_material("Conductor_CoatWool", color=(0.028, 0.022, 0.048), metallic=0.06, roughness=0.80)
    coat_velvet = make_pbr_material("Conductor_CollarVelvet", color=(0.088, 0.016, 0.036), metallic=0.04, roughness=0.74)
    vest_brocade = make_pbr_material("Conductor_Vest", color=(0.055, 0.018, 0.032), metallic=0.12, roughness=0.66)
    brass = make_pbr_material("Conductor_Brass", color=(0.88, 0.68, 0.30), metallic=0.92, roughness=0.22)
    brass_aged = make_pbr_material("Conductor_BrassAged", color=(0.52, 0.37, 0.15), metallic=0.86, roughness=0.36)
    dark_steel = make_pbr_material("Puncher_DarkSteel", color=(0.14, 0.13, 0.17), metallic=0.86, roughness=0.32)
    visor_gloss = make_pbr_material("Cap_GlossVisor", color=(0.012, 0.010, 0.020), metallic=0.18, roughness=0.14)
    glove_leather = make_pbr_material("Glove_CharcoalLeather", color=(0.046, 0.040, 0.062), metallic=0.08, roughness=0.56)
    void_shadow = make_void_material("Abyssal_FaceShadow")

    cosmic_nebula = make_pbr_material(
        "Cosmic_NebulaTendril",
        color=(0.08, 0.14, 0.28),
        metallic=0.10,
        roughness=0.38,
        emission=(0.14, 0.30, 0.62),
        emission_strength=1.15,
    )
    astral_star = make_pbr_material(
        "Cosmic_StarMote",
        color=(0.82, 0.94, 1.0),
        metallic=0.0,
        roughness=0.10,
        emission=(0.72, 0.88, 1.0),
        emission_strength=3.2,
    )
    astral_gold = make_pbr_material(
        "Cosmic_AstralGold",
        color=(1.0, 0.84, 0.44),
        metallic=0.75,
        roughness=0.18,
        emission=(0.98, 0.72, 0.26),
        emission_strength=1.85,
    )
    eye_glow = make_pbr_material(
        "Conductor_AmberEye",
        color=(1.0, 0.88, 0.52),
        metallic=0.0,
        roughness=0.14,
        emission=(1.0, 0.80, 0.32),
        emission_strength=3.0,
    )
    eye_ring_glow = make_pbr_material(
        "Conductor_AmberIris",
        color=(0.95, 0.64, 0.22),
        metallic=0.0,
        roughness=0.20,
        emission=(0.94, 0.52, 0.14),
        emission_strength=2.0,
    )
    soul_gem = make_pbr_material(
        "Soul_RubyAmber",
        color=(0.95, 0.34, 0.20),
        metallic=0.1,
        roughness=0.15,
        emission=(0.96, 0.30, 0.14),
        emission_strength=2.3,
    )

    # =========================================================================
    # 1. V-TAPERED 1920s GREATCOAT & NON-OVERLAPPING CHEST DETAILS
    # =========================================================================
    create_tailored_torso("Coat_Torso", coat_wool)

    # Cinched Velvet & Brass Art Deco Officer Belt at the Phantom Waist (y = 0.53)
    add_torus("Coat_WaistSash", (0.0, 0.53, 0.0), 0.422, 0.026, coat_velvet, axis="Y", scale_xy=(1.0, 0.59))
    buckle_z = torso_front_z(0.0, 0.53) + 0.026
    add_box("Coat_BeltBuckleOuter", (0.0, 0.53, buckle_z), (0.13, 0.085, 0.022), brass, bevel=0.006)
    add_sphere("Coat_BeltBuckleGem", (0.0, 0.53, buckle_z + 0.012), (0.028, 0.028, 0.014), astral_star, segments=14, rings=10)

    # Legless Spectral Greatcoat Vortex & Swirling Nebula Tendrils + Twinkling Void Star-Motes!
    create_spectral_coat_vortex(coat_wool, void_shadow, cosmic_nebula)
    star_coords_tail = [
        (-0.14, 0.10, 0.18, 0.013),
        (0.16, -0.04, 0.22, 0.015),
        (-0.08, -0.22, 0.26, 0.012),
        (0.12, -0.38, 0.29, 0.016),
        (-0.15, -0.52, 0.26, 0.011),
        (0.05, -0.68, 0.31, 0.014),
        (-0.06, -0.84, 0.30, 0.012),
        (0.02, -0.98, 0.30, 0.010),
    ]
    for s_i, (sx_m, sy_m, sz_m, sr_m) in enumerate(star_coords_tail):
        mat_s = astral_star if s_i % 2 == 0 else astral_gold
        add_sphere(f"Tail_StarMote_{s_i}", (sx_m, sy_m, sz_m), (sr_m, sr_m, sr_m), mat_s, segments=10, rings=8)

    # Layer 1: Inner Waistcoat V-Front (+0.014 proud of Coat_Torso)
    vest_grid = []
    for iv in range(8):
        v = iv / 7.0
        y = 1.04 + v * 0.60
        half_v_w = 0.03 + v * 0.18
        vest_grid.append([(-half_v_w + (iu / 6.0) * (2.0 * half_v_w), y) for iu in range(7)])
    create_conformal_patch("Coat_Waistcoat", vest_grid, z_offset_front=0.014, thickness=0.016, mat=vest_brocade)

    # Layer 2: Silk Cravat + Glowing Astral Star Pin (+0.028 proud)
    cravat_grid = []
    for iv in range(6):
        v = iv / 5.0
        y = 1.18 + v * 0.46
        cw = 0.052 if v < 0.75 else 0.040
        cravat_grid.append([(-cw, y), (0.0, y), (cw, y)])
    create_conformal_patch("Coat_Cravat", cravat_grid, z_offset_front=0.028, thickness=0.014, mat=coat_velvet)
    pin_z = torso_front_z(0.0, 1.44) + 0.035
    add_cyl("Cravat_PinSetting", (0.0, 1.44, pin_z), 0.026, 0.012, brass, vertices=8, axis="Z")
    add_sphere("Cravat_AstralGem", (0.0, 1.44, pin_z + 0.008), (0.018, 0.024, 0.012), astral_star, segments=12, rings=10)

    # Layer 3: Sculpted Conformal Peaked Lapels (+0.032 proud)
    for side, sx in [("L", -1), ("R", 1)]:
        lapel_grid = []
        rows_y = [1.02, 1.14, 1.26, 1.38, 1.50, 1.59]
        for idx_y, y in enumerate(rows_y):
            t_l = idx_y / (len(rows_y) - 1)
            x_in = sx * (0.032 + t_l * 0.165)
            x_out = sx * (0.135 + t_l * 0.195 - (0.032 if idx_y == len(rows_y) - 1 else 0.0))
            row_pts = []
            for ic in range(5):
                uc = ic / 4.0
                row_pts.append((x_in + uc * (x_out - x_in), y))
            lapel_grid.append(row_pts)
        create_conformal_patch(f"Coat_Lapel_{side}", lapel_grid, z_offset_front=0.032, thickness=0.018, mat=coat_velvet)

        trim_pts = []
        for r_pts in lapel_grid:
            ox, oy = r_pts[-1]
            trim_pts.append((ox, oy, torso_front_z(ox, oy) + 0.034))
        create_tube_curve(f"Coat_LapelGoldPiping_{side}", trim_pts, radius=0.0085, mat=brass_aged)

    # Layer 4: Double-Breasted Brass Buttons cleanly below Lapels (y = 0.64, 0.80, 0.96)
    for row_idx, by in enumerate([0.64, 0.80, 0.96]):
        for side, bx in [("L", -0.135), ("R", 0.135)]:
            bz = torso_front_z(bx, by) + 0.012
            add_cyl(f"Coat_ButtonBase_{side}_{row_idx}", (bx, by, bz), 0.034, 0.018, brass_aged, vertices=18, axis="Z")
            add_sphere(f"Coat_ButtonDome_{side}_{row_idx}", (bx, by, bz + 0.011), (0.025, 0.025, 0.014), brass, segments=14, rings=10)

    # Layer 5: Pocket Watch Chain & Pocket Welt (scaled cleanly to cinched waist!)
    chain_raw_xy = [
        (0.135, 0.80),
        (0.19, 0.73),
        (0.25, 0.72),
        (0.30, 0.77),
        (0.33, 0.87),
    ]
    chain_pts = [(cx, cy, torso_front_z(cx, cy) + 0.024) for (cx, cy) in chain_raw_xy]
    create_tube_curve("Watch_Chain", chain_pts, radius=0.009, mat=brass)
    pz_pkt = torso_front_z(0.33, 0.88) + 0.012
    add_box("Coat_PocketWelt", (0.33, 0.88, pz_pkt), (0.16, 0.028, 0.020), coat_velvet, bevel=0.005, rot_t3=(0.0, -0.34, 0.06))

    # Layer 6: Winged Astral Inspector Badge on left chest (x = 0.39, y = 1.32)
    bx_pin, by_pin = 0.39, 1.32
    bz_pin = torso_front_z(bx_pin, by_pin) + 0.024
    pin_rot = (0.0, 0.28, 0.0)
    add_cyl("Breast_BadgeMedallion", (bx_pin, by_pin, bz_pin), 0.040, 0.018, brass, vertices=8, axis="Z", rot_t3=pin_rot)
    add_box("Breast_BadgeWing", (bx_pin, by_pin, bz_pin - 0.003), (0.15, 0.024, 0.014), brass_aged, bevel=0.004, rot_t3=pin_rot)

    # Layer 7: High Stiffened Officer Collar (y = 1.66 .. 1.82)
    collar_profile = [
        (0.0, 1.66),
        (0.23, 1.66),
        (0.26, 1.68),
        (0.27, 1.81),
        (0.24, 1.82),
        (0.0, 1.81),
    ]
    create_lathe("Coat_HighCollar", collar_profile, (0.0, 0.0, 0.02), coat_velvet, segments=28, scale_xy=(1.06, 0.96))
    add_torus("Coat_CollarGoldRim", (0.0, 1.815, 0.02), 0.262, 0.011, brass, axis="Y", scale_xy=(1.06, 0.96))

    # Layer 8: Grand Gold-Fringed Shoulder Epaulettes + Heroic Proportional Arms!
    for side, sx in [("L", -1), ("R", 1)]:
        ex, ey, ez = sx * 0.57, 1.635, 0.01
        ep_tilt = (0.0, 0.0, sx * -0.16)
        add_box(f"Epaulette_Board_{side}", (ex, ey, ez), (0.44, 0.038, 0.21), coat_velvet, bevel=0.010, rot_t3=ep_tilt)
        add_box(f"Epaulette_GoldRim_{side}", (ex, ey + 0.018, ez), (0.46, 0.022, 0.23), brass, bevel=0.006, rot_t3=ep_tilt)
        add_cyl(f"Epaulette_InnerBtn_{side}", (sx * 0.38, ey + 0.055, ez), 0.024, 0.022, brass, vertices=14, axis="Y")
        for f_idx in range(-3, 4):
            fz = ez + f_idx * 0.028
            add_cyl(
                f"Epaulette_Fringe_{side}_{f_idx}",
                (sx * 0.79, ey - 0.052, fz),
                0.011,
                0.082,
                brass_aged,
                vertices=8,
                axis="Y",
            )

    # Sculpted Proportional Arms: Broad Deltoids -> Outward Elbows (clear negative space!) -> Flared Velvet Cuffs!
    add_sphere("Coat_Deltoid_R", (-0.71, 1.49, 0.02), (0.175, 0.185, 0.175), coat_wool, segments=22, rings=14)
    _, r_pos, r_tan, _, _, r_rad = create_smooth_sleeve(
        "Coat_Sleeve_R",
        [
            (-0.67, 1.49, 0.02, 0.168),
            (-0.83, 1.24, 0.07, 0.154),
            (-0.92, 0.94, 0.16, 0.138),
            (-0.83, 0.72, 0.36, 0.144),
            (-0.70, 0.56, 0.54, 0.164),
        ],
        mat=coat_wool,
        void_mat=void_shadow,
    )
    # Velvet & Gold Turnback Cuff Trim on Right Sleeve End
    add_torus("Sleeve_CuffGold_R", (-0.725, 0.595, 0.505), 0.162, 0.012, brass, axis="Z", rot_t3=(0.56, 0.52, 0.0))
    add_torus("Sleeve_CuffVelvet_R", (-0.705, 0.568, 0.532), 0.165, 0.020, coat_velvet, axis="Z", rot_t3=(0.56, 0.52, 0.0))

    add_sphere("Coat_Deltoid_L", (0.71, 1.49, 0.02), (0.175, 0.185, 0.175), coat_wool, segments=22, rings=14)
    create_smooth_sleeve(
        "Coat_Sleeve_L",
        [
            (0.67, 1.49, 0.02, 0.168),
            (0.83, 1.24, 0.07, 0.154),
            (0.92, 0.94, 0.16, 0.138),
            (0.83, 0.74, 0.35, 0.144),
            (0.70, 0.60, 0.52, 0.164),
        ],
        mat=coat_wool,
        void_mat=void_shadow,
    )
    add_torus("Sleeve_CuffGold_L", (0.725, 0.635, 0.485), 0.162, 0.012, brass, axis="Z", rot_t3=(0.54, -0.52, 0.0))
    add_torus("Sleeve_CuffVelvet_L", (0.705, 0.608, 0.512), 0.165, 0.020, coat_velvet, axis="Z", rot_t3=(0.54, -0.52, 0.0))

    # =========================================================================
    # 2. SHROUDED COSMIC HEAD, ASTROLABE ECLIPSE HALO & EYES ('Head_Root')
    # =========================================================================
    head_root = bpy.data.objects.new("Head_Root", None)
    head_root.location = t3(0.0, 1.94, 0.05)
    bpy.context.collection.objects.link(head_root)

    face_profile = [
        (0.0, -0.24),
        (0.22, -0.24),
        (0.23, -0.12),
        (0.29, -0.02),
        (0.32, 0.10),
        (0.31, 0.22),
        (0.20, 0.30),
        (0.0, 0.32),
    ]
    create_lathe("Head_ShadowVoid", face_profile, (0.0, 0.0, -0.03), void_shadow, segments=28, scale_xy=(0.94, 1.02), parent=head_root)

    # Tiny Constellation Star-Motes glimmering deep inside his abyssal face shadow!
    face_stars = [
        (-0.21, 0.05, 0.21, 0.008),
        (0.22, 0.04, 0.20, 0.008),
        (0.0, 0.07, 0.29, 0.007),
        (-0.07, -0.09, 0.26, 0.007),
        (0.08, -0.08, 0.26, 0.007),
    ]
    for fs_i, (fx, fy, fz, fr) in enumerate(face_stars):
        add_sphere(f"Face_StarMote_{fs_i}", (fx, fy, fz), (fr, fr, fr), astral_star, segments=8, rings=6, parent=head_root)

    # Hypnotic Concentric Glowing Cosmic Eyes + Four-Point Star Pupil!
    for side, sx in [("L", -1), ("R", 1)]:
        ex, ey, ez = sx * 0.132, -0.012, 0.302
        ey_rot = (0.0, sx * -0.18, sx * -0.06)
        add_cyl(f"Eye_IrisCore_{side}", (ex, ey, ez), 0.058, 0.010, eye_glow, vertices=24, axis="Z", rot_t3=ey_rot, parent=head_root)
        add_torus(f"Eye_OuterRing_{side}", (ex, ey, ez + 0.007), 0.070, 0.011, eye_ring_glow, axis="Z", rot_t3=ey_rot, parent=head_root)
        add_torus(f"Eye_InnerRing_{side}", (ex, ey, ez + 0.010), 0.034, 0.0045, astral_star, axis="Z", rot_t3=ey_rot, parent=head_root)
        add_box(f"Eye_PupilV_{side}", (ex, ey, ez + 0.014), (0.015, 0.056, 0.008), void_shadow, bevel=0.003, rot_t3=ey_rot, parent=head_root)
        add_box(f"Eye_PupilH_{side}", (ex, ey, ez + 0.014), (0.036, 0.010, 0.008), void_shadow, bevel=0.002, rot_t3=ey_rot, parent=head_root)

    # --- Rotating Celestial Astrolabe / Eclipse Halo Rings behind his Head! ---
    halo_outer = bpy.data.objects.new("CosmicHalo_Outer", None)
    halo_outer.parent = head_root
    halo_outer.location = t3(0.0, 0.10, -0.24)
    bpy.context.collection.objects.link(halo_outer)

    add_torus("Halo_OuterRing", (0.0, 0.0, 0.0), 0.68, 0.011, brass, axis="Z", parent=halo_outer)
    add_torus("Halo_OuterFine", (0.0, 0.0, -0.005), 0.74, 0.005, brass_aged, axis="Z", parent=halo_outer)
    for h_i in range(8):
        ang_h = (2.0 * math.pi * h_i) / 8.0
        ray_l = 0.14 if h_i % 2 == 0 else 0.08
        hx = math.cos(ang_h) * (0.68 + ray_l * 0.5)
        hy = math.sin(ang_h) * (0.68 + ray_l * 0.5)
        add_box(
            f"Halo_Ray_{h_i}",
            (hx, hy, 0.0),
            (ray_l, 0.014, 0.010),
            astral_gold if h_i % 2 == 0 else brass,
            bevel=0.002,
            rot_t3=(0.0, 0.0, ang_h),
            parent=halo_outer,
        )
        if h_i % 2 == 1:
            sx_h = math.cos(ang_h) * 0.74
            sy_h = math.sin(ang_h) * 0.74
            add_sphere(f"Halo_StarNode_{h_i}", (sx_h, sy_h, 0.004), (0.018, 0.018, 0.018), astral_star, segments=10, rings=8, parent=halo_outer)

    halo_inner = bpy.data.objects.new("CosmicHalo_Inner", None)
    halo_inner.parent = head_root
    halo_inner.location = t3(0.0, 0.10, -0.20)
    bpy.context.collection.objects.link(halo_inner)

    add_torus("Halo_InnerRing", (0.0, 0.0, 0.0), 0.52, 0.0085, astral_gold, axis="Z", parent=halo_inner)
    for c_i in range(4):
        ang_c = (2.0 * math.pi * c_i) / 4.0 + math.pi * 0.25
        cx_h = math.cos(ang_c) * 0.52
        cy_h = math.sin(ang_c) * 0.52
        add_sphere(f"Halo_InnerPearl_{c_i}", (cx_h, cy_h, 0.005), (0.020, 0.020, 0.014), astral_star, segments=10, rings=8, parent=halo_inner)

    # --- Unified Tilted 1920s Conductor Cap Group ---
    cap_grp = bpy.data.objects.new("Cap_Group", None)
    cap_grp.parent = head_root
    cap_grp.location = t3(0.0, 0.0, 0.0)
    cap_grp.rotation_euler = (0.09, 0.0, 0.0)
    bpy.context.collection.objects.link(cap_grp)

    cap_scale = (0.96, 1.06)
    band_profile = [
        (0.355, 0.128),
        (0.370, 0.130),
        (0.370, 0.226),
        (0.355, 0.228),
    ]
    create_lathe("Cap_VelvetBand", band_profile, (0.0, 0.0, 0.0), coat_velvet, segments=36, scale_xy=cap_scale, parent=cap_grp)
    add_torus("Cap_BandWeltBot", (0.0, 0.132, 0.0), 0.373, 0.009, brass, axis="Y", scale_xy=cap_scale, parent=cap_grp)
    add_torus("Cap_BandWeltTop", (0.0, 0.225, 0.0), 0.373, 0.009, brass_aged, axis="Y", scale_xy=cap_scale, parent=cap_grp)

    crown_profile = [
        (0.366, 0.224),
        (0.455, 0.355),
        (0.468, 0.375),
        (0.320, 0.405),
        (0.0, 0.412),
    ]
    create_lathe("Cap_Crown", crown_profile, (0.0, 0.0, 0.0), coat_wool, segments=36, scale_xy=cap_scale, parent=cap_grp)
    add_torus("Cap_CrownTopPiping", (0.0, 0.372, 0.0), 0.468, 0.010, brass, axis="Y", scale_xy=cap_scale, parent=cap_grp)
    create_crescent_visor("Cap_Visor", scale_xy=cap_scale, mat=visor_gloss, parent=cap_grp)

    for side, sx in [("L", -1), ("R", 1)]:
        ang_btn = sx * math.radians(68.0)
        bx_b = math.sin(ang_btn) * 0.374 * cap_scale[0]
        bz_b = math.cos(ang_btn) * 0.374 * cap_scale[1]
        add_cyl(f"Cap_SideBtn_{side}", (bx_b, 0.165, bz_b), 0.022, 0.022, brass, vertices=14, axis="X", parent=cap_grp)

    strap_pts = []
    for i in range(17):
        u = (i / 16.0) * 2.0 - 1.0
        ang = u * math.radians(68.0)
        r_s = 0.386
        strap_pts.append((math.sin(ang) * r_s * cap_scale[0], 0.165 - 0.018 * math.cos(u * math.pi * 0.5), math.cos(ang) * r_s * cap_scale[1]))
    create_tube_curve("Cap_ChinStrap", strap_pts, radius=0.011, mat=brass, parent=cap_grp)

    badge_y = 0.305
    badge_z = 0.472
    badge_pitch = (0.55, 0.0, 0.0)
    add_cyl("Cap_BadgeShield", (0.0, badge_y, badge_z), 0.066, 0.022, brass, vertices=8, axis="Z", rot_t3=badge_pitch, parent=cap_grp)
    add_sphere("Cap_BadgeGem", (0.0, badge_y - 0.006, badge_z + 0.014), (0.034, 0.044, 0.018), astral_star, segments=14, rings=10, rot_t3=badge_pitch, parent=cap_grp)

    for side, sx in [("L", -1), ("R", 1)]:
        for w_idx in range(3):
            w_len = 0.135 - w_idx * 0.026
            wy = badge_y + 0.024 - w_idx * 0.024
            ang_w = sx * (0.22 + (2 - w_idx) * 0.03)
            r_w = 0.455 - w_idx * 0.012
            wx = math.sin(ang_w) * r_w * cap_scale[0]
            wz = math.cos(ang_w) * r_w * cap_scale[1] + 0.024
            add_box(
                f"Cap_BadgeWing_{side}_{w_idx}",
                (wx, wy, wz),
                (w_len, 0.018, 0.014),
                brass if w_idx != 1 else brass_aged,
                bevel=0.003,
                rot_t3=(0.52, sx * 0.34, sx * 0.10),
                parent=cap_grp,
            )

    # =========================================================================
    # 3. LEVITATING RIGHT HAND + COSMIC ASTROLABE WRIST + PUNCHER ('RightHand_Root')
    # =========================================================================
    r_hand = bpy.data.objects.new("RightHand_Root", None)
    r_hand.location = t3(-0.60, 0.44, 0.72)
    bpy.context.collection.objects.link(r_hand)

    # Orbiting Golden Astrolabe Wrist Rings & Void Star bridging the phantom gap to sleeve!
    add_torus("RHand_Astrolabe1", (-0.04, 0.05, -0.10), 0.125, 0.008, astral_gold, axis="Z", rot_t3=(0.45, 0.35, 0.0), parent=r_hand)
    add_torus("RHand_Astrolabe2", (-0.04, 0.05, -0.10), 0.105, 0.006, brass, axis="Z", rot_t3=(-0.25, 0.65, 0.40), parent=r_hand)
    add_sphere("RHand_VoidWristCore", (-0.03, 0.03, -0.09), (0.036, 0.036, 0.055), cosmic_nebula, segments=14, rings=10, parent=r_hand)
    add_sphere("RHand_WristStar", (-0.03, 0.03, -0.09), (0.014, 0.014, 0.014), astral_star, segments=10, rings=8, parent=r_hand)

    # Proportional Sculpted Gauntlet Wrist & Palm (1.2x heroic scale!)
    add_cyl("RHand_GloveGauntlet", (-0.01, 0.01, -0.04), 0.098, 0.11, glove_leather, vertices=20, axis="Z", rot_t3=(0.18, 0.18, 0.0), parent=r_hand)
    add_torus("RHand_GauntletRim", (-0.02, 0.02, -0.09), 0.102, 0.008, brass_aged, axis="Z", rot_t3=(0.18, 0.18, 0.0), parent=r_hand)
    add_sphere("RHand_Palm", (0.0, -0.015, 0.045), (0.132, 0.088, 0.152), glove_leather, segments=20, rings=14, rot_t3=(0.0, 0.0, -0.28), parent=r_hand)

    for f_idx in range(4):
        fz = 0.125 - f_idx * 0.050
        fy = -0.015 - f_idx * 0.007
        add_box(
            f"RHand_Finger1_{f_idx}",
            (0.102, fy, fz),
            (0.088, 0.038, 0.040),
            glove_leather,
            bevel=0.010,
            rot_t3=(0.0, 0.0, -0.42),
            parent=r_hand,
        )
        add_box(
            f"RHand_Finger2_{f_idx}",
            (0.122, fy - 0.048, fz + 0.006),
            (0.080, 0.034, 0.036),
            glove_leather,
            bevel=0.009,
            rot_t3=(0.0, 0.0, -1.32),
            parent=r_hand,
        )
    add_box("RHand_Thumb", (-0.072, 0.038, 0.10), (0.095, 0.042, 0.042), glove_leather, bevel=0.010, rot_t3=(0.18, -0.36, 0.22), parent=r_hand)

    # --- THE ASTRAL SOUL TICKET PUNCHER ---
    add_box("Puncher_BodyPivot", (0.028, -0.012, 0.205), (0.082, 0.110, 0.14), brass, bevel=0.010, parent=r_hand)
    add_cyl("Puncher_HingePin", (0.028, -0.012, 0.205), 0.026, 0.098, brass_aged, vertices=14, axis="X", parent=r_hand)
    add_box("Puncher_UpperJaw", (0.028, 0.028, 0.340), (0.066, 0.040, 0.18), dark_steel, bevel=0.007, parent=r_hand)
    add_box("Puncher_LowerJaw", (0.028, -0.044, 0.340), (0.066, 0.036, 0.18), dark_steel, bevel=0.007, parent=r_hand)
    add_box("Puncher_JawCrest", (0.028, 0.052, 0.325), (0.048, 0.018, 0.14), brass, bevel=0.004, parent=r_hand)
    add_cyl("Puncher_SoulPin", (0.028, -0.004, 0.385), 0.017, 0.065, soul_gem, vertices=12, axis="Y", parent=r_hand)
    add_box("Puncher_HandleTop", (0.024, 0.014, 0.055), (0.040, 0.032, 0.19), brass_aged, bevel=0.006, rot_t3=(0.08, 0.0, 0.0), parent=r_hand)
    add_box("Puncher_HandleBot", (0.036, -0.044, 0.055), (0.040, 0.032, 0.19), brass_aged, bevel=0.006, rot_t3=(-0.10, 0.0, 0.0), parent=r_hand)

    # =========================================================================
    # 4. LEVITATING LEFT HAND — CONJURING ASTRAL ORB ('LeftHand_Root')
    # =========================================================================
    l_hand = bpy.data.objects.new("LeftHand_Root", None)
    l_hand.location = t3(0.60, 0.50, 0.70)
    bpy.context.collection.objects.link(l_hand)

    # Matching Orbiting Golden Astrolabe Wrist Rings & Void Core
    add_torus("LHand_Astrolabe1", (0.04, 0.05, -0.10), 0.125, 0.008, astral_gold, axis="Z", rot_t3=(0.45, -0.35, 0.0), parent=l_hand)
    add_torus("LHand_Astrolabe2", (0.04, 0.05, -0.10), 0.105, 0.006, brass, axis="Z", rot_t3=(-0.25, -0.65, -0.40), parent=l_hand)
    add_sphere("LHand_VoidWristCore", (0.03, 0.03, -0.09), (0.036, 0.036, 0.055), cosmic_nebula, segments=14, rings=10, parent=l_hand)
    add_sphere("LHand_WristStar", (0.03, 0.03, -0.09), (0.014, 0.014, 0.014), astral_star, segments=10, rings=8, parent=l_hand)

    # Upturned ExpressiveCosmic Gauntlet & Elongated Fingers cradling an Astral Soul Star!
    hand_pose = bpy.data.objects.new("LHand_PoseGrp", None)
    hand_pose.parent = l_hand
    hand_pose.rotation_euler = (-0.28, 0.15, -2.55)  # Palm turned gracefully upward-inward!
    bpy.context.collection.objects.link(hand_pose)

    add_cyl("LHand_GloveGauntlet", (0.0, 0.0, -0.04), 0.096, 0.11, glove_leather, vertices=20, axis="Z", parent=hand_pose)
    add_torus("LHand_GauntletRim", (0.0, 0.0, -0.09), 0.100, 0.008, brass_aged, axis="Z", parent=hand_pose)
    add_sphere("LHand_Palm", (0.0, -0.022, 0.055), (0.136, 0.070, 0.150), glove_leather, segments=20, rings=14, parent=hand_pose)

    finger_specs = [
        ("Index", -0.088, 0.145, 0.34),
        ("Middle", -0.028, 0.165, 0.28),
        ("Ring", 0.030, 0.155, 0.32),
        ("Pinky", 0.086, 0.128, 0.40),
    ]
    for fname, fx, flen, curl in finger_specs:
        add_sphere(f"LHand_{fname}_Knuckle", (fx, -0.028, 0.145), (0.024, 0.022, 0.024), glove_leather, segments=12, rings=8, parent=hand_pose)
        add_box(
            f"LHand_{fname}_P1",
            (fx, -0.042, 0.198),
            (0.036, 0.032, flen * 0.86),
            glove_leather,
            bevel=0.009,
            rot_t3=(curl, 0.0, 0.0),
            parent=hand_pose,
        )
        add_box(
            f"LHand_{fname}_P2",
            (fx, -0.088, 0.198 + flen * 0.62),
            (0.030, 0.028, flen * 0.76),
            glove_leather,
            bevel=0.008,
            rot_t3=(curl + 0.58, 0.0, 0.0),
            parent=hand_pose,
        )

    add_box("LHand_Thumb1", (-0.122, -0.052, 0.085), (0.040, 0.036, 0.11), glove_leather, bevel=0.009, rot_t3=(0.42, 0.38, 0.0), parent=hand_pose)
    add_box("LHand_Thumb2", (-0.145, -0.095, 0.155), (0.032, 0.030, 0.09), glove_leather, bevel=0.008, rot_t3=(0.78, 0.22, 0.0), parent=hand_pose)

    # Levitating Cosmic Astral Soul Star & Mini-Orbit Ring floating right above his open Left Palm!
    add_sphere("LHand_AstralSoulCore", (-0.04, 0.16, 0.12), (0.046, 0.046, 0.046), astral_star, segments=16, rings=12, parent=l_hand)
    add_torus("LHand_AstralSoulRing1", (-0.04, 0.16, 0.12), 0.095, 0.0055, astral_gold, axis="Y", rot_t3=(0.38, 0.0, 0.28), parent=l_hand)
    add_torus("LHand_AstralSoulRing2", (-0.04, 0.16, 0.12), 0.078, 0.0045, cosmic_nebula, axis="X", rot_t3=(0.0, 0.42, -0.35), parent=l_hand)

    out_path = get_output_path("public/models/props/conductor.glb")
    export_glb(out_path)


if __name__ == "__main__":
    build()
