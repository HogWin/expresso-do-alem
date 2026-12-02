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
  - 'RightHand_Root' at local Three.js (-0.60, 0.44, 0.64)
  - 'LeftHand_Root' at local Three.js (0.60, 0.50, 0.62)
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


def make_shadow_cloth_material(name: str, color=(0.008, 0.007, 0.010, 1.0), roughness: float = 0.97, metallic: float = 0.02, specular: float = 0.03, alpha: float = 1.0):
    """Ultra-matte soot/shadow material that drinks light like a faded memory rather than glossy plastic."""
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


def create_spectral_coat_vortex(shroud_mat, void_mat, wisp_mat):
    """Build a continuous, legless shadow-coat shroud that frays and dissolves into smoke & forgotten memory."""
    mesh = bpy.data.meshes.new("Ghost_ShadowShroud")
    obj = bpy.data.objects.new("Ghost_ShadowShroud", mesh)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, shroud_mat)

    bm = bmesh.new()
    color_layer = bm.loops.layers.color.new("Col")
    segs = 60
    v_steps = 28
    n = 2.5

    rings = []
    ring_alphas = []
    for iv in range(v_steps + 1):
        v = iv / v_steps  # 0 at waist (y=0.55) -> 1 at dissolved shadow tips
        # Subtle natural coat drape from waist, gently narrowing and curling forward into smoke
        flare = math.sin(v * math.pi * 0.45) * 0.12
        taper = max(0.10, 1.0 - (v ** 1.35) * 0.84)
        wx = (0.425 + flare) * taper
        dz = (0.245 + flare * 0.65) * taper

        cz_drift = 0.44 * (v ** 1.12)
        cx_swirl = 0.03 * math.sin(v * 2.8)

        ring = []
        row_a = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            # Organic frayed shadow-smoke tongues (irregular lengths, not uniform teeth)
            fray = (v ** 1.4) * (
                0.13 * math.sin(5.0 * ang + v * 1.4)
                + 0.09 * math.cos(8.0 * ang - v * 2.1)
                + 0.05 * math.sin(13.0 * ang + 0.7)
            )
            y = 0.55 - v * 1.38 + fray

            ang_tw = ang + (v ** 1.5) * 0.22
            ca_t, sa_t = math.cos(ang_tw), math.sin(ang_tw)
            dz_eff = dz * (0.82 if (sa_t < 0 and v > 0.22) else 1.0)

            rx = cx_swirl + wx * (abs(ca_t) ** (2.0 / n)) * (1.0 if ca_t >= 0 else -1.0)
            rz = cz_drift + dz_eff * (abs(sa_t) ** (2.0 / n)) * (1.0 if sa_t >= 0 else -1.0)

            ring.append(bm.verts.new(t3(rx, y, rz)))

            # Smooth vertex alpha fade: solid dark shadow at waist -> wispy transparent smoke at bottom
            wisp_mod = 0.5 + 0.5 * math.sin(5.0 * ang + v * 1.4)
            fade = max(0.0, 1.0 - (v ** 1.15) * (1.18 - 0.22 * wisp_mod))
            if v < 0.08:
                fade = 1.0
            row_a.append(min(1.0, fade))

        rings.append(ring)
        ring_alphas.append(row_a)

    for iv in range(v_steps):
        ra, rb = rings[iv], rings[iv + 1]
        aa, ab = ring_alphas[iv], ring_alphas[iv + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            face = bm.faces.new((ra[i], ra[ni], rb[ni], rb[i]))
            alphas = (aa[i], aa[ni], ab[ni], ab[i])
            for loop, a_val in zip(face.loops, alphas):
                loop[color_layer] = (0.006, 0.005, 0.008, a_val)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)

    # Hook BOTH vertex Color and Alpha into Principled BSDF so glTF 2.0 exports COLOR_0 (RGBA) + BLEND cleanly!
    nt = shroud_mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf and "Alpha" in bsdf.inputs:
        vc_node = nt.nodes.new("ShaderNodeVertexColor")
        vc_node.layer_name = "Col"
        nt.links.new(vc_node.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(vc_node.outputs["Alpha"], bsdf.inputs["Alpha"])

    # Inner deep-shadow core so the upper coat waist never looks hollow from steep angles
    void_pts = [
        (0.0, 0.50, 0.0, 1.0),
        (0.01, 0.20, 0.09, 0.80),
        (-0.01, -0.12, 0.20, 0.45),
        (0.0, -0.42, 0.30, 0.08),
    ]
    create_tube_curve("Shadow_InnerCore", void_pts, radius=0.20, mat=void_mat)

    # 8 Wispy Dark Soot/Smoke Filaments curling softly inside the fading hem (zero neon!)
    for t_idx in range(8):
        base_ang = (2.0 * math.pi * t_idx) / 8.0
        tendril_pts = []
        for s_i in range(6):
            sv = s_i / 5.0
            ang_s = base_ang + sv * 1.15 * (1 if t_idx % 2 == 0 else -1)
            rad_ring = 0.30 * (1.0 - sv * 0.72)
            tx = math.cos(ang_s) * rad_ring * 1.05
            tz = 0.12 + 0.34 * (sv ** 1.1) + math.sin(ang_s) * rad_ring * 0.65
            ty = 0.24 - sv * 1.08 - (t_idx % 3) * 0.06
            r_scale = max(0.04, (1.0 - sv * 0.94))
            tendril_pts.append((tx, ty, tz, r_scale))
        w_obj = create_tube_curve(f"Ghost_ShadowShroud_Wisp_{t_idx}", tendril_pts, radius=0.042, mat=wisp_mat)
        # Add fading vertex alpha to wisps as well
        bm_w = bmesh.new()
        bm_w.from_mesh(w_obj.data)
        cl_w = bm_w.loops.layers.color.new("Col")
        for f in bm_w.faces:
            for lp in f.loops:
                # Blender Z is Three.js Y
                vy = lp.vert.co.z
                fa = max(0.0, min(0.85, (vy - (-0.88)) / 1.10))
                lp[cl_w] = (0.010, 0.009, 0.012, fa)
        bm_w.to_mesh(w_obj.data)
        bm_w.free()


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
        bm.faces.new((back_v[r][-1], front_v[r][-1], front_v[r + 1][-1], back_v[r + 1][-1]))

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
    # Materials — Living Shadow & Vague Forgotten Memory Palette (1920s Soot, Ash & Oxidized Time)
    # =========================================================================
    coat_wool = make_shadow_cloth_material("Conductor_CoatWool", color=(0.008, 0.007, 0.010, 1.0), roughness=0.97, metallic=0.02, specular=0.035)
    shroud_smoke = make_shadow_cloth_material("Conductor_ShadowShroud", color=(0.006, 0.005, 0.008, 1.0), roughness=0.99, metallic=0.0, specular=0.01, alpha=0.96)
    coat_velvet = make_shadow_cloth_material("Conductor_CollarVelvet", color=(0.022, 0.011, 0.015, 1.0), roughness=0.94, metallic=0.02, specular=0.04)
    vest_brocade = make_shadow_cloth_material("Conductor_Vest", color=(0.015, 0.010, 0.013, 1.0), roughness=0.95, metallic=0.04, specular=0.04)
    brass = make_pbr_material("Conductor_TarnishedBronze", color=(0.28, 0.21, 0.12), metallic=0.68, roughness=0.56)
    brass_aged = make_pbr_material("Conductor_AshBronze", color=(0.16, 0.12, 0.08), metallic=0.58, roughness=0.68)
    dark_steel = make_pbr_material("Puncher_DarkSteel", color=(0.06, 0.055, 0.065), metallic=0.72, roughness=0.54)
    visor_gloss = make_shadow_cloth_material("Cap_ShadowVisor", color=(0.005, 0.004, 0.007, 1.0), roughness=0.42, metallic=0.08, specular=0.12)
    glove_leather = make_shadow_cloth_material("Glove_ShadowSoot", color=(0.010, 0.009, 0.013, 1.0), roughness=0.92, metallic=0.02, specular=0.04)
    void_shadow = make_shadow_cloth_material("Abyssal_FaceShadow", color=(0.002, 0.002, 0.003, 1.0), roughness=1.0, metallic=0.0, specular=0.0)

    # Faint, dusty forgotten-memory materials (no neon!)
    faint_memory_smoke = make_shadow_cloth_material(
        "Memory_AshWisp",
        color=(0.012, 0.010, 0.014, 1.0),
        roughness=1.0,
        metallic=0.0,
        specular=0.0,
        alpha=0.72,
    )
    nt_w = faint_memory_smoke.node_tree
    bsdf_w = nt_w.nodes.get("Principled BSDF")
    if bsdf_w and "Alpha" in bsdf_w.inputs:
        vc_w = nt_w.nodes.new("ShaderNodeVertexColor")
        vc_w.layer_name = "Col"
        nt_w.links.new(vc_w.outputs["Color"], bsdf_w.inputs["Base Color"])
        nt_w.links.new(vc_w.outputs["Alpha"], bsdf_w.inputs["Alpha"])

    faint_clock_relic = make_pbr_material(
        "Forgotten_ClockRelic",
        color=(0.20, 0.16, 0.10),
        metallic=0.55,
        roughness=0.64,
        emission=(0.22, 0.16, 0.08),
        emission_strength=0.28,
        alpha=0.46,
    )
    astral_star = make_pbr_material(
        "Memory_FadingEmber",
        color=(0.58, 0.48, 0.34),
        metallic=0.15,
        roughness=0.45,
        emission=(0.65, 0.50, 0.28),
        emission_strength=0.85,
    )
    astral_gold = make_pbr_material(
        "Memory_TarnishedGold",
        color=(0.32, 0.24, 0.14),
        metallic=0.62,
        roughness=0.52,
        emission=(0.28, 0.20, 0.09),
        emission_strength=0.35,
    )
    eye_glow = make_pbr_material(
        "Conductor_AmberEye",
        color=(0.94, 0.78, 0.48),
        metallic=0.0,
        roughness=0.22,
        emission=(0.92, 0.70, 0.34),
        emission_strength=2.1,
    )
    eye_ring_glow = make_pbr_material(
        "Conductor_AmberIris",
        color=(0.72, 0.48, 0.20),
        metallic=0.0,
        roughness=0.30,
        emission=(0.68, 0.40, 0.14),
        emission_strength=1.25,
    )
    soul_gem = make_pbr_material(
        "Soul_DimEmber",
        color=(0.48, 0.20, 0.12),
        metallic=0.2,
        roughness=0.40,
        emission=(0.55, 0.20, 0.10),
        emission_strength=0.95,
    )

    # =========================================================================
    # 1. V-TAPERED 1920s GREATCOAT & NON-OVERLAPPING CHEST DETAILS
    # =========================================================================
    create_tailored_torso("Coat_Torso", coat_wool)

    # Cinched Worn Belt at the Shadow Waist (y = 0.53)
    add_torus("Coat_WaistSash", (0.0, 0.53, 0.0), 0.422, 0.022, coat_velvet, axis="Y", scale_xy=(1.0, 0.59))
    buckle_z = torso_front_z(0.0, 0.53) + 0.022
    add_box("Coat_BeltBuckleOuter", (0.0, 0.53, buckle_z), (0.11, 0.072, 0.018), brass_aged, bevel=0.005)

    # Legless Dissolving Shadow-Coat Shroud & Soot Wisps (no neon tubes or bright dots!)
    create_spectral_coat_vortex(shroud_smoke, void_shadow, faint_memory_smoke)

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
        ex, ey, ez = sx * 0.61, 1.63, 0.015
        ep_tilt = (0.0, 0.0, sx * -0.18)
        add_box(f"Epaulette_Board_{side}", (ex, ey, ez), (0.48, 0.040, 0.23), coat_velvet, bevel=0.012, rot_t3=ep_tilt)
        add_box(f"Epaulette_GoldRim_{side}", (ex, ey + 0.018, ez), (0.50, 0.022, 0.25), brass, bevel=0.006, rot_t3=ep_tilt)
        add_cyl(f"Epaulette_InnerBtn_{side}", (sx * 0.40, ey + 0.056, ez), 0.024, 0.022, brass, vertices=14, axis="Y")
        for f_idx in range(-3, 4):
            fz = ez + f_idx * 0.030
            add_cyl(
                f"Epaulette_Fringe_{side}_{f_idx}",
                (sx * 0.84, ey - 0.058, fz),
                0.012,
                0.095,
                brass_aged,
                vertices=8,
                axis="Y",
            )

    # Sculpted Proportional Arms: Broad Deltoids -> Outward Elbows (clear negative space!) -> Flared Velvet Cuffs!
    def add_aligned_cuff_rings(prefix: str, end_pos, end_tan, end_r: float):
        quat = end_tan.to_track_quat("Z", "Y")
        bpy.ops.mesh.primitive_torus_add(
            major_segments=32,
            minor_segments=12,
            major_radius=end_r * 1.01,
            minor_radius=0.022,
            location=end_pos - end_tan * 0.014,
        )
        cuff_v = bpy.context.active_object
        cuff_v.name = f"{prefix}_Velvet"
        cuff_v.rotation_euler = quat.to_euler()
        set_smooth(cuff_v)
        assign_material(cuff_v, coat_velvet)

        bpy.ops.mesh.primitive_torus_add(
            major_segments=32,
            minor_segments=12,
            major_radius=end_r * 1.03,
            minor_radius=0.011,
            location=end_pos - end_tan * 0.046,
        )
        cuff_g = bpy.context.active_object
        cuff_g.name = f"{prefix}_Gold"
        cuff_g.rotation_euler = quat.to_euler()
        set_smooth(cuff_g)
        assign_material(cuff_g, brass)

    add_sphere("Coat_Deltoid_R", (-0.71, 1.49, 0.02), (0.175, 0.185, 0.175), coat_wool, segments=22, rings=14)
    _, r_pos, r_tan, _, _, r_rad = create_smooth_sleeve(
        "Coat_Sleeve_R",
        [
            (-0.67, 1.49, 0.02, 0.168),
            (-0.83, 1.24, 0.07, 0.154),
            (-0.92, 0.94, 0.16, 0.138),
            (-0.82, 0.72, 0.32, 0.144),
            (-0.68, 0.55, 0.48, 0.164),
        ],
        mat=coat_wool,
        void_mat=void_shadow,
    )
    add_aligned_cuff_rings("Sleeve_Cuff_R", r_pos, r_tan, r_rad)

    add_sphere("Coat_Deltoid_L", (0.71, 1.49, 0.02), (0.175, 0.185, 0.175), coat_wool, segments=22, rings=14)
    _, l_pos, l_tan, _, _, l_rad = create_smooth_sleeve(
        "Coat_Sleeve_L",
        [
            (0.67, 1.49, 0.02, 0.168),
            (0.83, 1.24, 0.07, 0.154),
            (0.92, 0.94, 0.16, 0.138),
            (0.82, 0.75, 0.31, 0.144),
            (0.68, 0.60, 0.46, 0.164),
        ],
        mat=coat_wool,
        void_mat=void_shadow,
    )
    add_aligned_cuff_rings("Sleeve_Cuff_L", l_pos, l_tan, l_rad)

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

    # Pure Abyssal Shadow Face (no polka-dot stars — only hypnotic pale-amber eyes peering out of darkness!)
    for side, sx in [("L", -1), ("R", 1)]:
        ex, ey, ez = sx * 0.132, -0.012, 0.302
        ey_rot = (0.0, sx * -0.18, sx * -0.06)
        add_cyl(f"Eye_IrisCore_{side}", (ex, ey, ez), 0.054, 0.010, eye_glow, vertices=24, axis="Z", rot_t3=ey_rot, parent=head_root)
        add_torus(f"Eye_OuterRing_{side}", (ex, ey, ez + 0.007), 0.068, 0.010, eye_ring_glow, axis="Z", rot_t3=ey_rot, parent=head_root)
        add_box(f"Eye_PupilV_{side}", (ex, ey, ez + 0.014), (0.015, 0.054, 0.008), void_shadow, bevel=0.003, rot_t3=ey_rot, parent=head_root)
        add_box(f"Eye_PupilH_{side}", (ex, ey, ez + 0.014), (0.032, 0.009, 0.008), void_shadow, bevel=0.002, rot_t3=ey_rot, parent=head_root)

    # --- Faint, Broken Station-Clock / Forgotten-Time Fragments hovering dimly behind his Head! ---
    halo_outer = bpy.data.objects.new("CosmicHalo_Outer", None)
    halo_outer.parent = head_root
    halo_outer.location = t3(0.0, 0.10, -0.26)
    bpy.context.collection.objects.link(halo_outer)

    # Broken/incomplete oxidized clock-dial arcs (4 discontinuous memory fragments rather than a bright wheel)
    for arc_idx, (a0_deg, a1_deg) in enumerate([(18, 72), (108, 164), (204, 248), (295, 342)]):
        arc_pts = []
        for s in range(9):
            ang_a = math.radians(a0_deg + (a1_deg - a0_deg) * (s / 8.0))
            arc_pts.append((math.cos(ang_a) * 0.68, math.sin(ang_a) * 0.68, 0.0))
        create_tube_curve(f"ClockRelic_OuterArc_{arc_idx}", arc_pts, radius=0.010, mat=faint_clock_relic, parent=halo_outer)

    for h_i in (0, 2, 3, 6, 8, 9, 11):  # Missing hour ticks — eroded by time!
        ang_h = (2.0 * math.pi * h_i) / 12.0
        ray_l = 0.11 if h_i % 3 == 0 else 0.065
        hx = math.cos(ang_h) * (0.68 + ray_l * 0.5)
        hy = math.sin(ang_h) * (0.68 + ray_l * 0.5)
        add_box(
            f"ClockRelic_Tick_{h_i}",
            (hx, hy, 0.0),
            (ray_l, 0.012 if h_i % 3 == 0 else 0.008, 0.008),
            faint_clock_relic,
            bevel=0.002,
            rot_t3=(0.0, 0.0, ang_h),
            parent=halo_outer,
        )

    halo_inner = bpy.data.objects.new("CosmicHalo_Inner", None)
    halo_inner.parent = head_root
    halo_inner.location = t3(0.0, 0.10, -0.22)
    bpy.context.collection.objects.link(halo_inner)

    # Two asymmetrical broken antique clock-hands drifting slowly in opposite sense
    add_box("ClockRelic_MinuteHand", (0.0, 0.27, 0.0), (0.016, 0.54, 0.008), faint_clock_relic, bevel=0.002, parent=halo_inner)
    add_box("ClockRelic_HourHand", (0.18, -0.10, 0.004), (0.38, 0.020, 0.008), faint_clock_relic, bevel=0.002, rot_t3=(0.0, 0.0, -0.52), parent=halo_inner)
    for arc_idx, (a0_deg, a1_deg) in enumerate([(40, 130), (215, 315)]):
        arc_pts = []
        for s in range(8):
            ang_a = math.radians(a0_deg + (a1_deg - a0_deg) * (s / 7.0))
            arc_pts.append((math.cos(ang_a) * 0.52, math.sin(ang_a) * 0.52, 0.0))
        create_tube_curve(f"ClockRelic_InnerArc_{arc_idx}", arc_pts, radius=0.007, mat=faint_clock_relic, parent=halo_inner)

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
    r_hand.location = t3(-0.60, 0.44, 0.64)
    bpy.context.collection.objects.link(r_hand)

    # Subtle Shadowy Smoke Tendrils bridging the phantom wrist gap (replaces bright gold rings)
    for w_i, (wx_o, wy_o) in enumerate([(-0.04, 0.04), (0.01, 0.06), (-0.06, 0.00)]):
        create_tube_curve(
            f"RHand_ShadowWristWisp_{w_i}",
            [(wx_o - 0.04, wy_o + 0.05, -0.15, 0.9), (wx_o, wy_o, -0.07, 0.5), (wx_o * 0.5, wy_o * 0.5, -0.02, 0.2)],
            radius=0.022,
            mat=void_shadow,
            parent=r_hand,
        )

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
    l_hand.location = t3(0.60, 0.50, 0.62)
    bpy.context.collection.objects.link(l_hand)

    # Matching Shadowy Smoke Tendrils bridging the left wrist gap
    for w_i, (wx_o, wy_o) in enumerate([(0.04, 0.04), (-0.01, 0.06), (0.06, 0.00)]):
        create_tube_curve(
            f"LHand_ShadowWristWisp_{w_i}",
            [(wx_o + 0.04, wy_o + 0.05, -0.15, 0.9), (wx_o, wy_o, -0.07, 0.5), (wx_o * 0.5, wy_o * 0.5, -0.02, 0.2)],
            radius=0.022,
            mat=void_shadow,
            parent=l_hand,
        )

    # Upturned Expressive Cosmic Gauntlet & Elongated Fingers cradling an Astral Soul Star!
    hand_pose = bpy.data.objects.new("LHand_PoseGrp", None)
    hand_pose.parent = l_hand
    hand_pose.rotation_mode = "YXZ"
    hand_pose.rotation_euler = (-0.22, 2.55, -0.18)  # Roll around forearm (Blender Y) -> pitch & yaw!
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

    # Tarnished Forgotten Pocket-Watch Relic hovering dimly above his upturned Left Palm!
    soul_orb_grp = bpy.data.objects.new("CosmicSoulOrb", None)
    soul_orb_grp.parent = l_hand
    soul_orb_grp.location = t3(-0.03, 0.15, 0.16)
    bpy.context.collection.objects.link(soul_orb_grp)

    add_cyl("LHand_ForgottenWatchCase", (0.0, 0.0, 0.0), 0.062, 0.018, brass_aged, vertices=24, axis="Y", rot_t3=(0.45, 0.0, 0.22), parent=soul_orb_grp)
    add_torus("LHand_ForgottenWatchRim", (0.0, 0.0, 0.0), 0.064, 0.007, brass, axis="Y", rot_t3=(0.45, 0.0, 0.22), parent=soul_orb_grp)
    add_cyl("LHand_ForgottenWatchDial", (0.0, 0.006, 0.0), 0.052, 0.010, void_shadow, vertices=22, axis="Y", rot_t3=(0.45, 0.0, 0.22), parent=soul_orb_grp)
    add_torus("LHand_WatchBow", (0.0, 0.028, -0.058), 0.018, 0.004, brass_aged, axis="Y", rot_t3=(0.45, 0.0, 0.22), parent=soul_orb_grp)
    add_sphere("LHand_MemoryEmber", (0.0, 0.025, 0.0), (0.016, 0.016, 0.016), astral_star, segments=12, rings=8, parent=soul_orb_grp)

    out_path = get_output_path("public/models/props/conductor.glb")
    export_glb(out_path)


if __name__ == "__main__":
    build()
