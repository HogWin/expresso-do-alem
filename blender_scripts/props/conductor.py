"""Eldritch 1920s Train Conductor ("O Bilheteiro") — Concept-Faithful Sculpt for Expresso do Além.

Directly inspired by the dark 1920s eldritch train conductor reference:
  - Towering, asymmetrical forward-hunched posture looming right over the mahogany table edge.
  - Dark weathered charcoal-slate 1920s trenchcoat with seamless hunched shoulders, buttoned epaulets,
    deep sculpted sleeve wrinkles, torn right-sleeve gash, 3D upturned storm collar & wide notched lapels.
  - Desiccated pale corpse-ash gaunt face: sharp sunken cheekbones, vertical jaw sinews, cavernous black eye
    sockets, gaping vertical abyssal void mouth, and two tiny razor-sharp bone-white pinpoint eyes.
  - Compact slouched, crumpled, torn 1920s conductor cap with flat tarnished rectangular plate (no white gem!)
    and battered notched leather visor.
  - Continuous gaunt skeletal/arachnid arms & hands:
      * Right hand (viewer's left) emerging from ragged cuff, gripping open-jawed rusted iron Ticket Pliers
        angled diagonally upward & inward across his chest.
      * Left hand (viewer's right) reaching down onto the mahogany table surface with 5 long, bony,
        tendon-ridged spider fingers arching at the knuckles and planting sharp dark claws on the wood.
  - Upper-right Abyssal Black Hole Eclipse rising clearly above the slouched cap, framed by a feathered
    smoky accretion disk and 6 spoked antique oxidized clockwork gears.

Preserved hierarchy for scene3d.js:
  - 'Head_Root', 'CosmicHalo_Outer', 'CosmicHalo_Inner', 'RightHand_Root', 'LeftHand_Root', 'CosmicSoulOrb',
    'Eye_Pinpoint_L/R', and 'Ghost_ShadowShroud*' prefix.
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
    color=(0.024, 0.026, 0.031, 1.0),
    roughness: float = 0.78,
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
        major_segments=44,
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
# Hunched Trenchcoat Torso & Deep Wrinkled Tattered Sleeves
# =============================================================================
TORSO_SECTIONS = [
    (0.28, 0.42, 0.25),
    (0.54, 0.43, 0.26),
    (0.84, 0.50, 0.30),
    (1.14, 0.62, 0.34),
    (1.40, 0.76, 0.36),
    (1.56, 0.74, 0.33),
    (1.68, 0.48, 0.26),
    (1.75, 0.24, 0.22),
]


def torso_lean_z(y: float) -> float:
    """Aggressive predatory forward hunch (+Z in Three.js) leaning over the table."""
    t = max(0.0, min(1.0, (y - 0.28) / (1.75 - 0.28)))
    return 0.36 * (t ** 1.32)


def torso_asym_x(y: float) -> float:
    """Right shoulder (-X, viewer's left) hunched slightly higher & shifted."""
    t = max(0.0, min(1.0, (y - 0.50) / 1.15))
    return -0.032 * math.sin(t * math.pi * 0.80)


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
    return 0.56, 0.30


def torso_front_z(x: float, y: float) -> float:
    wx, dz = sample_torso_dims(y)
    u = min(0.98, abs(x - torso_asym_x(y)) / max(1e-4, wx))
    n = 2.5
    return torso_lean_z(y) + dz * ((1.0 - (u ** n)) ** (1.0 / n))


def create_hunched_trenchcoat(name: str, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    segs = 52
    v_steps = 34
    y_min = TORSO_SECTIONS[0][0]
    y_max = TORSO_SECTIONS[-1][0]
    n = 2.4

    rings = []
    for iv in range(v_steps + 1):
        y = y_min + (iv / v_steps) * (y_max - y_min)
        wx, dz = sample_torso_dims(y)
        lean_z = torso_lean_z(y)
        off_x = torso_asym_x(y)
        ring = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            ca, sa = math.cos(ang), math.sin(ang)
            fold = 1.0 + 0.052 * math.sin(7.0 * ang + y * 5.8) + 0.028 * math.cos(13.0 * ang - y * 4.2)
            if sa > 0.48:
                fold = 1.0 + 0.018 * math.sin(6.0 * ang + y * 4.5)
            x = off_x + wx * fold * (abs(ca) ** (2.0 / n)) * (1.0 if ca >= 0 else -1.0)
            back_hunch = 0.08 * math.sin(((y - y_min) / (y_max - y_min)) * math.pi) if sa < 0 else 0.0
            z = lean_z + (dz * fold + back_hunch) * (abs(sa) ** (2.0 / n)) * (1.0 if sa >= 0 else -1.0)
            # Raise viewer's left shoulder (-X) noticeably like the reference pose!
            y_asym = y + (0.055 * max(0.0, -ca) if y > 1.22 else 0.0) - (0.028 * max(0.0, ca) if y > 1.22 else 0.0)
            ring.append(bm.verts.new(t3(x, y_asym, z)))
        rings.append(ring)

    for iv in range(v_steps):
        a, b = rings[iv], rings[iv + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((a[i], a[ni], b[ni], b[i]))

    top_c = bm.verts.new(t3(torso_asym_x(y_max), y_max, torso_lean_z(y_max)))
    bot_c = bm.verts.new(t3(0.0, y_min, 0.0))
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


def create_wrinkled_tattered_sleeve(name: str, ctrl_pts_xyzr, mat, void_mat):
    """Deeply wrinkled, battle-worn trenchcoat sleeve melting seamlessly from shoulder to ragged cuff."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    pts = [mathutils.Vector(t3(p[0], p[1], p[2])) for p in ctrl_pts_xyzr]
    rads = [p[3] for p in ctrl_pts_xyzr]

    dense_pts = []
    dense_rads = []
    sub = 9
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
        if side.length < 1e-4:
            side = mathutils.Vector((1.0, 0.0, 0.0))
        else:
            side.normalize()
        binorm = side.cross(tangent).normalized()

        # Deep accordion cloth bunching near elbow & forearm (faded near shoulder root for smooth join!)
        fold_env = min(1.0, u_along / 0.22)
        bunch = 1.0 + fold_env * 0.085 * math.sin(u_along * 28.0) * math.exp(-(((u_along - 0.52) / 0.34) ** 2))
        r = dense_rads[idx] * bunch
        ring = []
        for k in range(ring_segs):
            ang = (2.0 * math.pi * k) / ring_segs
            crease = 1.0 + fold_env * (
                0.095 * math.sin(5.0 * ang + u_along * 10.0)
                + 0.052 * math.cos(9.0 * ang - u_along * 6.5)
            )
            tear_extend = 0.0
            if u_along > 0.75:
                cuff_f = (u_along - 0.75) / 0.25
                tear_extend = cuff_f * (
                    0.072 * math.sin(6.0 * ang + 0.6)
                    + 0.045 * math.cos(11.0 * ang - 1.1)
                    + 0.028 * math.sin(17.0 * ang)
                )
            v_pos = pos + tangent * tear_extend + (side * math.cos(ang) + binorm * math.sin(ang)) * (r * crease)
            ring.append(bm.verts.new(v_pos))
        rings.append((ring, pos, tangent, side, binorm, r))

    for idx in range(len(rings) - 1):
        a = rings[idx][0]
        b = rings[idx + 1][0]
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
        v_pos = end_pos - end_tan * 0.05 + (end_side * math.cos(ang) + end_bin * math.sin(ang)) * (end_r * 0.68)
        lip_ring.append(bm.verts.new(v_pos))
    for k in range(ring_segs):
        nk = (k + 1) % ring_segs
        bm.faces.new((end_ring[k], end_ring[nk], lip_ring[nk], lip_ring[k]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj, max_angle_deg=48.0)
    assign_material(obj, mat)

    void_mesh = bpy.data.meshes.new(name + "_VoidCap")
    void_obj = bpy.data.objects.new(name + "_VoidCap", void_mesh)
    bpy.context.collection.objects.link(void_obj)
    bm_v = bmesh.new()
    vc = bm_v.verts.new(end_pos - end_tan * 0.06)
    vr = []
    for k in range(ring_segs):
        ang = (2.0 * math.pi * k) / ring_segs
        vr.append(bm_v.verts.new(end_pos - end_tan * 0.045 + (end_side * math.cos(ang) + end_bin * math.sin(ang)) * (end_r * 0.70)))
    for k in range(ring_segs):
        nk = (k + 1) % ring_segs
        bm_v.faces.new((vr[k], vr[nk], vc))
    bmesh.ops.recalc_face_normals(bm_v, faces=bm_v.faces)
    bm_v.to_mesh(void_mesh)
    bm_v.free()
    set_smooth(void_obj)
    assign_material(void_obj, void_mat)

    return obj


def create_spectral_coat_vortex(shroud_mat, wisp_mat):
    mesh = bpy.data.meshes.new("Ghost_ShadowShroud")
    obj = bpy.data.objects.new("Ghost_ShadowShroud", mesh)
    bpy.context.collection.objects.link(obj)
    assign_material(obj, shroud_mat)

    bm = bmesh.new()
    color_layer = bm.loops.layers.color.new("Col")
    segs = 56
    v_steps = 22
    n = 2.4

    rings = []
    ring_alphas = []
    for iv in range(v_steps + 1):
        v = iv / v_steps
        flare = math.sin(v * math.pi * 0.5) * 0.14
        taper = max(0.15, 1.0 - (v ** 1.4) * 0.75)
        wx = (0.43 + flare) * taper
        dz = (0.25 + flare * 0.65) * taper
        cz_drift = 0.18 * (v ** 1.1)

        ring = []
        row_a = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            fray = (v ** 1.35) * (0.12 * math.sin(5.0 * ang + v * 1.5) + 0.08 * math.cos(9.0 * ang - v * 2.0))
            y = 0.32 - v * 0.88 + fray
            ca_t, sa_t = math.cos(ang), math.sin(ang)
            rx = wx * (abs(ca_t) ** (2.0 / n)) * (1.0 if ca_t >= 0 else -1.0)
            rz = cz_drift + dz * (abs(sa_t) ** (2.0 / n)) * (1.0 if sa_t >= 0 else -1.0)
            ring.append(bm.verts.new(t3(rx, y, rz)))

            wisp_mod = 0.5 + 0.5 * math.sin(5.0 * ang + v * 1.4)
            fade = max(0.0, 1.0 - (v ** 1.12) * (1.18 - 0.22 * wisp_mod))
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
            for loop, a_val in zip(face.loops, (aa[i], aa[ni], ab[ni], ab[i])):
                loop[color_layer] = (0.02, 0.02, 0.026, a_val)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)

    nt = shroud_mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf and "Alpha" in bsdf.inputs:
        vc_node = nt.nodes.new("ShaderNodeVertexColor")
        vc_node.layer_name = "Col"
        nt.links.new(vc_node.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(vc_node.outputs["Alpha"], bsdf.inputs["Alpha"])

    for t_idx in range(5):
        base_ang = (2.0 * math.pi * t_idx) / 5.0
        tendril_pts = []
        for s_i in range(5):
            sv = s_i / 4.0
            ang_s = base_ang + sv * 0.8 * (1 if t_idx % 2 == 0 else -1)
            rad_ring = 0.34 * (1.0 - sv * 0.65)
            tx = math.cos(ang_s) * rad_ring
            tz = 0.06 + 0.16 * sv + math.sin(ang_s) * rad_ring * 0.6
            ty = 0.26 - sv * 0.72
            tendril_pts.append((tx, ty, tz, max(0.05, 1.0 - sv * 0.90)))
        w_obj = create_tube_curve(f"Ghost_ShadowShroud_Wisp_{t_idx}", tendril_pts, radius=0.035, mat=wisp_mat, smooth=True)
        bm_w = bmesh.new()
        bm_w.from_mesh(w_obj.data)
        cl_w = bm_w.loops.layers.color.new("Col")
        for f in bm_w.faces:
            for lp in f.loops:
                vy = lp.vert.co.z
                fa = max(0.0, min(0.75, (vy - (-0.55)) / 0.80))
                lp[cl_w] = (0.025, 0.025, 0.032, fa)
        bm_w.to_mesh(w_obj.data)
        bm_w.free()


def create_conformal_patch(name: str, quad_xy_grid, z_offset_front: float, thickness: float, mat):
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
        bm.faces.new((back_v[r][-1], front_v[r][-1], back_v[r + 1][-1], front_v[r + 1][-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(obj)
    assign_material(obj, mat)
    return obj


def create_corpse_gaunt_face(name: str, skin_mat, void_mat, parent=None):
    """Desiccated pale-ash skull face with sharp sunken cheekbones, vertical jaw sinews, and gaping black void mouth."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    segs = 52
    v_steps = 32

    profile = [
        (-0.36, 0.00, 0.02),
        (-0.34, 0.09, 0.05),
        (-0.24, 0.135, 0.06),
        (-0.12, 0.195, 0.035),
        (0.00, 0.245, 0.015),
        (0.08, 0.265, 0.020),
        (0.18, 0.275, -0.01),
        (0.26, 0.19, -0.02),
        (0.29, 0.00, -0.02),
    ]

    def sample_head(v_norm: float):
        y_target = -0.36 + v_norm * (0.29 - (-0.36))
        for i in range(len(profile) - 1):
            y0, r0, z0 = profile[i]
            y1, r1, z1 = profile[i + 1]
            if y0 <= y_target <= y1:
                t = (y_target - y0) / max(1e-5, y1 - y0)
                return y_target, r0 + t * (r1 - r0), z0 + t * (z1 - z0)
        return y_target, 0.21, 0.0

    rings = []
    for iv in range(v_steps + 1):
        vn = iv / v_steps
        y, rad, z_off = sample_head(vn)
        if rad <= 1e-4:
            rings.append([bm.verts.new(t3(0.0, y, z_off))])
            continue

        ring = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            sx = math.sin(ang)
            cz = math.cos(ang)
            rx = sx * rad * 0.85
            rz = cz * rad * 1.05 + z_off

            if cz > 0.08:
                frontness = (cz - 0.08) / 0.92
                mouth_y = math.exp(-(((y - (-0.15)) / 0.13) ** 2))
                mouth_x = math.exp(-((sx / 0.50) ** 2))
                rz -= 0.155 * frontness * mouth_y * mouth_x

                eye_y = math.exp(-(((y - 0.016) / 0.044) ** 2))
                eye_x = math.exp(-(((abs(sx) - 0.38) / 0.18) ** 2))
                rz -= 0.082 * frontness * eye_y * eye_x

                cheek = math.exp(-(((y - (-0.024)) / 0.046) ** 2)) * math.exp(-(((abs(sx) - 0.62) / 0.19) ** 2))
                brow = math.exp(-(((y - 0.068) / 0.028) ** 2)) * math.exp(-((sx / 0.72) ** 2))
                sinew = 0.022 * math.cos(sx * 24.0) * math.exp(-(((y - (-0.14)) / 0.11) ** 2)) * (1.0 - mouth_x * 0.75)
                rz += (0.056 * cheek + 0.048 * brow + sinew) * frontness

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
    set_smooth(obj, max_angle_deg=36.0)
    assign_material(obj, skin_mat)
    if parent is not None:
        obj.parent = parent

    add_sphere("Head_VoidCore", (0.0, -0.09, 0.155), (0.135, 0.205, 0.105), void_mat, segments=18, rings=14, parent=parent)
    for side, sx in [("L", -1), ("R", 1)]:
        add_sphere(f"Head_EyeSocketVoid_{side}", (sx * 0.092, 0.015, 0.212), (0.054, 0.038, 0.040), void_mat, segments=14, rings=10, parent=parent)
        create_tube_curve(
            f"Head_JawTendon_{side}",
            [
                (sx * 0.152, -0.01, 0.215, 1.0),
                (sx * 0.122, -0.14, 0.195, 0.85),
                (sx * 0.072, -0.28, 0.160, 0.60),
            ],
            radius=0.015,
            mat=skin_mat,
            smooth=True,
            parent=parent,
        )
        create_tube_curve(
            f"Head_InnerSinew_{side}",
            [
                (sx * 0.128, -0.04, 0.205, 0.9),
                (sx * 0.102, -0.16, 0.185, 0.75),
                (sx * 0.058, -0.27, 0.155, 0.50),
            ],
            radius=0.011,
            mat=skin_mat,
            smooth=True,
            parent=parent,
        )
    return obj


def create_slouched_crumpled_cap(cap_grp, coat_mat, band_mat, visor_mat, brass_aged, void_mat):
    """Compact, slouched, crumpled 1920s train conductor cap with torn gash & flat tarnished rectangular plate."""
    mesh = bpy.data.meshes.new("Cap_SlouchedCrown")
    obj = bpy.data.objects.new("Cap_SlouchedCrown", mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = cap_grp

    bm = bmesh.new()
    segs = 46
    profile = [
        (0.305, 0.100),
        (0.320, 0.112),
        (0.322, 0.190),
        (0.378, 0.255),
        (0.398, 0.298),
        (0.310, 0.318),
        (0.140, 0.312),
        (0.000, 0.302),
    ]

    rings = []
    for r, h in profile:
        if r <= 1e-5:
            rings.append([bm.verts.new(t3(0.01, h - 0.01, 0.02))])
            continue
        ring = []
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            sx = math.sin(ang)
            cz = math.cos(ang)
            slouch_y = 0.0
            crush_r = 1.0
            if h > 0.195:
                top_f = (h - 0.195) / 0.125
                slouch_y = top_f * (-0.045 * sx + 0.018 * math.cos(3.0 * ang + 0.5))
                crush_r = 1.0 + top_f * (0.075 * math.sin(2.0 * ang - 0.5) + 0.040 * math.cos(5.0 * ang))
            rx = sx * r * 0.95 * crush_r
            rz = cz * r * 1.07 * crush_r
            ry = h + slouch_y
            ring.append(bm.verts.new(t3(rx, ry, rz)))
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

    add_cyl("Cap_Band", (0.0, 0.150, 0.0), 0.324, 0.078, band_mat, vertices=38, axis="Y", parent=cap_grp)
    strap_pts = []
    for i in range(17):
        u = (i / 16.0) * 2.0 - 1.0
        ang = u * math.radians(66.0)
        strap_pts.append((math.sin(ang) * 0.333 * 0.95, 0.125 - 0.012 * math.cos(u * math.pi * 0.5), math.cos(ang) * 0.333 * 1.07))
    create_tube_curve("Cap_ChinStrap", strap_pts, radius=0.0085, mat=visor_mat, smooth=True, parent=cap_grp)

    # Flat curved rectangular tarnished brass Conductor Plate flush against Cap_Band (NO hotdog cylinder, NO white gem!)
    p_mesh = bpy.data.meshes.new("Cap_TarnishedPlate")
    p_obj = bpy.data.objects.new("Cap_TarnishedPlate", p_mesh)
    bpy.context.collection.objects.link(p_obj)
    p_obj.parent = cap_grp
    bm_p = bmesh.new()
    pu_steps = 10
    pv_vals = [0.132, 0.154, 0.176]
    f_grid, b_grid = [], []
    for pv in pv_vals:
        fr, br = [], []
        for iu in range(pu_steps + 1):
            u = (iu / pu_steps) * 2.0 - 1.0
            ang = u * math.radians(22.0)
            rf = 0.334
            rb = 0.323
            fr.append(bm_p.verts.new(t3(math.sin(ang) * rf * 0.95, pv, math.cos(ang) * rf * 1.07)))
            br.append(bm_p.verts.new(t3(math.sin(ang) * rb * 0.95, pv, math.cos(ang) * rb * 1.07)))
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
    add_bevel(p_obj, width=0.002, segments=1)
    assign_material(p_obj, brass_aged)

    # Torn fabric gash on upper-left of slouched crown (matching reference!)
    add_sphere("Cap_TornGashVoid", (-0.17, 0.295, 0.22), (0.052, 0.022, 0.042), void_mat, segments=12, rings=8, rot_t3=(0.25, 0.35, -0.25), parent=cap_grp)

    # Weathered, notched crescent leather visor
    v_mesh = bpy.data.meshes.new("Cap_Visor")
    v_obj = bpy.data.objects.new("Cap_Visor", v_mesh)
    bpy.context.collection.objects.link(v_obj)
    v_obj.parent = cap_grp
    bm_v = bmesh.new()
    u_steps, v_steps = 26, 6
    top_g, bot_g = [], []
    for iv in range(v_steps + 1):
        v = iv / v_steps
        r_in = 0.316
        rt, rb = [], []
        for iu in range(u_steps + 1):
            u = (iu / u_steps) * 2.0 - 1.0
            ang = u * math.radians(64.0)
            crescent = math.cos(u * math.pi * 0.5) ** 0.82
            notch = -0.032 * v if -0.58 < u < -0.34 else 0.0
            proj = (v * 0.168 + notch) * crescent
            r = r_in + proj
            x = math.sin(ang) * r * 0.95
            z = math.cos(ang) * r * 1.07
            y = 0.112 - proj * 0.29 + 0.007 * math.cos(u * math.pi * 0.5)
            rt.append(bm_v.verts.new(t3(x, y + 0.006, z)))
            rb.append(bm_v.verts.new(t3(x, y - 0.006, z)))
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


def create_feathered_accretion_disk(name: str, inner_r: float, outer_r: float, z_pos: float, mat, parent=None):
    """Flat, feathered smoky accretion vortex halo around the Black Hole (no plastic grey torus pipes!)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent

    bm = bmesh.new()
    cl = bm.loops.layers.color.new("Col")
    segs = 64
    r_steps = 8
    rings = []
    alphas = []
    for ir in range(r_steps + 1):
        u = ir / r_steps
        ring = []
        ra = []
        for k in range(segs):
            ang = (2.0 * math.pi * k) / segs
            swirl = 1.0 + 0.06 * math.sin(3.0 * ang - u * 4.5) + 0.04 * math.cos(5.0 * ang + u * 3.0)
            rad = (inner_r + u * (outer_r - inner_r)) * swirl
            ring.append(bm.verts.new(t3(math.cos(ang) * rad, math.sin(ang) * rad, z_pos)))
            # Peak smoky corona right near the black hole rim (u ~ 0.12), feathering smoothly to 0.0 at outer edge!
            rim_glow = math.sin(min(1.0, u / 0.15) * (math.pi * 0.5)) if u < 0.15 else (1.0 - (u - 0.15) / 0.85) ** 1.8
            wisp_var = 0.68 + 0.32 * math.sin(4.0 * ang - u * 5.0)
            ra.append(max(0.0, min(1.0, rim_glow * wisp_var * 0.58)))
        rings.append(ring)
        alphas.append(ra)

    for ir in range(r_steps):
        for k in range(segs):
            nk = (k + 1) % segs
            f = bm.faces.new((rings[ir][k], rings[ir][nk], rings[ir + 1][nk], rings[ir + 1][k]))
            for lp, av in zip(f.loops, (alphas[ir][k], alphas[ir][nk], alphas[ir + 1][nk], alphas[ir + 1][k])):
                lp[cl] = (0.14, 0.15, 0.18, av)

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
    tooth_h = outer_r * 0.115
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
            in_tooth = (idx % 4) in (1, 2)
            r_o = outer_r + (tooth_h if in_tooth else 0.0)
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
                in_tooth = (idx % 4) in (1, 2)
                r_o = outer_r + (tooth_h if in_tooth else 0.0)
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
        spoke_len = inner_r - hub_r + 0.015
        sx_c = center_t3[0] + math.cos(ang_sp) * mid_r
        sy_c = center_t3[1] + math.sin(ang_sp) * mid_r
        add_box(
            f"{name}_Spoke_{sp_i}",
            (sx_c, sy_c, center_t3[2]),
            (spoke_len, 0.014, thickness * 0.80),
            mat,
            bevel=0.002,
            rot_t3=(0.0, 0.0, ang_sp),
            parent=parent,
        )
    return obj


def build_bony_arachnid_finger(
    prefix: str,
    root_pos_t3,
    lengths,
    pitches,
    yaw: float,
    skin_mat,
    claw_mat,
    parent,
    width_base: float = 0.030,
):
    """Bony, desiccated pale-ash 3-segment spider finger with prominent knuckles & curved dark talon."""
    curr = mathutils.Vector(root_pos_t3)
    cum_pitch = 0.0
    cy, sy = math.cos(yaw), math.sin(yaw)

    for seg_i, (seg_len, d_pitch) in enumerate(zip(lengths, pitches)):
        cum_pitch += d_pitch
        kn_r = width_base * (0.68 - seg_i * 0.12)
        add_sphere(
            f"{prefix}_Knuckle{seg_i}",
            (curr.x, curr.y, curr.z),
            (kn_r, kn_r * 0.95, kn_r * 1.08),
            skin_mat,
            segments=12,
            rings=8,
            parent=parent,
        )
        cp, sp = math.cos(cum_pitch), math.sin(cum_pitch)
        dir_local = mathutils.Vector((sy * cp, -sp, cy * cp)).normalized()
        nxt = curr + dir_local * seg_len

        r_start = width_base * (0.50 - seg_i * 0.10)
        r_end = width_base * (0.38 - seg_i * 0.08)
        create_tube_curve(
            f"{prefix}_Bone{seg_i + 1}",
            [
                (curr.x, curr.y, curr.z, 1.0),
                (nxt.x, nxt.y, nxt.z, r_end / max(1e-4, r_start)),
            ],
            radius=r_start,
            mat=skin_mat,
            parent=parent,
        )
        curr = nxt

    claw_pitch = cum_pitch + 0.36
    cp, sp = math.cos(claw_pitch), math.sin(claw_pitch)
    claw_dir = mathutils.Vector((sy * cp, -sp, cy * cp)).normalized()
    p_mid = curr + claw_dir * 0.032
    claw_dir_tip = mathutils.Vector((sy * math.cos(claw_pitch + 0.24), -math.sin(claw_pitch + 0.24), cy * math.cos(claw_pitch + 0.24))).normalized()
    p_tip = p_mid + claw_dir_tip * 0.036
    create_tube_curve(
        f"{prefix}_Claw",
        [
            (curr.x, curr.y, curr.z, 1.0),
            (p_mid.x, p_mid.y, p_mid.z, 0.56),
            (p_tip.x, p_tip.y, p_tip.z, 0.05),
        ],
        radius=width_base * 0.32,
        mat=claw_mat,
        smooth=True,
        parent=parent,
    )


def build():
    reset_scene()

    # =========================================================================
    # Materials — Authentic Dark Charcoal Trenchcoat vs Pale Desiccated Corpse-Ash Skin
    # =========================================================================
    coat_wool = make_cloth_material(
        "Conductor_CoatWool",
        color=(0.025, 0.027, 0.032, 1.0),
        roughness=0.76,
        metallic=0.05,
        specular=0.24,
    )
    coat_lapel_dark = make_cloth_material(
        "Conductor_CollarVelvet",
        color=(0.015, 0.016, 0.020, 1.0),
        roughness=0.80,
        metallic=0.04,
        specular=0.18,
    )
    corpse_skin = make_cloth_material(
        "Conductor_CorpseSkin",
        color=(0.20, 0.185, 0.165, 1.0),
        roughness=0.72,
        metallic=0.02,
        specular=0.16,
    )
    claw_dark = make_pbr_material(
        "Claw_DarkKeratin",
        color=(0.028, 0.024, 0.022),
        metallic=0.22,
        roughness=0.38,
    )
    shroud_smoke = make_cloth_material(
        "Conductor_ShadowShroud",
        color=(0.018, 0.018, 0.024, 1.0),
        roughness=0.98,
        metallic=0.0,
        specular=0.02,
        alpha=0.95,
    )
    rusted_iron = make_pbr_material(
        "Puncher_RustedIron",
        color=(0.115, 0.064, 0.038),
        metallic=0.76,
        roughness=0.52,
    )
    brass_aged = make_pbr_material(
        "Conductor_AshBronze",
        color=(0.105, 0.072, 0.042),
        metallic=0.68,
        roughness=0.58,
    )
    visor_leather = make_cloth_material(
        "Cap_WeatheredVisor",
        color=(0.016, 0.015, 0.019, 1.0),
        roughness=0.42,
        metallic=0.08,
        specular=0.28,
    )
    void_shadow = make_cloth_material(
        "Abyssal_FaceShadow",
        color=(0.0005, 0.0005, 0.0008, 1.0),
        roughness=1.0,
        metallic=0.0,
        specular=0.0,
    )

    faint_memory_smoke = make_cloth_material(
        "Memory_AshWisp",
        color=(0.025, 0.025, 0.032, 1.0),
        roughness=1.0,
        metallic=0.0,
        specular=0.0,
        alpha=0.60,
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
        color=(0.095, 0.068, 0.042),
        metallic=0.65,
        roughness=0.60,
        emission=(0.04, 0.03, 0.018),
        emission_strength=0.14,
        alpha=0.72,
    )
    vortex_haze = make_pbr_material(
        "Eclipse_PaleCorona",
        color=(0.14, 0.15, 0.18),
        metallic=0.0,
        roughness=0.95,
        emission=(0.12, 0.13, 0.16),
        emission_strength=0.35,
        alpha=0.45,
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
        emission_strength=0.22,
        alpha=0.10,
    )
    bone_eye_glow = make_pbr_material(
        "Conductor_BoneEye",
        color=(0.96, 0.98, 0.94),
        metallic=0.0,
        roughness=0.10,
        emission=(0.96, 0.98, 0.92),
        emission_strength=6.5,
    )

    # =========================================================================
    # 1. HUNCHED WEATHERED TRENCHCOAT, STORM COLLAR & SEAMLESS WRINKLED ARMS
    # =========================================================================
    create_hunched_trenchcoat("Coat_Torso", coat_wool)
    create_spectral_coat_vortex(shroud_smoke, faint_memory_smoke)

    # Dark inner shirt/tie + metallic skull-brooch pin inside open trenchcoat throat
    tie_grid = []
    for iv in range(6):
        v = iv / 5.0
        y = 1.15 + v * 0.48
        cw = 0.055 if v < 0.7 else 0.042
        tie_grid.append([(-cw, y), (0.0, y), (cw, y)])
    create_conformal_patch("Coat_Tie", tie_grid, z_offset_front=0.016, thickness=0.014, mat=visor_leather)
    pin_z = torso_front_z(0.0, 1.48) + 0.028
    add_sphere("Tie_SkullPin", (0.0, 1.48, pin_z), (0.018, 0.022, 0.013), brass_aged, segments=12, rings=10)

    # Wide Notched Trenchcoat Lapels with Corner Rivets
    for side, sx in [("L", -1), ("R", 1)]:
        lapel_grid = []
        rows_y = [0.88, 1.06, 1.24, 1.39, 1.51]
        for idx_y, y in enumerate(rows_y):
            t_l = idx_y / (len(rows_y) - 1)
            x_in = sx * (0.022 + t_l * 0.165)
            x_out = sx * (0.145 + t_l * 0.285)
            lapel_grid.append([(x_in + (ic / 4.0) * (x_out - x_in), y) for ic in range(5)])
        create_conformal_patch(f"Coat_Lapel_{side}", lapel_grid, z_offset_front=0.028, thickness=0.020, mat=coat_lapel_dark)

        rx_b, ry_b = sx * 0.36, 1.46
        add_cyl(f"Lapel_Rivet_{side}", (rx_b, ry_b, torso_front_z(rx_b, ry_b) + 0.040), 0.015, 0.012, brass_aged, vertices=12, axis="Z")

    # 3D Upturned Trenchcoat Storm Collar wrapping behind neck & flaring into sharp collar wings on both sides!
    collar_mesh = bpy.data.meshes.new("Coat_StormCollar")
    collar_obj = bpy.data.objects.new("Coat_StormCollar", collar_mesh)
    bpy.context.collection.objects.link(collar_obj)
    bm_c = bmesh.new()
    c_segs = 26
    collar_lean_z = torso_lean_z(1.68) + 0.03
    arc_angles = [math.radians(34.0 + (292.0 * i) / c_segs) for i in range(c_segs + 1)]
    b_in, b_out, t_in, t_out = [], [], [], []
    for i, ang in enumerate(arc_angles):
        sx_a, cz_a = math.sin(ang), math.cos(ang)
        end_flare = 1.0 + 0.28 * max(0.0, cz_a)
        h_top = 1.85 - 0.08 * max(0.0, cz_a)
        h_bot = 1.62 - 0.09 * max(0.0, cz_a)
        b_in.append(bm_c.verts.new(t3(sx_a * 0.225, h_bot, collar_lean_z + cz_a * 0.22)))
        b_out.append(bm_c.verts.new(t3(sx_a * 0.250, h_bot, collar_lean_z + cz_a * 0.245)))
        t_in.append(bm_c.verts.new(t3(sx_a * 0.285 * end_flare, h_top, collar_lean_z + cz_a * 0.28 * end_flare + 0.02)))
        t_out.append(bm_c.verts.new(t3(sx_a * 0.312 * end_flare, h_top, collar_lean_z + cz_a * 0.305 * end_flare + 0.02)))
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
    assign_material(collar_obj, coat_wool)

    # Double-Breasted Tarnished Buttons
    for row_idx, by in enumerate([0.48, 0.66, 0.84]):
        for side, bx in [("L", -0.125), ("R", 0.125)]:
            bz = torso_front_z(bx, by) + 0.014
            add_cyl(f"Coat_Button_{side}_{row_idx}", (bx, by, bz), 0.026, 0.015, brass_aged, vertices=16, axis="Z")

    # Curved Cloth Trenchcoat Shoulder Straps + Button (blending shoulder seam cleanly!)
    for side, sx in [("L", -1), ("R", 1)]:
        y_hi = 1.63 if sx < 0 else 1.56
        y_lo = 1.55 if sx < 0 else 1.48
        z_sh = torso_lean_z(1.56) + (0.04 if sx < 0 else 0.01)
        strap_curve_pts = [
            (sx * 0.36, y_hi + 0.02, z_sh, 0.85),
            (sx * 0.56, (y_hi + y_lo) * 0.5 + 0.025, z_sh + 0.01, 1.0),
            (sx * 0.76, y_lo, z_sh + 0.03, 0.90),
        ]
        s_obj = create_tube_curve(f"Shoulder_Strap_{side}", strap_curve_pts, radius=0.042, mat=coat_lapel_dark, smooth=True)
        s_obj.scale = (1.0, 1.15, 0.36)
        bpy.context.view_layer.objects.active = s_obj
        s_obj.select_set(True)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        s_obj.select_set(False)
        add_cyl(f"Shoulder_StrapBtn_{side}", (sx * 0.40, y_hi + 0.038, z_sh), 0.019, 0.015, brass_aged, vertices=14, axis="Y")

    # RIGHT ARM (-X, viewer's left): Starts INSIDE shoulder -> sharp hunched elbow -> forearm angled toward chest/table!
    create_wrinkled_tattered_sleeve(
        "Coat_Sleeve_R",
        [
            (-0.48, 1.52, 0.24, 0.195),
            (-0.78, 1.50, 0.30, 0.186),
            (-1.08, 1.34, 0.40, 0.168),
            (-1.20, 1.08, 0.52, 0.155),
            (-1.02, 0.86, 0.60, 0.146),
            (-0.82, 0.72, 0.64, 0.138),
        ],
        mat=coat_wool,
        void_mat=void_shadow,
    )
    add_sphere("Sleeve_TearHole_R", (-0.98, 1.35, 0.52), (0.058, 0.032, 0.028), void_shadow, segments=12, rings=8, rot_t3=(0.2, 0.3, -0.4))

    # LEFT ARM (+X, viewer's right): Starts INSIDE shoulder -> sweeps outward & down to wrist above mahogany table!
    create_wrinkled_tattered_sleeve(
        "Coat_Sleeve_L",
        [
            (0.48, 1.45, 0.21, 0.190),
            (0.76, 1.40, 0.27, 0.180),
            (1.04, 1.16, 0.38, 0.162),
            (1.14, 0.88, 0.48, 0.150),
            (1.00, 0.68, 0.55, 0.140),
            (0.84, 0.54, 0.58, 0.134),
        ],
        mat=coat_wool,
        void_mat=void_shadow,
    )

    # =========================================================================
    # 2. GAUNT CORPSE FACE, SLOUCHED CAP & UPPER-RIGHT ECLIPSE VORTEX ('Head_Root')
    # =========================================================================
    head_root = bpy.data.objects.new("Head_Root", None)
    head_root.location = t3(-0.03, 1.94, 0.44)
    bpy.context.collection.objects.link(head_root)

    create_corpse_gaunt_face("Head_ShadowVoid", corpse_skin, void_shadow, parent=head_root)
    add_cyl("Head_GauntNeck", (0.0, -0.30, -0.02), 0.105, 0.24, corpse_skin, vertices=16, axis="Y", parent=head_root)

    # Tiny, razor-sharp bone-white pinpoint eyes ('Eye_Pinpoint_L/R' — zero cartoon look!)
    for side, sx in [("L", -1), ("R", 1)]:
        ex, ey, ez = sx * 0.092, 0.010, 0.246
        add_sphere(
            f"Eye_Pinpoint_{side}",
            (ex, ey, ez),
            (0.0105, 0.0085, 0.0090),
            bone_eye_glow,
            segments=12,
            rings=8,
            rot_t3=(0.04, sx * -0.14, sx * -0.16),
            parent=head_root,
        )

    # Compact, Slouched & Torn 1920s Conductor Cap
    cap_grp = bpy.data.objects.new("Cap_Group", None)
    cap_grp.parent = head_root
    cap_grp.location = t3(0.0, 0.015, 0.02)
    cap_grp.rotation_euler = rot_from_t3(0.10, -0.04, -0.05)
    bpy.context.collection.objects.link(cap_grp)
    create_slouched_crumpled_cap(cap_grp, coat_wool, coat_lapel_dark, visor_leather, brass_aged, void_shadow)

    # --- UPPER-RIGHT BLACK HOLE ECLIPSE + FEATHERED SMOKY VORTEX + 6 SPOKED CLOCKWORK GEARS ---
    halo_outer = bpy.data.objects.new("CosmicHalo_Outer", None)
    halo_outer.parent = head_root
    halo_outer.location = t3(0.28, 0.54, -0.58)
    bpy.context.collection.objects.link(halo_outer)

    add_cyl("Eclipse_BlackDisc", (0.0, 0.0, -0.015), 0.39, 0.016, void_shadow, vertices=52, axis="Z", parent=halo_outer)
    create_feathered_accretion_disk("Eclipse_SmokyDisk", inner_r=0.37, outer_r=0.82, z_pos=-0.025, mat=vortex_haze, parent=halo_outer)

    create_spoked_clock_gear(
        "ClockRelic_Gear_UL1",
        (-0.54, -0.06, -0.035),
        outer_r=0.24,
        inner_r=0.185,
        hub_r=0.06,
        thickness=0.018,
        teeth=16,
        missing_ranges_deg=[],
        mat=faint_clock_relic,
        spokes=6,
        rot_z=0.2,
        parent=halo_outer,
    )
    create_spoked_clock_gear(
        "ClockRelic_Gear_UL2",
        (-0.34, 0.30, -0.040),
        outer_r=0.21,
        inner_r=0.16,
        hub_r=0.052,
        thickness=0.016,
        teeth=14,
        missing_ranges_deg=[(120, 175)],
        mat=brass_aged,
        spokes=5,
        rot_z=0.6,
        parent=halo_outer,
    )
    create_spoked_clock_gear(
        "ClockRelic_Gear_R1",
        (0.44, -0.18, -0.035),
        outer_r=0.22,
        inner_r=0.168,
        hub_r=0.055,
        thickness=0.016,
        teeth=15,
        missing_ranges_deg=[(20, 75)],
        mat=faint_clock_relic,
        spokes=5,
        rot_z=-0.4,
        parent=halo_outer,
    )

    halo_inner = bpy.data.objects.new("CosmicHalo_Inner", None)
    halo_inner.parent = head_root
    halo_inner.location = t3(0.28, 0.54, -0.52)
    bpy.context.collection.objects.link(halo_inner)

    create_spoked_clock_gear(
        "ClockRelic_Gear_Top",
        (-0.08, 0.44, 0.0),
        outer_r=0.16,
        inner_r=0.12,
        hub_r=0.042,
        thickness=0.015,
        teeth=12,
        missing_ranges_deg=[],
        mat=brass_aged,
        spokes=4,
        rot_z=0.4,
        parent=halo_inner,
    )
    create_spoked_clock_gear(
        "ClockRelic_Gear_R2",
        (0.45, 0.15, 0.005),
        outer_r=0.145,
        inner_r=0.105,
        hub_r=0.038,
        thickness=0.014,
        teeth=11,
        missing_ranges_deg=[],
        mat=faint_clock_relic,
        spokes=4,
        rot_z=-0.3,
        parent=halo_inner,
    )
    create_spoked_clock_gear(
        "ClockRelic_Gear_BotR",
        (0.24, -0.42, 0.005),
        outer_r=0.18,
        inner_r=0.135,
        hub_r=0.048,
        thickness=0.015,
        teeth=13,
        missing_ranges_deg=[(210, 275)],
        mat=brass_aged,
        spokes=5,
        rot_z=0.15,
        parent=halo_inner,
    )

    # =========================================================================
    # 3. CONTINUOUS GAUNT RIGHT HAND + DIAGONAL OPEN-JAW TICKET PLIERS ('RightHand_Root')
    # =========================================================================
    r_hand = bpy.data.objects.new("RightHand_Root", None)
    r_hand.location = t3(-0.64, 0.62, 0.68)
    bpy.context.collection.objects.link(r_hand)

    # Bony pale corpse-ash forearm bridge emerging smoothly from Coat_Sleeve_R cuff (-0.82, 0.72, 0.64)
    create_tube_curve(
        "RHand_BonyForearm",
        [(-0.20, 0.12, -0.06, 1.15), (-0.09, 0.05, -0.02, 0.94), (0.0, 0.0, 0.02, 0.86)],
        radius=0.058,
        mat=corpse_skin,
        smooth=True,
        parent=r_hand,
    )

    # Open-Jawed Rusted 1920s Iron Ticket Pliers angled diagonally UP & RIGHT (+X, +Y) across his chest!
    # Built directly in clean Three.js local coordinates under r_hand so silhouette matches reference 1:1!
    pliers = bpy.data.objects.new("Puncher_PliersGrp", None)
    pliers.parent = r_hand
    pliers.location = t3(0.06, -0.02, 0.12)
    bpy.context.collection.objects.link(pliers)

    # Diagonal axis angle (+36 deg up-right in XY plane, slightly forward in Z)
    ang_p = math.radians(34.0)
    add_cyl("Puncher_PivotPin", (0.14, 0.09, 0.01), 0.032, 0.044, brass_aged, vertices=16, axis="Z", parent=pliers)
    # Two long curved iron handles gripped in his bony fist (extending down-left from pivot!)
    create_tube_curve(
        "Puncher_HandleUpper",
        [(0.14, 0.10, 0.01, 1.0), (0.0, 0.03, 0.0, 0.92), (-0.15, -0.04, -0.01, 0.82), (-0.28, -0.10, -0.02, 0.70)],
        radius=0.020,
        mat=rusted_iron,
        smooth=True,
        parent=pliers,
    )
    create_tube_curve(
        "Puncher_HandleLower",
        [(0.14, 0.08, 0.01, 1.0), (0.01, -0.03, 0.0, 0.92), (-0.12, -0.14, -0.01, 0.82), (-0.23, -0.24, -0.02, 0.70)],
        radius=0.020,
        mat=rusted_iron,
        smooth=True,
        parent=pliers,
    )
    # Wide-open notched iron ticket-punching jaws jutting diagonally up-right in front of his dark coat!
    add_box(
        "Puncher_UpperJaw",
        (0.24, 0.19, 0.01),
        (0.21, 0.036, 0.032),
        rusted_iron,
        bevel=0.005,
        rot_t3=(0.0, 0.0, ang_p + 0.24),
        parent=pliers,
    )
    add_box(
        "Puncher_LowerJaw",
        (0.26, 0.12, 0.01),
        (0.21, 0.034, 0.032),
        rusted_iron,
        bevel=0.005,
        rot_t3=(0.0, 0.0, ang_p - 0.22),
        parent=pliers,
    )
    add_box(
        "Puncher_JawTipUpper",
        (0.32, 0.23, 0.01),
        (0.055, 0.028, 0.032),
        rusted_iron,
        bevel=0.004,
        rot_t3=(0.0, 0.0, ang_p - 0.15),
        parent=pliers,
    )
    add_box(
        "Puncher_JawTipLower",
        (0.34, 0.14, 0.01),
        (0.055, 0.028, 0.032),
        rusted_iron,
        bevel=0.004,
        rot_t3=(0.0, 0.0, ang_p + 0.18),
        parent=pliers,
    )
    add_cyl("Puncher_ToothPin", (0.29, 0.20, 0.01), 0.008, 0.026, brass_aged, vertices=10, axis="Y", rot_t3=(0.0, 0.0, ang_p), parent=pliers)

    # Bony Right Hand gripping around the pliers handles (dorsal hand + tendons facing viewer!)
    r_pose = bpy.data.objects.new("RHand_PoseGrp", None)
    r_pose.parent = r_hand
    r_pose.location = t3(0.0, 0.0, 0.04)
    r_pose.rotation_euler = rot_from_t3(0.25, 0.42, -0.32)
    bpy.context.collection.objects.link(r_pose)

    add_sphere("RHand_BonyPalm", (0.0, -0.01, 0.055), (0.088, 0.052, 0.125), corpse_skin, segments=18, rings=12, parent=r_pose)
    for td_x in (-0.042, -0.012, 0.018, 0.048):
        create_tube_curve(
            f"RHand_Tendon_{td_x:.2f}",
            [(td_x * 0.5, 0.030, -0.02), (td_x, 0.026, 0.13)],
            radius=0.0075,
            mat=corpse_skin,
            parent=r_pose,
        )

    r_fingers = [
        ("Index", (-0.052, 0.004, 0.150), (0.095, 0.078, 0.058), (0.42, 0.85, 0.78), 0.14),
        ("Middle", (-0.015, 0.002, 0.160), (0.105, 0.084, 0.062), (0.48, 0.92, 0.82), 0.04),
        ("Ring", (0.022, -0.004, 0.150), (0.096, 0.078, 0.058), (0.52, 0.95, 0.85), -0.05),
        ("Pinky", (0.058, -0.010, 0.132), (0.082, 0.066, 0.050), (0.56, 0.98, 0.86), -0.14),
    ]
    for fname, rpos, lens, pitches, fyaw in r_fingers:
        build_bony_arachnid_finger(f"RHand_{fname}", rpos, lens, pitches, fyaw, corpse_skin, claw_dark, r_pose, width_base=0.026)

    build_bony_arachnid_finger(
        "RHand_Thumb",
        (-0.078, -0.012, 0.068),
        (0.082, 0.068, 0.052),
        (0.22, 0.58, 0.52),
        0.52,
        corpse_skin,
        claw_dark,
        r_pose,
        width_base=0.028,
    )

    # =========================================================================
    # 4. GROUNDED ARACHNID LEFT HAND CRAWLING ON TABLE EDGE ('LeftHand_Root')
    # =========================================================================
    # At y_local = 0.35, when Conductor is placed at world Y = -0.40 (scale 1.18),
    # LeftHand_Root sits right on the mahogany table top (world Y = +0.01) in full view!
    l_hand = bpy.data.objects.new("LeftHand_Root", None)
    l_hand.location = t3(0.76, 0.35, 0.62)
    bpy.context.collection.objects.link(l_hand)

    # Continuous bony pale forearm emerging smoothly from Coat_Sleeve_L cuff (0.84, 0.54, 0.58)
    create_tube_curve(
        "LHand_BonyForearm",
        [(0.09, 0.21, -0.06, 1.15), (0.04, 0.11, -0.03, 0.95), (0.0, 0.03, 0.0, 0.84)],
        radius=0.056,
        mat=corpse_skin,
        smooth=True,
        parent=l_hand,
    )

    hand_pose = bpy.data.objects.new("LHand_PoseGrp", None)
    hand_pose.parent = l_hand
    hand_pose.rotation_euler = rot_from_t3(0.04, -0.08, 0.0)
    bpy.context.collection.objects.link(hand_pose)

    add_sphere("LHand_BonyPalm", (0.0, 0.042, 0.075), (0.108, 0.042, 0.135), corpse_skin, segments=18, rings=12, parent=hand_pose)
    for td_x in (-0.054, -0.018, 0.020, 0.058):
        create_tube_curve(
            f"LHand_Tendon_{td_x:.2f}",
            [(td_x * 0.45, 0.072, -0.01), (td_x, 0.062, 0.16)],
            radius=0.0085,
            mat=corpse_skin,
            parent=hand_pose,
        )

    # 5 huge splayed spider-like fingers arching UP at the knuckle and planting sharp dark claws onto y_hand ≈ -0.01!
    l_fingers = [
        ("Index", (-0.068, 0.045, 0.172), (0.125, 0.105, 0.082), (-0.28, 0.64, 0.42), -0.34),
        ("Middle", (-0.020, 0.048, 0.186), (0.140, 0.118, 0.090), (-0.30, 0.66, 0.44), -0.08),
        ("Ring", (0.028, 0.046, 0.178), (0.130, 0.110, 0.084), (-0.28, 0.64, 0.42), 0.16),
        ("Pinky", (0.074, 0.040, 0.156), (0.110, 0.092, 0.072), (-0.24, 0.62, 0.40), 0.42),
    ]
    for fname, lpos, lens, pitches, fyaw in l_fingers:
        build_bony_arachnid_finger(f"LHand_{fname}", lpos, lens, pitches, fyaw, corpse_skin, claw_dark, hand_pose, width_base=0.028)

    # Splayed inner thumb bracing firmly against the mahogany wood on the viewer's left side of the hand!
    build_bony_arachnid_finger(
        "LHand_Thumb",
        (-0.096, 0.032, 0.088),
        (0.108, 0.088, 0.068),
        (-0.05, 0.48, 0.36),
        -0.78,
        corpse_skin,
        claw_dark,
        hand_pose,
        width_base=0.029,
    )

    # Preserved 'CosmicSoulOrb' node -> subtle ghostly dust motes drifting around the planted spider-claw
    soul_orb_grp = bpy.data.objects.new("CosmicSoulOrb", None)
    soul_orb_grp.parent = l_hand
    soul_orb_grp.location = t3(-0.04, 0.06, 0.15)
    bpy.context.collection.objects.link(soul_orb_grp)
    for m_i, (mx, my, mz) in enumerate([(-0.08, 0.04, 0.02), (0.09, 0.07, -0.04), (0.02, 0.09, 0.08)]):
        add_sphere(f"LHand_WispMote_{m_i}", (mx, my, mz), (0.007, 0.007, 0.007), ghost_wisp_mat, segments=8, rings=6, parent=soul_orb_grp)

    out_path = get_output_path("public/models/props/conductor.glb")
    export_glb(out_path)


if __name__ == "__main__":
    build()
