"""
build_characters_glb.py
=======================
Headless Blender 5.3 procedural PBR character, skeleton, animation & world-prop
generator for 《断潮行动 · RIPTIDE》 v3.0 (COD: Modern Warfare Tier-1 Operators).

Archetypes:
  - Mesh_Guard (01 港区守卫 — Shadow Company PMC Assault)
  - Mesh_Elite (02 中控精锐 — Tier-1 Night-Ops Ghost / Konni Recon w/ Quad GPNVG-18)
  - Mesh_Boss  (03 重装首领 — COD EOD Heavy Juggernaut Warden w/ Bolted Altyn Face-Shield)

Run:
  E:\\ai\\blender.exe --background --python E:\\ai\\Claude-Work\\riptide\\scripts\\build_characters_glb.py

Output:
  E:\\ai\\Claude-Work\\riptide\\assets\\models\\riptide_characters.glb  (<= 6.0 MB)

Coordinate Contract (glTF 2.0 export_yup=True):
  (x_three, y_three, z_three) = (x_blender, z_blender, -y_blender)
  - Three.js Up (+Y)      == Blender +Z (boots flush at z = 0.00m, head 1.54..1.88m)
  - Three.js Forward (-Z) == Blender +Y (character & rifle muzzle point toward +Y)
  - Three.js Right (+X)   == Blender +X (character Right arm/leg is +X, Left is -X)
"""

import os
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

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


# =============================================================================
# 1. VECTORIZED 512x512 BAKED WEATHERED PBR TEXTURE SUITE (BC + NORMAL + ORM)
# =============================================================================
def np_hash2(ix, iy, seed):
    n = (ix.astype(np.uint64) * np.uint64(374761393)
         + iy.astype(np.uint64) * np.uint64(668265263)
         + np.uint64(seed * 1442695041)) & np.uint64(0xFFFFFFFF)
    n = ((n ^ (n >> np.uint64(13))) * np.uint64(1274126177)) & np.uint64(0xFFFFFFFF)
    return ((n ^ (n >> np.uint64(16))) & np.uint64(0xFFFF)).astype(np.float32) / 65535.0


def np_tile_noise(u, v, cells, seed):
    fx = (u * cells) % cells
    fy = (v * cells) % cells
    ix = np.floor(fx).astype(np.int64) % cells
    iy = np.floor(fy).astype(np.int64) % cells
    nx = (ix + 1) % cells
    ny = (iy + 1) % cells
    tx = fx - np.floor(fx)
    ty = fy - np.floor(fy)
    sx = tx * tx * (3.0 - 2.0 * tx)
    sy = ty * ty * (3.0 - 2.0 * ty)
    c00 = np_hash2(ix, iy, seed)
    c10 = np_hash2(nx, iy, seed)
    c01 = np_hash2(ix, ny, seed)
    c11 = np_hash2(nx, ny, seed)
    a = c00 + (c10 - c00) * sx
    b = c01 + (c11 - c01) * sx
    return a + (b - a) * sy


def np_fbm(u, v, base_cells=6, octaves=4, seed=17):
    acc = np.zeros_like(u, dtype=np.float32)
    amp = 0.52
    tot = 0.0
    cells = base_cells
    for o in range(octaves):
        acc += amp * np_tile_noise(u, v, cells, seed + o * 31)
        tot += amp
        amp *= 0.5
        cells *= 2
    return acc / tot


def pack_np_rgba(name, rgb_or_rgba, non_color=False):
    h, w = rgb_or_rgba.shape[:2]
    if rgb_or_rgba.shape[2] == 3:
        rgba = np.ones((h, w, 4), dtype=np.float32)
        rgba[:, :, :3] = np.clip(rgb_or_rgba, 0.0, 1.0)
    else:
        rgba = np.clip(rgb_or_rgba.astype(np.float32), 0.0, 1.0)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=False)
    img.pixels.foreach_set(rgba.ravel())
    img.file_format = 'PNG'
    if non_color:
        img.colorspace_settings.name = 'Non-Color'
    img.pack()
    return img


def np_height_to_normal(height, strength=2.4):
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * strength
    nx = -dx
    ny = -dy
    nz = np.ones_like(height, dtype=np.float32)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    out = np.empty((height.shape[0], height.shape[1], 3), dtype=np.float32)
    out[:, :, 0] = nx * inv * 0.5 + 0.5
    out[:, :, 1] = ny * inv * 0.5 + 0.5
    out[:, :, 2] = nz * inv * 0.5 + 0.5
    return out


def build_procedural_textures():
    tex = {}
    W = 512
    ys, xs = np.mgrid[0:W, 0:W].astype(np.float32)
    u = xs / float(W)
    v = ys / float(W)

    # -------------------------------------------------------------------------
    # A. 512x512 Weathered Tactical Ripstop Camo & Softshell Weave (BC + NM + ORM)
    # -------------------------------------------------------------------------
    camo_macro = np_fbm(u, v, base_cells=5, octaves=4, seed=11)
    camo_detail = np_fbm(u * 1.5, v * 1.5, base_cells=12, octaves=3, seed=43)
    # Crisp reinforced 8px ripstop nylon grid + diagonal micro-twill
    gx = np.exp(-((xs % 8.0 - 0.5) ** 2) * 1.8)
    gy = np.exp(-((ys % 8.0 - 0.5) ** 2) * 1.8)
    rip_grid = np.maximum(gx, gy)
    twill = 0.5 + 0.5 * np.sin((xs * 1.5 + ys * 1.5) * (math.pi * 0.5))
    folds = np.sin(u * math.pi * 6.0 + camo_macro * 2.4) * np.cos(v * math.pi * 4.0 + camo_detail * 1.8)

    blotch = np.where(camo_macro > 0.60, 1.10, np.where(camo_macro < 0.37, 0.84, 0.96))
    blotch = blotch * (0.88 + 0.22 * camo_detail)
    lum = np.clip(blotch + 0.045 * rip_grid + 0.018 * twill + 0.03 * folds, 0.58, 1.0)
    rip_bc = np.stack([lum * 0.99, lum * 1.00, lum * 0.97], axis=-1)
    rip_h = 0.45 * rip_grid + 0.22 * twill + 0.33 * (0.5 + 0.5 * folds)
    rip_ao = np.clip(0.84 + 0.16 * (0.5 + 0.5 * folds) - 0.08 * (1.0 - camo_detail), 0.56, 1.0)
    rip_rgh = np.clip(0.82 - 0.12 * rip_grid - 0.08 * camo_detail, 0.58, 0.92)
    rip_orm = np.stack([rip_ao, rip_rgh, np.full_like(rip_ao, 0.04)], axis=-1)

    tex['ripstop_bc'] = pack_np_rgba("tex_ripstop_bc_512", rip_bc, non_color=False)
    tex['ripstop_nm'] = pack_np_rgba("tex_ripstop_nm_512", np_height_to_normal(rip_h, 2.3), non_color=True)
    tex['ripstop_orm'] = pack_np_rgba("tex_ripstop_orm_512", rip_orm, non_color=True)

    # -------------------------------------------------------------------------
    # B. 512x512 1000D Cordura, Kevlar Basket-Weave & MOLLE PALS Webbing (BC + NM + ORM)
    # -------------------------------------------------------------------------
    d1 = np.sin((xs + ys) * (math.pi / 2.5))
    d2 = np.sin((xs - ys) * (math.pi / 2.5))
    basket = 0.5 + 0.25 * d1 + 0.25 * d2
    wear = np_fbm(u, v, base_cells=8, octaves=4, seed=79)
    # Subtle horizontal MOLLE PALS webbing seam grooves every 64px + bartack stitch ticks
    molle_band = ((ys % 64.0) < 38.0).astype(np.float32)
    molle_edge = np.exp(-np.minimum( np.abs((ys % 64.0) - 38.0), np.abs(ys % 64.0) ) ** 2 * 0.45)
    stitch = (((xs % 8.0) < 4.0) & ((np.abs((ys % 64.0) - 35.0) < 2.2) | (np.abs((ys % 64.0) - 3.0) < 2.2))).astype(np.float32)
    bartack = ((np.abs((xs % 64.0) - 32.0) < 3.0) & (molle_band > 0.5)).astype(np.float32)

    kev_lum = np.clip(0.76 + 0.14 * basket + 0.12 * wear + 0.05 * stitch - 0.09 * molle_edge, 0.54, 1.0)
    # Dust / chalk edge weathering
    chalk = np.clip((wear - 0.62) * 0.45, 0.0, 0.14)
    kev_bc = np.stack([kev_lum + chalk, kev_lum + chalk * 0.96, kev_lum + chalk * 0.88], axis=-1)
    kev_h = 0.42 * basket + 0.28 * molle_band + 0.22 * stitch + 0.18 * bartack - 0.30 * molle_edge
    kev_ao = np.clip(0.88 - 0.34 * molle_edge + 0.08 * molle_band - 0.10 * (1.0 - wear), 0.44, 1.0)
    kev_rgh = np.clip(0.80 - 0.16 * basket - 0.10 * chalk * 4.0 + 0.06 * (1.0 - molle_band), 0.48, 0.90)
    kev_orm = np.stack([kev_ao, kev_rgh, np.full_like(kev_ao, 0.08)], axis=-1)

    tex['kevlar_bc'] = pack_np_rgba("tex_kevlar_bc_512", kev_bc, non_color=False)
    tex['kevlar_nm'] = pack_np_rgba("tex_kevlar_nm_512", np_height_to_normal(kev_h, 2.8), non_color=True)
    tex['kevlar_orm'] = pack_np_rgba("tex_kevlar_orm_512", kev_orm, non_color=True)

    # -------------------------------------------------------------------------
    # C. 512x512 Ballistic Ceramic & Rolled Steel Armor Plate w/ Edge-Wear (BC + NM + ORM)
    # -------------------------------------------------------------------------
    brush = 0.65 * np_fbm(u * 0.18, v * 2.0, base_cells=24, octaves=3, seed=113) + 0.35 * np_fbm(u, v, base_cells=14, octaves=4, seed=151)
    # Diagonal combat scratches
    scr1 = np.exp(-(((np.sin((u * 19.0 + v * 13.0) * math.pi)) ** 2) * 85.0)) * (np_tile_noise(u, v, 16, 211) > 0.66)
    scr2 = np.exp(-(((np.sin((u * 23.0 - v * 17.0) * math.pi)) ** 2) * 95.0)) * (np_tile_noise(u, v, 18, 239) > 0.68)
    scratches = np.clip(scr1 + scr2, 0.0, 1.0)
    # UV perimeter & panel-border chipped paint edge-wear!
    border_d = np.minimum(np.minimum(u, 1.0 - u), np.minimum(v, 1.0 - v))
    edge_mask = np.clip(1.0 - border_d / (0.055 + 0.045 * brush), 0.0, 1.0)
    edge_wear = np.clip(edge_mask * (0.55 + 0.75 * brush) + 0.55 * scratches, 0.0, 1.0)

    pl_lum = np.clip(0.74 + 0.14 * brush + 0.24 * edge_wear, 0.62, 1.0)
    pl_bc = np.stack([pl_lum * 0.98, pl_lum * 1.00, pl_lum * 1.03], axis=-1)
    pl_h = 0.50 * brush - 0.38 * scratches + 0.22 * edge_mask
    pl_ao = np.clip(0.92 - 0.24 * (1.0 - brush) - 0.22 * scratches, 0.48, 1.0)
    pl_rgh = np.clip(0.44 - 0.24 * edge_wear + 0.10 * (0.5 - brush), 0.16, 0.56)
    pl_met = np.clip(0.76 + 0.22 * edge_wear, 0.70, 0.98)
    pl_orm = np.stack([pl_ao, pl_rgh, pl_met], axis=-1)

    tex['metal_bc'] = pack_np_rgba("tex_armor_plate_bc_512", pl_bc, non_color=False)
    tex['metal_nm'] = pack_np_rgba("tex_armor_plate_nm_512", np_height_to_normal(pl_h, 2.1), non_color=True)
    tex['metal_orm'] = pack_np_rgba("tex_armor_plate_orm_512", pl_orm, non_color=True)

    # -------------------------------------------------------------------------
    # D. 512x512 Polymer / Carbon Knuckle / Molded Kneepad & Boot Composite (BC + NM + ORM)
    # -------------------------------------------------------------------------
    pebble = np_fbm(u, v, base_cells=32, octaves=3, seed=307)
    carbon = 0.5 + 0.5 * np.sin((xs * 0.75 - ys * 0.75) * (math.pi / 2.0)) * np.cos((xs * 0.75 + ys * 0.75) * (math.pi / 2.0))
    scuff = np_fbm(u, v, base_cells=10, octaves=3, seed=331)
    poly_lum = np.clip(0.76 + 0.12 * pebble + 0.08 * carbon + 0.08 * scuff, 0.62, 1.0)
    poly_bc = np.stack([poly_lum, poly_lum * 1.005, poly_lum * 1.015], axis=-1)
    poly_h = 0.55 * pebble + 0.30 * carbon + 0.15 * scuff
    poly_ao = np.clip(0.88 + 0.12 * pebble - 0.10 * (1.0 - scuff), 0.60, 1.0)
    poly_rgh = np.clip(0.54 - 0.14 * carbon + 0.14 * pebble, 0.34, 0.72)
    poly_orm = np.stack([poly_ao, poly_rgh, np.full_like(poly_ao, 0.14)], axis=-1)

    tex['poly_bc'] = pack_np_rgba("tex_tactical_poly_bc_512", poly_bc, non_color=False)
    tex['poly_nm'] = pack_np_rgba("tex_tactical_poly_nm_512", np_height_to_normal(poly_h, 1.9), non_color=True)
    tex['poly_orm'] = pack_np_rgba("tex_tactical_poly_orm_512", poly_orm, non_color=True)

    # -------------------------------------------------------------------------
    # E. 256x256 Phosphor GPNVG Honeycomb HUD & Industrial Hazard Stripes
    # -------------------------------------------------------------------------
    H = 256
    hy, hx = np.mgrid[0:H, 0:H].astype(np.float32)
    band = (((hx + hy) // 24.0) % 2 == 0)
    grit = 0.88 + 0.12 * np_fbm(hx / H, hy / H, base_cells=16, octaves=2, seed=401)
    haz = np.empty((H, H, 3), dtype=np.float32)
    haz[:, :, 0] = np.where(band, 0.94, 0.11) * grit
    haz[:, :, 1] = np.where(band, 0.60, 0.13) * grit
    haz[:, :, 2] = np.where(band, 0.10, 0.15) * grit
    tex['hazard_bc'] = pack_np_rgba("tex_hazard_bc_256", haz, non_color=False)

    dx = (hx - H * 0.5) / (H * 0.5)
    dy = (hy - H * 0.5) / (H * 0.5)
    rad = np.hypot(dx, dy)
    # Micro-channel honeycomb + collimator rings + scanlines
    hex_g = 0.5 + 0.5 * (np.sin(hx * 0.7) * np.sin((hx * 0.35 + hy * 0.6)))
    rings = ((np.abs(rad - 0.56) < 0.035) | (np.abs(rad - 0.26) < 0.025)).astype(np.float32)
    scan = ((hy.astype(np.int32) % 4) == 0).astype(np.float32) * 0.15
    core_falloff = np.clip(1.12 - 0.45 * rad * rad, 0.45, 1.0)
    inten = np.clip(core_falloff * (0.62 + 0.18 * hex_g) + 0.35 * rings + scan, 0.35, 1.0)
    hud = np.stack([inten, inten, inten], axis=-1)
    tex['hud_bc'] = pack_np_rgba("tex_hud_bc_256", hud, non_color=False)

    return tex


# =============================================================================
# 2. PRINCIPLED BSDF + GLTF OCCLUSION ORM MATERIAL BUILDER
# =============================================================================
def get_gltf_occlusion_group():
    grp = bpy.data.node_groups.get("glTF Material Output")
    if grp is None:
        grp = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        grp.interface.new_socket("Occlusion", in_out='INPUT', socket_type='NodeSocketFloat')
    return grp


def make_pbr_mat(
    name,
    color=(0.8, 0.8, 0.8, 1.0),
    metallic=0.1,
    roughness=0.6,
    bc_img=None,
    nm_img=None,
    nm_scale=0.75,
    orm_img=None,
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
            mix.inputs['Factor'].default_value = 1.0
            mix.inputs['B'].default_value = color
            nt.links.new(tex_n.outputs['Color'], mix.inputs['A'])
            nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
        else:
            nt.links.new(tex_n.outputs['Color'], bsdf.inputs['Base Color'])

    if orm_img is not None:
        orm_n = nt.nodes.new('ShaderNodeTexImage')
        orm_n.image = orm_img
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(orm_n.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
        gn = nt.nodes.new('ShaderNodeGroup')
        gn.node_tree = get_gltf_occlusion_group()
        nt.links.new(sep.outputs['Red'], gn.inputs['Occlusion'])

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


def srgb_ch(c):
    c = clamp(float(c), 0.0, 1.0)
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def srgb(r, g, b, a=1.0):
    """Converts perceptual sRGB color (0..1) to glTF 2.0 physically-based linear-light baseColorFactor."""
    return (srgb_ch(r), srgb_ch(g), srgb_ch(b), a)


def srgb_hex(hex_str, a=1.0):
    h = hex_str.lstrip('#')
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    return srgb(r, g, b, a)


def build_materials(tex):
    m = {}
    # 01 Mesh_Guard — COD Shadow Company PMC Assault (#3b3d34 olive-drab combat shirt, #6e5d46 FDE coyote-tan JPC 2.0, charcoal FAST helmet)
    m['guard_bdu'] = make_pbr_mat(
        "MAT_GUARD_BDU", srgb_hex("#3b3d34"), 0.03, 0.82,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.80, orm_img=tex['ripstop_orm']
    )
    m['guard_pants'] = make_pbr_mat(
        "MAT_GUARD_CAMO", srgb_hex("#454238"), 0.03, 0.82,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.80, orm_img=tex['ripstop_orm']
    )
    m['guard_vest'] = make_pbr_mat(
        "MAT_GUARD_VEST", srgb_hex("#6e5d46"), 0.06, 0.72,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.92, orm_img=tex['kevlar_orm']
    )
    m['guard_helm'] = make_pbr_mat(
        "MAT_GUARD_HELM", srgb_hex("#2a2d29"), 0.14, 0.50,
        bc_img=tex['poly_bc'], nm_img=tex['poly_nm'], nm_scale=0.65, orm_img=tex['poly_orm']
    )
    m['guard_goggle'] = make_pbr_mat(
        "MAT_GUARD_GOGGLE", srgb_hex("#e88a22"), 0.94, 0.10,
        emission=(0.48, 0.19, 0.03), emission_strength=0.95
    )
    m['guard_patch'] = make_pbr_mat(
        "MAT_GUARD_PATCH", srgb_hex("#b57f34"), 0.10, 0.58,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.55
    )
    m['skin_tan'] = make_pbr_mat(
        "MAT_SKIN_FOREARM", srgb_hex("#ad7b5d"), 0.02, 0.64,
        nm_img=tex['poly_nm'], nm_scale=0.18
    )

    # 02 Mesh_Elite — COD MWII Night-Ops Ghost / Shadow-Konni Tier-1 (dark graphite #20262d softshell, #262b2e olive-charcoal pants, #15181c carbon-black armor)
    m['elite_suit'] = make_pbr_mat(
        "MAT_ELITE_SOFTSHELL", srgb_hex("#20262d"), 0.04, 0.72,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.78, orm_img=tex['ripstop_orm']
    )
    m['elite_pants'] = make_pbr_mat(
        "MAT_ELITE_CAMO_BLACK", srgb_hex("#262b2e"), 0.04, 0.78,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.80, orm_img=tex['ripstop_orm']
    )
    m['elite_armor'] = make_pbr_mat(
        "MAT_ELITE_ARMOR", srgb_hex("#15181c"), 0.16, 0.52,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.85, orm_img=tex['kevlar_orm']
    )
    m['elite_skull'] = make_pbr_mat(
        "MAT_ELITE_SKULL_PLATE", srgb_hex("#bab3a6"), 0.12, 0.52,
        bc_img=tex['poly_bc'], nm_img=tex['poly_nm'], nm_scale=0.72, orm_img=tex['poly_orm']
    )
    m['elite_crimson'] = make_pbr_mat(
        "MAT_ELITE_CRIMSON", srgb_hex("#8b2420"), 0.14, 0.52,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.58
    )
    m['elite_nvg_glow'] = make_pbr_mat(
        "MAT_ELITE_NVG_GLOW", srgb_hex("#28ffc0"), 0.55, 0.08,
        bc_img=tex['hud_bc'], emission=(0.12, 1.0, 0.70), emission_strength=5.2
    )

    # 03 Mesh_Boss — COD EOD Heavy Juggernaut Warden (#282b26 dark gunmetal/olive EOD Kevlar, #3e4348 brushed titanium-steel Altyn armor)
    m['boss_suit'] = make_pbr_mat(
        "MAT_BOSS_EOD_KEVLAR", srgb_hex("#282b26"), 0.06, 0.78,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.95, orm_img=tex['kevlar_orm']
    )
    m['boss_plate'] = make_pbr_mat(
        "MAT_BOSS_STEEL_PLATE", srgb_hex("#3e4348"), 0.88, 0.32,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.88, orm_img=tex['metal_orm']
    )
    m['boss_crimson'] = make_pbr_mat(
        "MAT_BOSS_CRIMSON_PLATE", srgb_hex("#6a1d1a"), 0.72, 0.36,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.75, orm_img=tex['metal_orm']
    )
    m['boss_gold'] = make_pbr_mat(
        "MAT_BOSS_GOLD", srgb_hex("#c2923c"), 0.92, 0.26,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.45, orm_img=tex['metal_orm']
    )
    m['boss_visor_glow'] = make_pbr_mat(
        "MAT_BOSS_VISOR_GLOW", srgb(1.0, 0.20, 0.05), 0.35, 0.12,
        emission=(1.0, 0.16, 0.03), emission_strength=3.8
    )

    # Shared tactical hardware, weapons & world props
    m['balaclava'] = make_pbr_mat(
        "MAT_BALACLAVA", srgb_hex("#14171a"), 0.03, 0.88,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.62, orm_img=tex['ripstop_orm']
    )
    m['tac_black'] = make_pbr_mat(
        "MAT_TAC_BLACK", srgb_hex("#181b1f"), 0.16, 0.52,
        bc_img=tex['poly_bc'], nm_img=tex['poly_nm'], nm_scale=0.60, orm_img=tex['poly_orm']
    )
    m['gunmetal'] = make_pbr_mat(
        "MAT_GUNMETAL", srgb_hex("#383d43"), 0.88, 0.32,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.68, orm_img=tex['metal_orm']
    )
    m['steel_bright'] = make_pbr_mat(
        "MAT_STEEL_BRIGHT", srgb(0.74, 0.78, 0.82), 0.94, 0.22,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.45, orm_img=tex['metal_orm']
    )
    m['brass'] = make_pbr_mat(
        "MAT_BRASS", srgb(0.92, 0.73, 0.30), 0.94, 0.22,
        bc_img=tex['metal_bc'], orm_img=tex['metal_orm']
    )
    m['pelican_olive'] = make_pbr_mat(
        "MAT_PELICAN_OLIVE", srgb(0.36, 0.44, 0.37), 0.18, 0.46,
        bc_img=tex['poly_bc'], nm_img=tex['poly_nm'], nm_scale=0.45, orm_img=tex['poly_orm']
    )
    m['vault_orange'] = make_pbr_mat(
        "MAT_VAULT_ORANGE", srgb(0.90, 0.52, 0.16), 0.65, 0.34,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.55, orm_img=tex['metal_orm']
    )
    m['backpack_tan'] = make_pbr_mat(
        "MAT_BACKPACK_TAN", srgb(0.56, 0.46, 0.33), 0.08, 0.72,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.80, orm_img=tex['kevlar_orm']
    )
    m['hazard'] = make_pbr_mat(
        "MAT_HAZARD_STRIPE", (1.0, 1.0, 1.0, 1.0), 0.35, 0.42,
        bc_img=tex['hazard_bc'], nm_img=tex['metal_nm'], nm_scale=0.35
    )
    m['c4_putty'] = make_pbr_mat(
        "MAT_C4_PUTTY", srgb(0.50, 0.52, 0.40), 0.05, 0.74,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.40
    )
    m['led_teal'] = make_pbr_mat(
        "MAT_LED_TEAL", (0.32, 1.0, 0.82, 1.0), 0.25, 0.10,
        bc_img=tex['hud_bc'], emission=(0.24, 0.98, 0.78), emission_strength=3.6
    )
    m['beacon_amber'] = make_pbr_mat(
        "MAT_BEACON_AMBER", (1.0, 0.56, 0.20, 1.0), 0.25, 0.12,
        bc_img=tex['hud_bc'], emission=(1.0, 0.52, 0.16), emission_strength=3.8
    )
    m['beacon_red'] = make_pbr_mat(
        "MAT_BEACON_RED", (1.0, 0.20, 0.14, 1.0), 0.25, 0.12,
        emission=(1.0, 0.18, 0.12), emission_strength=4.4
    )
    return m


# =============================================================================
# 3. HIGH-CRAFT SCULPTED TACTICAL GEOMETRY PRIMITIVES & SKINNED MESH COMPILER
# =============================================================================
def box_uv(obj, scale=2.8):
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


def plate_face_uv(obj):
    """Maps local X/Z bounds of an armor plate to [0.02..0.98] so baked 512px perimeter edge-wear frames every plate."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    xs = [v.co.x for v in mesh.vertices]
    zs = [v.co.z for v in mesh.vertices]
    x0, x1 = min(xs), max(xs)
    z0, z1 = min(zs), max(zs)
    dx = max(1e-4, x1 - x0)
    dz = max(1e-4, z1 - z0)
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            u = 0.02 + 0.96 * ((co.x - x0) / dx)
            w = 0.02 + 0.96 * ((co.z - z0) / dz)
            uv_layer[li].uv = (u, w)


def add_bevel(obj, width=0.005, segments=2, smooth=True):
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    mod = obj.modifiers.new(name="Bevel", type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(30)


def p_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.005, seg=1, uv_scale=2.8, plate_uv=False):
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
    if plate_uv:
        plate_face_uv(obj)
    else:
        box_uv(obj, scale=uv_scale)
    if bevel > 0:
        add_bevel(obj, bevel, seg, smooth=(seg >= 2 or max(size) >= 0.16))
    return obj


def p_cyl(name, r1, r2, depth, loc, mat, verts=18, rot=(0, 0, 0), scale=(1, 1, 1), bevel=0.002, uv_scale=2.8):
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
        add_bevel(obj, bevel, 1, smooth=True)
    return obj


def p_cyl_between(name, p0, p1, r0, r1, mat, verts=16, scale_xy=(1.0, 1.0), bevel=0.0):
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = max(1e-4, diff.length)
    mid = (v0 + v1) * 0.5
    q = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    return p_cyl(
        name, r0, r1, length, mid, mat, verts=verts,
        rot=q.to_euler('XYZ'), scale=(scale_xy[0], scale_xy[1], 1.0), bevel=bevel
    )


def p_sphere(name, radius, loc, mat, scale=(1, 1, 1), rot=(0, 0, 0), u_seg=22, v_seg=14, uv_scale=2.8):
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


def p_sapi_plate(name, w, thick, h, loc, mat, rot=(0, 0, 0), cut_x=0.26, cut_z=0.30, bow_y=0.022):
    """Sculpts an authentic curved swimmer-cut SAPI ballistic ceramic plate with [0..1] edge-wear UVs."""
    bm = bmesh.new()
    hw, hh, ht = w * 0.5, h * 0.5, thick * 0.5
    # 8-vertex swimmer-cut octagon profile extruded with chest curvature
    prof = [
        (-hw * 0.88, -hh),
        (hw * 0.88, -hh),
        (hw, -hh * 0.72),
        (hw, hh * (1.0 - cut_z)),
        (hw * (1.0 - cut_x), hh),
        (-hw * (1.0 - cut_x), hh),
        (-hw, hh * (1.0 - cut_z)),
        (-hw, -hh * 0.72),
    ]
    # Subdivide vertically & horizontally into a curved 5x5 grid so chest contour is smooth
    nx, nz = 7, 7
    grid_f = []
    grid_b = []
    for iz in range(nz):
        tz = -1.0 + 2.0 * (iz / (nz - 1))
        z = tz * hh
        # Swimmer cut taper at top
        top_t = clamp((tz - (1.0 - 2.0 * cut_z)) / max(0.05, 2.0 * cut_z), 0.0, 1.0)
        bot_t = clamp((-0.72 - tz) / 0.28, 0.0, 1.0)
        max_x = hw * (1.0 - cut_x * top_t - 0.12 * bot_t)
        row_f, row_b = [], []
        for ix in range(nx):
            tx = -1.0 + 2.0 * (ix / (nx - 1))
            x = tx * max_x
            arch = bow_y * (1.0 - tx * tx) * (1.0 - 0.25 * tz * tz)
            row_f.append(bm.verts.new((x, arch + ht, z)))
            row_b.append(bm.verts.new((x, arch - ht, z)))
        grid_f.append(row_f)
        grid_b.append(row_b)

    for iz in range(nz - 1):
        for ix in range(nx - 1):
            f1 = bm.faces.new([grid_f[iz][ix], grid_f[iz][ix + 1], grid_f[iz + 1][ix + 1], grid_f[iz + 1][ix]])
            f2 = bm.faces.new([grid_b[iz][ix + 1], grid_b[iz][ix], grid_b[iz + 1][ix], grid_b[iz + 1][ix + 1]])
            f1.smooth = f2.smooth = True

    # Stitch perimeter rim
    perim_f = (
        [grid_f[0][ix] for ix in range(nx - 1)]
        + [grid_f[iz][nx - 1] for iz in range(nz - 1)]
        + [grid_f[nz - 1][ix] for ix in range(nx - 1, 0, -1)]
        + [grid_f[iz][0] for iz in range(nz - 1, 0, -1)]
    )
    perim_b = (
        [grid_b[0][ix] for ix in range(nx - 1)]
        + [grid_b[iz][nx - 1] for iz in range(nz - 1)]
        + [grid_b[nz - 1][ix] for ix in range(nx - 1, 0, -1)]
        + [grid_b[iz][0] for iz in range(nz - 1, 0, -1)]
    )
    n_p = len(perim_f)
    for i in range(n_p):
        ni = (i + 1) % n_p
        fr = bm.faces.new([perim_b[i], perim_b[ni], perim_f[ni], perim_f[i]])
        fr.smooth = True

    mesh = bpy.data.meshes.new(name + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    plate_face_uv(obj)
    add_bevel(obj, 0.007, 2, smooth=True)
    return obj


def p_anatomical_torso(name, mat, bulk=1.0, softshell=False):
    """20-segment smooth anatomical operator torso with full pelvis/glute saddle, V-taper lats & garment folds."""
    seg = 20
    # (cz, rx, ry, cy_shift, wrinkle_amp)
    stations = [
        (0.72, 0.162 * bulk, 0.118 * bulk, -0.006, 0.003),
        (0.77, 0.214 * bulk, 0.140 * bulk, -0.006, 0.004),  # full outer pelvis / hip-socket saddle (seals thigh tops!)
        (0.84, 0.226 * bulk, 0.146 * bulk, -0.004, 0.005),  # glute & outer hip contour
        (0.91, 0.214 * bulk, 0.140 * bulk, -0.001, 0.006),  # belt line
        (0.98, 0.184 * bulk, 0.128 * bulk, 0.001, 0.008),   # bloused waist taper
        (1.08, 0.190 * bulk, 0.132 * bulk, 0.004, 0.007),
        (1.18, 0.208 * bulk, 0.144 * bulk, 0.008, 0.005),
        (1.27, 0.224 * bulk, 0.150 * bulk, 0.011, 0.004),   # pectoral / lat V-taper
        (1.37, 0.236 * bulk, 0.146 * bulk, 0.004, 0.004),   # broad athletic shoulder girdle
        (1.44, 0.184 * bulk, 0.126 * bulk, -0.003, 0.003),  # muscular trapezius slope
        (1.50, 0.112 * bulk, 0.102 * bulk, -0.006, 0.002),
    ]
    bm = bmesh.new()
    ring_verts = []
    for r_idx, (cz, rx, ry, cy, w_amp) in enumerate(stations):
        if softshell:
            rx *= 1.035
            ry *= 1.04
            w_amp *= 1.30
        rv = []
        for i in range(seg):
            ang = (i / seg) * math.pi * 2.0
            ca, sa = math.cos(ang), math.sin(ang)
            pec = 1.0 + (0.045 if (sa > 0.2 and 1.16 <= cz <= 1.35) else 0.0) * math.sin(abs(ca) * math.pi)
            glute = 1.0 + (0.065 if (sa < -0.2 and 0.75 <= cz <= 0.90) else 0.0) * math.sin(abs(ca) * math.pi)
            fold = 1.0 + (w_amp / max(0.08, rx)) * math.sin(ang * 7.0 + r_idx * 1.1) * math.cos(ang * 3.0 - r_idx * 0.7)
            px = ca * rx * fold
            py = cy + sa * ry * pec * glute * fold
            rv.append(bm.verts.new((px, py, cz)))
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
    box_uv(obj, scale=2.8)
    return obj


def p_creased_limb(name, stations, mat, seg=16, wrinkle=0.004, uv_scale=3.0):
    """Smooth parallel-transported tubular limb loft — zero 90-deg elbow/knee bowtie twist or pinch!"""
    bm = bmesh.new()
    ring_verts = []
    n_st = len(stations)
    prev_tangent = None
    prev_side = None
    for idx, item in enumerate(stations):
        pt, rx, ry = item[0], item[1], item[2]
        w_local = item[3] if len(item) > 3 else wrinkle
        c = Vector(pt)
        if idx == 0:
            d = Vector(stations[1][0]) - c
        elif idx == n_st - 1:
            d = c - Vector(stations[idx - 1][0])
        else:
            d = Vector(stations[idx + 1][0]) - Vector(stations[idx - 1][0])
        tangent = d.normalized() if d.length > 1e-6 else (prev_tangent or Vector((0, 0, -1)))

        if prev_tangent is None:
            ref0 = Vector((1, 0, 0)) if abs(tangent.x) < 0.82 else Vector((0, 1, 0))
            side = (ref0 - tangent * ref0.dot(tangent)).normalized()
        else:
            q_step = prev_tangent.rotation_difference(tangent)
            side = q_step @ prev_side
            proj = side - tangent * side.dot(tangent)
            side = proj.normalized() if proj.length > 1e-6 else prev_side
        up = tangent.cross(side).normalized()
        prev_tangent = tangent
        prev_side = side

        rv = []
        for i in range(seg):
            ang = (i / seg) * math.pi * 2.0
            fld = 1.0 + (w_local / max(0.04, rx)) * math.sin(ang * 5.0 + idx * 0.85) * math.cos(ang * 2.0 + idx * 0.55)
            offset = side * (math.cos(ang) * rx * fld) + up * (math.sin(ang) * ry * fld)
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


def p_fast_helmet(name, radius, loc, mat, high_cut=True, scale=(0.95, 1.08, 1.02)):
    """Lofts a razor-clean parametric Ops-Core FAST SF high-cut helmet shell (or Altyn dome) with zero sawtooth brim or crown poke-through."""
    bm = bmesh.new()
    n_u = 28
    n_v = 10
    rings = []
    for iv in range(n_v):
        tv = iv / float(n_v - 1)  # 0 = exact sculpted brim curve, 1 = near crown apex
        phi = tv * (math.pi * 0.485)
        cos_p = math.cos(phi)
        sin_p = math.sin(phi)
        rv = []
        for iu in range(n_u):
            ang = (iu / float(n_u)) * math.pi * 2.0
            ca = math.cos(ang)  # +X right
            sa = math.sin(ang)  # +Y forward
            if high_cut:
                ear_arch = 0.044 * math.exp(-((sa - 0.04) / 0.44) ** 2) * (smoothstep(0.45, 0.85, abs(ca)))
                rear_drop = -0.030 * smoothstep(0.0, 0.85, -sa)
                brow_line = -0.004 * smoothstep(0.1, 0.90, sa)
                z_brim = -0.010 + ear_arch + rear_drop + brow_line
            else:
                rear_drop = -0.044 * smoothstep(0.0, 0.85, -sa)
                brow_line = 0.010 * smoothstep(0.1, 0.90, sa)
                z_brim = -0.038 + rear_drop + brow_line

            z_top = radius * scale[2]
            z = z_brim + (z_top - z_brim) * sin_p
            r_xy = radius * cos_p
            px = ca * r_xy * scale[0]
            py = sa * r_xy * scale[1]
            if not high_cut and iv <= 3 and abs(ca) > 0.55:
                px *= 1.06
            rv.append(bm.verts.new((px, py, z)))
        rings.append(rv)

    for iv in range(n_v - 1):
        r0, r1 = rings[iv], rings[iv + 1]
        for iu in range(n_u):
            ni = (iu + 1) % n_u
            f = bm.faces.new([r0[iu], r0[ni], r1[ni], r1[iu]])
            f.smooth = True

    apex = bm.verts.new((0.0, 0.0, radius * scale[2] * 1.005))
    top_r = rings[-1]
    for iu in range(n_u):
        ni = (iu + 1) % n_u
        fc = bm.faces.new([top_r[iu], top_r[ni], apex])
        fc.smooth = True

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
    if not high_cut:
        plate_face_uv(obj)
    else:
        box_uv(obj, scale=2.8)
    sol = obj.modifiers.new("Solidify", 'SOLIDIFY')
    sol.thickness = 0.015 if high_cut else 0.022
    sol.offset = 1.0
    return obj


def p_hood_cowl(name, mat):
    """Lofts a continuous bunched wet-weather softshell hood collar around neck & upper back shoulders."""
    bm = bmesh.new()
    n_arc = 16
    n_ring = 10
    rings = []
    for ia in range(n_arc):
        t = ia / (n_arc - 1)
        # Sweep from left front collarbone around back of neck to right front collarbone
        ang = math.radians(148.0 - t * 296.0) - math.pi * 0.5
        cx = math.cos(ang) * 0.146
        cy = math.sin(ang) * 0.138 - 0.016
        back_factor = 1.0 - abs(2.0 * t - 1.0)
        cz = 1.466 + 0.026 * back_factor
        r_tube = 0.026 + 0.022 * back_factor
        rad_dir = Vector((math.cos(ang), math.sin(ang), 0.0)).normalized()
        up_dir = Vector((0.0, 0.0, 1.0))
        rv = []
        for ir in range(n_ring):
            ra = (ir / n_ring) * math.pi * 2.0
            fold = 1.0 + 0.08 * math.sin(t * math.pi * 6.0 + ra * 2.0)
            off = rad_dir * (math.cos(ra) * r_tube * 1.15 * fold) + up_dir * (math.sin(ra) * r_tube * 0.92 * fold)
            rv.append(bm.verts.new(Vector((cx, cy, cz)) + off))
        rings.append(rv)
    for ia in range(n_arc - 1):
        r0, r1 = rings[ia], rings[ia + 1]
        for ir in range(n_ring):
            ni = (ir + 1) % n_ring
            f = bm.faces.new([r0[ir], r0[ni], r1[ni], r1[ir]])
            f.smooth = True
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    box_uv(obj, scale=3.0)
    return obj


_CC0_CACHE_DIR = os.path.join(SCRIPT_DIR, "_cc0_cache")


def load_cc0_submesh(name, rel_path, target_max_span, loc, rot, mat, max_tris=220):
    """Loads & decimates a cached Poly Haven / fc-weapons CC0-1.0 tactical gear mesh if present."""
    full_path = os.path.join(_CC0_CACHE_DIR, rel_path)
    if not os.path.isfile(full_path):
        return None
    before_objs = set(bpy.data.objects)
    before_mats = set(bpy.data.materials)
    before_imgs = set(bpy.data.images)
    before_meshes = set(bpy.data.meshes)
    try:
        bpy.ops.import_scene.gltf(filepath=full_path)
    except Exception:
        return None
    added = [o for o in bpy.data.objects if o not in before_objs]
    meshes = [o for o in added if o.type == 'MESH' and len(o.data.vertices) > 0]
    if not meshes:
        for o in added:
            bpy.data.objects.remove(o, do_unlink=True)
        return None

    deps = bpy.context.evaluated_depsgraph_get()
    comb = bmesh.new()
    for o in meshes:
        ev = o.evaluated_get(deps)
        tm = bpy.data.meshes.new_from_object(ev)
        tm.transform(o.matrix_world)
        off = len(comb.verts)
        for v in tm.vertices:
            comb.verts.new(v.co)
        comb.verts.ensure_lookup_table()
        for poly in tm.polygons:
            try:
                f = comb.faces.new([comb.verts[off + vi] for vi in poly.vertices])
                f.smooth = True
            except ValueError:
                pass
        bpy.data.meshes.remove(tm)
    for o in added:
        bpy.data.objects.remove(o, do_unlink=True)
    for m_old in [x for x in list(bpy.data.meshes) if x not in before_meshes]:
        if m_old.users == 0:
            bpy.data.meshes.remove(m_old)
    for mat_old in [x for x in list(bpy.data.materials) if x not in before_mats]:
        bpy.data.materials.remove(mat_old, do_unlink=True)
    for img_old in [x for x in list(bpy.data.images) if x not in before_imgs]:
        bpy.data.images.remove(img_old, do_unlink=True)

    # Weld split normal/UV seam vertices so DECIMATE collapses high-poly CC0 scans cleanly!
    bmesh.ops.remove_doubles(comb, verts=comb.verts[:], dist=1e-4)
    xs = [v.co.x for v in comb.verts]
    ys = [v.co.y for v in comb.verts]
    zs = [v.co.z for v in comb.verts]
    if not xs:
        comb.free()
        return None
    cx, cy, cz = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, (min(zs) + max(zs)) * 0.5
    span = max(max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs), 1e-5)
    sc = target_max_span / span
    for v in comb.verts:
        v.co = Vector(((v.co.x - cx) * sc, (v.co.y - cy) * sc, (v.co.z - cz) * sc))
    bmesh.ops.triangulate(comb, faces=comb.faces[:])

    m_data = bpy.data.meshes.new(name + "_cc0_m")
    comb.normal_update()
    comb.to_mesh(m_data)
    comb.free()
    obj = bpy.data.objects.new(name, m_data)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    box_uv(obj, scale=3.2)
    if len(obj.data.polygons) > max_tris:
        dec = obj.modifiers.new("CC0Dec", 'DECIMATE')
        dec.ratio = max(0.03, max_tris / float(len(obj.data.polygons)))
    return obj


def p_curved_arc_visor(name, radius, height, arc_deg, loc, mat, thickness=0.012, z_tilt_deg=0.0, plate_uv=False):
    """Sculpts a curved wraparound polycarbonate lens or bolted Altyn ballistic steel face-shield."""
    bm = bmesh.new()
    n_arc = 18
    n_z = 5
    half_rad = math.radians(arc_deg * 0.5)
    grid = []
    for iz in range(n_z):
        tz = -0.5 + iz / (n_z - 1)
        z = tz * height
        # Slight spherical vertical curve for glasses, straighter cylinder for Altyn blast shield
        r_local = radius * (1.0 - (0.06 if thickness < 0.01 else 0.015) * (2.0 * tz) ** 2)
        row = []
        for ia in range(n_arc):
            ang = -half_rad + (ia / (n_arc - 1)) * (2.0 * half_rad)
            # Center of arc points straight forward (+Y)
            px = math.sin(ang) * r_local
            py = math.cos(ang) * r_local
            row.append(bm.verts.new((px, py, z)))
        grid.append(row)

    for iz in range(n_z - 1):
        for ia in range(n_arc - 1):
            f = bm.faces.new([grid[iz][ia], grid[iz][ia + 1], grid[iz + 1][ia + 1], grid[iz + 1][ia]])
            f.smooth = True

    mesh = bpy.data.meshes.new(name + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (math.radians(z_tilt_deg), 0.0, 0.0)
    obj.data.materials.append(mat)
    if plate_uv:
        plate_face_uv(obj)
    else:
        box_uv(obj, scale=3.0)
    sol = obj.modifiers.new("Solidify", 'SOLIDIFY')
    sol.thickness = thickness
    sol.offset = 0.0
    add_bevel(obj, min(0.003, thickness * 0.3), 1, smooth=True)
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
            # Clamp any stray sole bevel vertex cleanly >= 0.000m so boots sit flush at y=0
            pz = max(0.0, v.co.z)
            co = Vector((v.co.x, v.co.y, pz))
            combined_bm.verts.new(co)
            vert_weights.append(eval_weight_rule(rule, co))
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
#    (STRICT INVARIANT: Exact 18 bones & rest coordinates for sprint.js / v29)
# =============================================================================
JOINTS = {
    'hips_h': Vector((0.0, 0.00, 0.94)),
    'spine_h': Vector((0.0, 0.00, 1.06)),
    'chest_h': Vector((0.0, 0.00, 1.23)),
    'neck_h': Vector((0.0, -0.01, 1.45)),
    'head_h': Vector((0.0, 0.00, 1.54)),
    'head_t': Vector((0.0, 0.00, 1.84)),

    'sh_r': Vector((0.205, -0.01, 1.38)),
    'el_r': Vector((0.245, 0.06, 1.13)),
    'wr_r': Vector((0.115, 0.28, 1.16)),
    'hd_r': Vector((0.100, 0.35, 1.165)),

    'sh_l': Vector((-0.205, -0.01, 1.38)),
    'el_l': Vector((-0.215, 0.17, 1.14)),
    'wr_l': Vector((0.035, 0.50, 1.185)),
    'hd_l': Vector((0.075, 0.57, 1.195)),

    'wep_h': Vector((0.100, 0.30, 1.21)),
    'wep_t': Vector((0.100, 0.82, 1.21)),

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
    # Blend lower outer pelvis saddle smoothly with UpperLeg_L / UpperLeg_R so hip swings never shear or open gaps
    leg_blend = (1.0 - smoothstep(0.74, 0.90, z)) * 0.42
    w_leg_r = leg_blend * smoothstep(0.03, 0.16, co.x)
    w_leg_l = leg_blend * smoothstep(0.03, 0.16, -co.x)
    w_hips_adj = max(0.0, w_hips - w_leg_r - w_leg_l)
    return {
        "Hips": w_hips_adj,
        "Spine": w_spine,
        "Chest": w_chest,
        "Neck": w_neck,
        "UpperLeg_R": w_leg_r,
        "UpperLeg_L": w_leg_l,
    }


def make_leg_weight_fn(side):
    u_leg = f"UpperLeg_{side}"
    l_leg = f"LowerLeg_{side}"
    foot = f"Foot_{side}"

    def fn(co):
        z = co.z
        w_hips = smoothstep(0.86, 1.00, z)
        w_upper = (1.0 - w_hips) * smoothstep(0.43, 0.57, z)
        w_lower = (1.0 - smoothstep(0.43, 0.57, z)) * smoothstep(0.08, 0.15, z)
        w_foot = 1.0 - smoothstep(0.08, 0.15, z)
        return {"Hips": w_hips * 0.52, u_leg: w_upper + w_hips * 0.48, l_leg: w_lower, foot: w_foot}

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
        if d1 <= d2 and d1 <= d3:
            s = t1
        elif d2 <= d3:
            s = 1.0 + t2
        else:
            s = 2.0 + t3
        w_chest = 1.0 - smoothstep(0.0, 0.25, s)
        w_u = smoothstep(0.0, 0.25, s) * (1.0 - smoothstep(0.74, 1.26, s))
        w_l = smoothstep(0.74, 1.26, s) * (1.0 - smoothstep(1.85, 2.12, s))
        w_h = smoothstep(1.85, 2.12, s)
        return {"Chest": w_chest * 0.48, u_arm: w_u + w_chest * 0.52, l_arm: w_l, hand: w_h}

    return fn


# =============================================================================
# 5. COD: MODERN WARFARE TIER-1 OPERATOR SCULPT ASSEMBLIES
# =============================================================================
def add_cod_lower_body_and_arms(
    wp, mats, shirt_mat, pants_mat, armor_mat, boot_mat, patch_mat,
    bulk=1.0, rolled_sleeves=False, softshell=False, heavy_armor=False, holster_right=True
):
    J = JOINTS
    # 1. Anatomical Torso & Collar
    wp.append((p_anatomical_torso("TorsoLoft", shirt_mat, bulk=bulk, softshell=softshell), weight_torso))
    wp.append((p_cyl(
        "ShirtCollar", 0.098 * bulk, 0.114 * bulk, 0.072, (0, -0.006, 1.475),
        shirt_mat, verts=20, scale=(1.05, 0.96, 1)
    ), {"Chest": 0.62, "Neck": 0.38}))

    # 2. Tactical MOLLE Battle Belt + AustriAlpin Cobra Buckle + Rolled Dump Pouch + Pistol Mag Pouches
    wp.append((p_cyl(
        "BattleBelt", 0.214 * bulk, 0.214 * bulk, 0.066, (0, -0.002, 0.912),
        mats['tac_black'], verts=24, scale=(1.03, 0.72, 1), bevel=0.005
    ), "Hips"))
    wp.append((p_box("CobraBuckle", (0.058, 0.024, 0.050), (0, 0.154 * bulk, 0.912), mats['steel_bright'], bevel=0.004), "Hips"))
    wp.append((p_box("CobraTabs", (0.020, 0.028, 0.036), (0, 0.156 * bulk, 0.912), mats['brass'], bevel=0.003), "Hips"))
    # Rear Rolled Cordura Dump Pouch & Med IFAK Blowout Pouch
    wp.append((p_box("RearIFAK", (0.145 * bulk, 0.072, 0.115), (0.04, -0.164 * bulk, 0.915), armor_mat, bevel=0.014), "Hips"))
    wp.append((p_cyl("DumpPouchRoll", 0.038, 0.038, 0.125, (-0.10 * bulk, -0.160 * bulk, 0.895), armor_mat, verts=14, rot=(0, math.pi / 2, 0)), "Hips"))
    for pm_i in range(2):
        wp.append((p_box(
            f"BeltPistolMag_{pm_i}", (0.030, 0.034, 0.088),
            (-0.180 * bulk - pm_i * 0.015, 0.078 - pm_i * 0.045, 0.922),
            mats['tac_black'], rot=(0, 0, math.radians(32)), bevel=0.005
        ), "Hips"))

    # 3. 15-Station Parallel-Transported Crye G3 Combat Pants w/ Sealed Hip Socket Dome + Molded Knee Pads + Laced Boots
    for side, sx in [("R", 1.0), ("L", -1.0)]:
        hip = J['hip_r'] if sx > 0 else J['hip_l']
        kn = J['kn_r'] if sx > 0 else J['kn_l']
        an = J['an_r'] if sx > 0 else J['an_l']
        leg_w = make_leg_weight_fn(side)
        h_off = Vector((sx * 0.004 * (bulk - 1), 0, 0))

        leg_stations = [
            (hip + h_off + Vector((-sx * 0.018, -0.004, 0.078)), 0.078 * bulk, 0.084 * bulk, 0.002),  # deep inside pelvis saddle!
            (hip + h_off + Vector((-sx * 0.008, -0.002, 0.044)), 0.108 * bulk, 0.114 * bulk, 0.003),
            (hip + h_off + Vector((0, 0, 0.012)), 0.118 * bulk, 0.122 * bulk, 0.004),
            (hip.lerp(kn, 0.22), 0.115 * bulk, 0.118 * bulk, 0.005),
            (hip.lerp(kn, 0.46), 0.108 * bulk, 0.112 * bulk, 0.005),
            (hip.lerp(kn, 0.72), 0.098 * bulk, 0.102 * bulk, 0.006),
            (kn + Vector((0, -0.002, 0.042)), 0.090 * bulk, 0.092 * bulk, 0.007),
            (kn + Vector((0, 0.003, 0.014)), 0.086 * bulk, 0.089 * bulk, 0.008),
            (kn - Vector((0, -0.002, 0.014)), 0.085 * bulk, 0.088 * bulk, 0.008),
            (kn - Vector((0, 0.003, 0.042)), 0.084 * bulk, 0.087 * bulk, 0.007),
            (kn.lerp(an, 0.34), 0.086 * bulk, 0.090 * bulk, 0.005),          # upper calf muscle belly
            (kn.lerp(an, 0.58), 0.082 * bulk, 0.086 * bulk, 0.005),
            (kn.lerp(an, 0.78), 0.078 * bulk, 0.082 * bulk, 0.007),
            (an + Vector((0, 0, 0.062)), 0.076 * bulk, 0.080 * bulk, 0.008), # trouser blousing over boot cuff
            (an + Vector((0, 0, 0.020)), 0.062 * bulk, 0.065 * bulk, 0.003),
        ]
        wp.append((p_creased_limb(f"G3Pants_{side}", leg_stations, pants_mat, seg=14), leg_w))

        # Thigh Bellows Cargo Pocket + Flap
        thigh_mid = hip.lerp(kn, 0.46)
        wp.append((p_box(
            f"BellowsCargo_{side}", (0.038, 0.132, 0.172),
            (thigh_mid.x + sx * 0.096 * bulk, thigh_mid.y + 0.008, thigh_mid.z),
            pants_mat, bevel=0.009
        ), f"UpperLeg_{side}"))
        wp.append((p_box(
            f"CargoFlap_{side}", (0.042, 0.138, 0.044),
            (thigh_mid.x + sx * 0.098 * bulk, thigh_mid.y + 0.008, thigh_mid.z + 0.072),
            armor_mat if heavy_armor else pants_mat, bevel=0.006
        ), f"UpperLeg_{side}"))

        # Right-thigh Safariland Kydex Drop-Leg Holster + Holstered Sidearm (or Heavy Bolted Thigh Plate on Boss)
        if heavy_armor:
            wp.append((p_sapi_plate(
                f"BossThighArmor_{side}", 0.165, 0.026, 0.24,
                (thigh_mid.x + sx * 0.045, thigh_mid.y + 0.082, thigh_mid.z + 0.01),
                armor_mat, rot=(math.radians(-4), sx * math.radians(24), sx * math.radians(-16)),
                cut_x=0.18, cut_z=0.18, bow_y=0.026
            ), f"UpperLeg_{side}"))
            for st_z in [-0.055, 0.055]:
                wp.append((p_cyl(
                    f"ThighArmorStrap_{side}_{st_z}", 0.112 * bulk, 0.112 * bulk, 0.026,
                    (thigh_mid.x, thigh_mid.y, thigh_mid.z + st_z),
                    mats['tac_black'], verts=18, scale=(1.02, 1.04, 1)
                ), f"UpperLeg_{side}"))
        elif holster_right and sx > 0:
            hx = thigh_mid.x + 0.106 * bulk
            hy = thigh_mid.y + 0.016
            hz = thigh_mid.z + 0.025
            wp.append((p_cyl("HolsterStrap", 0.106 * bulk, 0.106 * bulk, 0.032, (thigh_mid.x, thigh_mid.y, hz), mats['tac_black'], verts=16), "UpperLeg_R"))
            wp.append((p_box("HolsterShroud", (0.048, 0.088, 0.148), (hx + 0.014, hy, hz), mats['tac_black'], bevel=0.008), "UpperLeg_R"))
            wp.append((p_box("HolsterPistolSlide", (0.028, 0.042, 0.115), (hx + 0.015, hy + 0.006, hz + 0.032), mats['gunmetal'], bevel=0.004), "UpperLeg_R"))
            wp.append((p_box("HolsterPistolGrip", (0.030, 0.074, 0.040), (hx + 0.015, hy - 0.026, hz + 0.088), mats['tac_black'], rot=(math.radians(-22), 0, 0), bevel=0.005), "UpperLeg_R"))

        # Articulated Two-Tone Crye AirFlex Molded Knee Pad (foam surround + ribbed polymer impact cap)
        wp.append((p_box(
            f"KneeSurround_{side}", (0.118 * bulk, 0.048, 0.148),
            (kn.x, kn.y + 0.068 * bulk, kn.z),
            armor_mat if heavy_armor else pants_mat, bevel=0.016
        ), {f"LowerLeg_{side}": 0.65, f"UpperLeg_{side}": 0.35}))
        wp.append((p_box(
            f"KneeCapShell_{side}", (0.096 * bulk, 0.038, 0.112),
            (kn.x, kn.y + 0.088 * bulk, kn.z),
            patch_mat if heavy_armor else mats['tac_black'], bevel=0.014
        ), {f"LowerLeg_{side}": 0.65, f"UpperLeg_{side}": 0.35}))
        if heavy_armor:
            shin = kn.lerp(an, 0.48)
            wp.append((p_sapi_plate(
                f"BossShinGreave_{side}", 0.132 * bulk, 0.024, 0.23,
                (shin.x, shin.y + 0.078 * bulk, shin.z),
                armor_mat, cut_x=0.16, cut_z=0.14, bow_y=0.024
            ), f"LowerLeg_{side}"))

        # Sculpted Laced Tactical Combat Boot (Salomon/Lowa style, sole flush at z = 0.000m!)
        bx = an.x
        wp.append((p_box(f"BootOutsole_{side}", (0.110 * bulk, 0.268, 0.024), (bx, 0.054, 0.012), mats['tac_black'], bevel=0.004), f"Foot_{side}"))
        wp.append((p_box(f"BootMidsole_{side}", (0.105 * bulk, 0.256, 0.026), (bx, 0.050, 0.032), boot_mat, bevel=0.008), f"Foot_{side}"))
        wp.append((p_box(f"BootVamp_{side}", (0.098 * bulk, 0.224, 0.068), (bx, 0.042, 0.068), boot_mat, bevel=0.018), f"Foot_{side}"))
        wp.append((p_sphere(f"BootToeCap_{side}", 0.052 * bulk, (bx, 0.145, 0.042), mats['tac_black'], scale=(0.94, 1.18, 0.72)), f"Foot_{side}"))
        wp.append((p_box(f"BootHeelCup_{side}", (0.102 * bulk, 0.076, 0.074), (bx, -0.048, 0.058), mats['tac_black'], bevel=0.012), f"Foot_{side}"))
        wp.append((p_cyl(f"BootCuff_{side}", 0.060 * bulk, 0.065 * bulk, 0.088, (bx, -0.010, 0.118), boot_mat, verts=16, scale=(0.95, 1.06, 1)),
                   {f"Foot_{side}": 0.55, f"LowerLeg_{side}": 0.45}))
        for lc in range(4):
            ly = 0.042 + lc * 0.022
            lz = 0.098 - lc * 0.010
            wp.append((p_box(
                f"BootLace_{side}_{lc}", (0.072 * bulk, 0.012, 0.009),
                (bx, ly, lz), mats['tac_black'], bevel=0.002
            ), f"Foot_{side}"))

    # 4. 15-Station Parallel-Transported Arms w/ Smooth 5-Ring Elbow Curve + Deltoid Cap + Anatomical 4-Finger Gloves
    for side, sx in [("R", 1.0), ("L", -1.0)]:
        sh = J['sh_r'] if sx > 0 else J['sh_l']
        el = J['el_r'] if sx > 0 else J['el_l']
        wr = J['wr_r'] if sx > 0 else J['wr_l']
        hd = J['hd_r'] if sx > 0 else J['hd_l']
        arm_w = make_arm_weight_fn(side)

        # Rounded anatomical deltoid shoulder cap overlapping cleanly into Chest (zero shoulder gap at high Aim pitch!)
        wp.append((p_sphere(
            f"DeltoidCap_{side}", 0.084 * bulk, sh + Vector((-sx * 0.012, 0.002, 0.010)),
            shirt_mat, scale=(0.98, 0.96, 1.08), u_seg=16, v_seg=12
        ), {f"UpperArm_{side}": 0.62, "Chest": 0.38}))

        # Smooth quadratic Bezier rounding through the 90-deg elbow joint so stations curve organically
        u_dir = (el - sh).normalized()
        l_dir = (wr - el).normalized()
        el_in = el - u_dir * 0.048
        el_out = el + l_dir * 0.048
        el_mid_a = (el_in * 0.55 + el * 0.35 + el_out * 0.10)
        el_apex = (el_in * 0.25 + el * 0.50 + el_out * 0.25)
        el_mid_b = (el_in * 0.10 + el * 0.35 + el_out * 0.55)

        if rolled_sleeves:
            cuff_pt = el.lerp(wr, 0.30)
            sleeve_stations = [
                (sh + Vector((-sx * 0.018, 0, 0.018)), 0.072 * bulk, 0.074 * bulk, 0.003),
                (sh, 0.082 * bulk, 0.084 * bulk, 0.004),
                (sh.lerp(el, 0.26), 0.079 * bulk, 0.081 * bulk, 0.005),
                (sh.lerp(el, 0.52), 0.075 * bulk, 0.077 * bulk, 0.006),
                (sh.lerp(el, 0.74), 0.071 * bulk, 0.073 * bulk, 0.006),
                (el_in, 0.069 * bulk, 0.071 * bulk, 0.007),
                (el_mid_a, 0.068 * bulk, 0.070 * bulk, 0.007),
                (el_apex, 0.068 * bulk, 0.070 * bulk, 0.008),
                (el_mid_b, 0.068 * bulk, 0.070 * bulk, 0.008),
                (el_out, 0.069 * bulk, 0.071 * bulk, 0.008),
                (cuff_pt, 0.069 * bulk, 0.071 * bulk, 0.008),
                (el.lerp(wr, 0.35), 0.055 * bulk, 0.057 * bulk, 0.002),
            ]
            wp.append((p_creased_limb(f"RolledSleeve_{side}", sleeve_stations, shirt_mat, seg=16), arm_w))
            q_fa = Vector((0, 0, 1)).rotation_difference(l_dir)
            wp.append((p_cyl(
                f"RolledCuff_{side}", 0.072, 0.070, 0.046, cuff_pt,
                shirt_mat, verts=16, rot=q_fa.to_euler('XYZ'), bevel=0.006
            ), arm_w))
            forearm_stations = [
                (el.lerp(wr, 0.22), 0.058, 0.060, 0.001),
                (el.lerp(wr, 0.44), 0.055, 0.057, 0.001),
                (el.lerp(wr, 0.66), 0.049, 0.051, 0.001),
                (el.lerp(wr, 0.86), 0.044, 0.046, 0.001),
                (wr + l_dir * 0.014, 0.040, 0.042, 0.001),
            ]
            wp.append((p_creased_limb(f"ForearmSkin_{side}", forearm_stations, mats['skin_tan'], seg=16), arm_w))
            if sx < 0:
                watch_pt = el.lerp(wr, 0.84)
                cc0_watch = load_cc0_submesh(
                    "TacCC0Watch",
                    os.path.join("polyhaven", "digital_wrist_watch", "digital_wrist_watch_1k.gltf"),
                    0.088, watch_pt, q_fa.to_euler('XYZ'), mats['tac_black'], max_tris=220
                )
                if cc0_watch is not None:
                    wp.append((cc0_watch, arm_w))
                else:
                    wp.append((p_cyl("TacWatchStrap", 0.045, 0.045, 0.024, watch_pt, mats['tac_black'], verts=14, rot=q_fa.to_euler('XYZ')), arm_w))
                    wp.append((p_box("TacWatchFace", (0.032, 0.032, 0.012), watch_pt + Vector((-0.012, 0.0, 0.038)), mats['gunmetal'], rot=q_fa.to_euler('XYZ'), bevel=0.003), arm_w))
        else:
            arm_stations = [
                (sh + Vector((-sx * 0.018, 0, 0.018)), 0.074 * bulk, 0.076 * bulk, 0.003),
                (sh, 0.084 * bulk, 0.086 * bulk, 0.005),
                (sh.lerp(el, 0.24), 0.080 * bulk, 0.082 * bulk, 0.005),
                (sh.lerp(el, 0.48), 0.076 * bulk, 0.078 * bulk, 0.006),
                (sh.lerp(el, 0.72), 0.071 * bulk, 0.073 * bulk, 0.007),
                (el_in, 0.068 * bulk, 0.070 * bulk, 0.007),
                (el_mid_a, 0.066 * bulk, 0.068 * bulk, 0.008),
                (el_apex, 0.066 * bulk, 0.068 * bulk, 0.008),
                (el_mid_b, 0.066 * bulk, 0.068 * bulk, 0.008),
                (el_out, 0.065 * bulk, 0.067 * bulk, 0.007),
                (el.lerp(wr, 0.36), 0.063 * bulk, 0.065 * bulk, 0.006),
                (el.lerp(wr, 0.58), 0.059 * bulk, 0.061 * bulk, 0.005),
                (el.lerp(wr, 0.78), 0.054 * bulk, 0.056 * bulk, 0.005),
                (wr - l_dir * 0.012, 0.049 * bulk, 0.051 * bulk, 0.004),
                (wr + l_dir * 0.016, 0.045 * bulk, 0.047 * bulk, 0.003),
            ]
            wp.append((p_creased_limb(f"FullSleeve_{side}", arm_stations, shirt_mat, seg=16), arm_w))
            wp.append((p_sphere(
                f"ElbowCap_{side}", 0.052 * bulk, el + Vector((sx * 0.014, -0.022, -0.010)),
                mats['tac_black'], scale=(0.82, 0.96, 1.10), u_seg=14, v_seg=10
            ), arm_w))

        # Upper-Arm Velcro Loop Field & Morale Patch Pocket
        up_mid = sh.lerp(el, 0.36)
        out_dir = Vector((sx, 0.04, 0.14)).normalized()
        q_up = Vector((0, 0, 1)).rotation_difference(u_dir)
        wp.append((p_box(
            f"SleevePocket_{side}", (0.024, 0.088, 0.114),
            up_mid + out_dir * (0.068 * bulk), shirt_mat, rot=q_up.to_euler('XYZ'), bevel=0.007
        ), arm_w))
        wp.append((p_box(
            f"MoralePatch_{side}", (0.014, 0.068, 0.078),
            up_mid + out_dir * (0.078 * bulk), patch_mat, rot=q_up.to_euler('XYZ'), bevel=0.003
        ), arm_w))

        # Sculpted Anatomical Hard-Knuckle Tactical Glove (gauntlet cuff + palm + 4 carbon knuckle domes + 4 curled fingers + thumb!)
        h_dir = (hd - wr).normalized()
        q_h = Vector((0, 1, 0)).rotation_difference(h_dir)
        M_h = q_h.to_matrix()
        h_right = M_h @ Vector((1, 0, 0))
        h_up = M_h @ Vector((0, 0, 1))
        h_mid = wr.lerp(hd, 0.46)

        wp.append((p_cyl(
            f"GloveWristCuff_{side}", 0.048 * bulk, 0.046 * bulk, 0.040,
            wr + h_dir * 0.006, mats['tac_black'], verts=14, rot=(Vector((0, 0, 1)).rotation_difference(h_dir)).to_euler('XYZ'), bevel=0.004
        ), arm_w))
        wp.append((p_box(
            f"GlovePalm_{side}", (0.046 * bulk, 0.076, 0.080),
            h_mid, mats['tac_black'], rot=q_h.to_euler('XYZ'), bevel=0.015
        ), f"Hand_{side}"))
        wp.append((p_box(
            f"CarbonKnuckle_{side}", (0.052 * bulk, 0.034, 0.074),
            h_mid + h_right * (sx * 0.014) + h_dir * 0.010, armor_mat, rot=q_h.to_euler('XYZ'), bevel=0.008
        ), f"Hand_{side}"))
        # 4 Distinct Articulated Curled Grip Fingers
        for fi in range(4):
            fz_off = (1.5 - fi) * 0.018
            trig_ext = 0.014 if (side == "R" and fi == 0) else 0.0
            f_pos = hd + h_up * fz_off - h_right * (sx * 0.008) + h_dir * (0.008 + trig_ext)
            wp.append((p_box(
                f"GloveFinger_{side}_{fi}", (0.036 * bulk, 0.044 + trig_ext, 0.016),
                f_pos, mats['tac_black'], rot=q_h.to_euler('XYZ'), bevel=0.006
            ), f"Hand_{side}"))
        # Opposable Tactical Thumb wrapping top of pistol grip / M-LOK rail
        th_pos = h_mid + h_up * 0.042 - h_right * (sx * 0.012) + h_dir * 0.018
        wp.append((p_box(
            f"GloveThumb_{side}", (0.032 * bulk, 0.048, 0.020),
            th_pos, mats['tac_black'], rot=q_h.to_euler('XYZ'), bevel=0.007
        ), f"Hand_{side}"))


def add_assault_carbine(wp, mats, suppressed=False):
    """High-detail SOPMOD M4 / Spec-Ops Carbine on Weapon_Bone (x=0.10, z=1.21, pointing +Y)."""
    gm = mats['gunmetal']
    tb = mats['tac_black']
    st = mats['steel_bright']
    wx, wz = 0.100, 1.215

    wp.append((p_box("Rifle_UpperLower", (0.050, 0.24, 0.080), (wx, 0.36, wz), gm, bevel=0.005, plate_uv=True), "Weapon_Bone"))
    wp.append((p_box("Rifle_EjectBolt", (0.012, 0.065, 0.022), (wx + 0.023, 0.39, wz + 0.014), st, bevel=0.002), "Weapon_Bone"))
    wp.append((p_box("Rifle_TopRail", (0.032, 0.43, 0.015), (wx, 0.455, wz + 0.045), tb, bevel=0.002), "Weapon_Bone"))
    wp.append((p_box("Rifle_Grip", (0.036, 0.050, 0.105), (wx, 0.30, wz - 0.072), tb, rot=(math.radians(16), 0, 0), bevel=0.006), "Weapon_Bone"))
    wp.append((p_box("Rifle_PMAG", (0.032, 0.066, 0.165), (wx, 0.43, wz - 0.105), tb, rot=(math.radians(-12), 0, 0), bevel=0.006), "Weapon_Bone"))
    wp.append((p_cyl("Rifle_Buffer", 0.018, 0.018, 0.18, (wx, 0.16, wz + 0.012), gm, verts=12, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
    wp.append((p_box("Rifle_SOPMODStock", (0.048, 0.16, 0.108), (wx, 0.13, wz - 0.012), tb, bevel=0.009), "Weapon_Bone"))
    wp.append((p_box("Rifle_MLOKGuard", (0.046, 0.25, 0.058), (wx, 0.585, wz + 0.008), gm, bevel=0.007, plate_uv=True), "Weapon_Bone"))
    wp.append((p_cyl("Rifle_Barrel", 0.012, 0.011, 0.20, (wx, 0.76, wz + 0.010), gm, verts=14, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
    if suppressed:
        wp.append((p_cyl("Rifle_SOCOMSupp", 0.021, 0.021, 0.18, (wx, 0.90, wz + 0.010), tb, verts=16, rot=(math.pi / 2, 0, 0), bevel=0.003), "Weapon_Bone"))
        wp.append((p_box("Rifle_PEQ15", (0.042, 0.076, 0.026), (wx, 0.62, wz + 0.064), tb, bevel=0.004), "Weapon_Bone"))
        wp.append((p_box("Rifle_EOTech", (0.044, 0.074, 0.054), (wx, 0.39, wz + 0.078), tb, bevel=0.006), "Weapon_Bone"))
        wp.append((p_box("Rifle_Foregrip", (0.030, 0.038, 0.076), (wx, 0.56, wz - 0.048), tb, rot=(math.radians(-10), 0, 0), bevel=0.005), "Weapon_Bone"))
    else:
        wp.append((p_cyl("Rifle_FlashHider", 0.015, 0.015, 0.055, (wx, 0.87, wz + 0.010), tb, verts=12, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
        wp.append((p_cyl("Rifle_MicroT2", 0.020, 0.020, 0.068, (wx, 0.39, wz + 0.074), tb, verts=14, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
        wp.append((p_box("Rifle_WMLight", (0.024, 0.082, 0.024), (wx + 0.030, 0.64, wz + 0.012), tb, bevel=0.004), "Weapon_Bone"))


def add_juggernaut_lmg(wp, mats):
    """Belt-fed Heavy Squad Machine Gun w/ ammo box & exposed brass belt on Weapon_Bone."""
    gm = mats['gunmetal']
    tb = mats['tac_black']
    gd = mats['boss_gold']
    br = mats['brass']
    wx, wz = 0.105, 1.215

    wp.append((p_box("LMG_Receiver", (0.076, 0.34, 0.110), (wx, 0.40, wz), gm, bevel=0.008, plate_uv=True), "Weapon_Bone"))
    wp.append((p_box("LMG_FeedTray", (0.068, 0.22, 0.032), (wx, 0.42, wz + 0.068), tb, bevel=0.005), "Weapon_Bone"))
    wp.append((p_box("LMG_GoldRail", (0.040, 0.20, 0.016), (wx, 0.41, wz + 0.088), gd, bevel=0.003), "Weapon_Bone"))
    wp.append((p_box("LMG_Grip", (0.042, 0.056, 0.112), (wx, 0.29, wz - 0.080), tb, rot=(math.radians(15), 0, 0), bevel=0.006), "Weapon_Bone"))
    wp.append((p_box("LMG_HeavyStock", (0.054, 0.20, 0.122), (wx, 0.14, wz - 0.015), tb, bevel=0.010), "Weapon_Bone"))
    wp.append((p_box("LMG_HeatShroud", (0.068, 0.28, 0.080), (wx, 0.68, wz + 0.008), tb, bevel=0.008), "Weapon_Bone"))
    wp.append((p_cyl("LMG_Barrel", 0.018, 0.016, 0.30, (wx, 0.90, wz + 0.018), gm, verts=16, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
    wp.append((p_cyl("LMG_GasTube", 0.012, 0.012, 0.22, (wx, 0.86, wz - 0.014), gm, verts=12, rot=(math.pi / 2, 0, 0)), "Weapon_Bone"))
    wp.append((p_box("LMG_MuzzleBrake", (0.042, 0.070, 0.036), (wx, 1.06, wz + 0.018), gd, bevel=0.005), "Weapon_Bone"))
    wp.append((p_box("LMG_AmmoBox", (0.132, 0.135, 0.152), (wx - 0.015, 0.44, wz - 0.124), mats['boss_crimson'], bevel=0.014, plate_uv=True), "Weapon_Bone"))
    for bi in range(6):
        t = bi / 5.0
        bx = wx - 0.068 + 0.018 * math.sin(t * 2.2)
        bz = wz - 0.045 + t * 0.095
        wp.append((p_cyl(f"LMG_BeltRd_{bi}", 0.006, 0.004, 0.048, (bx, 0.44, bz), br, verts=8, rot=(0, math.pi / 2, 0), bevel=0), "Weapon_Bone"))


def add_peltor_comtac_headset(wp, mats, ear_z=1.662, half_w=0.122):
    """Peltor ComTac V active hearing protection earcups + wire rail hangers + boom microphone."""
    tb = mats['tac_black']
    st = mats['steel_bright']
    for sx in [-1.0, 1.0]:
        wp.append((p_cyl(
            f"ComTacCup_{sx}", 0.044, 0.038, 0.030, (sx * half_w, -0.004, ear_z),
            tb, verts=18, rot=(0, math.pi / 2, 0), scale=(1.18, 0.90, 1.0), bevel=0.004
        ), "Head"))
        wp.append((p_cyl(
            f"ComTacSeal_{sx}", 0.046, 0.046, 0.012, (sx * (half_w - 0.014), -0.004, ear_z),
            mats['balaclava'], verts=16, rot=(0, math.pi / 2, 0), scale=(1.18, 0.90, 1.0), bevel=0
        ), "Head"))
        # Wire ARC rail adapter arms
        wp.append((p_cyl_between(
            f"ComTacWireA_{sx}",
            (sx * (half_w + 0.010), 0.018, ear_z + 0.068),
            (sx * (half_w + 0.014), 0.010, ear_z + 0.010),
            0.0035, 0.0035, st, verts=8
        ), "Head"))
        wp.append((p_cyl_between(
            f"ComTacWireB_{sx}",
            (sx * (half_w + 0.010), -0.022, ear_z + 0.068),
            (sx * (half_w + 0.014), -0.016, ear_z + 0.010),
            0.0035, 0.0035, st, verts=8
        ), "Head"))
    # Left-side flexible boom mic sweeping in front of mouth
    wp.append((p_cyl_between("ComTacMicBoom", (-half_w - 0.006, 0.018, ear_z - 0.020), (-0.026, 0.118, ear_z - 0.062), 0.0035, 0.003, tb, verts=8), "Head"))
    wp.append((p_sphere("ComTacMicFoam", 0.012, (-0.018, 0.122, ear_z - 0.063), tb, scale=(1.2, 0.9, 0.85)), "Head"))


def build_mesh_guard(arm_obj, mats):
    """
    Mesh_Guard (01 港区守卫 — COD Shadow Company PMC Assault):
      Ops-Core FAST high-cut helmet w/ ARC side rails, Wilcox NVG shroud, Velcro IR strobe & Peltor ComTac;
      amber wraparound ballistic glasses + half-face balaclava;
      Crye JPC 2.0 swimmer-cut plate carrier w/ 3 triple-shingle PMAG pouches, admin chest rig, PTT shoulder radio + whip antenna;
      rolled combat shirt sleeves w/ tactical GPS watch & hard-knuckle gloves;
      battle belt w/ Kydex holster & dump pouch, Crye G3 pants w/ molded AirFlex knee pads & laced boots.
    """
    wp = []
    add_cod_lower_body_and_arms(
        wp, mats,
        shirt_mat=mats['guard_bdu'],
        pants_mat=mats['guard_pants'],
        armor_mat=mats['guard_vest'],
        boot_mat=mats['guard_vest'],
        patch_mat=mats['guard_patch'],
        bulk=1.0,
        rolled_sleeves=True,
        softshell=False,
        heavy_armor=False,
        holster_right=True,
    )

    v_mat = mats['guard_vest']
    tb = mats['tac_black']
    gm = mats['gunmetal']

    # Crye JPC 2.0 Swimmer-Cut Front & Back Ballistic Plate Bags + Trauma Plates
    wp.append((p_sapi_plate(
        "G_JPCFront", 0.295, 0.044, 0.34, (0, 0.128, 1.235),
        v_mat, rot=(math.radians(-5), 0, 0), cut_x=0.28, cut_z=0.32, bow_y=0.024
    ), "Chest"))
    wp.append((p_sapi_plate(
        "G_JPCBack", 0.295, 0.044, 0.35, (0, -0.124, 1.240),
        v_mat, rot=(math.radians(4), 0, 0), cut_x=0.24, cut_z=0.28, bow_y=-0.018
    ), "Chest"))

    # Skeletonized 3-band JPC Cummerbund + Hypalon Shoulder Straps
    for sx in [-1.0, 1.0]:
        for band_z in [1.085, 1.130, 1.175]:
            wp.append((p_box(
                f"G_SkelCummer_{sx}_{band_z}", (0.032, 0.225, 0.024),
                (sx * 0.184, 0.005, band_z), v_mat, bevel=0.004
            ), {"Chest": 0.78, "Spine": 0.22}))
        wp.append((p_box(
            f"G_HypalonStrap_{sx}", (0.064, 0.20, 0.026),
            (sx * 0.118, 0.0, 1.425), tb, bevel=0.006
        ), "Chest"))
        wp.append((p_box(
            f"G_ShoulderPad_{sx}", (0.072, 0.12, 0.032),
            (sx * 0.120, -0.005, 1.430), v_mat, bevel=0.008
        ), "Chest"))

    # Upper Admin Chest Rig Pouch + Shadow Company Morale Patch + Chem-Light
    wp.append((p_box("G_AdminPouch", (0.168, 0.034, 0.095), (0.0, 0.164, 1.325), v_mat, rot=(math.radians(-5), 0, 0), bevel=0.008), "Chest"))
    wp.append((p_box("G_ShadowPatch", (0.118, 0.012, 0.044), (0.0, 0.180, 1.335), mats['guard_patch'], rot=(math.radians(-5), 0, 0), bevel=0.003), "Chest"))
    wp.append((p_cyl("G_AdminPen", 0.006, 0.006, 0.095, (0.102, 0.165, 1.325), mats['beacon_amber'], verts=10, bevel=0), "Chest"))

    # 3 Triple-Shingle 5.56 PMAG Pouches w/ Protruding Ribbed PMAGs & Magpul Pull Tabs!
    for mx in [-0.094, 0.0, 0.094]:
        wp.append((p_box(
            f"G_ShinglePouch_{mx}", (0.076, 0.044, 0.118),
            (mx, 0.168, 1.125), v_mat, bevel=0.007
        ), {"Chest": 0.82, "Spine": 0.18}))
        wp.append((p_box(
            f"G_ShinglePMAG_{mx}", (0.062, 0.030, 0.056),
            (mx, 0.169, 1.198), tb, rot=(0, math.radians(3), 0), bevel=0.004
        ), "Chest"))
        wp.append((p_box(
            f"G_MagpulTab_{mx}", (0.048, 0.034, 0.014),
            (mx, 0.170, 1.228), v_mat, bevel=0.003
        ), "Chest"))
        wp.append((p_box(
            f"G_BungeeCord_{mx}", (0.012, 0.048, 0.090),
            (mx, 0.172, 1.158), tb, bevel=0.002
        ), "Chest"))

    # PRC-152 Radio + PTT Shoulder Speaker-Mic + Coiled Lead + Tall Whip Antenna + CAT Tourniquet
    wp.append((p_box("G_PRC152", (0.058, 0.042, 0.125), (-0.156, 0.115, 1.215), tb, rot=(0, 0, math.radians(14)), bevel=0.006), "Chest"))
    wp.append((p_box("G_PTTSpeaker", (0.048, 0.028, 0.062), (-0.118, 0.136, 1.375), tb, rot=(math.radians(-14), 0, math.radians(12)), bevel=0.006), "Chest"))
    wp.append((p_cyl_between("G_RadioCable", (-0.150, 0.122, 1.275), (-0.122, 0.135, 1.350), 0.005, 0.005, tb, verts=8), "Chest"))
    wp.append((p_cyl("G_WhipAntenna", 0.0055, 0.0025, 0.44, (-0.162, -0.085, 1.62), tb, verts=8, rot=(math.radians(-6), math.radians(-4), 0), bevel=0), "Chest"))
    # CAT Tourniquet w/ red time-tab on right cummerbund
    wp.append((p_box("G_Tourniquet", (0.036, 0.042, 0.115), (0.162, 0.105, 1.215), tb, rot=(0, 0, math.radians(-12)), bevel=0.005), "Chest"))
    wp.append((p_box("G_TQRedTip", (0.038, 0.044, 0.018), (0.162, 0.106, 1.265), mats['elite_crimson'], bevel=0.002), "Chest"))

    # Compact Assault Hydration Flat-Pack on Back
    wp.append((p_box("G_FlatPack", (0.245, 0.095, 0.295), (0, -0.184, 1.245), v_mat, bevel=0.022), "Chest"))
    wp.append((p_box("G_PackLowerAdmin", (0.220, 0.048, 0.115), (0, -0.232, 1.168), v_mat, bevel=0.014), "Chest"))

    # Sculpted Head: Half-Face Balaclava + Exposed Upper Brow + Amber Wraparound Ballistic Glasses + Ops-Core FAST Helmet!
    wp.append((p_cyl("G_NeckGaiter", 0.064, 0.074, 0.115, (0, -0.008, 1.505), mats['balaclava'], verts=18),
               {"Neck": 0.65, "Head": 0.35}))
    # Upper cranium / brow skin + fitted lower-face tactical balaclava mask (snug inside FAST helmet!)
    wp.append((p_sphere("G_UpperHead", 0.111, (0, 0.008, 1.662), mats['skin_tan'], scale=(0.90, 1.03, 1.04)), "Head"))
    wp.append((p_sphere("G_HalfBalaclava", 0.116, (0, 0.012, 1.622), mats['balaclava'], scale=(0.91, 1.06, 0.78)), "Head"))
    wp.append((p_sphere("G_NoseMaskBridge", 0.028, (0, 0.120, 1.638), mats['balaclava'], scale=(0.68, 1.15, 1.05)), "Head"))

    # Sleek Amber Wraparound Ballistic Shooting Glasses (Oakley M-Frame style)
    wp.append((p_curved_arc_visor(
        "G_WrapGlassesLens", 0.116, 0.044, 114.0, (0, 0.012, 1.674),
        mats['guard_goggle'], thickness=0.006, z_tilt_deg=-4.0
    ), "Head"))
    wp.append((p_curved_arc_visor(
        "G_GlassesBrowFrame", 0.119, 0.010, 118.0, (0, 0.012, 1.696),
        tb, thickness=0.008, z_tilt_deg=-4.0
    ), "Head"))
    for sx in [-1.0, 1.0]:
        wp.append((p_cyl_between(
            f"G_GlassesArm_{sx}", (sx * 0.102, 0.072, 1.688), (sx * 0.112, -0.012, 1.672),
            0.0045, 0.004, tb, verts=8
        ), "Head"))

    # Ops-Core FAST SF High-Cut Helmet + Wilcox Shroud + ARC Rails + Velcro Panels + Hel-Star 6 IR Strobe + ComTacs
    wp.append((p_fast_helmet("G_OpsCoreFAST", 0.138, (0, 0.004, 1.708), mats['guard_helm'], high_cut=True), "Head"))
    wp.append((p_box("G_WilcoxShroud", (0.048, 0.020, 0.050), (0, 0.144, 1.762), gm, rot=(math.radians(18), 0, 0), bevel=0.004, plate_uv=True), "Head"))
    wp.append((p_box("G_HelStarStrobe", (0.044, 0.078, 0.024), (0, -0.042, 1.848), tb, rot=(math.radians(-14), 0, 0), bevel=0.006), "Head"))
    wp.append((p_sphere("G_StrobeLED", 0.008, (0, -0.072, 1.848), mats['beacon_amber'], u_seg=10, v_seg=8), "Head"))
    for sx in [-1.0, 1.0]:
        wp.append((p_box(
            f"G_ARCRail_{sx}", (0.016, 0.112, 0.024), (sx * 0.129, 0.016, 1.728),
            tb, rot=(math.radians(-6), 0, 0), bevel=0.004
        ), "Head"))
        wp.append((p_box(
            f"G_HelmVelcro_{sx}", (0.010, 0.092, 0.048), (sx * 0.124, -0.008, 1.772),
            tb, rot=(0, sx * math.radians(24), 0), bevel=0.002
        ), "Head"))
    add_peltor_comtac_headset(wp, mats, ear_z=1.662, half_w=0.118)

    add_assault_carbine(wp, mats, suppressed=False)
    return join_skinned_parts("Mesh_Guard", wp, arm_obj)


def build_mesh_elite(arm_obj, mats):
    """
    Mesh_Elite (02 中控精锐 — COD Tier-1 Night-Ops Ghost / Konni Recon):
      Matte slate/carbon Ops-Core helmet w/ Quad-Tube GPNVG-18 panoramic night-vision goggles
      (4 glowing cyan-emerald phosphor objective lenses + battery counterweight & lead);
      ribbed ballistic skull / respirator half-mask;
      hooded wet-weather softshell tactical jacket w/ draped hood collar & shoulder morale patches;
      cross-chest tactical sling, Recon chest rig, ATAK chest nav & suppressed carbine kit.
    """
    wp = []
    add_cod_lower_body_and_arms(
        wp, mats,
        shirt_mat=mats['elite_suit'],
        pants_mat=mats['elite_pants'],
        armor_mat=mats['elite_armor'],
        boot_mat=mats['tac_black'],
        patch_mat=mats['elite_crimson'],
        bulk=1.03,
        rolled_sleeves=False,
        softshell=True,
        heavy_armor=False,
        holster_right=True,
    )

    ar = mats['elite_armor']
    cr = mats['elite_crimson']
    tb = mats['tac_black']
    gm = mats['gunmetal']

    # Sculpted Wet-Weather Softshell Draped Tactical Hood Cowl around Neck & Upper Back!
    wp.append((p_hood_cowl("E_SoftshellHoodCowl", mats['elite_suit']), {"Chest": 0.72, "Neck": 0.28}))
    wp.append((p_box(
        "E_HoodTail", (0.205, 0.068, 0.135), (0, -0.148, 1.415),
        mats['elite_suit'], rot=(math.radians(18), 0, 0), bevel=0.024
    ), "Chest"))

    # Low-Profile Recon Ceramic Plate Carrier + ATAK Flip-Down Nav Board + 4 Angled Fast-Mag Pouches
    wp.append((p_sapi_plate(
        "E_ReconFrontPlate", 0.305, 0.048, 0.345, (0, 0.134, 1.235),
        ar, rot=(math.radians(-5), 0, 0), cut_x=0.28, cut_z=0.30, bow_y=0.025
    ), "Chest"))
    wp.append((p_sapi_plate(
        "E_ReconBackPlate", 0.305, 0.048, 0.355, (0, -0.132, 1.240),
        ar, rot=(math.radians(4), 0, 0), cut_x=0.24, cut_z=0.28, bow_y=-0.018
    ), "Chest"))
    # Chest ATAK Tactical Nav Case w/ crimson Konni IFF bar
    wp.append((p_box("E_ATAKCase", (0.142, 0.026, 0.086), (0.0, 0.172, 1.328), tb, rot=(math.radians(-6), 0, 0), bevel=0.006), "Chest"))
    wp.append((p_box("E_KonniStripe", (0.124, 0.010, 0.020), (0.0, 0.184, 1.344), cr, rot=(math.radians(-6), 0, 0), bevel=0.002), "Chest"))

    # Cross-Chest Diagonal Two-Point Padded Tactical Sling!
    for si in range(9):
        t = si / 8.0
        sx_p = -0.135 + t * 0.285
        sz_p = 1.435 - t * 0.340
        sy_p = 0.155 + 0.030 * math.sin(t * math.pi)
        wp.append((p_box(
            f"E_CrossSling_{si}", (0.042, 0.014, 0.058),
            (sx_p, sy_p, sz_p), tb, rot=(math.radians(-6), math.radians(40), 0), bevel=0.003
        ), "Chest"))
    wp.append((p_box("E_SlingQDBuckle", (0.046, 0.018, 0.032), (-0.045, 0.182, 1.330), gm, rot=(0, math.radians(40), 0), bevel=0.003), "Chest"))

    # 4 Recon Polymer Fast-Mag Shingles + Glowing Cyan-Emerald Chem-Light + Breacher Recon Pack
    for mx in [-0.112, -0.038, 0.038, 0.112]:
        wp.append((p_box(
            f"E_FastMagShell_{mx}", (0.062, 0.046, 0.115),
            (mx, 0.176, 1.125), tb, bevel=0.006
        ), {"Chest": 0.82, "Spine": 0.18}))
        wp.append((p_box(
            f"E_FastMagBody_{mx}", (0.054, 0.034, 0.052),
            (mx, 0.177, 1.196), ar, rot=(0, math.radians(-4), 0), bevel=0.004
        ), "Chest"))
    wp.append((p_cyl("E_IRChemStick", 0.0075, 0.0075, 0.115, (-0.145, 0.168, 1.285), mats['elite_nvg_glow'], verts=10, rot=(0, math.radians(16), 0), bevel=0), "Chest"))
    wp.append((p_box("E_ReconPack", (0.265, 0.115, 0.315), (0, -0.195, 1.225), ar, bevel=0.020), "Chest"))
    for ax in [-0.105, 0.105]:
        wp.append((p_cyl(f"E_PackBladeAnt_{ax}", 0.006, 0.003, 0.34, (ax, -0.215, 1.52), tb, verts=8, bevel=0), "Chest"))

    # Head: Dark Balaclava + Sculpted Ghost Skull / Ribbed Respirator Half-Mask + Matte Carbon Ops-Core + Quad GPNVG-18!
    wp.append((p_cyl("E_Neck", 0.065, 0.074, 0.115, (0, -0.008, 1.505), mats['balaclava'], verts=18),
               {"Neck": 0.65, "Head": 0.35}))
    wp.append((p_sphere("E_Cranium", 0.111, (0, 0.008, 1.660), mats['balaclava'], scale=(0.90, 1.03, 1.04)), "Head"))

    # Sculpted Ghost Skull Cheekbone / Nasal Bridge Plate + Twin Angled Ribbed Respirator Filter Pods
    wp.append((p_curved_arc_visor(
        "E_SkullUpperMask", 0.113, 0.062, 108.0, (0, 0.012, 1.635),
        mats['elite_skull'], thickness=0.010, z_tilt_deg=4.0
    ), "Head"))
    wp.append((p_box("E_SkullNasalRidge", (0.028, 0.036, 0.056), (0, 0.122, 1.646), mats['elite_skull'], rot=(math.radians(-14), 0, 0), bevel=0.008), "Head"))
    for vt in range(4):
        vx = -0.027 + vt * 0.018
        wp.append((p_box(f"E_SkullTeethRib_{vt}", (0.009, 0.018, 0.032), (vx, 0.120, 1.602), mats['elite_skull'], bevel=0.002), "Head"))
    wp.append((p_box("E_RespMouthCore", (0.088, 0.058, 0.064), (0, 0.098, 1.598), tb, bevel=0.012), "Head"))
    for sx in [-1.0, 1.0]:
        wp.append((p_cyl(
            f"E_RespFilterPod_{sx}", 0.031, 0.028, 0.032,
            (sx * 0.058, 0.096, 1.596), tb, verts=16,
            rot=(math.radians(74), 0, sx * math.radians(-28)), bevel=0.004
        ), "Head"))
        wp.append((p_cyl(
            f"E_RespFilterGrille_{sx}", 0.024, 0.024, 0.008,
            (sx * 0.066, 0.109, 1.593), gm, verts=14,
            rot=(math.radians(74), 0, sx * math.radians(-28)), bevel=0.002
        ), "Head"))

    # Matte Carbon Ops-Core Helmet + Rear Battery Counterweight + Power Cable + Peltor ComTacs
    wp.append((p_fast_helmet("E_CarbonOpsCore", 0.140, (0, 0.004, 1.710), ar, high_cut=True), "Head"))
    wp.append((p_box("E_BatteryCounterweight", (0.078, 0.038, 0.064), (0, -0.146, 1.716), tb, bevel=0.007), "Head"))
    wp.append((p_cyl_between("E_NVGPowerLead", (0.036, -0.135, 1.745), (0.095, 0.085, 1.755), 0.0045, 0.0045, tb, verts=8), "Head"))
    for sx in [-1.0, 1.0]:
        wp.append((p_box(f"E_ARCRail_{sx}", (0.016, 0.112, 0.024), (sx * 0.131, 0.016, 1.728), tb, bevel=0.004), "Head"))
    add_peltor_comtac_headset(wp, mats, ear_z=1.662, half_w=0.120)

    # Wilcox L4G24 Flip-Down Mount + Quad-Tube GPNVG-18 Panoramic Night Vision Goggles (4 Glowing Cyan-Emerald Lenses!)
    wp.append((p_box("E_WilcoxShroud", (0.050, 0.022, 0.052), (0, 0.146, 1.762), gm, rot=(math.radians(16), 0, 0), bevel=0.004, plate_uv=True), "Head"))
    wp.append((p_box("E_L4G24Arm", (0.034, 0.058, 0.056), (0, 0.152, 1.742), gm, rot=(math.radians(-22), 0, 0), bevel=0.004), "Head"))
    wp.append((p_box("E_GPNVGBridge", (0.212, 0.036, 0.026), (0, 0.156, 1.712), gm, bevel=0.005, plate_uv=True), "Head"))

    quad_specs = [
        (-0.084, 0.168, -17.0),
        (-0.033, 0.180, -5.5),
        (0.033, 0.180, 5.5),
        (0.084, 0.168, 17.0),
    ]
    for qi, (qx, qy, yaw_deg) in enumerate(quad_specs):
        zr = math.radians(-yaw_deg)
        rot_tube = (math.pi / 2, 0, zr)
        s_yaw = math.sin(math.radians(yaw_deg))
        c_yaw = math.cos(math.radians(yaw_deg))
        # Tapered GPNVG-18 pod body + knurled objective focus ring
        wp.append((p_cyl(f"E_GPNVGPod_{qi}", 0.021, 0.019, 0.084, (qx, qy, 1.684), tb, verts=16, rot=rot_tube, bevel=0.002), "Head"))
        wp.append((p_cyl(
            f"E_GPNVGRing_{qi}", 0.023, 0.023, 0.018,
            (qx + s_yaw * 0.030, qy + c_yaw * 0.030, 1.684), gm, verts=16, rot=rot_tube, bevel=0.002
        ), "Head"))
        # Glowing Cyan-Emerald Phosphor Objective & Ocular Lenses
        wp.append((p_cyl(
            f"E_GPNVGLensF_{qi}", 0.0175, 0.0175, 0.007,
            (qx + s_yaw * 0.043, qy + c_yaw * 0.043, 1.684), mats['elite_nvg_glow'], verts=16, rot=rot_tube, bevel=0
        ), "Head"))
        wp.append((p_cyl(
            f"E_GPNVGLensR_{qi}", 0.016, 0.016, 0.007,
            (qx - s_yaw * 0.042, qy - c_yaw * 0.042, 1.684), mats['elite_nvg_glow'], verts=14, rot=rot_tube, bevel=0
        ), "Head"))

    add_assault_carbine(wp, mats, suppressed=True)
    return join_skinned_parts("Mesh_Elite", wp, arm_obj)


def build_mesh_boss(arm_obj, mats):
    """
    Mesh_Boss (03 重装首领 — COD EOD Heavy Juggernaut Warden):
      Heavy armored Altyn / Killa steel helmet w/ thick bolted curved ballistic face-shield & narrow glowing amber/crimson visor slit;
      layered wrap-around EOD Kevlar blast collar & throat guard;
      3-tier segmented heavy pauldron shoulder armor plates & forearm vambraces;
      reinforced trauma chest fortress w/ heavy MG ammo boxes & draped 7.62mm brass belt, armored thigh/shin plates & heavy EOD assault pack.
    """
    wp = []
    add_cod_lower_body_and_arms(
        wp, mats,
        shirt_mat=mats['boss_suit'],
        pants_mat=mats['boss_suit'],
        armor_mat=mats['boss_plate'],
        boot_mat=mats['boss_plate'],
        patch_mat=mats['boss_gold'],
        bulk=1.18,
        rolled_sleeves=False,
        softshell=True,
        heavy_armor=True,
        holster_right=False,
    )

    kev = mats['boss_suit']
    pl = mats['boss_plate']
    cr = mats['boss_crimson']
    gd = mats['boss_gold']
    br = mats['brass']
    tb = mats['tac_black']
    st = mats['steel_bright']

    # 1. Reinforced EOD Trauma Chest Fortress (padded Kevlar carrier + bolted curved steel trauma breastplate + heavy MG ammo boxes + draped brass belt)
    wp.append((p_sapi_plate(
        "B_EODBaseCarrierF", 0.395, 0.078, 0.40, (0, 0.142, 1.230),
        kev, rot=(math.radians(-4), 0, 0), cut_x=0.20, cut_z=0.24, bow_y=0.028
    ), "Chest"))
    wp.append((p_sapi_plate(
        "B_TraumaSteelPlate", 0.335, 0.036, 0.31, (0, 0.184, 1.255),
        pl, rot=(math.radians(-4), 0, 0), cut_x=0.24, cut_z=0.26, bow_y=0.026
    ), "Chest"))
    wp.append((p_sapi_plate(
        "B_CrimsonSternum", 0.255, 0.022, 0.18, (0, 0.202, 1.295),
        cr, rot=(math.radians(-4), 0, 0), cut_x=0.22, cut_z=0.24, bow_y=0.020
    ), "Chest"))
    wp.append((p_box("B_GoldClaspsBar", (0.24, 0.018, 0.024), (0, 0.210, 1.365), gd, bevel=0.004), "Chest"))
    wp.append((p_sapi_plate(
        "B_EODBackFortress", 0.395, 0.082, 0.41, (0, -0.146, 1.240),
        pl, rot=(math.radians(4), 0, 0), cut_x=0.20, cut_z=0.24, bow_y=-0.022
    ), "Chest"))

    # Twin Heavy MG Box-Drum Ammo Pouches on Lower Chest (incorporating Poly Haven CC0 steel ammo_box!) + Groin Blast Apron & Hip Tassets
    for mx in [-0.094, 0.094]:
        cc0_ammo = load_cc0_submesh(
            f"B_CC0AmmoBox_{mx}",
            os.path.join("polyhaven", "ammo_box", "ammo_box_1k.gltf"),
            0.148, (mx, 0.212, 1.125), (0.0, 0.0, 0.0), pl, max_tris=280
        )
        if cc0_ammo is not None:
            wp.append((cc0_ammo, {"Chest": 0.80, "Spine": 0.20}))
        else:
            wp.append((p_box(
                f"B_MGAmmoBox_{mx}", (0.128, 0.072, 0.128),
                (mx, 0.205, 1.115), kev, bevel=0.012
            ), {"Chest": 0.80, "Spine": 0.20}))
            wp.append((p_box(
                f"B_MGBoxLid_{mx}", (0.132, 0.076, 0.036),
                (mx, 0.207, 1.168), pl, bevel=0.008, plate_uv=True
            ), "Chest"))
        wp.append((p_box(
            f"B_MGLatch_{mx}", (0.028, 0.016, 0.044),
            (mx, 0.252, 1.148), gd, bevel=0.003
        ), "Chest"))

    wp.append((p_sapi_plate(
        "B_GroinBlastApron", 0.255, 0.038, 0.20, (0, 0.168, 0.925),
        kev, rot=(math.radians(-10), 0, 0), cut_x=0.14, cut_z=0.14, bow_y=0.020
    ), "Hips"))
    wp.append((p_sapi_plate(
        "B_GroinSteelBib", 0.195, 0.020, 0.135, (0, 0.186, 0.935),
        cr, rot=(math.radians(-10), 0, 0), cut_x=0.18, cut_z=0.18, bow_y=0.016
    ), "Hips"))
    for sx in [-1.0, 1.0]:
        wp.append((p_sapi_plate(
            f"B_HipTasset_{sx}", 0.18, 0.032, 0.19, (sx * 0.228, 0.005, 0.925),
            pl, rot=(0, sx * math.radians(82), 0), cut_x=0.16, cut_z=0.16, bow_y=0.018
        ), "Hips"))

    # Diagonal Linked 7.62mm Brass Cartridge Belt Draped Across Trauma Plate!
    for bi in range(13):
        t = bi / 12.0
        bx = -0.162 + t * 0.324
        bz = 1.405 - t * 0.265
        by = 0.224 - 0.022 * (2.0 * t - 1.0) ** 2
        wp.append((p_cyl(
            f"B_BeltCartridge_{bi}", 0.010, 0.0055, 0.072,
            (bx, by, bz), br, verts=10, rot=(0, math.radians(54), math.radians(16)), bevel=0
        ), "Chest"))
        wp.append((p_cyl(
            f"B_BeltLink_{bi}", 0.0115, 0.0115, 0.020,
            (bx - 0.008, by, bz + 0.006), tb, verts=8, rot=(0, math.radians(54), math.radians(16)), bevel=0
        ), "Chest"))

    # 2. Layered Wrap-Around EOD Kevlar Blast Collar & Steel Throat Guard (meets Altyn face-shield w/ zero neck gap!)
    wp.append((p_cyl(
        "B_EODKevlarCollar", 0.188, 0.208, 0.165, (0, -0.002, 1.495),
        kev, verts=22, scale=(1.10, 0.96, 1.0), bevel=0.014
    ), {"Chest": 0.72, "Neck": 0.28}))
    wp.append((p_curved_arc_visor(
        "B_ThroatBlastGuard", 0.194, 0.135, 136.0, (0, 0.010, 1.498),
        pl, thickness=0.024, z_tilt_deg=-6.0, plate_uv=True
    ), {"Chest": 0.72, "Neck": 0.28}))
    wp.append((p_curved_arc_visor(
        "B_CollarGoldTrim", 0.200, 0.020, 130.0, (0, 0.010, 1.560),
        gd, thickness=0.016, z_tilt_deg=-6.0
    ), {"Chest": 0.72, "Neck": 0.28}))

    # 3. Segmented 3-Tier Heavy Pauldron Shoulder Armor Plates + Seamless Forearm Ballistic Vambraces
    for sx, side in [(-1.0, "L"), (1.0, "R")]:
        sh = JOINTS['sh_r'] if sx > 0 else JOINTS['sh_l']
        el = JOINTS['el_r'] if sx > 0 else JOINTS['el_l']
        wr = JOINTS['wr_r'] if sx > 0 else JOINTS['wr_l']
        arm_w = make_arm_weight_fn(side)
        for seg_i, (dz, sc_w, p_mat) in enumerate([(0.036, 1.02, pl), (-0.018, 0.96, cr), (-0.070, 0.90, pl)]):
            wp.append((p_curved_arc_visor(
                f"B_SegPauldron_{side}_{seg_i}", 0.118 * sc_w, 0.078, 152.0,
                (sh.x + sx * 0.018, sh.y, sh.z + dz),
                p_mat, thickness=0.022, plate_uv=True
            ), arm_w))
            wp[-1][0].rotation_euler = Euler((0.0, sx * math.radians(16 + seg_i * 4), -sx * math.radians(90)), 'ZYX')
        wp.append((p_box(
            f"B_PauldronBoltBar_{side}", (0.022, 0.140, 0.026),
            (sh.x + sx * 0.126, sh.y, sh.z + 0.038), gd, bevel=0.004
        ), arm_w))

        fa_stations = [
            (el.lerp(wr, 0.18), 0.068, 0.070, 0.002),
            (el.lerp(wr, 0.50), 0.064, 0.066, 0.002),
            (el.lerp(wr, 0.80), 0.056, 0.058, 0.002),
        ]
        wp.append((p_creased_limb(f"B_ForearmVambrace_{side}", fa_stations, pl, seg=14), arm_w))

    # 4. Heavy EOD / Juggernaut Assault Pack + Ammo Chute + Transponder Strobe Mast (z <= 1.87m)
    wp.append((p_box("B_HeavyAssaultPack", (0.34, 0.165, 0.385), (0, -0.232, 1.248), kev, bevel=0.024), "Chest"))
    wp.append((p_sapi_plate(
        "B_PackArmorShield", 0.28, 0.028, 0.29, (0, -0.312, 1.260),
        pl, cut_x=0.18, cut_z=0.18, bow_y=-0.018
    ), "Chest"))
    wp.append((p_box("B_PackCrimsonCore", (0.18, 0.018, 0.14), (0, -0.328, 1.265), cr, bevel=0.006), "Chest"))
    wp.append((p_cyl("B_TransponderMast", 0.012, 0.007, 0.37, (-0.125, -0.245, 1.625), st, verts=10, bevel=0), "Chest"))
    wp.append((p_sphere("B_MastBeacon", 0.024, (-0.125, -0.245, 1.838), mats['boss_visor_glow'], u_seg=12, v_seg=10), "Chest"))

    # 5. Iconic Heavy Armored Altyn / Killa Steel Helmet w/ Thick Bolted Face-Shield & Narrow Glowing Visor Slit!
    wp.append((p_cyl("B_Neck", 0.076, 0.084, 0.115, (0, -0.008, 1.505), kev, verts=18),
               {"Neck": 0.65, "Head": 0.35}))
    wp.append((p_fast_helmet("B_AltynSteelDome", 0.158, (0, 0.005, 1.716), pl, high_cut=False, scale=(0.98, 1.06, 1.02)), "Head"))

    # Thick Lowered Curved Ballistic Steel Face-Shield + Proud Gold-Bezel Glowing Crimson Visor Slit!
    wp.append((p_curved_arc_visor(
        "B_AltynFaceShield", 0.158, 0.182, 136.0, (0, 0.014, 1.662),
        pl, thickness=0.022, z_tilt_deg=0.0, plate_uv=True
    ), "Head"))
    for sx in [-1.0, 1.0]:
        wp.append((p_cyl(
            f"B_ShieldPivotBolt_{sx}", 0.022, 0.022, 0.024,
            (sx * 0.164, 0.026, 1.702), gd, verts=12, rot=(0, math.pi / 2, 0), bevel=0.003
        ), "Head"))
    for b_ang in [-38.0, 38.0]:
        ar_rad = math.radians(b_ang)
        bx_b = math.sin(ar_rad) * 0.171
        by_b = 0.014 + math.cos(ar_rad) * 0.171
        wp.append((p_cyl(f"B_BrowBolt_{b_ang}", 0.007, 0.007, 0.012, (bx_b, by_b, 1.734), st, verts=6, rot=(math.pi / 2, 0, -ar_rad), bevel=0), "Head"))
        wp.append((p_cyl(f"B_ChinBolt_{b_ang}", 0.007, 0.007, 0.012, (bx_b, by_b, 1.592), st, verts=6, rot=(math.pi / 2, 0, -ar_rad), bevel=0), "Head"))

    # Proud Armored Visor Slit Housing & Glowing Amber-Crimson Slit Core
    wp.append((p_curved_arc_visor(
        "B_VisorSlitHousing", 0.170, 0.044, 88.0, (0, 0.014, 1.686),
        tb, thickness=0.014
    ), "Head"))
    wp.append((p_curved_arc_visor(
        "B_VisorGoldBrow", 0.173, 0.010, 90.0, (0, 0.014, 1.708),
        gd, thickness=0.012
    ), "Head"))
    wp.append((p_curved_arc_visor(
        "B_VisorGlowCore", 0.174, 0.020, 82.0, (0, 0.014, 1.686),
        mats['boss_visor_glow'], thickness=0.010
    ), "Head"))

    add_juggernaut_lmg(wp, mats)
    return join_skinned_parts("Mesh_Boss", wp, arm_obj)


# =============================================================================
# 6. FIVE STATIC PBR INTERACTIVE WORLD PROPS (`z_blender = 0` -> `y_three = 0`)
# =============================================================================
def build_prop_supply_case(mats):
    parts = []
    ol = mats['pelican_olive']
    tb = mats['tac_black']
    st = mats['steel_bright']
    led = mats['led_teal']

    parts.append(p_box("SC_Tub", (1.20, 0.70, 0.38), (0, 0, 0.195), ol, bevel=0.022, seg=2))
    parts.append(p_box("SC_Gasket", (1.23, 0.73, 0.036), (0, 0, 0.395), tb, bevel=0.006))
    parts.append(p_box("SC_Lid", (1.20, 0.70, 0.135), (0, 0, 0.475), ol, bevel=0.022, seg=2))

    for sx in [-0.46, -0.16, 0.16, 0.46]:
        parts.append(p_box(f"SC_Rib_{sx}", (0.065, 0.74, 0.535), (sx, 0, 0.2675), tb if abs(sx) > 0.3 else ol, bevel=0.008))
    for sx in [-0.56, 0.56]:
        parts.append(p_box(f"SC_SideHandle_{sx}", (0.055, 0.26, 0.055), (sx * 1.06, 0, 0.30), tb, bevel=0.008))

    parts.append(p_box("SC_TopPlate", (0.54, 0.32, 0.016), (0, 0, 0.542), st, bevel=0.004, plate_uv=True))
    for sy in [-1, 1]:
        for lx in [-0.31, 0.31]:
            parts.append(p_box(f"SC_Latch_{sy}_{lx}", (0.088, 0.034, 0.135), (lx, sy * 0.365, 0.385), st, bevel=0.005))
        parts.append(p_box(f"SC_LEDFrame_{sy}", (0.36, 0.026, 0.068), (0, sy * 0.366, 0.42), tb, bevel=0.004))
        parts.append(p_box(f"SC_LEDBar_{sy}", (0.31, 0.018, 0.040), (0, sy * 0.372, 0.42), led, bevel=0.002))

    return join_static_parts("Prop_SupplyCase", parts)


def build_prop_core_safe(mats):
    parts = []
    vo = mats['vault_orange']
    gm = mats['gunmetal']
    st = mats['steel_bright']
    hz = mats['hazard']
    amb = mats['beacon_amber']

    parts.append(p_box("CS_SkidBase", (1.24, 0.74, 0.065), (0, 0, 0.0325), gm, bevel=0.010, plate_uv=True))
    parts.append(p_box("CS_Hull", (1.18, 0.68, 0.45), (0, 0, 0.285), vo, bevel=0.024, seg=2, plate_uv=True))
    parts.append(p_box("CS_VaultDoor", (1.12, 0.62, 0.085), (0, 0, 0.525), gm, bevel=0.016, plate_uv=True))

    for sx in [-0.45, 0.45]:
        parts.append(p_box(f"CS_HazardBand_{sx}", (0.14, 0.71, 0.47), (sx, 0, 0.29), hz, bevel=0.008))
    for sx in [-0.57, 0.57]:
        for sy in [-0.33, 0.33]:
            parts.append(p_box(f"CS_Corner_{sx}_{sy}", (0.10, 0.10, 0.54), (sx, sy, 0.275), gm, bevel=0.010))

    parts.append(p_cyl("CS_LockHub", 0.095, 0.105, 0.035, (-0.18, 0, 0.562), st, verts=18, bevel=0.004))
    parts.append(p_box("CS_LockBarA", (0.28, 0.032, 0.022), (-0.18, 0, 0.572), st, bevel=0.003))
    parts.append(p_box("CS_LockBarB", (0.032, 0.28, 0.022), (-0.18, 0, 0.572), st, bevel=0.003))
    parts.append(p_box("CS_BioPad", (0.34, 0.28, 0.028), (0.22, 0, 0.564), mats['tac_black'], bevel=0.005))
    parts.append(p_box("CS_BioScreen", (0.26, 0.16, 0.014), (0.22, 0.03, 0.576), amb, bevel=0.002))
    for sy in [-1, 1]:
        parts.append(p_box(f"CS_SideLED_{sy}", (0.34, 0.022, 0.055), (0, sy * 0.352, 0.41), amb, bevel=0.003))

    return join_static_parts("Prop_CoreSafe", parts)


def build_prop_loot_drop(mats):
    parts = []
    bp = mats['backpack_tan']
    gv = mats['guard_vest']
    tb = mats['tac_black']
    st = mats['steel_bright']

    parts.append(p_box("LD_MainPack", (0.64, 0.52, 0.38), (-0.04, 0.0, 0.205), bp, rot=(0, math.radians(-3), math.radians(4)), bevel=0.045, seg=2))
    parts.append(p_box("LD_UpperAdmin", (0.48, 0.22, 0.18), (-0.03, 0.12, 0.37), gv, rot=(math.radians(-8), 0, math.radians(4)), bevel=0.026, seg=2))
    parts.append(p_box("LD_LowerAdmin", (0.50, 0.20, 0.16), (-0.04, -0.14, 0.35), gv, rot=(math.radians(6), 0, math.radians(4)), bevel=0.024, seg=2))

    parts.append(p_cyl("LD_Bedroll", 0.105, 0.105, 0.58, (0.36, 0.0, 0.11), gv, verts=16, rot=(math.pi / 2, 0, math.radians(4)), bevel=0.008))
    parts.append(p_box("LD_SidePouchL", (0.14, 0.24, 0.24), (-0.39, 0.02, 0.14), gv, bevel=0.022))

    for sy in [-0.14, 0.14]:
        parts.append(p_box(f"LD_Strap_{sy}", (0.68, 0.045, 0.40), (-0.04, sy, 0.205), tb, bevel=0.005))
        parts.append(p_box(f"LD_Buckle_{sy}", (0.052, 0.058, 0.025), (-0.04, sy, 0.415), st, bevel=0.003))
    for mr in [-0.06, 0.0, 0.06]:
        parts.append(p_box(f"LD_Molle_{mr}", (0.42, 0.024, 0.018), (-0.03, 0.23, 0.36 + mr), tb, bevel=0.002))
    parts.append(p_box("LD_IFFTag", (0.085, 0.045, 0.018), (0.14, 0.14, 0.468), mats['led_teal'], bevel=0.002))

    return join_static_parts("Prop_LootDrop", parts)


def build_prop_relay(mats):
    root = bpy.data.objects.new("Prop_Relay", None)
    bpy.context.collection.objects.link(root)

    gm = mats['gunmetal']
    tb = mats['tac_black']
    st = mats['steel_bright']
    vo = mats['vault_orange']
    amb = mats['beacon_amber']

    body_parts = []
    body_parts.append(p_cyl("RL_BasePad", 0.44, 0.48, 0.07, (0, 0, 0.035), tb, verts=18, bevel=0.008))
    for li in range(3):
        ang = math.radians(li * 120.0 + 30.0)
        foot_p = Vector((math.cos(ang) * 0.44, math.sin(ang) * 0.44, 0.04))
        hub_p = Vector((math.cos(ang) * 0.12, math.sin(ang) * 0.12, 0.88))
        body_parts.append(p_cyl_between(f"RL_TripodLeg_{li}", foot_p, hub_p, 0.026, 0.022, gm, verts=12))
        body_parts.append(p_box(f"RL_FootPad_{li}", (0.11, 0.11, 0.035), (foot_p.x, foot_p.y, 0.018), vo, bevel=0.004))

    body_parts.append(p_box("RL_Transceiver", (0.54, 0.46, 0.58), (0, -0.02, 0.48), gm, bevel=0.016, plate_uv=True))
    for sx in [-0.28, 0.28]:
        body_parts.append(p_box(f"RL_CrashBar_{sx}", (0.048, 0.50, 0.62), (sx, -0.02, 0.48), vo, bevel=0.008))

    body_parts.append(p_box("RL_LaptopTray", (0.46, 0.34, 0.032), (0, -0.22, 0.80), tb, bevel=0.005))
    body_parts.append(p_box("RL_LaptopBase", (0.40, 0.28, 0.028), (0, -0.22, 0.83), gm, bevel=0.005))
    body_parts.append(p_box("RL_LaptopLid", (0.40, 0.026, 0.28), (0, -0.08, 0.96), tb, rot=(math.radians(18), 0, 0), bevel=0.005))

    body_parts.append(p_cyl("RL_MastLower", 0.048, 0.042, 0.92, (0, 0.04, 1.24), st, verts=14))
    body_parts.append(p_cyl("RL_MastUpper", 0.024, 0.018, 0.62, (0, 0.04, 1.94), gm, verts=12))
    dish_rot = (math.radians(-48), math.radians(14), 0)
    body_parts.append(p_cyl("RL_SatDish", 0.46, 0.14, 0.14, (0, -0.10, 1.62), st, verts=22, rot=dish_rot, bevel=0.004))
    body_parts.append(p_cyl("RL_DishLNB", 0.024, 0.018, 0.28, (0.04, -0.25, 1.74), tb, verts=10, rot=dish_rot))

    body_obj = join_static_parts("Prop_Relay_Body", body_parts)
    body_obj.parent = root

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
    body_parts.append(p_box("BM_Skid", (1.48, 1.06, 0.08), (0, 0, 0.04), tb, bevel=0.010))
    for sx in [-0.36, 0.36]:
        body_parts.append(p_box(f"BM_AmmoCrate_{sx}", (0.68, 0.96, 0.62), (sx, 0, 0.38), ol, bevel=0.018))
    body_parts.append(p_box("BM_TopDeck", (1.46, 1.02, 0.055), (0, 0, 0.71), gm, bevel=0.008, plate_uv=True))
    for sx in [-0.54, 0.54]:
        body_parts.append(p_box(f"BM_HazardStrap_{sx}", (0.10, 1.04, 0.68), (sx, 0, 0.38), hz, bevel=0.006))

    for sx in [-0.33, 0.33]:
        body_parts.append(p_cyl(f"BM_Torpedo_{sx}", 0.165, 0.165, 0.96, (sx, -0.04, 0.90), ol, verts=18, rot=(math.pi / 2, 0, 0), bevel=0.005))
        body_parts.append(p_cyl(f"BM_Warhead_{sx}", 0.165, 0.035, 0.22, (sx, 0.55, 0.90), cr, verts=18, rot=(-math.pi / 2, 0, 0), bevel=0.003))
        body_parts.append(p_box(f"BM_Chock_{sx}", (0.36, 0.16, 0.10), (sx, 0, 0.76), tb, bevel=0.006))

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
#    (`Aim`, `Death`, `Flinch`, `Idle`, `Run`, `Walk`)
# =============================================================================
def reset_pose(arm_obj):
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.matrix_basis = Matrix.Identity(4)


def set_bone_world_delta(arm_obj, bname, rot_deg=(0.0, 0.0, 0.0), trans=(0.0, 0.0, 0.0)):
    pb = arm_obj.pose.bones[bname]
    pb.rotation_mode = 'QUATERNION'
    rest_m = pb.bone.matrix_local
    head = pb.bone.head_local
    rad = (math.radians(rot_deg[0]), math.radians(rot_deg[1]), math.radians(rot_deg[2]))
    R = Euler(rad, 'XYZ').to_matrix().to_4x4()
    M_delta = Matrix.Translation(head + Vector(trans)) @ R @ Matrix.Translation(-head)
    pb.matrix_basis = rest_m.inverted() @ (M_delta @ rest_m)


def solve_left_arm_handguard_ik(arm_obj):
    bpy.context.view_layer.update()
    pb_wep = arm_obj.pose.bones["Weapon_Bone"]
    rest_wep_m = pb_wep.bone.matrix_local
    posed_wep_m = pb_wep.matrix
    wep_local_pt = rest_wep_m.inverted() @ JOINTS['wr_l']
    target = posed_wep_m @ wep_local_pt

    pb_u = arm_obj.pose.bones["UpperArm_L"]
    pb_l = arm_obj.pose.bones["LowerArm_L"]
    pb_h = arm_obj.pose.bones["Hand_L"]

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

    pole_hint = Vector((-0.65, -0.15, -0.55)).normalized()
    perp = pole_hint - dir_st * pole_hint.dot(dir_st)
    if perp.length < 1e-5:
        perp = Vector((-1, 0, 0))
    perp.normalize()

    cos_a = clamp((L1 * L1 + dist * dist - L2 * L2) / (2.0 * L1 * dist), -1.0, 1.0)
    sin_a = math.sqrt(max(0.0, 1.0 - cos_a * cos_a))
    E_target = S + (dir_st * cos_a + perp * sin_a) * L1

    q_u = (E0 - S).normalized().rotation_difference((E_target - S).normalized())
    pb_u.matrix = Matrix.Translation(S) @ q_u.to_matrix().to_4x4() @ Matrix.Translation(-S) @ pb_u.matrix
    bpy.context.view_layer.update()

    E_cur = pb_l.head.copy()
    W_cur = pb_l.tail.copy()
    q_l = (W_cur - E_cur).normalized().rotation_difference((target - E_cur).normalized())
    pb_l.matrix = Matrix.Translation(E_cur) @ q_l.to_matrix().to_4x4() @ Matrix.Translation(-E_cur) @ pb_l.matrix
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
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = act.name
    strip = track.strips.new(act.name, 0, act)
    strip.name = act.name
    if hasattr(strip, "action_slot"):
        strip.action_slot = slot
    track.mute = True


def author_all_animations(arm_obj, ref_mesh_obj=None):
    arm_obj.animation_data_create()

    # 1. Idle
    act, slot = create_slotted_action(arm_obj, "Idle", 48)
    for f in range(0, 49, 4):
        u = f / 48.0
        ang = u * math.pi * 2.0
        ang2 = u * math.pi * 4.0
        reset_pose(arm_obj)

        set_bone_world_delta(arm_obj, "Hips", rot_deg=(0.0, math.sin(ang) * 0.9, math.sin(ang) * 1.5), trans=(math.sin(ang) * 0.008, 0.0, -0.008 + math.sin(ang2) * 0.006))
        set_bone_world_delta(arm_obj, "Spine", rot_deg=(-1.5 + math.sin(ang) * 1.4, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Chest", rot_deg=(-1.8 + math.sin(ang) * 1.8, 0.0, -math.sin(ang) * 2.0))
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

    # 2. Walk
    act, slot = create_slotted_action(arm_obj, "Walk", 30)
    for f in range(0, 31, 2):
        u = f / 30.0
        ph = u * math.pi * 2.0
        reset_pose(arm_obj)

        sL, cL = math.sin(ph), math.cos(ph)
        sR, cR = math.sin(ph + math.pi), math.cos(ph + math.pi)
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

    # 3. Run
    act, slot = create_slotted_action(arm_obj, "Run", 20)
    for f in range(0, 21, 1):
        u = f / 20.0
        ph = u * math.pi * 2.0
        reset_pose(arm_obj)

        sL, cL = math.sin(ph), math.cos(ph)
        sR, cR = math.sin(ph + math.pi), math.cos(ph + math.pi)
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
        set_bone_world_delta(arm_obj, "Neck", rot_deg=(12.0, 0.0, -sL * 3.0))
        set_bone_world_delta(arm_obj, "Head", rot_deg=(15.0, 0.0, -sL * 4.0))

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

    # 4. Aim
    act, slot = create_slotted_action(arm_obj, "Aim", 15)
    for f in range(0, 16, 1):
        if f == 0 or f == 15:
            kick = 0.0
        elif f <= 2:
            kick = f / 2.0
        else:
            t_rec = (f - 2.0) / 13.0
            kick = math.exp(-3.6 * t_rec) * math.cos(t_rec * 2.2) * (1.0 - t_rec)

        reset_pose(arm_obj)
        set_bone_world_delta(arm_obj, "Hips", rot_deg=(-2.5, 0.0, -14.0), trans=(0.0, -0.015 * kick, -0.014))
        set_bone_world_delta(arm_obj, "Spine", rot_deg=(-4.0 + 3.5 * kick, 0.0, 5.0))
        set_bone_world_delta(arm_obj, "Chest", rot_deg=(-5.0 + 5.5 * kick, 1.5 * kick, 9.0))
        set_bone_world_delta(arm_obj, "Neck", rot_deg=(3.0 + 2.5 * kick, -4.0, 0.0))
        set_bone_world_delta(arm_obj, "Head", rot_deg=(4.0 + 3.5 * kick, -6.0, 0.0))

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

    # 5. Flinch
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

    # 6. Death
    act, slot = create_slotted_action(arm_obj, "Death", 23)
    for f in range(0, 24, 1):
        u = f / 23.0
        reset_pose(arm_obj)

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

        buckle = math.sin(smoothstep(0.0, 0.62, u) * math.pi) * (1.0 - 0.85 * fall)
        set_bone_world_delta(arm_obj, "UpperLeg_L", rot_deg=(34.0 * buckle - 10.0 * fall, 0.0, 8.0 * fall))
        set_bone_world_delta(arm_obj, "LowerLeg_L", rot_deg=(-68.0 * buckle - 4.0 * fall, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_L", rot_deg=(24.0 * buckle + 28.0 * fall, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "UpperLeg_R", rot_deg=(26.0 * buckle - 8.0 * fall, 0.0, -10.0 * fall))
        set_bone_world_delta(arm_obj, "LowerLeg_R", rot_deg=(-60.0 * buckle - 8.0 * fall, 0.0, 0.0))
        set_bone_world_delta(arm_obj, "Foot_R", rot_deg=(20.0 * buckle + 24.0 * fall, 0.0, 0.0))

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

    print("[1/5] Baking 512x512 weathered Cordura, Ripstop Camo, Kevlar, Armor Edge-Wear & ORM/Normal PBR textures...")
    tex = build_procedural_textures()
    mats = build_materials(tex)

    print("[2/5] Constructing shared 18-bone humanoid armature Char_Rig...")
    arm_obj = build_char_rig()

    print("[3/5] Sculpting & skinning 3 COD: Modern Warfare Tier-1 Operators (Mesh_Guard, Mesh_Elite, Mesh_Boss)...")
    g_obj = build_mesh_guard(arm_obj, mats)
    e_obj = build_mesh_elite(arm_obj, mats)
    b_obj = build_mesh_boss(arm_obj, mats)
    for m_obj in (g_obj, e_obj, b_obj):
        zs = [v.co.z for v in m_obj.data.vertices]
        print(f"      - {m_obj.name}: {len(m_obj.data.vertices):,} verts, {len(m_obj.data.polygons):,} tris | Z=[{min(zs):.3f}..{max(zs):.3f}m]")

    print("[4/5] Constructing 5 static PBR interactive world props...")
    p_supply = build_prop_supply_case(mats)
    p_core = build_prop_core_safe(mats)
    p_loot = build_prop_loot_drop(mats)
    p_relay = build_prop_relay(mats)
    p_bomb = build_prop_bomb(mats)
    for p_obj in (p_supply, p_core, p_loot):
        print(f"      - {p_obj.name}: {len(p_obj.data.vertices):,} verts")
    print(f"      - {p_relay.name} & {p_bomb.name} assembled with beacon sub-nodes")

    print("[5/5] Authoring 6 skeletal AnimationClips & exporting glTF 2.0 .glb...")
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
    mb = sz / (1024 * 1024)
    print(f"SUCCESS: Exported {OUT_GLB} ({sz:,} bytes / {mb:.2f} MB)")
    if mb > 6.0:
        raise RuntimeError(f"GLB size {mb:.2f} MB exceeds 6.0 MB contract budget!")


if __name__ == "__main__":
    main()
