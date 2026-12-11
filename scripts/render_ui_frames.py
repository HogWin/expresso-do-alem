"""
Renders 3D-lit 1924 Art Deco Orient Express UI frames & plaques in Blender 4.3.2
with real beveled brass geometry, mahogany woodgrain, velvet depth, and studio
candlelight reflections (RGBA WebP with transparent outer silhouette).

Outputs:
  public/ui/encounter_frame.webp   (1200x640)
  public/ui/choice_plaque.webp     (440x520)
  public/ui/dialogue_plaque.webp   (960x180)
"""

import os
import math
import bpy
from mathutils import Vector

OUT_DIR = r"d:\Felipe\expresso-do-alem\public\ui"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render(width, height, samples=48):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 4
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 92

    # Warm moody filmic color management
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        pass
    scene.view_settings.exposure = 0.25

    # Subtle dark warm world so metallic brass has rich reflections
    world = bpy.data.worlds.new("UIWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.045, 0.022, 0.015, 1.0)
    bg.inputs["Strength"].default_value = 0.8
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def create_brass_material(name="AntiqueBrass", bright=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.96

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 26.0
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.6

    # Color variation (antique tarnished gold to warm polished brass)
    ramp_col = nt.nodes.new("ShaderNodeValToRGB")
    if bright:
        ramp_col.color_ramp.elements[0].color = (0.48, 0.30, 0.09, 1.0)
        ramp_col.color_ramp.elements[1].color = (0.94, 0.74, 0.34, 1.0)
    else:
        ramp_col.color_ramp.elements[0].color = (0.30, 0.18, 0.05, 1.0)
        ramp_col.color_ramp.elements[1].color = (0.82, 0.60, 0.24, 1.0)

    ramp_rough = nt.nodes.new("ShaderNodeValToRGB")
    ramp_rough.color_ramp.elements[0].color = (0.18, 0.18, 0.18, 1.0)
    ramp_rough.color_ramp.elements[1].color = (0.42, 0.42, 0.42, 1.0)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.01

    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp_col.inputs["Fac"])
    nt.links.new(noise.outputs["Fac"], ramp_rough.inputs["Fac"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(ramp_col.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(ramp_rough.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_mahogany_material(name="DarkMahogany", crimson_tint=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.05
    bsdf.inputs["Roughness"].default_value = 0.42
    bsdf.inputs["Coat Weight"].default_value = 0.35
    bsdf.inputs["Coat Roughness"].default_value = 0.22

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (2.0, 14.0, 2.0)

    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'X'
    wave.inputs["Scale"].default_value = 3.2
    wave.inputs["Distortion"].default_value = 6.5
    wave.inputs["Detail"].default_value = 6.0

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    if crimson_tint:
        ramp.color_ramp.elements[0].color = (0.045, 0.008, 0.012, 1.0)
        ramp.color_ramp.elements[1].color = (0.145, 0.025, 0.028, 1.0)
    else:
        ramp.color_ramp.elements[0].color = (0.028, 0.010, 0.009, 1.0)
        ramp.color_ramp.elements[1].color = (0.095, 0.032, 0.020, 1.0)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.01

    nt.links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_velvet_material(name="CrimsonVelvet"):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.055, 0.011, 0.016, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.85
    bsdf.inputs["Sheen Weight"].default_value = 0.65
    bsdf.inputs["Sheen Tint"].default_value = (0.45, 0.12, 0.14, 1.0)

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 90.0
    noise.inputs["Detail"].default_value = 6.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.07

    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_beveled_box(name, loc, scale, mat, bevel_width=0.018, segments=3):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel_width > 0:
        mod = obj.modifiers.new("Bevel", 'BEVEL')
        mod.width = bevel_width
        mod.segments = segments
        mod.limit_method = 'ANGLE'
    bpy.ops.object.shade_smooth()
    obj.data.materials.append(mat)
    return obj


def add_rivet(name, x, y, z, radius, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=radius, location=(x, y, z))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (1.0, 1.0, 0.52)
    bpy.ops.object.shade_smooth()
    obj.data.materials.append(mat)
    return obj


def add_frame_rails(prefix, w, h, thickness, depth, z, mat, bevel=0.012):
    # Top & Bottom horizontal rails
    add_beveled_box(f"{prefix}_T", (0, h * 0.5, z), (w + thickness, thickness, depth), mat, bevel)
    add_beveled_box(f"{prefix}_B", (0, -h * 0.5, z), (w + thickness, thickness, depth), mat, bevel)
    # Left & Right vertical rails
    add_beveled_box(f"{prefix}_L", (-w * 0.5, 0, z), (thickness, h + thickness, depth), mat, bevel)
    add_beveled_box(f"{prefix}_R", (w * 0.5, 0, z), (thickness, h + thickness, depth), mat, bevel)


def add_art_deco_corner(prefix, sx, sy, x, y, z, scale, mat):
    # Stepped L-shaped Art Deco brass corner escutcheon
    add_beveled_box(
        f"{prefix}_outer",
        (x, y, z),
        (0.24 * scale, 0.24 * scale, 0.055),
        mat,
        bevel_width=0.012
    )
    add_beveled_box(
        f"{prefix}_armH",
        (x - sx * 0.22 * scale, y + sy * 0.05 * scale, z + 0.012),
        (0.32 * scale, 0.08 * scale, 0.042),
        mat,
        bevel_width=0.008
    )
    add_beveled_box(
        f"{prefix}_armV",
        (x + sx * 0.05 * scale, y - sy * 0.22 * scale, z + 0.012),
        (0.08 * scale, 0.32 * scale, 0.042),
        mat,
        bevel_width=0.008
    )
    add_rivet(f"{prefix}_rivet", x, y, z + 0.032, 0.042 * scale, mat)


def add_sunburst_crest(x, y, z, scale, brass_dark, brass_bright):
    # Crowned Art Deco semicircular medallion + radiating fan rays
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.22 * scale, depth=0.045, location=(x, y, z))
    disc = bpy.context.active_object
    disc.scale = (1.65, 0.72, 1.0)
    bpy.ops.object.shade_smooth()
    disc.data.materials.append(brass_dark)

    # Central raised diamond emblem
    bpy.ops.mesh.primitive_cube_add(size=0.14 * scale, location=(x, y + 0.01 * scale, z + 0.025))
    dia = bpy.context.active_object
    dia.rotation_euler = (0, 0, math.radians(45))
    dia.scale = (1.0, 1.0, 0.4)
    mod = dia.modifiers.new("Bevel", 'BEVEL')
    mod.width = 0.01
    mod.segments = 2
    bpy.ops.object.shade_smooth()
    dia.data.materials.append(brass_bright)

    # 7 radiating Art Deco fan rays
    for i in range(-3, 4):
        ang = math.radians(i * 22)
        ray_len = (0.28 - abs(i) * 0.025) * scale
        rx = x + math.sin(ang) * (0.14 * scale)
        ry = y + math.cos(ang) * (0.09 * scale)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(rx, ry, z + 0.01))
        ray = bpy.context.active_object
        ray.scale = (0.032 * scale, ray_len, 0.028)
        ray.rotation_euler = (0, 0, -ang)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bpy.ops.object.shade_smooth()
        ray.data.materials.append(brass_bright)


def setup_camera_and_lights(ortho_scale, aspect_w, aspect_h):
    scene = bpy.context.scene

    # Orthographic top-down camera looking cleanly at Z=0
    cam_data = bpy.data.cameras.new("UICam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_obj = bpy.data.objects.new("UICam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0.0, 0.0, 5.0)
    cam_obj.rotation_euler = (0.0, 0.0, 0.0)
    scene.camera = cam_obj

    # 1. Warm overhead chandelier key light (gives rich gold specular across top brass)
    key_data = bpy.data.lights.new("KeyWarm", type='AREA')
    key_data.energy = 120.0
    key_data.color = (1.0, 0.84, 0.56)
    key_data.shape = 'RECTANGLE'
    key_data.size = aspect_w * 0.75
    key_data.size_y = aspect_h * 0.45
    key_obj = bpy.data.objects.new("KeyWarm", key_data)
    scene.collection.objects.link(key_obj)
    key_obj.location = (0.0, aspect_h * 0.42, 2.4)
    key_obj.rotation_euler = (math.radians(-28), 0.0, 0.0)

    # 2. Left candlelight accent (warm amber bevel glint)
    rimL_data = bpy.data.lights.new("RimLeft", type='AREA')
    rimL_data.energy = 55.0
    rimL_data.color = (1.0, 0.66, 0.34)
    rimL_data.size = 1.6
    rimL_obj = bpy.data.objects.new("RimLeft", rimL_data)
    scene.collection.objects.link(rimL_obj)
    rimL_obj.location = (-aspect_w * 0.62, 0.1, 1.5)
    rimL_obj.rotation_euler = (0.0, math.radians(-38), 0.0)

    # 3. Right cool-gold counter-rim (gives 3D metallic depth to bevels)
    rimR_data = bpy.data.lights.new("RimRight", type='AREA')
    rimR_data.energy = 38.0
    rimR_data.color = (0.95, 0.85, 0.65)
    rimR_data.size = 1.6
    rimR_obj = bpy.data.objects.new("RimRight", rimR_data)
    scene.collection.objects.link(rimR_obj)
    rimR_obj.location = (aspect_w * 0.62, -aspect_h * 0.2, 1.6)
    rimR_obj.rotation_euler = (0.0, math.radians(38), 0.0)


def render_encounter_frame():
    clear_scene()
    setup_render(1200, 640, samples=48)

    brass = create_brass_material("BrassMain", bright=False)
    brass_hi = create_brass_material("BrassBright", bright=True)
    mahogany = create_mahogany_material("MahoganyBase", crimson_tint=False)
    velvet = create_velvet_material("VelvetInner")

    W, H = 7.2, 3.65

    # 1. Outer mahogany backing slab
    add_beveled_box("OuterMahogany", (0, -0.06, -0.06), (W + 0.16, H + 0.16, 0.12), mahogany, bevel_width=0.03)

    # 2. Deep recessed crimson-velvet interior tray
    add_beveled_box("VelvetTray", (0, -0.06, -0.01), (W - 0.18, H - 0.18, 0.04), velvet, bevel_width=0.01)

    # 3. Outer heavy beveled brass frame
    add_frame_rails("OuterBrass", W, H, 0.11, 0.09, 0.02, brass, bevel=0.018)

    # 4. Inner fine stepped brass pinstripe frame
    add_frame_rails("InnerBrass", W - 0.24, H - 0.24, 0.028, 0.045, 0.022, brass_hi, bevel=0.005)

    # 5. Four sculpted Art Deco stepped brass corners with rivets
    for idx, (sx, sy) in enumerate([(-1, 1), (1, 1), (-1, -1), (1, -1)]):
        add_art_deco_corner(
            f"Corner_{idx}",
            sx, sy,
            sx * (W * 0.5),
            sy * (H * 0.5) - 0.06,
            0.045,
            scale=1.05,
            mat=brass_hi
        )

    # 6. Top-center crowned Art Deco railway sunburst crest
    add_sunburst_crest(0.0, H * 0.5 - 0.02, 0.052, scale=1.08, brass_dark=brass, brass_bright=brass_hi)

    # 7. Subtle side mid-rail brass clasps
    for side, sx in [("L", -1), ("R", 1)]:
        add_beveled_box(f"SideClasp_{side}", (sx * (W * 0.5), -0.06, 0.048), (0.14, 0.42, 0.05), brass_hi, bevel_width=0.012)
        add_rivet(f"SideRivet_{side}", sx * (W * 0.5), -0.06, 0.075, 0.032, brass_hi)

    # Shift everything slightly so top crest fits inside ortho frame
    setup_camera_and_lights(ortho_scale=7.95, aspect_w=W, aspect_h=H)

    out_path = os.path.join(OUT_DIR, "encounter_frame.webp")
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print("RENDERED:", out_path)


def render_choice_plaque():
    clear_scene()
    setup_render(440, 520, samples=48)

    brass = create_brass_material("BrassCard", bright=False)
    brass_hi = create_brass_material("BrassCardHi", bright=True)
    mahogany = create_mahogany_material("MahoganyCard", crimson_tint=True)

    W, H = 3.1, 3.7

    # Sculpted dark crimson-mahogany plaque body
    add_beveled_box("CardBody", (0, 0, -0.04), (W, H, 0.09), mahogany, bevel_width=0.025)

    # Beveled outer brass trim
    add_frame_rails("CardOuterBrass", W, H, 0.08, 0.075, 0.015, brass, bevel=0.014)

    # Inner fine brass hairline
    add_frame_rails("CardInnerBrass", W - 0.18, H - 0.18, 0.022, 0.036, 0.018, brass_hi, bevel=0.004)

    # Four corner brass rivets + small stepped brackets
    for idx, (sx, sy) in enumerate([(-1, 1), (1, 1), (-1, -1), (1, -1)]):
        add_art_deco_corner(
            f"CardCorner_{idx}",
            sx, sy,
            sx * (W * 0.5),
            sy * (H * 0.5),
            0.035,
            scale=0.68,
            mat=brass_hi
        )

    # Top-center small diamond pin
    bpy.ops.mesh.primitive_cube_add(size=0.14, location=(0, H * 0.5, 0.045))
    dia = bpy.context.active_object
    dia.rotation_euler = (0, 0, math.radians(45))
    dia.scale = (1.0, 1.0, 0.35)
    bpy.ops.object.shade_smooth()
    dia.data.materials.append(brass_hi)

    setup_camera_and_lights(ortho_scale=4.05, aspect_w=W, aspect_h=H)

    out_path = os.path.join(OUT_DIR, "choice_plaque.webp")
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print("RENDERED:", out_path)


def render_dialogue_plaque():
    clear_scene()
    setup_render(960, 180, samples=48)

    brass = create_brass_material("BrassDial", bright=False)
    brass_hi = create_brass_material("BrassDialHi", bright=True)
    mahogany = create_mahogany_material("MahoganyDial", crimson_tint=True)

    W, H = 7.4, 1.24

    # Main beveled dark enamel-mahogany nameplate
    add_beveled_box("DialBody", (0, 0, -0.04), (W, H, 0.08), mahogany, bevel_width=0.02)

    # Stepped brass top & bottom rails
    add_frame_rails("DialFrame", W, H, 0.075, 0.07, 0.015, brass, bevel=0.012)
    add_frame_rails("DialInner", W - 0.16, H - 0.16, 0.02, 0.035, 0.018, brass_hi, bevel=0.004)

    # Stepped Art Deco winged brass end-caps
    for side, sx in [("L", -1), ("R", 1)]:
        add_beveled_box(f"Wing1_{side}", (sx * (W * 0.5 + 0.08), 0, 0.022), (0.18, H * 0.72, 0.055), brass_hi, bevel_width=0.01)
        add_beveled_box(f"Wing2_{side}", (sx * (W * 0.5 + 0.18), 0, 0.014), (0.14, H * 0.42, 0.045), brass, bevel_width=0.008)
        add_rivet(f"DialRivet_{side}", sx * (W * 0.5 - 0.14), 0, 0.042, 0.045, brass_hi)

    setup_camera_and_lights(ortho_scale=8.1, aspect_w=W, aspect_h=H)

    out_path = os.path.join(OUT_DIR, "dialogue_plaque.webp")
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print("RENDERED:", out_path)


if __name__ == "__main__":
    render_encounter_frame()
    render_choice_plaque()
    render_dialogue_plaque()
    print("ALL_UI_FRAMES_RENDERED_OK")

