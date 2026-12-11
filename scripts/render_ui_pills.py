"""
Renders 3D-lit Art Deco beveled brass pill plaques in Blender 4.3.2 for:
  - public/ui/pill_tag.webp   (320x88, RGBA)  -> .choice-tag (Bronze · ⚖2)
  - public/ui/pill_btn.webp   (320x88, RGBA)  -> .inspect-pill-btn (✦ ANALISAR)
"""

import os
import math
import bpy

OUT_DIR = r"d:\Felipe\expresso-do-alem\public\ui"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render(width=320, height=88, samples=40):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 92
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        pass
    scene.view_settings.exposure = 0.28

    world = bpy.data.worlds.new("PillWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.05, 0.025, 0.015, 1.0)
    bg.inputs["Strength"].default_value = 0.85
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def make_metal(name, c0, c1, rough0=0.18, rough1=0.38):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.96

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 28.0
    noise.inputs["Detail"].default_value = 6.0

    rc = nt.nodes.new("ShaderNodeValToRGB")
    rc.color_ramp.elements[0].color = c0
    rc.color_ramp.elements[1].color = c1

    rr = nt.nodes.new("ShaderNodeValToRGB")
    rr.color_ramp.elements[0].color = (rough0, rough0, rough0, 1.0)
    rr.color_ramp.elements[1].color = (rough1, rough1, rough1, 1.0)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05

    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], rc.inputs["Fac"])
    nt.links.new(noise.outputs["Fac"], rr.inputs["Fac"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(rc.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(rr.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_enamel(name, color):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = 0.08
    bsdf.inputs["Roughness"].default_value = 0.35
    bsdf.inputs["Coat Weight"].default_value = 0.25
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_box(name, loc, scale, mat, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = 'ANGLE'
    bpy.ops.object.shade_smooth()
    obj.data.materials.append(mat)
    return obj


def add_rivet(name, x, y, z, r, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=r, location=(x, y, z))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (1.0, 1.0, 0.5)
    bpy.ops.object.shade_smooth()
    obj.data.materials.append(mat)
    return obj


def setup_cam_lights(ortho_scale=4.2):
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0, 0, 4.0)
    scene.camera = cam_obj

    key = bpy.data.lights.new("Key", type='AREA')
    key.energy = 85.0
    key.color = (1.0, 0.85, 0.58)
    key.size = 3.2
    ko = bpy.data.objects.new("Key", key)
    scene.collection.objects.link(ko)
    ko.location = (0, 1.2, 2.0)
    ko.rotation_euler = (math.radians(-30), 0, 0)

    rim = bpy.data.lights.new("Rim", type='AREA')
    rim.energy = 42.0
    rim.color = (1.0, 0.72, 0.38)
    rim.size = 1.6
    ro = bpy.data.objects.new("Rim", rim)
    scene.collection.objects.link(ro)
    ro.location = (-2.6, -0.3, 1.3)
    ro.rotation_euler = (0, math.radians(-42), 0)


def render_pill_tag():
    clear_scene()
    setup_render(320, 88, samples=40)

    brass = make_metal("TagBrass", (0.36, 0.21, 0.06, 1.0), (0.86, 0.64, 0.26, 1.0))
    enamel = make_enamel("TagEnamel", (0.022, 0.010, 0.010, 1.0))

    W, H = 3.7, 0.92
    # Recessed dark obsidian-mahogany enamel center (tucked under rails — no seam)
    add_box("Center", (0, 0, -0.02), (W - 0.04, H - 0.04, 0.08), enamel, bevel=0.01)
    # Beveled brass frame rails
    add_box("T", (0, H * 0.5, 0.02), (W, 0.09, 0.09), brass, bevel=0.02)
    add_box("B", (0, -H * 0.5, 0.02), (W, 0.09, 0.09), brass, bevel=0.02)
    add_box("L", (-W * 0.5, 0, 0.02), (0.09, H, 0.09), brass, bevel=0.02)
    add_box("R", (W * 0.5, 0, 0.02), (0.09, H, 0.09), brass, bevel=0.02)
    # Tiny side brass rivets
    add_rivet("RL", -W * 0.5 + 0.15, 0, 0.05, 0.055, brass)
    add_rivet("RR", W * 0.5 - 0.15, 0, 0.05, 0.055, brass)

    setup_cam_lights(ortho_scale=4.0)
    out = os.path.join(OUT_DIR, "pill_tag.webp")
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print("RENDERED:", out)


def render_pill_btn():
    clear_scene()
    setup_render(320, 88, samples=40)

    brass_hi = make_metal("BtnBrassHi", (0.50, 0.32, 0.10, 1.0), (0.98, 0.78, 0.36, 1.0), 0.14, 0.30)
    brass_dk = make_metal("BtnBrassDk", (0.28, 0.16, 0.05, 1.0), (0.72, 0.50, 0.18, 1.0))
    enamel = make_enamel("BtnEnamel", (0.065, 0.022, 0.018, 1.0))

    W, H = 3.55, 0.92
    # Warm burgundy-mahogany enamel button center (tucked under rails — no seam)
    add_box("Center", (0, 0, -0.01), (W - 0.04, H - 0.04, 0.09), enamel, bevel=0.012)
    # Sculpted bright brass outer frame
    add_box("T", (0, H * 0.5, 0.025), (W, 0.10, 0.10), brass_hi, bevel=0.022)
    add_box("B", (0, -H * 0.5, 0.025), (W, 0.10, 0.10), brass_hi, bevel=0.022)
    add_box("L", (-W * 0.5, 0, 0.025), (0.10, H, 0.10), brass_hi, bevel=0.022)
    add_box("R", (W * 0.5, 0, 0.025), (0.10, H, 0.10), brass_hi, bevel=0.022)
    # Art Deco stepped brass end-tabs
    add_box("TabL", (-W * 0.5 - 0.09, 0, 0.015), (0.14, H * 0.58, 0.07), brass_dk, bevel=0.015)
    add_box("TabR", (W * 0.5 + 0.09, 0, 0.015), (0.14, H * 0.58, 0.07), brass_dk, bevel=0.015)

    setup_cam_lights(ortho_scale=4.05)
    out = os.path.join(OUT_DIR, "pill_btn.webp")
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print("RENDERED:", out)


if __name__ == "__main__":
    render_pill_tag()
    render_pill_btn()
    print("PILLS_OK")
