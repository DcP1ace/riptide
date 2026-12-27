"""
build_characters_glb.py
=======================
Headless Blender 5.3 procedural PBR character, skeleton, animation & world-prop
generator for 《断潮行动 · RIPTIDE》 v2.0 (Delta Force / 三角洲行动 tactical aesthetic).

Run:
  E:\\ai\\blender.exe --background --python E:\\ai\\Claude-Work\\riptide\\scripts\\build_characters_glb.py

Output:
  E:\\ai\\Claude-Work\\riptide\\assets\\models\\riptide_characters.glb

Coordinate Contract (glTF 2.0 export_yup=True):
  (x_three, y_three, z_three) = (x_blender, z_blender, -y_blender)
  - Three.js Up (+Y)      == Blender +Z (boots flush at z = 0.00m, head 1.48..1.88m)
  - Three.js Forward (-Z) == Blender +Y (character & rifle muzzle point toward +Y)
  - Three.js Right (+X)   == Blender +X (character Right arm/leg is +X, Left is -X)
"""

import os
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler, Quaternion

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
OUT_GLB = os.path.join(PROJECT_DIR, "assets", "models", "riptide_characters.glb")

FPS = 30

BONE_NAMES = [
    "Hips", "Spine", "Chest", "Neck", "Head",
    "UpperArm_L", "LowerArm_L", "Hand_L",
    "UpperArm_R", "LowerArm_R", "Hand_R",
    "UpperLeg_L", "LowerLeg_L", "Foot_L",
    "UpperLeg_R", "LowerLeg_R", "Foot_R",
    "Weapon_Bone",
]


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def clamp(v, lo, hi):
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(e0, e1, x):
    if abs(e1 - e0) < 1e-8:
        return 1.0 if x >= e1 else 0.0
    t = clamp((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def hash2(x, y, seed=0):
    n = (int(x) * 374761393 + int(y) * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def value_noise(u, v, cells=8, seed=0):
    """Tileable 2D value noise on [0, 1) x [0, 1) with period = cells."""
    fx = (u * cells) % cells
    fy = (v * cells) % cells
    ix = int(math.floor(fx)) % cells
    iy = int(math.floor(fy)) % cells
    nx = (ix + 1) % cells
    ny = (iy + 1) % cells
    tx = fx - math.floor(fx)
    ty = fy - math.floor(fy)
    sx = tx * tx * (3.0 - 2.0 * tx)
    sy = ty * ty * (3.0 - 2.0 * ty)
    c00 = hash2(ix, iy, seed)
    c10 = hash2(nx, iy, seed)
    c01 = hash2(ix, ny, seed)
    c11 = hash2(nx, ny, seed)
    a = c00 + (c10 - c00) * sx
    b = c01 + (c11 - c01) * sx
    return a + (b - a) * sy


# =============================================================================
# 1. PROCEDURAL PACKED PNG PBR TEXTURE SUITE
# =============================================================================
def pack_image(name, w, h, pixels_rgba, non_color=False):
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=False)
    img.pixels.foreach_set(pixels_rgba)
    img.file_format = 'PNG'
    if non_color:
        img.colorspace_settings.name = 'Non-Color'
    img.pack()
    return img


def height_to_normal_rgba(heights, w, h, strength=2.2):
    px = [0.0] * (w * h * 4)
    for y in range(h):
        ym = (y - 1) % h
        yp = (y + 1) % h
        for x in range(w):
            xm = (x - 1) % w
            xp = (x + 1) % w
            dx = (heights[y * w + xp] - heights[y * w + xm]) * strength
            dy = (heights[yp * w + x] - heights[ym * w + x]) * strength
            nx, ny, nz = -dx, -dy, 1.0
            inv = 1.0 / math.sqrt(nx * nx + ny * ny + nz * nz)
            i = (y * w + x) * 4
            px[i] = nx * inv * 0.5 + 0.5
            px[i + 1] = ny * inv * 0.5 + 0.5
            px[i + 2] = nz * inv * 0.5 + 0.5
            px[i + 3] = 1.0
    return px


def build_procedural_textures():
    tex = {}
    W = 192  # Crisp tileable micro-detail while keeping embedded PNG payload lean

    # A. Ripstop Tactical Camo Weave (neutral luminance 0.72..1.00 for faction tinting)
    rip_bc = [0.0] * (W * W * 4)
    rip_h = [0.0] * (W * W)
    for y in range(W):
        v = y / W
        gy = 1.0 if (y % 6 == 0) else 0.0
        for x in range(W):
            u = x / W
            gx = 1.0 if (x % 6 == 0) else 0.0
            n1 = value_noise(u, v, 6, 11)
            n2 = value_noise(u, v, 14, 29)
            blotch = 0.76 + 0.18 * (0.65 * n1 + 0.35 * n2)
            # Subtle digital tactical macro-step
            if n1 > 0.62:
                blotch *= 1.07
            elif n1 < 0.34:
                blotch *= 0.89
            weave = 0.035 * max(gx, gy) + 0.015 * ((x + y) & 1)
            val = clamp(blotch + weave, 0.62, 1.0)
            rip_h[y * W + x] = 0.5 + 0.35 * max(gx, gy) + 0.15 * (((x ^ y) & 1))
            i = (y * W + x) * 4
            rip_bc[i] = val
            rip_bc[i + 1] = val * 1.01
            rip_bc[i + 2] = val * 0.98
            rip_bc[i + 3] = 1.0
    tex['ripstop_bc'] = pack_image("tex_ripstop_bc", W, W, rip_bc, non_color=False)
    tex['ripstop_nm'] = pack_image("tex_ripstop_nm", W, W, height_to_normal_rgba(rip_h, W, W, 1.9), non_color=True)

    # B. Ballistic Cordura / Kevlar 1000D Basket-Weave + MetallicRoughness
    kev_bc = [0.0] * (W * W * 4)
    kev_mr = [0.0] * (W * W * 4)
    kev_h = [0.0] * (W * W)
    for y in range(W):
        v = y / W
        for x in range(W):
            u = x / W
            d1 = math.sin((x + y) * (math.pi / 3.0))
            d2 = math.sin((x - y) * (math.pi / 3.0))
            basket = 0.5 + 0.25 * d1 + 0.25 * d2
            wear = value_noise(u, v, 10, 47)
            lum = clamp(0.78 + 0.16 * basket + 0.08 * wear, 0.65, 1.0)
            kev_h[y * W + x] = basket
            i = (y * W + x) * 4
            kev_bc[i] = lum
            kev_bc[i + 1] = lum
            kev_bc[i + 2] = lum
            kev_bc[i + 3] = 1.0
            # glTF metallicRoughness: G = roughness, B = metallic
            kev_mr[i] = 1.0
            kev_mr[i + 1] = clamp(0.84 - 0.16 * basket, 0.58, 0.92)
            kev_mr[i + 2] = 0.12
            kev_mr[i + 3] = 1.0
    tex['kevlar_bc'] = pack_image("tex_kevlar_bc", W, W, kev_bc, non_color=False)
    tex['kevlar_nm'] = pack_image("tex_kevlar_nm", W, W, height_to_normal_rgba(kev_h, W, W, 2.4), non_color=True)
    tex['kevlar_mr'] = pack_image("tex_kevlar_mr", W, W, kev_mr, non_color=True)

    # C. Brushed Anodized Gunmetal / Armor Plate
    met_bc = [0.0] * (W * W * 4)
    met_mr = [0.0] * (W * W * 4)
    met_h = [0.0] * (W * W)
    for y in range(W):
        v = y / W
        row_streak = value_noise(0.13, v, 48, 73)
        for x in range(W):
            u = x / W
            streak = 0.65 * row_streak + 0.35 * value_noise(u * 0.25, v, 32, 91)
            scuff = value_noise(u, v, 12, 105)
            lum = clamp(0.82 + 0.14 * streak + 0.06 * scuff, 0.72, 1.0)
            met_h[y * W + x] = streak * 0.7 + scuff * 0.3
            i = (y * W + x) * 4
            met_bc[i] = lum
            met_bc[i + 1] = lum * 1.005
            met_bc[i + 2] = lum * 1.02
            met_bc[i + 3] = 1.0
            met_mr[i] = 1.0
            met_mr[i + 1] = clamp(0.38 - 0.14 * streak + 0.10 * scuff, 0.20, 0.52)
            met_mr[i + 2] = 0.92
            met_mr[i + 3] = 1.0
    tex['metal_bc'] = pack_image("tex_metal_bc", W, W, met_bc, non_color=False)
    tex['metal_nm'] = pack_image("tex_metal_nm", W, W, height_to_normal_rgba(met_h, W, W, 1.4), non_color=True)
    tex['metal_mr'] = pack_image("tex_metal_mr", W, W, met_mr, non_color=True)

    # D. Industrial Hazard Warning Stripes (128x128)
    H = 128
    haz_bc = [0.0] * (H * H * 4)
    for y in range(H):
        for x in range(H):
            band = ((x + y) // 16) % 2
            grit = 0.92 + 0.08 * hash2(x, y, 55)
            if band == 0:
                r, g, b = 0.94 * grit, 0.62 * grit, 0.10 * grit
            else:
                r, g, b = 0.11 * grit, 0.13 * grit, 0.15 * grit
            i = (y * H + x) * 4
            haz_bc[i], haz_bc[i + 1], haz_bc[i + 2], haz_bc[i + 3] = r, g, b, 1.0
    tex['hazard_bc'] = pack_image("tex_hazard_bc", H, H, haz_bc, non_color=False)

    # E. Tactical HUD / Telemetry Grid (128x128)
    hud_bc = [0.0] * (H * H * 4)
    for y in range(H):
        for x in range(H):
            grid = 1.0 if (x % 16 == 0 or y % 16 == 0) else 0.0
            scan = 0.14 if (y % 4 == 0) else 0.0
            dx, dy = (x - 64) / 64.0, (y - 64) / 64.0
            ring = 1.0 if abs(math.hypot(dx, dy) - 0.52) < 0.035 else 0.0
            wave = 1.0 if abs(dy - 0.22 * math.sin(dx * 7.5)) < 0.045 else 0.0
            inten = clamp(0.45 + 0.28 * grid + scan + 0.45 * max(ring, wave), 0.35, 1.0)
            i = (y * H + x) * 4
            hud_bc[i], hud_bc[i + 1], hud_bc[i + 2], hud_bc[i + 3] = inten, inten, inten, 1.0
    tex['hud_bc'] = pack_image("tex_hud_bc", H, H, hud_bc, non_color=False)

    return tex


# =============================================================================
# 2. PRINCIPLED BSDF PBR MATERIAL BUILDER
# =============================================================================
def make_pbr_mat(
    name,
    color=(0.8, 0.8, 0.8, 1.0),
    metallic=0.1,
    roughness=0.6,
    bc_img=None,
    nm_img=None,
    nm_scale=0.55,
    mr_img=None,
    emission=None,
    emission_strength=3.0,
):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name=name)
    mat.use_backface_culling = True
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')

    bsdf.inputs['Base Color'].default_value = color
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness

    if bc_img is not None:
        tex_n = nt.nodes.new('ShaderNodeTexImage')
        tex_n.image = bc_img
        if color[:3] != (1.0, 1.0, 1.0):
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs[0].default_value = 1.0
            mix.inputs[7].default_value = color
            nt.links.new(tex_n.outputs['Color'], mix.inputs[6])
            nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
        else:
            nt.links.new(tex_n.outputs['Color'], bsdf.inputs['Base Color'])

    if mr_img is not None:
        mr_n = nt.nodes.new('ShaderNodeTexImage')
        mr_n.image = mr_img
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(mr_n.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])

    if nm_img is not None:
        nm_t = nt.nodes.new('ShaderNodeTexImage')
        nm_t.image = nm_img
        nmap = nt.nodes.new('ShaderNodeNormalMap')
        nmap.inputs['Strength'].default_value = nm_scale
        nt.links.new(nm_t.outputs['Color'], nmap.inputs['Color'])
        nt.links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])

    if emission is not None and 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        if 'Emission Strength' in bsdf.inputs:
            bsdf.inputs['Emission Strength'].default_value = emission_strength

    return mat


def build_materials(tex):
    m = {}
    # Guard (Port Tactical Contractor: olive-drab BDU, coyote-tan JPC rig, ranger helmet, amber patch)
    m['guard_bdu'] = make_pbr_mat(
        "MAT_GUARD_BDU", (0.38, 0.43, 0.34, 1.0), 0.05, 0.76,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.55
    )
    m['guard_vest'] = make_pbr_mat(
        "MAT_GUARD_VEST", (0.46, 0.39, 0.28, 1.0), 0.12, 0.68,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.65, mr_img=tex['kevlar_mr']
    )
    m['guard_helm'] = make_pbr_mat(
        "MAT_GUARD_HELM", (0.29, 0.35, 0.28, 1.0), 0.24, 0.46,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.35
    )
    m['guard_goggle'] = make_pbr_mat(
        "MAT_GUARD_GOGGLE", (0.90, 0.52, 0.16, 1.0), 0.92, 0.09,
        emission=(0.42, 0.20, 0.04), emission_strength=0.8
    )
    m['guard_patch'] = make_pbr_mat(
        "MAT_GUARD_PATCH", (0.95, 0.53, 0.16, 1.0), 0.08, 0.55,
        bc_img=tex['kevlar_bc']
    )

    # Elite (Central Control Tier-1 Spec-Ops: midnight-slate suit, tungsten ceramic rig, crimson trim, glowing quad NVG)
    m['elite_suit'] = make_pbr_mat(
        "MAT_ELITE_SUIT", (0.25, 0.33, 0.40, 1.0), 0.08, 0.70,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.55
    )
    m['elite_armor'] = make_pbr_mat(
        "MAT_ELITE_ARMOR", (0.19, 0.23, 0.28, 1.0), 0.38, 0.44,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.55, mr_img=tex['kevlar_mr']
    )
    m['elite_crimson'] = make_pbr_mat(
        "MAT_ELITE_CRIMSON", (0.86, 0.18, 0.16, 1.0), 0.24, 0.45,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.4
    )
    m['elite_nvg_glow'] = make_pbr_mat(
        "MAT_ELITE_NVG_GLOW", (0.22, 1.0, 0.58, 1.0), 0.45, 0.10,
        bc_img=tex['hud_bc'], emission=(0.18, 0.98, 0.55), emission_strength=3.8
    )

    # Boss (HVT Juggernaut Commander: obsidian-crimson Kevlar, blast steel, crimson & gold armor, glowing visor)
    m['boss_suit'] = make_pbr_mat(
        "MAT_BOSS_SUIT", (0.27, 0.17, 0.20, 1.0), 0.10, 0.68,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.65
    )
    m['boss_plate'] = make_pbr_mat(
        "MAT_BOSS_PLATE", (0.24, 0.27, 0.32, 1.0), 0.86, 0.30,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.45, mr_img=tex['metal_mr']
    )
    m['boss_crimson'] = make_pbr_mat(
        "MAT_BOSS_CRIMSON", (0.80, 0.15, 0.14, 1.0), 0.58, 0.32,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.35
    )
    m['boss_gold'] = make_pbr_mat(
        "MAT_BOSS_GOLD", (0.96, 0.74, 0.28, 1.0), 0.92, 0.22,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.30, mr_img=tex['metal_mr']
    )
    m['boss_visor_glow'] = make_pbr_mat(
        "MAT_BOSS_VISOR_GLOW", (1.0, 0.24, 0.16, 1.0), 0.5, 0.12,
        bc_img=tex['hud_bc'], emission=(1.0, 0.22, 0.14), emission_strength=4.4
    )

    # Shared tactical hardware, weapons & world props
    m['balaclava'] = make_pbr_mat(
        "MAT_BALACLAVA", (0.14, 0.16, 0.19, 1.0), 0.04, 0.86,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.45
    )
    m['tac_black'] = make_pbr_mat(
        "MAT_TAC_BLACK", (0.14, 0.16, 0.19, 1.0), 0.20, 0.52,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.35
    )
    m['gunmetal'] = make_pbr_mat(
        "MAT_GUNMETAL", (0.28, 0.32, 0.36, 1.0), 0.88, 0.28,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.45, mr_img=tex['metal_mr']
    )
    m['steel_bright'] = make_pbr_mat(
        "MAT_STEEL_BRIGHT", (0.72, 0.76, 0.80, 1.0), 0.92, 0.24,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.35, mr_img=tex['metal_mr']
    )
    m['brass'] = make_pbr_mat(
        "MAT_BRASS", (0.92, 0.71, 0.26, 1.0), 0.92, 0.24,
        bc_img=tex['metal_bc'], mr_img=tex['metal_mr']
    )
    m['pelican_olive'] = make_pbr_mat(
        "MAT_PELICAN_OLIVE", (0.33, 0.42, 0.35, 1.0), 0.16, 0.48,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.30
    )
    m['vault_orange'] = make_pbr_mat(
        "MAT_VAULT_ORANGE", (0.88, 0.48, 0.14, 1.0), 0.42, 0.34,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.35
    )
    m['backpack_tan'] = make_pbr_mat(
        "MAT_BACKPACK_TAN", (0.50, 0.41, 0.29, 1.0), 0.08, 0.72,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.70, mr_img=tex['kevlar_mr']
    )
    m['hazard'] = make_pbr_mat(
        "MAT_HAZARD_STRIPE", (1.0, 1.0, 1.0, 1.0), 0.25, 0.44,
        bc_img=tex['hazard_bc'], nm_img=tex['metal_nm'], nm_scale=0.25
    )
    m['c4_putty'] = make_pbr_mat(
        "MAT_C4_PUTTY", (0.46, 0.48, 0.36, 1.0), 0.05, 0.74,
        bc_img=tex['ripstop_bc']
    )
    m['led_teal'] = make_pbr_mat(
        "MAT_LED_TEAL", (0.32, 1.0, 0.82, 1.0), 0.2, 0.12,
        bc_img=tex['hud_bc'], emission=(0.24, 0.98, 0.78), emission_strength=3.4
    )
    m['beacon_amber'] = make_pbr_mat(
        "MAT_BEACON_AMBER", (1.0, 0.56, 0.20, 1.0), 0.2, 0.14,
        bc_img=tex['hud_bc'], emission=(1.0, 0.52, 0.16), emission_strength=3.6
    )
    m['beacon_red'] = make_pbr_mat(
        "MAT_BEACON_RED", (1.0, 0.20, 0.14, 1.0), 0.2, 0.14,
        emission=(1.0, 0.18, 0.12), emission_strength=4.2
    )
    return m


# =============================================================================
# 3. GEOMETRY PRIMITIVES & SKINNED MESH COMPILER
# =============================================================================
def box_uv(obj, scale=2.6):
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if ax >= ay and ax >= az:
                u, w = v.y * scale, v.z * scale
            elif ay >= ax and ay >= az:
                u, w = v.x * scale, v.z * scale
            else:
                u, w = v.x * scale, v.y * scale
            uv_layer[li].uv = (u, w)


def add_bevel(obj, width=0.004, segments=1):
    mod = obj.modifiers.new(name="Bevel", type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(32)


def p_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.004, seg=1, uv_scale=2.6):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    mesh = bpy.data.meshes.new(name + "_m")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    box_uv(obj, scale=uv_scale)
    if bevel > 0:
        add_bevel(obj, bevel, seg)
    return obj


def p_cyl(name, r1, r2, depth, loc, mat, verts=16, rot=(0, 0, 0), scale=(1, 1, 1), bevel=0.002, uv_scale=2.6):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=True, segments=verts,
        radius1=r1, radius2=r2, depth=depth
    )
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    mesh = bpy.data.meshes.new(name + "_m")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    box_uv(obj, scale=uv_scale)
    if bevel > 0:
        add_bevel(obj, bevel, 1)
    return obj


def p_cyl_between(name, p0, p1, r0, r1, mat, verts=14, scale_xy=(1.0, 1.0), bevel=0.0):
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    mid = (v0 + v1) * 0.5
    q = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    obj = p_cyl(
        name, r0, r1, length, mid, mat, verts=verts,
        rot=q.to_euler('XYZ'), scale=(scale_xy[0], scale_xy[1], 1.0), bevel=bevel
    )
    return obj


def p_sphere(name, radius, loc, mat, scale=(1, 1, 1), rot=(0, 0, 0), u_seg=18, v_seg=12, uv_scale=2.6):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=radius)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    mesh = bpy.data.meshes.new(name + "_m")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    box_uv(obj, scale=uv_scale)
    return obj


def p_loft_z(name, rings, mat, seg=16, uv_scale=2.6):
    """Loft horizontal rings: list of (cx, cy, cz, rx, ry)."""
    bm = bmesh.new()
    ring_verts = []
    for (cx, cy, cz, rx, ry) in rings:
        rv = []
        for i in range(seg):
            ang = (i / seg) * math.pi * 2.0
            rv.append(bm.verts.new((cx + math.cos(ang) * rx, cy + math.sin(ang) * ry, cz)))
        ring_verts.append(rv)
    for r in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[r], ring_verts[r + 1]
        for i in range(seg):
            ni = (i + 1) % seg
            f = bm.faces.new([r0[i], r0[ni], r1[ni], r1[i]])
            f.smooth = True
    bm.faces.new(list(reversed(ring_verts[0])))
    bm.faces.new(ring_verts[-1])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    box_uv(obj, scale=uv_scale)
    return obj


def p_loft_path(name, stations, mat, seg=14, uv_scale=2.8):
    """Loft tubular limb along 3D path stations: list of (Vector_center, rx, ry)."""
    bm = bmesh.new()
    ring_verts = []
    n_st = len(stations)
    prev_up = Vector((0, 0, 1))
    for idx, (pt, rx, ry) in enumerate(stations):
        c = Vector(pt)
        if idx == 0:
            tangent = (Vector(stations[1][0]) - c).normalized()
        elif idx == n_st - 1:
            tangent = (c - Vector(stations[idx - 1][0])).normalized()
        else:
            tangent = (Vector(stations[idx + 1][0]) - Vector(stations[idx - 1][0])).normalized()
        ref = prev_up if abs(tangent.dot(prev_up)) < 0.94 else Vector((1, 0, 0))
        side = tangent.cross(ref).normalized()
        up = side.cross(tangent).normalized()
        prev_up = up
        rv = []
        for i in range(seg):
            ang = (i / seg) * math.pi * 2.0
            offset = side * (math.cos(ang) * rx) + up * (math.sin(ang) * ry)
            rv.append(bm.verts.new(c + offset))
        ring_verts.append(rv)

    for r in range(n_st - 1):
        r0, r1 = ring_verts[r], ring_verts[r + 1]
        for i in range(seg):
            ni = (i + 1) % seg
            f = bm.faces.new([r0[i], r0[ni], r1[ni], r1[i]])
            f.smooth = True
    bm.faces.new(list(reversed(ring_verts[0])))
    bm.faces.new(ring_verts[-1])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    box_uv(obj, scale=uv_scale)
    return obj


def p_helmet_dome(name, radius, loc, mat, flare_ears=True, cut_z=-0.02, scale=(0.94, 1.07, 1.0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=22, v_segments=14, radius=radius)
    for v in list(bm.verts):
        if v.co.z < cut_z:
            bm.verts.remove(v)
        else:
            v.co.x *= scale[0]
            v.co.y *= scale[1]
            v.co.z *= scale[2]
            if flare_ears and v.co.z < 0.035 and abs(v.co.x) > radius * 0.55:
                v.co.x *= 1.08
                if v.co.y < 0.02:
                    v.co.z -= 0.018
    mesh = bpy.data.meshes.new(name + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    box_uv(obj)
    sol = obj.modifiers.new("Solidify", 'SOLIDIFY')
    sol.thickness = 0.016
    add_bevel(obj, 0.003, 1)
    return obj


def normalize_weights(wdict):
    items = [(k, max(0.0, float(v))) for k, v in wdict.items() if v > 1e-4]
    if not items:
        return [("Hips", 1.0)]
    items.sort(key=lambda kv: kv[1], reverse=True)
    items = items[:4]
    s = sum(v for _, v in items)
    return [(k, v / s) for k, v in items]


def eval_weight_rule(rule, co):
    if isinstance(rule, str):
        return [(rule, 1.0)]
    if isinstance(rule, dict):
        return normalize_weights(rule)
    return normalize_weights(rule(co))


def join_static_parts(root_name, parts):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    combined_bm = bmesh.new()
    uv_layer = combined_bm.loops.layers.uv.new("UVMap")
    mat_list = []
    mat_map = {}

    for obj in parts:
        eval_obj = obj.evaluated_get(depsgraph)
        tm = bpy.data.meshes.new_from_object(eval_obj)
        tm.transform(obj.matrix_world)

        local_map = {}
        for idx, m in enumerate(tm.materials):
            if m is None:
                continue
            if m.name not in mat_map:
                mat_map[m.name] = len(mat_list)
                mat_list.append(m)
            local_map[idx] = mat_map[m.name]

        off = len(combined_bm.verts)
        for v in tm.vertices:
            combined_bm.verts.new(v.co)
        combined_bm.verts.ensure_lookup_table()

        src_uv = tm.uv_layers.active.data if tm.uv_layers.active else None
        for poly in tm.polygons:
            p_verts = [combined_bm.verts[off + vi] for vi in poly.vertices]
            try:
                f = combined_bm.faces.new(p_verts)
                f.smooth = poly.use_smooth
                f.material_index = local_map.get(poly.material_index, 0)
                if src_uv:
                    for li, loop in enumerate(f.loops):
                        sc = src_uv[poly.loop_indices[li]].uv
                        loop[uv_layer].uv = (sc.x, sc.y)
            except ValueError:
                pass
        bpy.data.meshes.remove(tm)

    for obj in parts:
        bpy.data.objects.remove(obj, do_unlink=True)

    bmesh.ops.triangulate(combined_bm, faces=combined_bm.faces[:])
    final_mesh = bpy.data.meshes.new(root_name + "_mesh")
    combined_bm.normal_update()
    combined_bm.to_mesh(final_mesh)
    combined_bm.free()
    for m in mat_list:
        final_mesh.materials.append(m)

    final_obj = bpy.data.objects.new(root_name, final_mesh)
    bpy.context.collection.objects.link(final_obj)
    return final_obj


def join_skinned_parts(mesh_name, weighted_parts, arm_obj):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    combined_bm = bmesh.new()
    uv_layer = combined_bm.loops.layers.uv.new("UVMap")
    mat_list = []
    mat_map = {}
    vert_weights = []

    for (obj, rule) in weighted_parts:
        eval_obj = obj.evaluated_get(depsgraph)
        tm = bpy.data.meshes.new_from_object(eval_obj)
        tm.transform(obj.matrix_world)

        local_map = {}
        for idx, m in enumerate(tm.materials):
            if m is None:
                continue
            if m.name not in mat_map:
                mat_map[m.name] = len(mat_list)
                mat_list.append(m)
            local_map[idx] = mat_map[m.name]

        off = len(combined_bm.verts)
        for v in tm.vertices:
            combined_bm.verts.new(v.co)
            vert_weights.append(eval_weight_rule(rule, v.co))
        combined_bm.verts.ensure_lookup_table()

        src_uv = tm.uv_layers.active.data if tm.uv_layers.active else None
        for poly in tm.polygons:
            p_verts = [combined_bm.verts[off + vi] for vi in poly.vertices]
            try:
                f = combined_bm.faces.new(p_verts)
                f.smooth = poly.use_smooth
                f.material_index = local_map.get(poly.material_index, 0)
                if src_uv:
                    for li, loop in enumerate(f.loops):
                        sc = src_uv[poly.loop_indices[li]].uv
                        loop[uv_layer].uv = (sc.x, sc.y)
            except ValueError:
                pass
        bpy.data.meshes.remove(tm)

    for (obj, _) in weighted_parts:
        bpy.data.objects.remove(obj, do_unlink=True)

    bmesh.ops.triangulate(combined_bm, faces=combined_bm.faces[:])
    final_mesh = bpy.data.meshes.new(mesh_name + "_mesh")
    combined_bm.normal_update()
    combined_bm.to_mesh(final_mesh)
    combined_bm.free()
    for m in mat_list:
        final_mesh.materials.append(m)

    final_obj = bpy.data.objects.new(mesh_name, final_mesh)
    bpy.context.collection.objects.link(final_obj)
    final_obj.parent = arm_obj

    vgroups = {bn: final_obj.vertex_groups.new(name=bn) for bn in BONE_NAMES}
    for v_idx, wlist in enumerate(vert_weights):
        for bname, wval in wlist:
            vgroups[bname].add([v_idx], wval, 'REPLACE')

    arm_mod = final_obj.modifiers.new(name="Armature", type='ARMATURE')
    arm_mod.object = arm_obj
    return final_obj


# =============================================================================
# 4. SHARED HUMANOID SKELETON `Char_Rig` & ANATOMICAL WEIGHT FUNCTIONS
# =============================================================================
# Tactical Ready Stance Joint Landmarks (Blender space: +X Right, +Y Forward, +Z Up)
JOINTS = {
    'hips_h': Vector((0.0, 0.00, 0.94)),
    'spine_h': Vector((0.0, 0.00, 1.06)),
    'chest_h': Vector((0.0, 0.00, 1.23)),
    'neck_h': Vector((0.0, -0.01, 1.45)),
    'head_h': Vector((0.0, 0.00, 1.54)),
    'head_t': Vector((0.0, 0.00, 1.84)),

    # Right arm (trigger hand gripping pistol grip at x=+0.10, y=+0.30, z=1.16)
    'sh_r': Vector((0.205, -0.01, 1.38)),
    'el_r': Vector((0.245, 0.06, 1.13)),
    'wr_r': Vector((0.115, 0.28, 1.16)),
    'hd_r': Vector((0.100, 0.35, 1.165)),

    # Left arm (support hand cradling rifle forend at x=+0.065, y=+0.54, z=1.19)
    'sh_l': Vector((-0.205, -0.01, 1.38)),
    'el_l': Vector((-0.215, 0.17, 1.14)),
    'wr_l': Vector((0.035, 0.50, 1.185)),
    'hd_l': Vector((0.075, 0.57, 1.195)),

    # Weapon bone (parented to Hand_R, pointing straight forward +Y)
    'wep_h': Vector((0.100, 0.30, 1.21)),
    'wep_t': Vector((0.100, 0.82, 1.21)),

    # Legs (athletic combat stance, boots flat on z = 0.00m)
    'hip_r': Vector((0.115, 0.00, 0.92)),
    'kn_r': Vector((0.122, 0.025, 0.50)),
    'an_r': Vector((0.122, -0.015, 0.10)),
    'ft_r': Vector((0.125, 0.165, 0.025)),

    'hip_l': Vector((-0.115, 0.00, 0.92)),
    'kn_l': Vector((-0.122, 0.025, 0.50)),
    'an_l': Vector((-0.122, -0.015, 0.10)),
    'ft_l': Vector((-0.125, 0.165, 0.025)),
}


def build_char_rig():
    arm_data = bpy.data.armatures.new("Char_Rig_Armature")
    arm_obj = bpy.data.objects.new("Char_Rig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    def add_b(name, head, tail, parent=None):
        b = eb.new(name)
        b.head = head
        b.tail = tail
        b.use_connect = False
        if parent is not None:
            b.parent = eb[parent]
        return b

    J = JOINTS
    add_b("Hips", J['hips_h'], J['spine_h'])
    add_b("Spine", J['spine_h'], J['chest_h'], "Hips")
    add_b("Chest", J['chest_h'], J['neck_h'], "Spine")
    add_b("Neck", J['neck_h'], J['head_h'], "Chest")
    add_b("Head", J['head_h'], J['head_t'], "Neck")

    add_b("UpperArm_R", J['sh_r'], J['el_r'], "Chest")
    add_b("LowerArm_R", J['el_r'], J['wr_r'], "UpperArm_R")
    add_b("Hand_R", J['wr_r'], J['hd_r'], "LowerArm_R")
    add_b("Weapon_Bone", J['wep_h'], J['wep_t'], "Hand_R")

    add_b("UpperArm_L", J['sh_l'], J['el_l'], "Chest")
    add_b("LowerArm_L", J['el_l'], J['wr_l'], "UpperArm_L")
    add_b("Hand_L", J['wr_l'], J['hd_l'], "LowerArm_L")

    add_b("UpperLeg_R", J['hip_r'], J['kn_r'], "Hips")
    add_b("LowerLeg_R", J['kn_r'], J['an_r'], "UpperLeg_R")
    add_b("Foot_R", J['an_r'], J['ft_r'], "LowerLeg_R")

    add_b("UpperLeg_L", J['hip_l'], J['kn_l'], "Hips")
    add_b("LowerLeg_L", J['kn_l'], J['an_l'], "UpperLeg_L")
    add_b("Foot_L", J['an_l'], J['ft_l'], "LowerLeg_L")

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj


def weight_torso(co):
    z = co.z
    w_hips = 1.0 - smoothstep(0.95, 1.08, z)
    w_spine = smoothstep(0.95, 1.08, z) * (1.0 - smoothstep(1.16, 1.28, z))
    w_chest = smoothstep(1.16, 1.28, z) * (1.0 - smoothstep(1.42, 1.50, z))
    w_neck = smoothstep(1.42, 1.50, z)
    return {"Hips": w_hips, "Spine": w_spine, "Chest": w_chest, "Neck": w_neck}


def make_leg_weight_fn(side):
    u_leg = f"UpperLeg_{side}"
    l_leg = f"LowerLeg_{side}"
    foot = f"Foot_{side}"

    def fn(co):
        z = co.z
        w_hips = 1.0 - smoothstep(0.86, 0.96, z) if False else smoothstep(0.88, 0.98, z)
        w_upper = (1.0 - w_hips) * smoothstep(0.44, 0.56, z)
        w_lower = (1.0 - smoothstep(0.44, 0.56, z)) * smoothstep(0.08, 0.15, z)
        w_foot = 1.0 - smoothstep(0.08, 0.15, z)
        return {"Hips": w_hips * 0.45, u_leg: w_upper + w_hips * 0.55, l_leg: w_lower, foot: w_foot}

    return fn


def seg_proj_t(p, a, b):
    ab = b - a
    denom = ab.length_squared
    if denom < 1e-8:
        return 0.0, (p - a).length
    t = clamp((p - a).dot(ab) / denom, 0.0, 1.0)
    proj = a + ab * t
    return t, (p - proj).length


def make_arm_weight_fn(side):
    J = JOINTS
    sh = J['sh_r'] if side == 'R' else J['sh_l']
    el = J['el_r'] if side == 'R' else J['el_l']
    wr = J['wr_r'] if side == 'R' else J['wr_l']
    hd = J['hd_r'] if side == 'R' else J['hd_l']
    u_arm = f"UpperArm_{side}"
    l_arm = f"LowerArm_{side}"
    hand = f"Hand_{side}"

    def fn(co):
        t1, d1 = seg_proj_t(co, sh, el)
        t2, d2 = seg_proj_t(co, el, wr)
        t3, d3 = seg_proj_t(co, wr, hd)
        # Continuous coordinate s along arm: [0..1] upper, [1..2] lower, [2..3] hand
        if d1 <= d2 and d1 <= d3:
            s = t1
        elif d2 <= d3:
            s = 1.0 + t2
        else:
            s = 2.0 + t3
        w_chest = 1.0 - smoothstep(0.0, 0.22, s)
        w_u = smoothstep(0.0, 0.22, s) * (1.0 - smoothstep(0.82, 1.18, s))
        w_l = smoothstep(0.82, 1.18, s) * (1.0 - smoothstep(1.85, 2.12, s))
        w_h = smoothstep(1.85, 2.12, s)
        return {"Chest": w_chest * 0.45, u_arm: w_u + w_chest * 0.55, l_arm: w_l, hand: w_h}

    return fn


# =============================================================================
# 5. THREE TACTICAL ENEMY ARCHETYPES (`Mesh_Guard`, `Mesh_Elite`, `Mesh_Boss`)
# =============================================================================
def add_common_limbs_and_boots(wp, mats, suit_mat, armor_mat, boot_mat, trim_mat, bulk=1.0, heavy_greaves=False):
    J = JOINTS
    # Torso + Pelvis continuous combat uniform loft
    wp.append((p_loft_z("BodyLoft", [
        (0, 0.00, 0.77, 0.168 * bulk, 0.118 * bulk),
        (0, 0.00, 0.89, 0.188 * bulk, 0.130 * bulk),
        (0, 0.00, 1.04, 0.178 * bulk, 0.124 * bulk),
        (0, 0.01, 1.22, 0.212 * bulk, 0.144 * bulk),
        (0, 0.00, 1.39, 0.224 * bulk, 0.142 * bulk),
        (0, -0.005, 1.48, 0.112 * bulk, 0.098 * bulk),
    ], suit_mat, seg=16), weight_torso))

    # Combat collar
    wp.append((p_cyl("Collar", 0.105 * bulk, 0.118 * bulk, 0.075, (0, -0.005, 1.47), suit_mat, verts=16, scale=(1.04, 0.94, 1)),
               {"Chest": 0.65, "Neck": 0.35}))

    # Tactical Battle Belt + Metal Cobra Buckle + Buttpack + Right Thigh Holster
    wp.append((p_cyl("BattleBelt", 0.194 * bulk, 0.194 * bulk, 0.068, (0, 0, 0.91), mats['tac_black'], verts=18, scale=(1.04, 0.72, 1)), "Hips"))
    wp.append((p_box("BeltBuckle", (0.062, 0.026, 0.052), (0, 0.142 * bulk, 0.91), mats['steel_bright'], bevel=0.004), "Hips"))
    wp.append((p_box("DumpPouch", (0.17 * bulk, 0.082, 0.13), (0, -0.155 * bulk, 0.91), armor_mat, bevel=0.010), "Hips"))

    # Left & Right Legs + Cargo Pockets + Hard Kneepads + Tactical Combat Boots (flush at z = 0.00m!)
    for side, sx in [("R", 1.0), ("L", -1.0)]:
        hip = J['hip_r'] if sx > 0 else J['hip_l']
        kn = J['kn_r'] if sx > 0 else J['kn_l']
        an = J['an_r'] if sx > 0 else J['an_l']
        leg_w = make_leg_weight_fn(side)

        stations = [
            (hip + Vector((sx * 0.004 * (bulk - 1), 0, 0.02)), 0.108 * bulk, 0.112 * bulk),
            (hip.lerp(kn, 0.48), 0.098 * bulk, 0.102 * bulk),
            (kn, 0.082 * bulk, 0.086 * bulk),
            (kn.lerp(an, 0.52), 0.078 * bulk, 0.082 * bulk),
            (an + Vector((0, 0, 0.03)), 0.064 * bulk, 0.068 * bulk),
            (an - Vector((0, 0, 0.02)), 0.058 * bulk, 0.062 * bulk),
        ]
        wp.append((p_loft_path(f"LegLoft_{side}", stations, suit_mat, seg=14), leg_w))

        # Thigh cargo pocket / drop-leg subload
        thigh_mid = hip.lerp(kn, 0.45)
        wp.append((p_box(
            f"CargoPocket_{side}", (0.036, 0.125, 0.165),
            (thigh_mid.x + sx * 0.095 * bulk, thigh_mid.y + 0.01, thigh_mid.z),
            armor_mat if sx > 0 else suit_mat, bevel=0.008
        ), f"UpperLeg_{side}"))

        # Sculpted Hard-Shell Tactical Kneepad + Strap
        wp.append((p_box(
            f"Kneepad_{side}", (0.118 * bulk, 0.058, 0.138),
            (kn.x, kn.y + 0.078 * bulk, kn.z),
            trim_mat if heavy_greaves else mats['tac_black'], bevel=0.014
        ), {f"LowerLeg_{side}": 0.65, f"UpperLeg_{side}": 0.35}))
        if heavy_greaves:
            # Extra Juggernaut shin greave armor + gold trim
            shin = kn.lerp(an, 0.46)
            wp.append((p_box(
                f"ShinGreave_{side}", (0.124 * bulk, 0.052, 0.22),
                (shin.x, shin.y + 0.074 * bulk, shin.z),
                armor_mat, bevel=0.010
            ), f"LowerLeg_{side}"))

        # Combat Boot resting flush at z = 0.000m!
        bx = an.x
        wp.append((p_box(f"BootSole_{side}", (0.112 * bulk, 0.265, 0.028), (bx, 0.052, 0.014), mats['tac_black'], bevel=0.005), f"Foot_{side}"))
        wp.append((p_box(f"BootUpper_{side}", (0.104 * bulk, 0.242, 0.078), (bx, 0.044, 0.064), boot_mat, bevel=0.014), f"Foot_{side}"))
        wp.append((p_box(f"BootToeCap_{side}", (0.100 * bulk, 0.088, 0.054), (bx, 0.132, 0.046), mats['tac_black'], bevel=0.012), f"Foot_{side}"))
        wp.append((p_cyl(f"BootAnkle_{side}", 0.058 * bulk, 0.062 * bulk, 0.082, (bx, -0.010, 0.115), boot_mat, verts=14),
                   {f"Foot_{side}": 0.55, f"LowerLeg_{side}": 0.45}))

    # Left & Right Sculpted Tactical Sleeves + Elbow Pads + Hard-Knuckle Gloves
    for side, sx in [("R", 1.0), ("L", -1.0)]:
        sh = J['sh_r'] if sx > 0 else J['sh_l']
        el = J['el_r'] if sx > 0 else J['el_l']
        wr = J['wr_r'] if sx > 0 else J['wr_l']
        hd = J['hd_r'] if sx > 0 else J['hd_l']
        arm_w = make_arm_weight_fn(side)

        arm_stations = [
            (sh, 0.076 * bulk, 0.078 * bulk),
            (sh.lerp(el, 0.50), 0.068 * bulk, 0.070 * bulk),
            (el, 0.060 * bulk, 0.062 * bulk),
            (el.lerp(wr, 0.55), 0.054 * bulk, 0.056 * bulk),
            (wr, 0.044 * bulk, 0.046 * bulk),
        ]
        wp.append((p_loft_path(f"ArmLoft_{side}", arm_stations, suit_mat, seg=14), arm_w))

        # Upper-arm Velcro IFF unit patch
        up_mid = sh.lerp(el, 0.36)
        out_dir = Vector((sx, 0, 0.15)).normalized()
        q_up = Vector((0, 0, 1)).rotation_difference((el - sh).normalized())
        wp.append((p_box(
            f"ArmPatch_{side}", (0.018, 0.078, 0.095),
            up_mid + out_dir * (0.066 * bulk), trim_mat, rot=q_up.to_euler('XYZ'), bevel=0.003
        ), f"UpperArm_{side}"))

        # Elbow guard
        wp.append((p_sphere(
            f"ElbowPad_{side}", 0.052 * bulk, el + Vector((sx * 0.018, -0.028, -0.012)),
            mats['tac_black'], scale=(0.85, 0.95, 1.1)
        ), {f"UpperArm_{side}": 0.5, f"LowerArm_{side}": 0.5}))

        # Tactical Gloved Hand + Hard-Knuckle Plate
        q_h = Vector((0, 1, 0)).rotation_difference((hd - wr).normalized())
        h_mid = wr.lerp(hd, 0.55)
        wp.append((p_box(
            f"GlovePalm_{side}", (0.052 * bulk, 0.088, 0.072),
            h_mid, mats['tac_black'], rot=q_h.to_euler('XYZ'), bevel=0.010
        ), f"Hand_{side}"))
        wp.append((p_box(
            f"GloveKnuckle_{side}", (0.056 * bulk, 0.040, 0.022),
            h_mid + Vector((0, 0.01, 0.034)), armor_mat, rot=q_h.to_euler('XYZ'), bevel=0.004
        ), f"Hand_{side}"))


def add_assault_carbine(wp, mats, suppressed=False):
    """Builds a crisp SOPMOD / Spec-Ops rifle aligned along +Y on Weapon_Bone (x=0.10, z=1.21)."""
    gm = mats['gunmetal']
    tb = mats['tac_black']
    wx, wz = 0.100, 1.215

    # Upper & Lower Billet Receiver + Ejection Port
    wp.append((p_box("Rifle_Receiver", (0.052, 0.24, 0.082), (wx, 0.36, wz), gm, bevel=0.005), "Weapon_Bone"))
    wp.append((p_box("Rifle_TopRail", (0.034, 0.42, 0.016), (wx, 0.45, wz + 0.046), tb, bevel=0.002), "Weapon_Bone"))
    # Pistol Grip (right at Hand_R!)
    wp.append((p_box("Rifle_Grip", (0.038, 0.052, 0.105), (wx, 0.30, wz - 0.072), tb, rot=(math.radians(16), 0, 0), bevel=0.005), "Weapon_Bone"))
    # Curved 30rd Magazine
    wp.append((p_box("Rifle_Mag", (0.034, 0.068, 0.165), (wx, 0.43, wz - 0.105), tb, rot=(math.radians(-12), 0, 0), bevel=0.005), "Weapon_Bone"))
    # SOPMOD Buttstock extending back toward right shoulder
    wp.append((p_cyl("Rifle_Buffer", 0.018, 0.018, 0.18, (wx, 0.16, wz + 0.012), gm, verts=12, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
    wp.append((p_box("Rifle_Stock", (0.048, 0.16, 0.108), (wx, 0.13, wz - 0.012), tb, bevel=0.008), "Weapon_Bone"))
    # Vented M-LOK Handguard (cradled by Hand_L at y ~ 0.54!)
    wp.append((p_box("Rifle_Handguard", (0.048, 0.24, 0.062), (wx, 0.58, wz + 0.008), gm, bevel=0.006), "Weapon_Bone"))
    # Barrel + Muzzle Device / Suppressor pointing +Y
    wp.append((p_cyl("Rifle_Barrel", 0.012, 0.011, 0.20, (wx, 0.76, wz + 0.010), gm, verts=12, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
    if suppressed:
        # SOCOM Tactical Suppressor + PEQ-15 Laser Box + EOTech Holo Sight + Foregrip
        wp.append((p_cyl("Rifle_Suppressor", 0.022, 0.022, 0.18, (wx, 0.90, wz + 0.010), tb, verts=16, rot=(math.pi / 2, 0, 0), bevel=0.003), "Weapon_Bone"))
        wp.append((p_box("Rifle_PEQ15", (0.042, 0.075, 0.026), (wx, 0.62, wz + 0.064), tb, bevel=0.004), "Weapon_Bone"))
        wp.append((p_box("Rifle_Holo", (0.044, 0.072, 0.054), (wx, 0.39, wz + 0.078), tb, bevel=0.005), "Weapon_Bone"))
        wp.append((p_box("Rifle_Foregrip", (0.030, 0.038, 0.075), (wx, 0.56, wz - 0.048), tb, rot=(math.radians(-10), 0, 0), bevel=0.004), "Weapon_Bone"))
    else:
        # Birdcage Compensator + Aimpoint Micro Red-Dot + Front Sight Post
        wp.append((p_cyl("Rifle_Comp", 0.015, 0.015, 0.055, (wx, 0.87, wz + 0.010), tb, verts=12, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
        wp.append((p_cyl("Rifle_RedDot", 0.020, 0.020, 0.068, (wx, 0.39, wz + 0.074), tb, verts=14, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))


def add_juggernaut_lmg(wp, mats):
    """Builds a heavy belt-fed Squad Machine Gun with box drum & brass ammo belt on Weapon_Bone."""
    gm = mats['gunmetal']
    tb = mats['tac_black']
    gd = mats['boss_gold']
    br = mats['brass']
    wx, wz = 0.105, 1.215

    # Massive LMG Receiver & Top Feed Tray
    wp.append((p_box("LMG_Receiver", (0.078, 0.34, 0.112), (wx, 0.40, wz), gm, bevel=0.007), "Weapon_Bone"))
    wp.append((p_box("LMG_FeedCover", (0.068, 0.22, 0.032), (wx, 0.42, wz + 0.068), tb, bevel=0.005), "Weapon_Bone"))
    wp.append((p_box("LMG_GoldTrim", (0.082, 0.18, 0.022), (wx, 0.40, wz + 0.035), gd, bevel=0.003), "Weapon_Bone"))
    # Pistol Grip + Heavy Reinforced Stock
    wp.append((p_box("LMG_Grip", (0.042, 0.058, 0.115), (wx, 0.29, wz - 0.082), tb, rot=(math.radians(15), 0, 0), bevel=0.005), "Weapon_Bone"))
    wp.append((p_box("LMG_Stock", (0.056, 0.20, 0.125), (wx, 0.14, wz - 0.015), tb, bevel=0.009), "Weapon_Bone"))
    # Ventilated Barrel Shroud + Heavy Fluted Barrel + Muzzle Brake
    wp.append((p_box("LMG_Shroud", (0.070, 0.28, 0.082), (wx, 0.68, wz + 0.008), tb, bevel=0.007), "Weapon_Bone"))
    wp.append((p_cyl("LMG_Barrel", 0.018, 0.016, 0.30, (wx, 0.90, wz + 0.018), gm, verts=14, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
    wp.append((p_cyl("LMG_GasTube", 0.012, 0.012, 0.22, (wx, 0.86, wz - 0.014), gm, verts=12, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
    wp.append((p_box("LMG_MuzzleBrake", (0.044, 0.072, 0.038), (wx, 1.06, wz + 0.018), gd, bevel=0.004), "Weapon_Bone"))
    # Carry Handle + Heavy Box Ammo Drum + Exposed Brass Cartridge Belt
    wp.append((p_cyl("LMG_CarryHandle", 0.012, 0.012, 0.09, (wx + 0.045, 0.56, wz + 0.078), tb, verts=10, rot=(0, math.radians(65), 0)), "Weapon_Bone"))
    wp.append((p_box("LMG_BoxDrum", (0.135, 0.135, 0.155), (wx - 0.015, 0.44, wz - 0.125), mats['boss_crimson'], bevel=0.012), "Weapon_Bone"))
    for bi in range(5):
        t = bi / 4.0
        bx = wx - 0.068 + 0.018 * math.sin(t * 2.2)
        bz = wz - 0.04 + t * 0.09
        wp.append((p_cyl(f"LMG_Round_{bi}", 0.006, 0.004, 0.048, (bx, 0.44, bz), br, verts=8, rot=(0, math.pi / 2, 0), bevel=0), "Weapon_Bone"))


def build_mesh_guard(arm_obj, mats):
    """Mesh_Guard (港区守卫): FAST helmet, ballistic goggles, balaclava, JPC plate carrier, MOLLE, antenna, assault carbine."""
    wp = []
    add_common_limbs_and_boots(
        wp, mats,
        suit_mat=mats['guard_bdu'],
        armor_mat=mats['guard_vest'],
        boot_mat=mats['tac_black'],
        trim_mat=mats['guard_patch'],
        bulk=1.0,
        heavy_greaves=False,
    )

    # Crye JPC Plate Carrier + Cummerbund + 3 Mag Pouches + Radio & Whip Antenna + Assault Pack
    v_mat = mats['guard_vest']
    wp.append((p_box("G_PlateFront", (0.31, 0.058, 0.34), (0, 0.128, 1.22), v_mat, rot=(math.radians(-5), 0, 0), bevel=0.016), "Chest"))
    wp.append((p_box("G_PlateBack", (0.31, 0.058, 0.35), (0, -0.128, 1.23), v_mat, rot=(math.radians(4), 0, 0), bevel=0.016), "Chest"))
    wp.append((p_box("G_PatchFront", (0.13, 0.012, 0.048), (0, 0.160, 1.31), mats['guard_patch'], bevel=0.003), "Chest"))
    for sx in [-1, 1]:
        wp.append((p_box(f"G_Cummer_{sx}", (0.048, 0.22, 0.13), (sx * 0.188, 0, 1.13), v_mat, bevel=0.008),
                   {"Chest": 0.75, "Spine": 0.25}))
        wp.append((p_box(f"G_Strap_{sx}", (0.070, 0.22, 0.038), (sx * 0.125, 0, 1.42), v_mat, bevel=0.007), "Chest"))
    for mx in [-0.098, 0.0, 0.098]:
        wp.append((p_box(f"G_MagPouch_{mx}", (0.074, 0.052, 0.135), (mx, 0.168, 1.13), v_mat, bevel=0.007),
                   {"Chest": 0.8, "Spine": 0.2}))
        wp.append((p_box(f"G_MagTab_{mx}", (0.068, 0.055, 0.028), (mx, 0.172, 1.19), mats['tac_black'], bevel=0.003), "Chest"))
    # PRC-152 Radio + Flexible Whip Antenna on Left Shoulder (reaches z ~ 1.84m)
    wp.append((p_box("G_Radio", (0.054, 0.042, 0.105), (-0.138, 0.138, 1.34), mats['tac_black'], bevel=0.005), "Chest"))
    wp.append((p_cyl("G_Antenna", 0.005, 0.0025, 0.42, (-0.155, -0.06, 1.63), mats['tac_black'], verts=8, bevel=0), "Chest"))
    # Compact Tactical Daypack on Back
    wp.append((p_box("G_Daypack", (0.27, 0.12, 0.31), (0, -0.195, 1.23), v_mat, bevel=0.020), "Chest"))

    # Head + Balaclava + Ballistic Goggles + High-Cut FAST Helmet + ComTac Headset (z = 1.48..1.85m)
    wp.append((p_cyl("G_Neck", 0.064, 0.072, 0.11, (0, -0.01, 1.50), mats['balaclava'], verts=16),
               {"Neck": 0.65, "Head": 0.35}))
    wp.append((p_sphere("G_Cranium", 0.118, (0, 0.008, 1.665), mats['balaclava'], scale=(0.91, 1.04, 1.13)), "Head"))
    wp.append((p_box("G_GoggleFrame", (0.198, 0.060, 0.068), (0, 0.098, 1.675), mats['tac_black'], bevel=0.012), "Head"))
    wp.append((p_sphere("G_GoggleLens", 0.100, (0, 0.062, 1.675), mats['guard_goggle'], scale=(0.95, 0.76, 0.32)), "Head"))
    wp.append((p_cyl("G_GoggleStrap", 0.118, 0.118, 0.028, (0, 0.005, 1.68), mats['tac_black'], verts=18, scale=(0.94, 1.07, 1)), "Head"))
    wp.append((p_helmet_dome("G_FASTHelm", 0.142, (0, 0.004, 1.716), mats['guard_helm'], flare_ears=False, cut_z=-0.01), "Head"))
    wp.append((p_box("G_NVGShroud", (0.046, 0.022, 0.048), (0, 0.147, 1.765), mats['steel_bright'], rot=(math.radians(16), 0, 0), bevel=0.003), "Head"))
    for sx in [-1, 1]:
        wp.append((p_box(f"G_ArcRail_{sx}", (0.018, 0.105, 0.022), (sx * 0.132, 0.015, 1.725), mats['tac_black'], bevel=0.003), "Head"))
        wp.append((p_cyl(f"G_ComTac_{sx}", 0.042, 0.036, 0.030, (sx * 0.122, -0.005, 1.66), mats['tac_black'], verts=14, rot=(0, math.pi / 2, 0)), "Head"))

    add_assault_carbine(wp, mats, suppressed=False)
    return join_skinned_parts("Mesh_Guard", wp, arm_obj)


def build_mesh_elite(arm_obj, mats):
    """Mesh_Elite (中控精锐): Midnight-slate Ops-Core + Quad-Tube GPNVG-18 glowing NVGs, pauldrons, throat guard, crimson trim, suppressed rifle."""
    wp = []
    add_common_limbs_and_boots(
        wp, mats,
        suit_mat=mats['elite_suit'],
        armor_mat=mats['elite_armor'],
        boot_mat=mats['tac_black'],
        trim_mat=mats['elite_crimson'],
        bulk=1.04,
        heavy_greaves=False,
    )

    ar = mats['elite_armor']
    cr = mats['elite_crimson']
    # Heavy CPC Modular Ceramic Vest + Groin Flap + Throat Guard + Breacher Pack
    wp.append((p_box("E_PlateFront", (0.33, 0.068, 0.36), (0, 0.135, 1.23), ar, rot=(math.radians(-5), 0, 0), bevel=0.016), "Chest"))
    wp.append((p_box("E_CrimsonChevron", (0.20, 0.015, 0.055), (0, 0.170, 1.32), cr, bevel=0.004), "Chest"))
    wp.append((p_box("E_PlateBack", (0.33, 0.068, 0.37), (0, -0.135, 1.24), ar, rot=(math.radians(4), 0, 0), bevel=0.016), "Chest"))
    wp.append((p_box("E_GroinFlap", (0.20, 0.032, 0.14), (0, 0.148, 0.96), ar, rot=(math.radians(-8), 0, 0), bevel=0.008), "Hips"))
    # Ballistic Throat Collar
    wp.append((p_cyl("E_ThroatGuard", 0.132, 0.142, 0.075, (0, 0.012, 1.46), ar, verts=18, scale=(1.06, 0.96, 1)),
               {"Chest": 0.75, "Neck": 0.25}))
    # Armored Shoulder Pauldrons with Crimson Unit Stripes
    for sx, side in [(-1.0, "L"), (1.0, "R")]:
        sh = JOINTS['sh_r'] if sx > 0 else JOINTS['sh_l']
        wp.append((p_box(
            f"E_Pauldron_{side}", (0.105, 0.175, 0.145),
            (sh.x + sx * 0.045, sh.y + 0.005, sh.z - 0.02),
            ar, rot=(0, sx * math.radians(18), 0), bevel=0.014
        ), {f"UpperArm_{side}": 0.80, "Chest": 0.20}))
        wp.append((p_box(
            f"E_PauldronTrim_{side}", (0.110, 0.145, 0.028),
            (sh.x + sx * 0.052, sh.y + 0.005, sh.z + 0.02),
            cr, rot=(0, sx * math.radians(18), 0), bevel=0.004
        ), {f"UpperArm_{side}": 0.80, "Chest": 0.20}))

    for mx in [-0.115, -0.038, 0.038, 0.115]:
        wp.append((p_box(f"E_FastMag_{mx}", (0.064, 0.054, 0.14), (mx, 0.176, 1.13), mats['tac_black'], bevel=0.006),
                   {"Chest": 0.8, "Spine": 0.2}))
    # Glowing Emerald Chem-Light stick clipped to chest MOLLE
    wp.append((p_cyl("E_ChemLight", 0.008, 0.008, 0.11, (-0.135, 0.168, 1.29), mats['elite_nvg_glow'], verts=10, rot=(0, math.radians(18), 0), bevel=0), "Chest"))
    wp.append((p_box("E_BreacherPack", (0.29, 0.13, 0.34), (0, -0.20, 1.24), ar, bevel=0.018), "Chest"))

    # Head + Half-Shell Respirator + Ops-Core SF Helmet + Quad-Tube GPNVG-18 Panoramic NVGs!
    wp.append((p_cyl("E_Neck", 0.066, 0.074, 0.11, (0, -0.01, 1.50), mats['balaclava'], verts=16),
               {"Neck": 0.65, "Head": 0.35}))
    wp.append((p_sphere("E_Cranium", 0.118, (0, 0.008, 1.665), mats['balaclava'], scale=(0.91, 1.04, 1.13)), "Head"))
    wp.append((p_box("E_Respirator", (0.125, 0.075, 0.082), (0, 0.095, 1.615), mats['tac_black'], bevel=0.014), "Head"))
    wp.append((p_helmet_dome("E_OpsCore", 0.143, (0, 0.004, 1.718), ar, flare_ears=False, cut_z=-0.01), "Head"))
    wp.append((p_box("E_BatteryPack", (0.082, 0.036, 0.062), (0, -0.148, 1.715), mats['tac_black'], bevel=0.006), "Head"))
    for sx in [-1, 1]:
        wp.append((p_cyl(f"E_ComTac_{sx}", 0.044, 0.038, 0.032, (sx * 0.124, -0.005, 1.66), mats['tac_black'], verts=14, rot=(0, math.pi / 2, 0)), "Head"))

    # Wilcox L4G24 Flip-Down Mount + Quad-Tube GPNVG-18 Panoramic Night Vision Pods (4 glowing emerald lenses!)
    wp.append((p_box("E_NVGBridge", (0.205, 0.035, 0.028), (0, 0.152, 1.712), mats['gunmetal'], bevel=0.004), "Head"))
    wp.append((p_box("E_NVGArm", (0.036, 0.055, 0.058), (0, 0.148, 1.745), mats['gunmetal'], rot=(math.radians(-22), 0, 0), bevel=0.004), "Head"))
    quad_specs = [
        (-0.082, 0.168, -16.0),
        (-0.032, 0.178, -5.0),
        (0.032, 0.178, 5.0),
        (0.082, 0.168, 16.0),
    ]
    for qi, (qx, qy, yaw_deg) in enumerate(quad_specs):
        zr = math.radians(-yaw_deg)
        rot_tube = (math.pi / 2, 0, zr)
        wp.append((p_cyl(f"E_NVGTube_{qi}", 0.021, 0.019, 0.086, (qx, qy, 1.682), mats['tac_black'], verts=14, rot=rot_tube, bevel=0.002), "Head"))
        # Glowing front emerald phosphor objective lens + rear ocular glow!
        fwd_x = qx + math.sin(math.radians(yaw_deg)) * 0.044
        fwd_y = qy + math.cos(math.radians(yaw_deg)) * 0.044
        wp.append((p_cyl(f"E_NVGLensF_{qi}", 0.017, 0.017, 0.008, (fwd_x, fwd_y, 1.682), mats['elite_nvg_glow'], verts=14, rot=rot_tube, bevel=0), "Head"))
        bk_x = qx - math.sin(math.radians(yaw_deg)) * 0.043
        bk_y = qy - math.cos(math.radians(yaw_deg)) * 0.043
        wp.append((p_cyl(f"E_NVGLensR_{qi}", 0.016, 0.016, 0.008, (bk_x, bk_y, 1.682), mats['elite_nvg_glow'], verts=12, rot=rot_tube, bevel=0), "Head"))

    add_assault_carbine(wp, mats, suppressed=True)
    return join_skinned_parts("Mesh_Elite", wp, arm_obj)


def build_mesh_boss(arm_obj, mats):
    """Mesh_Boss (重装首领): Heavy Juggernaut blast helmet with gold-trimmed crimson visor slit, EOD collar, heavy pauldrons, chest ammo belt, crimson-gold plating, HMG."""
    wp = []
    add_common_limbs_and_boots(
        wp, mats,
        suit_mat=mats['boss_suit'],
        armor_mat=mats['boss_plate'],
        boot_mat=mats['boss_plate'],
        trim_mat=mats['boss_gold'],
        bulk=1.18,
        heavy_greaves=True,
    )

    pl = mats['boss_plate']
    cr = mats['boss_crimson']
    gd = mats['boss_gold']
    br = mats['brass']

    # Layered Juggernaut Torso Armor + Crimson Breastplate + Gold Trim + Groin & Hip Tassets
    wp.append((p_box("B_ChestPlate", (0.39, 0.088, 0.39), (0, 0.148, 1.23), pl, rot=(math.radians(-4), 0, 0), bevel=0.018), "Chest"))
    wp.append((p_box("B_CrimsonBreast", (0.31, 0.025, 0.24), (0, 0.192, 1.27), cr, rot=(math.radians(-4), 0, 0), bevel=0.008), "Chest"))
    wp.append((p_box("B_GoldBarTop", (0.28, 0.022, 0.032), (0, 0.202, 1.36), gd, bevel=0.004), "Chest"))
    wp.append((p_box("B_CoreEmblem", (0.095, 0.020, 0.055), (0, 0.206, 1.28), mats['boss_visor_glow'], bevel=0.004), "Chest"))
    wp.append((p_box("B_BackArmor", (0.39, 0.092, 0.40), (0, -0.150, 1.24), pl, rot=(math.radians(4), 0, 0), bevel=0.018), "Chest"))
    wp.append((p_box("B_GroinArmor", (0.24, 0.042, 0.18), (0, 0.168, 0.94), cr, rot=(math.radians(-8), 0, 0), bevel=0.010), "Hips"))
    for sx in [-1, 1]:
        wp.append((p_box(f"B_HipTasset_{sx}", (0.052, 0.22, 0.18), (sx * 0.228, 0.0, 0.93), pl, rot=(0, sx * math.radians(-10), 0), bevel=0.010), "Hips"))

    # Diagonal Linked Brass 7.62mm Ammo Belt Draped Across Chest!
    for bi in range(11):
        t = bi / 10.0
        bx = -0.155 + t * 0.31
        bz = 1.40 - t * 0.28
        by = 0.214 - 0.020 * (2 * t - 1) ** 2
        wp.append((p_cyl(
            f"B_ChestBullet_{bi}", 0.0105, 0.006, 0.072,
            (bx, by, bz), br, verts=8, rot=(0, math.radians(52), math.radians(15)), bevel=0
        ), "Chest"))

    # Thick Wrap-Around EOD Kevlar & Steel Blast Collar / Gorget
    wp.append((p_cyl("B_BlastCollar", 0.175, 0.195, 0.125, (0, 0.005, 1.46), pl, verts=20, scale=(1.12, 0.96, 1)), "Chest"))
    wp.append((p_cyl("B_CollarGoldRim", 0.178, 0.182, 0.022, (0, 0.005, 1.52), gd, verts=20, scale=(1.12, 0.96, 1)), "Chest"))

    # Massive Multi-Tier Juggernaut Shoulder Pauldrons + Forearm Vambraces
    for sx, side in [(-1.0, "L"), (1.0, "R")]:
        sh = JOINTS['sh_r'] if sx > 0 else JOINTS['sh_l']
        el = JOINTS['el_r'] if sx > 0 else JOINTS['el_l']
        wr = JOINTS['wr_r'] if sx > 0 else JOINTS['wr_l']
        wp.append((p_box(
            f"B_PauldronUpper_{side}", (0.145, 0.22, 0.165),
            (sh.x + sx * 0.072, sh.y, sh.z - 0.01),
            cr, rot=(0, sx * math.radians(22), 0), bevel=0.016
        ), {f"UpperArm_{side}": 0.78, "Chest": 0.22}))
        wp.append((p_box(
            f"B_PauldronRim_{side}", (0.154, 0.20, 0.034),
            (sh.x + sx * 0.078, sh.y, sh.z + 0.045),
            gd, rot=(0, sx * math.radians(22), 0), bevel=0.005
        ), {f"UpperArm_{side}": 0.78, "Chest": 0.22}))
        # Forearm armored vambrace
        fa_mid = el.lerp(wr, 0.48)
        q_fa = Vector((0, 0, 1)).rotation_difference((wr - el).normalized())
        wp.append((p_cyl(
            f"B_Vambrace_{side}", 0.068, 0.056, 0.16,
            fa_mid, pl, verts=14, rot=q_fa.to_euler('XYZ')
        ), f"LowerArm_{side}"))

    # Heavy Command Comms Backpack + Transponder Antenna (beacon tip at z = 1.87m)
    wp.append((p_box("B_CommandPack", (0.34, 0.16, 0.38), (0, -0.23, 1.25), pl, bevel=0.018), "Chest"))
    wp.append((p_box("B_PackCrimson", (0.26, 0.025, 0.24), (0, -0.315, 1.26), cr, bevel=0.006), "Chest"))
    wp.append((p_cyl("B_Mast", 0.012, 0.007, 0.38, (-0.12, -0.24, 1.63), mats['steel_bright'], verts=10, bevel=0), "Chest"))
    wp.append((p_sphere("B_MastBeacon", 0.026, (-0.12, -0.24, 1.84), mats['boss_visor_glow'], u_seg=12, v_seg=10), "Chest"))

    # Altyn / Juggernaut Ballistic Blast Helmet + Gold-Trimmed Face Shield + Glowing Crimson Visor Slit (z = 1.50..1.88m)
    wp.append((p_cyl("B_Neck", 0.075, 0.082, 0.11, (0, -0.01, 1.50), mats['boss_suit'], verts=16),
               {"Neck": 0.65, "Head": 0.35}))
    wp.append((p_helmet_dome("B_JugHelm", 0.160, (0, 0.006, 1.716), pl, flare_ears=True, cut_z=-0.03, scale=(0.98, 1.06, 1.02)), "Head"))
    # Heavy Lowered Blast Face-Shield + Gold Brow Frame + Glowing Visor Slit
    wp.append((p_cyl("B_BlastShield", 0.150, 0.148, 0.145, (0, 0.030, 1.655), pl, verts=20, scale=(0.98, 0.92, 1)), "Head"))
    wp.append((p_box("B_GoldBrow", (0.235, 0.042, 0.034), (0, 0.158, 1.735), gd, bevel=0.005), "Head"))
    wp.append((p_box("B_GoldChin", (0.205, 0.038, 0.026), (0, 0.152, 1.605), gd, bevel=0.004), "Head"))
    wp.append((p_box("B_VisorSlit", (0.195, 0.024, 0.032), (0, 0.172, 1.685), mats['boss_visor_glow'], bevel=0.003), "Head"))

    add_juggernaut_lmg(wp, mats)
    return join_skinned_parts("Mesh_Boss", wp, arm_obj)


# =============================================================================
# 6. FIVE STATIC PBR INTERACTIVE WORLD PROPS (`y = 0` / `z_blender = 0`)
# =============================================================================
def build_prop_supply_case(mats):
    """Prop_SupplyCase (1.24 x 0.55 x 0.74m -> X=1.24, Z_up=0..0.55, Y_depth=-0.37..+0.37)."""
    parts = []
    ol = mats['pelican_olive']
    tb = mats['tac_black']
    st = mats['steel_bright']
    led = mats['led_teal']

    # Lower tub & upper lid with molded Pelican seam at z = 0.39m
    parts.append(p_box("SC_Tub", (1.20, 0.70, 0.38), (0, 0, 0.195), ol, bevel=0.022, seg=2))
    parts.append(p_box("SC_Gasket", (1.23, 0.73, 0.036), (0, 0, 0.395), tb, bevel=0.006))
    parts.append(p_box("SC_Lid", (1.20, 0.70, 0.135), (0, 0, 0.475), ol, bevel=0.022, seg=2))

    # Molded structural bumper ribs & corner skids resting at z = 0.000m
    for sx in [-0.46, -0.16, 0.16, 0.46]:
        parts.append(p_box(f"SC_Rib_{sx}", (0.065, 0.74, 0.535), (sx, 0, 0.2675), tb if abs(sx) > 0.3 else ol, bevel=0.008))
    for sx in [-0.56, 0.56]:
        parts.append(p_box(f"SC_SideHandle_{sx}", (0.055, 0.26, 0.055), (sx * 1.06, 0, 0.30), tb, bevel=0.008))

    # Top recessed lid stencil plate + central carry handle + 4 steel latches (front & back!) + glowing teal LED
    parts.append(p_box("SC_TopPlate", (0.54, 0.32, 0.016), (0, 0, 0.542), st, bevel=0.004))
    for sy in [-1, 1]:
        for lx in [-0.31, 0.31]:
            parts.append(p_box(f"SC_Latch_{sy}_{lx}", (0.088, 0.034, 0.135), (lx, sy * 0.365, 0.385), st, bevel=0.005))
        parts.append(p_box(f"SC_LEDFrame_{sy}", (0.36, 0.026, 0.068), (0, sy * 0.366, 0.42), tb, bevel=0.004))
        parts.append(p_box(f"SC_LEDBar_{sy}", (0.31, 0.018, 0.040), (0, sy * 0.372, 0.42), led, bevel=0.002))

    return join_static_parts("Prop_SupplyCase", parts)


def build_prop_core_safe(mats):
    """Prop_CoreSafe (1.24 x 0.58 x 0.74m -> X=1.24, Z_up=0..0.58, Y_depth=-0.37..+0.37)."""
    parts = []
    vo = mats['vault_orange']
    gm = mats['gunmetal']
    st = mats['steel_bright']
    hz = mats['hazard']
    amb = mats['beacon_amber']

    # Armored shock-skid frame at z = 0..0.06 + heavy anodized orange vault hull
    parts.append(p_box("CS_SkidBase", (1.24, 0.74, 0.065), (0, 0, 0.0325), gm, bevel=0.010))
    parts.append(p_box("CS_Hull", (1.18, 0.68, 0.45), (0, 0, 0.285), vo, bevel=0.024, seg=2))
    parts.append(p_box("CS_VaultDoor", (1.12, 0.62, 0.085), (0, 0, 0.525), gm, bevel=0.016))

    # Diagonal hazard warning stripe bands & titanium corner armor brackets
    for sx in [-0.45, 0.45]:
        parts.append(p_box(f"CS_HazardBand_{sx}", (0.14, 0.71, 0.47), (sx, 0, 0.29), hz, bevel=0.008))
    for sx in [-0.57, 0.57]:
        for sy in [-0.33, 0.33]:
            parts.append(p_box(f"CS_Corner_{sx}_{sy}", (0.10, 0.10, 0.54), (sx, sy, 0.275), gm, bevel=0.010))

    # Top rotary vault locking wheel + titanium locking bars + Biometric Keypad & Encrypted Telemetry Screen
    parts.append(p_cyl("CS_LockHub", 0.095, 0.105, 0.035, (-0.18, 0, 0.562), st, verts=18, bevel=0.004))
    parts.append(p_box("CS_LockBarA", (0.28, 0.032, 0.022), (-0.18, 0, 0.572), st, bevel=0.003))
    parts.append(p_box("CS_LockBarB", (0.032, 0.28, 0.022), (-0.18, 0, 0.572), st, bevel=0.003))
    parts.append(p_box("CS_BioPad", (0.34, 0.28, 0.028), (0.22, 0, 0.564), mats['tac_black'], bevel=0.005))
    parts.append(p_box("CS_BioScreen", (0.26, 0.16, 0.014), (0.22, 0.03, 0.576), amb, bevel=0.002))
    for sy in [-1, 1]:
        parts.append(p_box(f"CS_SideLED_{sy}", (0.34, 0.022, 0.055), (0, sy * 0.352, 0.41), amb, bevel=0.003))

    return join_static_parts("Prop_CoreSafe", parts)


def build_prop_loot_drop(mats):
    """Prop_LootDrop (0.95 x 0.48 x 0.65m -> dropped tactical 3-day assault backpack with pouches & straps)."""
    parts = []
    bp = mats['backpack_tan']
    gv = mats['guard_vest']
    tb = mats['tac_black']
    st = mats['steel_bright']

    # Main 3-day Cordura pack body resting horizontally on the ground (z = 0.00..0.48m)
    parts.append(p_box("LD_MainPack", (0.64, 0.52, 0.38), (-0.04, 0.0, 0.205), bp, rot=(0, math.radians(-3), math.radians(4)), bevel=0.045, seg=2))
    parts.append(p_box("LD_UpperAdmin", (0.48, 0.22, 0.18), (-0.03, 0.12, 0.37), gv, rot=(math.radians(-8), 0, math.radians(4)), bevel=0.026, seg=2))
    parts.append(p_box("LD_LowerAdmin", (0.50, 0.20, 0.16), (-0.04, -0.14, 0.35), gv, rot=(math.radians(6), 0, math.radians(4)), bevel=0.024, seg=2))

    # Rolled tactical sleeping mat strapped along side + side utility pouches
    parts.append(p_cyl("LD_Bedroll", 0.105, 0.105, 0.58, (0.36, 0.0, 0.11), gv, verts=16, rot=(math.pi / 2, 0, math.radians(4)), bevel=0.008))
    parts.append(p_box("LD_SidePouchL", (0.14, 0.24, 0.24), (-0.39, 0.02, 0.14), gv, bevel=0.022))

    # Compression straps, MOLLE webbing rows, polymer buckles & glowing loot-tag beacon
    for sy in [-0.14, 0.14]:
        parts.append(p_box(f"LD_Strap_{sy}", (0.68, 0.045, 0.40), (-0.04, sy, 0.205), tb, bevel=0.005))
        parts.append(p_box(f"LD_Buckle_{sy}", (0.052, 0.058, 0.025), (-0.04, sy, 0.415), st, bevel=0.003))
    for mr in [-0.06, 0.0, 0.06]:
        parts.append(p_box(f"LD_Molle_{mr}", (0.42, 0.024, 0.018), (-0.03, 0.23, 0.36 + mr), tb, bevel=0.002))
    parts.append(p_box("LD_IFFTag", (0.085, 0.045, 0.018), (0.14, 0.14, 0.468), mats['led_teal'], bevel=0.002))

    return join_static_parts("Prop_LootDrop", parts)


def build_prop_relay(mats):
    """Prop_Relay: Tripod tactical satellite dish + ruggedized glowing field laptop terminal + beacon child."""
    root = bpy.data.objects.new("Prop_Relay", None)
    bpy.context.collection.objects.link(root)

    gm = mats['gunmetal']
    tb = mats['tac_black']
    st = mats['steel_bright']
    vo = mats['vault_orange']
    amb = mats['beacon_amber']

    body_parts = []
    # Base skid plate & 3 splayed heavy tripod legs anchored to z = 0.00m
    body_parts.append(p_cyl("RL_BasePad", 0.44, 0.48, 0.07, (0, 0, 0.035), tb, verts=18, bevel=0.008))
    for li in range(3):
        ang = math.radians(li * 120.0 + 30.0)
        foot_p = Vector((math.cos(ang) * 0.44, math.sin(ang) * 0.44, 0.04))
        hub_p = Vector((math.cos(ang) * 0.12, math.sin(ang) * 0.12, 0.88))
        body_parts.append(p_cyl_between(f"RL_TripodLeg_{li}", foot_p, hub_p, 0.026, 0.022, gm, verts=12))
        body_parts.append(p_box(f"RL_FootPad_{li}", (0.11, 0.11, 0.035), (foot_p.x, foot_p.y, 0.018), vo, bevel=0.004))

    # Armored Transceiver Box & Protective Orange Crash Frame (z = 0.18..0.82m)
    body_parts.append(p_box("RL_Transceiver", (0.54, 0.46, 0.58), (0, -0.02, 0.48), gm, bevel=0.016))
    for sx in [-0.28, 0.28]:
        body_parts.append(p_box(f"RL_CrashBar_{sx}", (0.048, 0.50, 0.62), (sx, -0.02, 0.48), vo, bevel=0.008))

    # Open Ruggedized Toughbook Field Laptop on Operator Tray (facing -Y/+Z_three AND visible from 360)
    body_parts.append(p_box("RL_LaptopTray", (0.46, 0.34, 0.032), (0, -0.22, 0.80), tb, bevel=0.005))
    body_parts.append(p_box("RL_LaptopBase", (0.40, 0.28, 0.028), (0, -0.22, 0.83), gm, bevel=0.005))
    body_parts.append(p_box("RL_LaptopLid", (0.40, 0.026, 0.28), (0, -0.08, 0.96), tb, rot=(math.radians(18), 0, 0), bevel=0.005))

    # Telescoping Mast + Parabolic Satellite Dish + LNB Feed Horn (z = 0.80..2.22m)
    body_parts.append(p_cyl("RL_MastLower", 0.048, 0.042, 0.92, (0, 0.04, 1.24), st, verts=14))
    body_parts.append(p_cyl("RL_MastUpper", 0.024, 0.018, 0.62, (0, 0.04, 1.94), gm, verts=12))
    dish_rot = (math.radians(-48), math.radians(14), 0)
    body_parts.append(p_cyl("RL_SatDish", 0.46, 0.14, 0.14, (0, -0.10, 1.62), st, verts=22, rot=dish_rot, bevel=0.004))
    body_parts.append(p_cyl("RL_DishLNB", 0.024, 0.018, 0.28, (0.04, -0.25, 1.74), tb, verts=10, rot=dish_rot))

    body_obj = join_static_parts("Prop_Relay_Body", body_parts)
    body_obj.parent = root

    # Beacon child mesh (glowing Toughbook screen + mast status lamp, tagged extras.beacon = True!)
    beacon_parts = [
        p_box("RL_ScreenGlow", (0.35, 0.012, 0.22), (0, -0.095, 0.96), amb, rot=(math.radians(18), 0, 0), bevel=0.002),
        p_box("RL_FrontPanelGlow", (0.34, 0.016, 0.16), (0, 0.22, 0.56), amb, bevel=0.002),
        p_sphere("RL_TopBeacon", 0.075, (0, 0.04, 2.26), amb, u_seg=14, v_seg=10),
    ]
    beacon_obj = join_static_parts("Prop_Relay_Beacon", beacon_parts)
    beacon_obj["beacon"] = True
    beacon_obj.data["beacon"] = True
    beacon_obj.parent = root
    return root


def build_prop_bomb(mats):
    """Prop_Bomb: Ordnance ammo crates + twin warhead canisters + wired C4 demolition charge + blinking detonator."""
    root = bpy.data.objects.new("Prop_Bomb", None)
    bpy.context.collection.objects.link(root)

    ol = mats['pelican_olive']
    gm = mats['gunmetal']
    tb = mats['tac_black']
    hz = mats['hazard']
    cr = mats['boss_crimson']
    c4 = mats['c4_putty']
    gd = mats['boss_gold']
    red = mats['beacon_red']

    body_parts = []
    # Heavy Steel Pallet Skid + Twin Olive Ordnance Ammo Crates + Hazard Frame Straps (z = 0..0.74m)
    body_parts.append(p_box("BM_Skid", (1.48, 1.06, 0.08), (0, 0, 0.04), tb, bevel=0.010))
    for sx in [-0.36, 0.36]:
        body_parts.append(p_box(f"BM_AmmoCrate_{sx}", (0.68, 0.96, 0.62), (sx, 0, 0.38), ol, bevel=0.018))
    body_parts.append(p_box("BM_TopDeck", (1.46, 1.02, 0.055), (0, 0, 0.71), gm, bevel=0.008))
    for sx in [-0.54, 0.54]:
        body_parts.append(p_box(f"BM_HazardStrap_{sx}", (0.10, 1.04, 0.68), (sx, 0, 0.38), hz, bevel=0.006))

    # Twin Cylindrical Munition / Torpedo Warhead Canisters on Top Deck (pointing +Y / -Z_three!)
    for sx in [-0.33, 0.33]:
        body_parts.append(p_cyl(f"BM_Torpedo_{sx}", 0.165, 0.165, 0.96, (sx, -0.04, 0.90), ol, verts=18, rot=(math.pi / 2, 0, 0), bevel=0.005))
        body_parts.append(p_cyl(f"BM_Warhead_{sx}", 0.165, 0.035, 0.22, (sx, 0.55, 0.90), cr, verts=18, rot=(-math.pi / 2, 0, 0), bevel=0.003))
        body_parts.append(p_box(f"BM_Chock_{sx}", (0.36, 0.16, 0.10), (sx, 0, 0.76), tb, bevel=0.006))

    # Wired C4 Demolition Charge Pack (4 C4 bricks + electrical tape + detonator timer + blasting wires)
    for bx in [-0.075, 0.075]:
        for by in [-0.26, -0.10]:
            body_parts.append(p_box(f"BM_C4Brick_{bx}_{by}", (0.13, 0.14, 0.075), (bx, by, 0.78), c4, bevel=0.008))
    body_parts.append(p_box("BM_C4TapeA", (0.30, 0.045, 0.082), (0, -0.26, 0.78), tb, bevel=0.003))
    body_parts.append(p_box("BM_C4TapeB", (0.30, 0.045, 0.082), (0, -0.10, 0.78), tb, bevel=0.003))
    body_parts.append(p_box("BM_DetTimer", (0.18, 0.14, 0.055), (0, -0.18, 0.845), gm, bevel=0.005))
    body_parts.append(p_cyl("BM_WireRed", 0.008, 0.008, 0.34, (-0.12, -0.16, 0.86), cr, verts=8, rot=(0, math.radians(78), math.radians(22)), bevel=0))
    body_parts.append(p_cyl("BM_WireYel", 0.008, 0.008, 0.34, (0.12, -0.16, 0.86), gd, verts=8, rot=(0, math.radians(-78), math.radians(-22)), bevel=0))

    body_obj = join_static_parts("Prop_Bomb_Body", body_parts)
    body_obj.parent = root

    # Blinking C4 Detonator Strobe Beacon (`beacon = True`)
    beacon_parts = [
        p_sphere("BM_DetStrobe", 0.068, (0, -0.18, 0.92), red, u_seg=14, v_seg=10),
        p_box("BM_TimerReadout", (0.11, 0.065, 0.015), (0, -0.21, 0.875), red, bevel=0.002),
    ]
    beacon_obj = join_static_parts("Prop_Bomb_Beacon", beacon_parts)
    beacon_obj["beacon"] = True
    beacon_obj.data["beacon"] = True
    beacon_obj.parent = root
    return root


# =============================================================================
# 7. SIX SKELETAL ANIMATION CLIPS ON `Char_Rig`
#    (`Idle`, `Walk`, `Run`, `Aim`, `Flinch`, `Death`)
# =============================================================================
def reset_pose(arm_obj):
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.matrix_basis = Matrix.Identity(4)


def set_bone_world_delta(arm_obj, bname, rot_deg=(0.0, 0.0, 0.0), trans=(0.0, 0.0, 0.0)):
    """
    Sets pose bone local basis from intuitive character-space delta rotations (degrees):
      - rot_deg = (rx, ry, rz) around character (+X Right, +Y Forward, +Z Up):
        * Upward bones (Hips/Spine/Chest/Neck/Head): rx < 0 leans FORWARD (+Y), rx > 0 leans BACK (-Y); rz > 0 turns LEFT, rz < 0 turns RIGHT.
        * Downward bones (Legs/UpperArms): rx > 0 swings knee/elbow FORWARD (+Y), rx < 0 swings BACK (-Y) / bends knee!
      - trans = (dx, dy, dz) in character space (primarily for Hips bob/drop).
    """
    pb = arm_obj.pose.bones[bname]
    pb.rotation_mode = 'QUATERNION'
    rest_m = pb.bone.matrix_local
    head = pb.bone.head_local
    rad = (math.radians(rot_deg[0]), math.radians(rot_deg[1]), math.radians(rot_deg[2]))
    R = Euler(rad, 'XYZ').to_matrix().to_4x4()
    M_delta = Matrix.Translation(head + Vector(trans)) @ R @ Matrix.Translation(-head)
    pb.matrix_basis = rest_m.inverted() @ (M_delta @ rest_m)


def solve_left_arm_handguard_ik(arm_obj, handguard_local_offset=Vector((-0.032, 0.24, -0.020))):
    """
    Analytic 2-bone IK solver in Armature Pose Space that locks Left Wrist (`LowerArm_L.tail`)
    onto the rifle's M-LOK handguard as `Chest` and `Right Arm` (`Weapon_Bone`) move!
    """
    bpy.context.view_layer.update()
    pb_wep = arm_obj.pose.bones["Weapon_Bone"]
    # Current posed world target on rifle handguard:
    # At rest, wr_l is at (0.035, 0.50, 1.185) and wep_h is at (0.100, 0.30, 1.210) -> delta = (-0.065, +0.20, -0.025)
    rest_wep_m = pb_wep.bone.matrix_local
    posed_wep_m = pb_wep.matrix
    rest_target = JOINTS['wr_l'] + handguard_local_offset * 0.0  # Exact rest wr_l locked to Weapon_Bone!
    wep_local_pt = rest_wep_m.inverted() @ rest_target
    target = posed_wep_m @ wep_local_pt

    pb_u = arm_obj.pose.bones["UpperArm_L"]
    pb_l = arm_obj.pose.bones["LowerArm_L"]
    pb_h = arm_obj.pose.bones["Hand_L"]

    # Reset left arm to rest relative to current posed Chest first
    pb_u.matrix_basis = Matrix.Identity(4)
    pb_l.matrix_basis = Matrix.Identity(4)
    pb_h.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    S = pb_u.head.copy()
    E0 = pb_u.tail.copy()
    W0 = pb_l.tail.copy()
    L1 = (E0 - S).length
    L2 = (W0 - E0).length

    st = target - S
    dist = clamp(st.length, abs(L1 - L2) + 0.005, (L1 + L2) * 0.996)
    dir_st = st.normalized() if st.length > 1e-6 else Vector((0, 1, 0))

    # Elbow pole hint: left, slightly back & down
    pole_hint = Vector((-0.65, -0.15, -0.55)).normalized()
    perp = pole_hint - dir_st * pole_hint.dot(dir_st)
    if perp.length < 1e-5:
        perp = Vector((-1, 0, 0))
    perp.normalize()

    cos_a = clamp((L1 * L1 + dist * dist - L2 * L2) / (2.0 * L1 * dist), -1.0, 1.0)
    sin_a = math.sqrt(max(0.0, 1.0 - cos_a * cos_a))
    E_target = S + (dir_st * cos_a + perp * sin_a) * L1

    # Rotate UpperArm_L in Armature Pose Space so (E0 - S) aligns with (E_target - S)
    q_u = (E0 - S).normalized().rotation_difference((E_target - S).normalized())
    M_u_pose = Matrix.Translation(S) @ q_u.to_matrix().to_4x4() @ Matrix.Translation(-S) @ pb_u.matrix
    pb_u.matrix = M_u_pose
    bpy.context.view_layer.update()

    # Rotate LowerArm_L in Armature Pose Space so current (pb_l.tail - pb_l.head) aligns with (target - pb_l.head)
    E_cur = pb_l.head.copy()
    W_cur = pb_l.tail.copy()
    q_l = (W_cur - E_cur).normalized().rotation_difference((target - E_cur).normalized())
    M_l_pose = Matrix.Translation(E_cur) @ q_l.to_matrix().to_4x4() @ Matrix.Translation(-E_cur) @ pb_l.matrix
    pb_l.matrix = M_l_pose
    bpy.context.view_layer.update()


def insert_all_bone_keys(arm_obj, frame):
    for pb in arm_obj.pose.bones:
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        if pb.name == "Hips":
            pb.keyframe_insert(data_path="location", frame=frame)


def create_slotted_action(arm_obj, name, frame_end):
    act = bpy.data.actions.new(name=name)
    act.use_fake_user = True
    act.use_frame_range = True
    act.frame_start = 0
    act.frame_end = frame_end
    arm_obj.animation_data.action = act
    slot = act.slots.new(id_type='OBJECT', name='Char_Rig')
    arm_obj.animation_data.action_slot = slot
    return act, slot


def finalize_action_to_nla(arm_obj, act, slot):
    # Ensure linear/smooth cyclic interpolation where appropriate
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = act.name
    strip = track.strips.new(act.name, 0, act)
    strip.name = act.name
    if hasattr(strip, "action_slot"):
        strip.action_slot = slot
    track.mute = True  # Muted NLA tracks don't stack on top of each other; ACTIONS export reads each Action cleanly!


def author_all_animations(arm_obj, ref_mesh_obj=None):
    arm_obj.animation_data_create()

    # -------------------------------------------------------------------------
    # 1. `Idle` (1.6s loop -> frames 0..48 @ 30fps)
    # -------------------------------------------------------------------------
    act, slot = create_slotted_action(arm_obj, "Idle", 48)
    for f in range(0, 49, 4):
        u = f / 48.0
        ang = u * math.pi * 2.0
        ang2 = u * math.pi * 4.0
        reset_pose(arm_obj)

        set_bone_world_delta(arm_obj, "Hips", rot_deg=(0.0, math.sin(ang) * 0.9, math.sin(ang) * 1.5), trans=(math.sin(ang) * 0.008, 0.0, -0.008 + math.sin(ang2) * 0.006))
        set_bone_world_delta(arm_obj, "Spine", rot_deg=(-1.5 + math.sin(ang) * 1.4, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Chest", rot_deg=(-1.8 + math.sin(ang) * 1.8, 0.0, -math.sin(ang) * 2.0))
        # Alert tactical head scan left -> center -> right -> center
        scan_yaw = math.sin(ang) * 13.5
        scan_pitch = math.sin(ang2) * 2.2
        set_bone_world_delta(arm_obj, "Neck", rot_deg=(scan_pitch * 0.4, 0.0, scan_yaw * 0.35))
        set_bone_world_delta(arm_obj, "Head", rot_deg=(scan_pitch * 0.6, math.sin(ang) * 1.8, scan_yaw * 0.65))

        set_bone_world_delta(arm_obj, "UpperArm_R", rot_deg=(2.0 + math.sin(ang) * 2.2, 0.0, math.sin(ang) * 1.4))
        set_bone_world_delta(arm_obj, "LowerArm_R", rot_deg=(1.5 + math.sin(ang) * 1.8, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "UpperLeg_L", rot_deg=(2.5, 0.0, 2.0))
        set_bone_world_delta(arm_obj, "LowerLeg_L", rot_deg=(-4.5, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_L", rot_deg=(2.0, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "UpperLeg_R", rot_deg=(-2.0, 0.0, -2.0))
        set_bone_world_delta(arm_obj, "LowerLeg_R", rot_deg=(-3.5, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_R", rot_deg=(5.0, 0.0, 0.0))

        solve_left_arm_handguard_ik(arm_obj)
        insert_all_bone_keys(arm_obj, f)
    finalize_action_to_nla(arm_obj, act, slot)

    # -------------------------------------------------------------------------
    # 2. `Walk` (1.0s tactical patrol stride loop -> frames 0..30 @ 30fps)
    # -------------------------------------------------------------------------
    act, slot = create_slotted_action(arm_obj, "Walk", 30)
    for f in range(0, 31, 2):
        u = f / 30.0
        ph = u * math.pi * 2.0
        reset_pose(arm_obj)

        # Left leg leads at ph=0, Right leg leads at ph=pi
        sL = math.sin(ph)
        cL = math.cos(ph)
        sR = math.sin(ph + math.pi)
        cR = math.cos(ph + math.pi)

        thigh_L = sL * 26.0
        knee_L = -max(0.0, -cL) * 44.0 - 5.0
        foot_L = -sL * 12.0 + max(0.0, -cL) * 16.0

        thigh_R = sR * 26.0
        knee_R = -max(0.0, -cR) * 44.0 - 5.0
        foot_R = -sR * 12.0 + max(0.0, -cR) * 16.0

        bob = -0.022 + abs(math.cos(ph)) * 0.026
        sway_x = math.sin(ph) * 0.016

        set_bone_world_delta(arm_obj, "Hips", rot_deg=(-3.0, sL * 2.6, -sL * 5.5), trans=(sway_x, 0.0, bob))
        set_bone_world_delta(arm_obj, "Spine", rot_deg=(-4.0, 0.0, sL * 3.2))
        set_bone_world_delta(arm_obj, "Chest", rot_deg=(-5.0 + math.cos(ph * 2.0) * 1.5, -sL * 1.8, sL * 5.5))
        set_bone_world_delta(arm_obj, "Neck", rot_deg=(3.5, 0.0, -sL * 2.0))
        set_bone_world_delta(arm_obj, "Head", rot_deg=(4.5, 0.0, -sL * 2.5))

        # Rifle patrol carry bob
        set_bone_world_delta(arm_obj, "UpperArm_R", rot_deg=(4.0 - math.cos(ph * 2.0) * 3.2, 0.0, -sL * 3.5))
        set_bone_world_delta(arm_obj, "LowerArm_R", rot_deg=(2.0 + math.cos(ph * 2.0) * 2.5, 0.0, 0.0))

        set_bone_world_delta(arm_obj, "UpperLeg_L", rot_deg=(thigh_L, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "LowerLeg_L", rot_deg=(knee_L, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_L", rot_deg=(foot_L, 0.0, 0.0))

        set_bone_world_delta(arm_obj, "UpperLeg_R", rot_deg=(thigh_R, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "LowerLeg_R", rot_deg=(knee_R, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_R", rot_deg=(foot_R, 0.0, 0.0))

        solve_left_arm_handguard_ik(arm_obj)
        insert_all_bone_keys(arm_obj, f)
    finalize_action_to_nla(arm_obj, act, slot)

    # -------------------------------------------------------------------------
    # 3. `Run` (~0.65s aggressive forward-leaning sprint -> frames 0..20 @ 30fps)
    # -------------------------------------------------------------------------
    act, slot = create_slotted_action(arm_obj, "Run", 20)
    for f in range(0, 21, 1):
        u = f / 20.0
        ph = u * math.pi * 2.0
        reset_pose(arm_obj)

        sL = math.sin(ph)
        cL = math.cos(ph)
        sR = math.sin(ph + math.pi)
        cR = math.cos(ph + math.pi)

        thigh_L = sL * 46.0 + 6.0
        knee_L = -max(0.0, -cL * 0.85 + 0.25) * 68.0 - 8.0
        foot_L = -sL * 18.0 + max(0.0, -cL) * 22.0

        thigh_R = sR * 46.0 + 6.0
        knee_R = -max(0.0, -cR * 0.85 + 0.25) * 68.0 - 8.0
        foot_R = -sR * 18.0 + max(0.0, -cR) * 22.0

        bob = -0.010 + math.sin(ph * 2.0 - 0.4) * 0.024
        sway_x = sL * 0.022

        set_bone_world_delta(arm_obj, "Hips", rot_deg=(-10.0, sL * 4.5, -sL * 9.5), trans=(sway_x, 0.02, bob))
        set_bone_world_delta(arm_obj, "Spine", rot_deg=(-9.0 + math.sin(ph * 2.0) * 2.2, 0.0, sL * 5.5))
        set_bone_world_delta(arm_obj, "Chest", rot_deg=(-10.5 + math.sin(ph * 2.0) * 2.8, -sL * 3.0, sL * 9.0))
        # Keep head/eyes locked forward downrange despite aggressive torso forward lean!
        set_bone_world_delta(arm_obj, "Neck", rot_deg=(12.0, 0.0, -sL * 3.0))
        set_bone_world_delta(arm_obj, "Head", rot_deg=(15.0, 0.0, -sL * 4.0))

        # High-energy diagonal low-ready tactical rifle sprint pump across chest
        set_bone_world_delta(arm_obj, "UpperArm_R", rot_deg=(-8.0 + sL * 9.0, -8.0, 22.0 + sL * 7.0))
        set_bone_world_delta(arm_obj, "LowerArm_R", rot_deg=(16.0 + math.sin(ph * 2.0) * 5.0, 0.0, 14.0))
        set_bone_world_delta(arm_obj, "Hand_R", rot_deg=(-12.0, 0.0, 10.0))

        set_bone_world_delta(arm_obj, "UpperLeg_L", rot_deg=(thigh_L, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "LowerLeg_L", rot_deg=(knee_L, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_L", rot_deg=(foot_L, 0.0, 0.0))

        set_bone_world_delta(arm_obj, "UpperLeg_R", rot_deg=(thigh_R, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "LowerLeg_R", rot_deg=(knee_R, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_R", rot_deg=(foot_R, 0.0, 0.0))

        solve_left_arm_handguard_ik(arm_obj)
        insert_all_bone_keys(arm_obj, f)
    finalize_action_to_nla(arm_obj, act, slot)

    # -------------------------------------------------------------------------
    # 4. `Aim` (0.5s shouldered ADS stance with sharp gunfire recoil loop -> frames 0..15)
    # -------------------------------------------------------------------------
    act, slot = create_slotted_action(arm_obj, "Aim", 15)
    for f in range(0, 16, 1):
        u = f / 15.0
        # Sharp Sakurai recoil impulse peaking at frame 2 (u ~ 0.13) with damped recovery to 0 at f=0 & f=15
        if f == 0 or f == 15:
            kick = 0.0
        elif f <= 2:
            kick = f / 2.0
        else:
            t_rec = (f - 2.0) / 13.0
            kick = math.exp(-3.6 * t_rec) * math.cos(t_rec * 2.2) * (1.0 - t_rec)

        reset_pose(arm_obj)
        # Stable bladed shooting stance: knees slightly flexed, boots planted at z = 0, rifle raised to eye level!
        set_bone_world_delta(arm_obj, "Hips", rot_deg=(-2.5, 0.0, -14.0), trans=(0.0, -0.015 * kick, -0.014))
        set_bone_world_delta(arm_obj, "Spine", rot_deg=(-4.0 + 3.5 * kick, 0.0, 5.0))
        set_bone_world_delta(arm_obj, "Chest", rot_deg=(-5.0 + 5.5 * kick, 1.5 * kick, 9.0))
        # Cheek weld: head tilted slightly right & pitched forward onto optic
        set_bone_world_delta(arm_obj, "Neck", rot_deg=(3.0 + 2.5 * kick, -4.0, 0.0))
        set_bone_world_delta(arm_obj, "Head", rot_deg=(4.0 + 3.5 * kick, -6.0, 0.0))

        # Raise right arm + rifle up to shoulder/eye level (~1.42m), kicking up/back on shot!
        set_bone_world_delta(arm_obj, "UpperArm_R", rot_deg=(36.0 - 7.5 * kick, 12.0, -4.0))
        set_bone_world_delta(arm_obj, "LowerArm_R", rot_deg=(18.0 + 5.0 * kick, 0.0, -5.0))
        set_bone_world_delta(arm_obj, "Hand_R", rot_deg=(-42.0 - 6.0 * kick, -8.0, 4.0))

        set_bone_world_delta(arm_obj, "UpperLeg_L", rot_deg=(8.0, 0.0, 3.0))
        set_bone_world_delta(arm_obj, "LowerLeg_L", rot_deg=(-12.0, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_L", rot_deg=(4.0, 0.0, 0.0))

        set_bone_world_delta(arm_obj, "UpperLeg_R", rot_deg=(-7.0, 0.0, -4.0))
        set_bone_world_delta(arm_obj, "LowerLeg_R", rot_deg=(-8.0, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_R", rot_deg=(15.0, 0.0, 0.0))

        solve_left_arm_handguard_ik(arm_obj)
        insert_all_bone_keys(arm_obj, f)
    finalize_action_to_nla(arm_obj, act, slot)

    # -------------------------------------------------------------------------
    # 5. `Flinch` (0.35s sharp bullet-hit stagger one-shot -> frames 0..11 @ 30fps)
    # -------------------------------------------------------------------------
    act, slot = create_slotted_action(arm_obj, "Flinch", 11)
    for f in range(0, 12, 1):
        if f == 0 or f == 11:
            imp = 0.0
        elif f <= 2:
            imp = math.sin((f / 2.0) * (math.pi * 0.5))
        else:
            tr = (f - 2.0) / 9.0
            imp = (1.0 - tr) * math.cos(tr * 2.4)

        reset_pose(arm_obj)
        set_bone_world_delta(arm_obj, "Hips", rot_deg=(4.0 * imp, 3.0 * imp, -8.0 * imp), trans=(-0.025 * imp, -0.045 * imp, -0.042 * abs(imp)))
        set_bone_world_delta(arm_obj, "Spine", rot_deg=(13.0 * imp, 5.0 * imp, -10.0 * imp))
        set_bone_world_delta(arm_obj, "Chest", rot_deg=(19.0 * imp, 8.0 * imp, -15.0 * imp))
        set_bone_world_delta(arm_obj, "Neck", rot_deg=(12.0 * imp, -6.0 * imp, 8.0 * imp))
        set_bone_world_delta(arm_obj, "Head", rot_deg=(18.0 * imp, -10.0 * imp, 12.0 * imp))

        set_bone_world_delta(arm_obj, "UpperArm_R", rot_deg=(18.0 * imp, 16.0 * imp, -12.0 * imp))
        set_bone_world_delta(arm_obj, "LowerArm_R", rot_deg=(14.0 * imp, 0.0, 0.0))

        set_bone_world_delta(arm_obj, "UpperLeg_L", rot_deg=(10.0 * abs(imp), 0.0, 3.0 * abs(imp)))
        set_bone_world_delta(arm_obj, "LowerLeg_L", rot_deg=(-20.0 * abs(imp), 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_L", rot_deg=(10.0 * abs(imp), 0.0, 0.0))
        set_bone_world_delta(arm_obj, "UpperLeg_R", rot_deg=(6.0 * abs(imp), 0.0, -3.0 * abs(imp)))
        set_bone_world_delta(arm_obj, "LowerLeg_R", rot_deg=(-16.0 * abs(imp), 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_R", rot_deg=(10.0 * abs(imp), 0.0, 0.0))

        solve_left_arm_handguard_ik(arm_obj)
        insert_all_bone_keys(arm_obj, f)
    finalize_action_to_nla(arm_obj, act, slot)

    # -------------------------------------------------------------------------
    # 6. `Death` (0.75s dramatic knees-buckling twist & forward collapse -> frames 0..23)
    # -------------------------------------------------------------------------
    act, slot = create_slotted_action(arm_obj, "Death", 23)
    for f in range(0, 24, 1):
        u = f / 23.0
        reset_pose(arm_obj)

        # Phase A (u: 0..0.22): lethal hit shock & knees buckling down
        # Phase B (u: 0.22..0.78): twisting forward collapse onto ground
        # Phase C (u: 0.78..1.00): heavy ground impact & slight settle at z ~ 0.14m
        shock = math.sin(clamp(u / 0.22, 0.0, 1.0) * math.pi) if u < 0.22 else 0.0
        fall = smoothstep(0.14, 0.80, u)
        settle = math.sin(smoothstep(0.76, 1.0, u) * math.pi) * 0.020

        hips_dz = -0.18 * smoothstep(0.0, 0.26, u) - 0.52 * smoothstep(0.24, 0.82, u) + settle
        hips_dy = 0.26 * fall
        hips_rx = 12.0 * shock - 79.0 * fall
        hips_ry = 12.0 * fall
        hips_rz = -20.0 * smoothstep(0.05, 0.75, u)

        set_bone_world_delta(arm_obj, "Hips", rot_deg=(hips_rx, hips_ry, hips_rz), trans=(-0.04 * fall, hips_dy, hips_dz))
        set_bone_world_delta(arm_obj, "Spine", rot_deg=(14.0 * shock - 3.0 * fall, 4.0 * fall, -8.0 * shock))
        set_bone_world_delta(arm_obj, "Chest", rot_deg=(18.0 * shock - 2.0 * fall, 5.0 * fall, -10.0 * shock))
        set_bone_world_delta(arm_obj, "Neck", rot_deg=(15.0 * shock + 10.0 * fall, -10.0 * fall, 14.0 * fall))
        set_bone_world_delta(arm_obj, "Head", rot_deg=(18.0 * shock + 14.0 * fall, -16.0 * fall, 24.0 * fall))

        # Knees buckle deeply at u ~ 0.25, then extend behind torso flush on the ground (z >= 0.00m)!
        buckle = math.sin(smoothstep(0.0, 0.62, u) * math.pi) * (1.0 - 0.85 * fall)
        set_bone_world_delta(arm_obj, "UpperLeg_L", rot_deg=(34.0 * buckle - 10.0 * fall, 0.0, 8.0 * fall))
        set_bone_world_delta(arm_obj, "LowerLeg_L", rot_deg=(-68.0 * buckle - 4.0 * fall, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_L", rot_deg=(24.0 * buckle + 28.0 * fall, 0.0, 0.0))

        set_bone_world_delta(arm_obj, "UpperLeg_R", rot_deg=(26.0 * buckle - 8.0 * fall, 0.0, -10.0 * fall))
        set_bone_world_delta(arm_obj, "LowerLeg_R", rot_deg=(-60.0 * buckle - 8.0 * fall, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_R", rot_deg=(20.0 * buckle + 24.0 * fall, 0.0, 0.0))

        # Arms & rifle splay outward horizontally beside the fallen soldier without dipping below floor z = 0!
        set_bone_world_delta(arm_obj, "UpperArm_R", rot_deg=(18.0 * shock - 52.0 * fall, 42.0 * fall, -15.0 * fall))
        set_bone_world_delta(arm_obj, "LowerArm_R", rot_deg=(12.0 * (1.0 - fall) - 24.0 * fall, 18.0 * fall, -10.0 * fall))
        set_bone_world_delta(arm_obj, "Hand_R", rot_deg=(48.0 * fall, 68.0 * fall, 12.0 * fall))

        if u < 0.24:
            solve_left_arm_handguard_ik(arm_obj)
        else:
            rel = smoothstep(0.24, 0.82, u)
            set_bone_world_delta(arm_obj, "UpperArm_L", rot_deg=(14.0 * (1.0 - rel) - 48.0 * rel, -46.0 * rel, 18.0 * rel))
            set_bone_world_delta(arm_obj, "LowerArm_L", rot_deg=(-22.0 * rel, -18.0 * rel, 10.0 * rel))
            set_bone_world_delta(arm_obj, "Hand_L", rot_deg=(18.0 * rel, 0.0, 0.0))

        if ref_mesh_obj is not None and f > 0:
            bpy.context.view_layer.update()
            deps = bpy.context.evaluated_depsgraph_get()
            ev = ref_mesh_obj.evaluated_get(deps)
            tm = bpy.data.meshes.new_from_object(ev)
            min_z = min((ref_mesh_obj.matrix_world @ v.co).z for v in tm.vertices)
            bpy.data.meshes.remove(tm)
            if min_z < 0.004:
                hips_dz += (0.006 - min_z)
                set_bone_world_delta(arm_obj, "Hips", rot_deg=(hips_rx, hips_ry, hips_rz), trans=(-0.04 * fall, hips_dy, hips_dz))

        insert_all_bone_keys(arm_obj, f)
    finalize_action_to_nla(arm_obj, act, slot)

    # Clear active action & restore clean rest pose for mesh bind matrices!
    arm_obj.animation_data.action = None
    reset_pose(arm_obj)
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()


# =============================================================================
# 8. MAIN BUILD & GLTF 2.0 EXPORT
# =============================================================================
def main():
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    reset_scene()

    print("[1/5] Generating packed procedural PBR textures & materials...")
    tex = build_procedural_textures()
    mats = build_materials(tex)

    print("[2/5] Constructing shared humanoid armature Char_Rig...")
    arm_obj = build_char_rig()

    print("[3/5] Sculpting & skinning 3 tactical enemy archetypes (Mesh_Guard, Mesh_Elite, Mesh_Boss)...")
    g_obj = build_mesh_guard(arm_obj, mats)
    e_obj = build_mesh_elite(arm_obj, mats)
    b_obj = build_mesh_boss(arm_obj, mats)
    for m_obj in (g_obj, e_obj, b_obj):
        print(f"      - {m_obj.name}: {len(m_obj.data.vertices)} verts, {len(m_obj.data.polygons)} polys")

    print("[4/5] Constructing 5 static PBR interactive world props...")
    p_supply = build_prop_supply_case(mats)
    p_core = build_prop_core_safe(mats)
    p_loot = build_prop_loot_drop(mats)
    p_relay = build_prop_relay(mats)
    p_bomb = build_prop_bomb(mats)
    for p_obj in (p_supply, p_core, p_loot):
        print(f"      - {p_obj.name}: {len(p_obj.data.vertices)} verts")
    print(f"      - {p_relay.name} & {p_bomb.name} assembled with beacon sub-nodes")

    print("[5/5] Authoring 6 skeletal AnimationClips & exporting uncompressed glTF 2.0 .glb...")
    author_all_animations(arm_obj, ref_mesh_obj=b_obj)

    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials='EXPORT',
        export_image_format='AUTO',
        export_extras=True,
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode='ACTIONS',
        export_anim_slide_to_zero=True,
        export_optimize_animation_size=True,
        export_draco_mesh_compression_enable=False,
    )
    sz = os.path.getsize(OUT_GLB)
    print(f"SUCCESS: Exported {OUT_GLB} ({sz:,} bytes / {sz / (1024 * 1024):.2f} MB)")


if __name__ == "__main__":
    main()
