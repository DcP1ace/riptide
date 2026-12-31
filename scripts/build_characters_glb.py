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
import json
import struct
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
    # Assign colour space first: changing it after foreach_set clears generated
    # image pixels in Blender 5. Filter micro-weave before reducing resolution.
    if w==512:
        rgba=rgba.reshape(256,2,256,2,4).mean(axis=(1,3))
        if "_nm_" in name:
            normal=rgba[:,:,:3]*2-1
            normal/=np.maximum(np.linalg.norm(normal,axis=2,keepdims=True),1e-5)
            rgba[:,:,:3]=normal*.5+.5
        if non_color:
            rgba=np.round(rgba*63)/63
        w=h=256
        name=name.replace('_512','_256')
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=False)
    img.file_format = 'PNG'
    if non_color:
        img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(rgba.ravel())
    img.update()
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

    blotch = np.where(camo_macro > 0.60, 1.10, np.where(camo_macro < 0.37, 0.64, 0.91))
    # Ragged small flecks across broad broken shapes.
    fine=np_fbm(u,v,base_cells=23,octaves=3,seed=73)
    blotch*=np.where(fine*.61+camo_detail*.39>.596,.76,1.0)
    blotch*=np.where(fine<.33,1.13,.94)
    blotch=blotch*(.79+.29*camo_detail)
    lum = np.clip(blotch + 0.027 * rip_grid + 0.014 * twill + 0.043 * folds, 0.38, 1.0)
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
    kev_h = 0.29 * basket + 0.12 * molle_band + 0.12 * stitch + 0.08 * bartack - 0.15 * molle_edge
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

    # -------------------------------------------------------------------------
    # F. 256x256 4-Quadrant Container Decal Atlas (Med Cross | Waybill | Terminal | Cardboard)
    #    TL (u<0.5, v>=0.5): White/Crimson Medical Cross Emblem
    #    TR (u>=0.5, v>=0.5): Express Shipping Barcode Waybill & FRAGILE Banner
    #    BL (u<0.5, v<0.5): Encrypted Workstation Cyan Telemetry HUD Screen
    #    BR (u>=0.5, v<0.5): Corrugated Kraft Cardboard Fiber & Fluting Grain
    # -------------------------------------------------------------------------
    dec = np.zeros((H, H, 3), dtype=np.float32)
    du = hx / float(H)
    dv = hy / float(H)
    fine_n = np_fbm(du * 2.0, dv * 2.0, base_cells=16, octaves=3, seed=509)

    # Quadrant TL: u in [0, 0.5), v in [0.5, 1.0) -> Medical Cross
    q_tl = (du < 0.5) & (dv >= 0.5)
    lu_tl = du * 2.0
    lv_tl = (dv - 0.5) * 2.0
    cx_d = np.abs(lu_tl - 0.5)
    cy_d = np.abs(lv_tl - 0.5)
    in_cross = ((cx_d < 0.145) & (cy_d < 0.37)) | ((cx_d < 0.37) & (cy_d < 0.145))
    in_ring = (np.abs(np.maximum(cx_d, cy_d) - 0.44) < 0.025)
    tl_w = 0.72 + 0.07 * fine_n
    dec[:, :, 0] = np.where(q_tl, np.where(in_cross | in_ring, 0.56, tl_w), dec[:, :, 0])
    dec[:, :, 1] = np.where(q_tl, np.where(in_cross | in_ring, 0.026, tl_w * 1.01), dec[:, :, 1])
    dec[:, :, 2] = np.where(q_tl, np.where(in_cross | in_ring, 0.028, tl_w * 1.02), dec[:, :, 2])

    # Quadrant TR: u in [0.5, 1.0), v in [0.5, 1.0) -> Barcode Waybill Sticker
    q_tr = (du >= 0.5) & (dv >= 0.5)
    lu_tr = (du - 0.5) * 2.0
    lv_tr = (dv - 0.5) * 2.0
    paper = 0.76 + 0.05 * fine_n
    frag_hdr = (lv_tr > 0.76) & (lv_tr < 0.93) & (lu_tr > 0.07) & (lu_tr < 0.93)
    b_col = np.floor(lu_tr * 54.0).astype(np.int32)
    b_pat = (((b_col * 17 + 5) % 7) < 3) | (((b_col * 7 + 3) % 5) == 0)
    in_bar = (lv_tr > 0.36) & (lv_tr < 0.70) & (lu_tr > 0.10) & (lu_tr < 0.90) & b_pat
    in_txt1 = (np.abs(lv_tr - 0.25) < 0.024) & (lu_tr > 0.10) & (lu_tr < 0.76)
    in_txt2 = (np.abs(lv_tr - 0.16) < 0.020) & (lu_tr > 0.10) & (lu_tr < 0.58)
    in_box_bdr = (np.abs(lu_tr - 0.5) > 0.45) | (np.abs(lv_tr - 0.5) > 0.45)
    ink = in_bar | in_txt1 | in_txt2 | in_box_bdr
    tr_r = np.where(frag_hdr, 0.64, np.where(ink, 0.028, paper))
    tr_g = np.where(frag_hdr, 0.035, np.where(ink, 0.030, paper))
    tr_b = np.where(frag_hdr, 0.032, np.where(ink, 0.034, paper * 0.98))
    dec[:, :, 0] = np.where(q_tr, tr_r, dec[:, :, 0])
    dec[:, :, 1] = np.where(q_tr, tr_g, dec[:, :, 1])
    dec[:, :, 2] = np.where(q_tr, tr_b, dec[:, :, 2])

    # Quadrant BL: u in [0, 0.5), v in [0, 0.5) -> Cyan Encrypted Workstation Telemetry HUD
    q_bl = (du < 0.5) & (dv < 0.5)
    lu_bl = du * 2.0
    lv_bl = dv * 2.0
    scr_grid = ((np.abs((lu_bl * 10.0) % 1.0) < 0.06) | (np.abs((lv_bl * 8.0) % 1.0) < 0.06)).astype(np.float32) * 0.18
    wave_y = 0.54 + 0.14 * np.sin(lu_bl * 16.0) * np.cos(lu_bl * 5.5)
    scr_wave = np.exp(-((lv_bl - wave_y) ** 2) * 900.0)
    scr_hdr = ((lv_bl > 0.84) & (lv_bl < 0.92) & (lu_bl > 0.06) & (lu_bl < 0.94)).astype(np.float32) * 0.65
    scr_bars = ((lv_bl > 0.10) & (lv_bl < 0.30) & (((lu_bl * 18.0) % 1.0) < 0.62) & (lu_bl > 0.08) & (lu_bl < 0.88)).astype(np.float32) * 0.52
    scr_sig = np.clip(scr_grid + scr_wave + scr_hdr + scr_bars, 0.0, 1.0)
    dec[:, :, 0] = np.where(q_bl, 0.012 + 0.09 * scr_sig, dec[:, :, 0])
    dec[:, :, 1] = np.where(q_bl, 0.026 + 0.66 * scr_sig, dec[:, :, 1])
    dec[:, :, 2] = np.where(q_bl, 0.042 + 0.84 * scr_sig, dec[:, :, 2])

    # Quadrant BR: u in [0.5, 1.0), v in [0, 0.5) -> Kraft Corrugated Cardboard Grain
    q_br = (du >= 0.5) & (dv < 0.5)
    flute = 0.5 + 0.5 * np.sin(hx * (math.pi * 0.65))
    kraft_n = np_fbm(du * 3.0, dv * 3.0, base_cells=14, octaves=3, seed=613)
    k_lum = np.clip(0.86 + 0.10 * kraft_n + 0.06 * flute, 0.72, 1.02)
    dec[:, :, 0] = np.where(q_br, 0.50 * k_lum, dec[:, :, 0])
    dec[:, :, 1] = np.where(q_br, 0.34 * k_lum, dec[:, :, 1])
    dec[:, :, 2] = np.where(q_br, 0.18 * k_lum, dec[:, :, 2])

    tex['decal_bc'] = pack_np_rgba("tex_container_decal_bc_256", dec, non_color=False)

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
        "MAT_GUARD_CAMO", srgb_hex("#56553e"), 0.03, 0.82,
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
        "MAT_GUARD_GOGGLE", srgb_hex("#8e431c"), 0.79, 0.17,
        emission=(0.36, 0.11, 0.02), emission_strength=0.07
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
        "MAT_ELITE_SOFTSHELL", srgb_hex("#303840"), 0.04, 0.72,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.78, orm_img=tex['ripstop_orm']
    )
    m['elite_pants'] = make_pbr_mat(
        "MAT_ELITE_CAMO_BLACK", srgb_hex("#343b3b"), 0.04, 0.78,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.80, orm_img=tex['ripstop_orm']
    )
    m['elite_armor'] = make_pbr_mat(
        "MAT_ELITE_ARMOR", srgb_hex("#24292c"), 0.16, 0.52,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.85, orm_img=tex['kevlar_orm']
    )
    m['elite_skull'] = make_pbr_mat(
        "MAT_ELITE_SKULL_PLATE", srgb_hex("#464843"), 0.12, 0.52,
        bc_img=tex['poly_bc'], nm_img=tex['poly_nm'], nm_scale=0.72, orm_img=tex['poly_orm']
    )
    m['elite_crimson'] = make_pbr_mat(
        "MAT_ELITE_CRIMSON", srgb_hex("#8b2420"), 0.14, 0.52,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.58
    )
    m['elite_nvg_glow'] = make_pbr_mat(
        "MAT_ELITE_NVG_GLOW", srgb_hex("#28ffc0"), 0.55, 0.08,
        bc_img=tex['hud_bc'], emission=(0.015, 0.63, 0.37), emission_strength=1.4
    )

    # 03 Mesh_Boss — COD EOD Heavy Juggernaut Warden (#282b26 dark gunmetal/olive EOD Kevlar, #3e4348 brushed titanium-steel Altyn armor)
    m['boss_suit'] = make_pbr_mat(
        "MAT_BOSS_EOD_KEVLAR", srgb_hex("#292e2a"), 0.06, 0.78,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.48, orm_img=tex['ripstop_orm']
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
        emission=(1.0, 0.052, 0.008), emission_strength=1.8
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

    # v3.1 World Searchable Loot Container Specialized PBR Materials
    m['med_white'] = make_pbr_mat(
        "MAT_MED_POLY_WHITE", srgb_hex("#dce3e6"), 0.10, 0.38,
        bc_img=tex['poly_bc'], nm_img=tex['poly_nm'], nm_scale=0.35, orm_img=tex['poly_orm']
    )
    m['med_tarp'] = make_pbr_mat(
        "MAT_MED_FIELD_TARP", srgb_hex("#2a475e"), 0.04, 0.76,
        bc_img=tex['ripstop_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.82, orm_img=tex['ripstop_orm']
    )
    m['med_red'] = make_pbr_mat(
        "MAT_MED_TRAUMA_RED", srgb_hex("#b62220"), 0.08, 0.56,
        bc_img=tex['kevlar_bc'], nm_img=tex['kevlar_nm'], nm_scale=0.68, orm_img=tex['kevlar_orm']
    )
    m['bio_green'] = make_pbr_mat(
        "MAT_MED_BIO_LED", srgb_hex("#2eff82"), 0.22, 0.10,
        emission=(0.14, 1.0, 0.42), emission_strength=4.0
    )
    m['cardboard'] = make_pbr_mat(
        "MAT_KRAFT_CARDBOARD", (1.0, 1.0, 1.0, 1.0), 0.02, 0.86,
        bc_img=tex['decal_bc'], nm_img=tex['ripstop_nm'], nm_scale=0.32
    )
    m['pack_tape'] = make_pbr_mat(
        "MAT_PACKING_TAPE", srgb_hex("#c7a265"), 0.06, 0.22,
        nm_img=tex['poly_nm'], nm_scale=0.16
    )
    m['fragile_red'] = make_pbr_mat(
        "MAT_FRAGILE_TAB", srgb_hex("#cf261f"), 0.08, 0.42
    )
    m['ind_yellow'] = make_pbr_mat(
        "MAT_IND_YELLOW_METAL", srgb_hex("#d69a28"), 0.58, 0.36,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.58, orm_img=tex['metal_orm']
    )
    m['locker_slate'] = make_pbr_mat(
        "MAT_LOCKER_SLATE_STEEL", srgb_hex("#454f59"), 0.82, 0.38,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.62, orm_img=tex['metal_orm']
    )
    m['pc_aluminum'] = make_pbr_mat(
        "MAT_PC_ALUMINUM", srgb_hex("#58616b"), 0.90, 0.28,
        bc_img=tex['metal_bc'], nm_img=tex['metal_nm'], nm_scale=0.45, orm_img=tex['metal_orm']
    )
    m['pc_glass'] = make_pbr_mat(
        "MAT_PC_TEMPERED_GLASS", srgb_hex("#162029"), 0.86, 0.12
    )
    m['pc_cyan'] = make_pbr_mat(
        "MAT_PC_CYAN_FAN", srgb_hex("#2ee8ff"), 0.30, 0.10,
        emission=(0.14, 0.88, 1.0), emission_strength=4.2
    )
    m['decal_mat'] = make_pbr_mat(
        "MAT_CONTAINER_DECAL", (1.0, 1.0, 1.0, 1.0), 0.05, 0.44,
        bc_img=tex['decal_bc']
    )
    m['decal_screen'] = make_pbr_mat(
        "MAT_WORKSTATION_SCREEN", (1.0, 1.0, 1.0, 1.0), 0.18, 0.16,
        bc_img=tex['decal_bc'], emission=(0.10, 0.62, 0.78), emission_strength=2.1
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


def uv_rect(obj, u0, u1, v0, v1, plane='XY'):
    """Projects local mesh bounds or box faces cleanly into an atlas sub-rectangle [u0..u1, v0..v1]."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    xs = [v.co.x for v in mesh.vertices]
    ys = [v.co.y for v in mesh.vertices]
    zs = [v.co.z for v in mesh.vertices]
    x0, dx = min(xs), max(1e-4, max(xs) - min(xs))
    y0, dy = min(ys), max(1e-4, max(ys) - min(ys))
    z0, dz = min(zs), max(1e-4, max(zs) - min(zs))
    for poly in mesh.polygons:
        n = poly.normal
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            if plane == 'BOX':
                ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
                if ax >= ay and ax >= az:
                    s, t = (co.y - y0) / dy, (co.z - z0) / dz
                elif ay >= ax and ay >= az:
                    s, t = (co.x - x0) / dx, (co.z - z0) / dz
                else:
                    s, t = (co.x - x0) / dx, (co.y - y0) / dy
            elif plane == 'XZ':
                s, t = (co.x - x0) / dx, (co.z - z0) / dz
            elif plane == 'YZ':
                s, t = (co.y - y0) / dy, (co.z - z0) / dz
            else:
                s, t = (co.x - x0) / dx, (co.y - y0) / dy
            uv_layer[li].uv = (u0 + (u1 - u0) * s, v0 + (v1 - v0) * t)
    return obj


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
    if max(r1,r2) <= .011:
        verts = min(verts,8)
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


def p_sphere(name, radius, loc, mat, scale=(1, 1, 1), rot=(0, 0, 0), u_seg=16, v_seg=10, uv_scale=2.8):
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

    # X cross Z points inward on the +Y plate. Correct before bevel/export.
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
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
    add_bevel(obj, 0.006, 1, smooth=True)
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
            rx *= 1.018
            ry *= 1.04
            w_amp *= 1.30
        # The undershirt is compressed under the vest, leaving a margin for the shell.
        if .98 < cz < 1.44:
            ry *= .85
            rx *= .949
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
    # Bias folds towards compression zones. The valleys travel diagonally
    # across the sleeve and bunch behind the knee and above the ankle.
    is_leg = name.startswith("G3Pants")
    refined = []
    for i,station in enumerate(stations):
        refined.append(station)
        if i+1>=len(stations): continue
        other=stations[i+1]
        span=(station[0]-other[0]).length
        if span<.041: continue
        for j in range(1,1+int(span/.033)):
            q=j/(int(span/.033)+1)
            refined.append((station[0].lerp(other[0],q),
                            *(a+(b-a)*q for a,b in zip(station[1:],other[1:]))))
    stations=refined
    n_st = len(stations)
    length=0.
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

        if idx: length+=(c-Vector(stations[idx-1][0])).length
        mirror=-1 if name.endswith("_L") else 1
        amp=min(.0075,w_local*1.08)*math.sin(math.pi*idx/(n_st-1))**.45
        rv = []
        for i in range(seg):
            ang = i*math.tau/seg
            diagonal=mirror*math.sin(ang+.2)*1.71+math.cos(ang*2+.28)*.83
            phase=length*(81 if is_leg else 103)+diagonal+mirror
            crease=math.sin(phase)-.38*math.cos(phase*2)
            ridge=.52*math.sin(ang*5+length*11)+.34*math.cos(ang*3-length*17)
            pinch=math.exp(-((c.z-(.464 if is_leg else 1.163))/.128)**2)
            fold=amp*((.71+.43*pinch)*crease+.46*ridge)
            fold-=.0035*pinch*math.cos(ang*3+length*52+mirror)
            offset=side*(math.cos(ang)*(rx+fold))+up*(math.sin(ang)*(ry+fold))
            rv.append(bm.verts.new(c+offset+tangent*amp*.48*diagonal))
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
    sol.offset = -.22 if high_cut else 1.0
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
    n_arc = 16
    n_z = 3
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


def join_static_parts_pivoted(obj_name, parts, parent_obj=None, pivot=(0.0, 0.0, 0.0), clamp_floor=False):
    """Merges static sub-parts relative to an exact hinge/root pivot so Three.js Lid/Door rotations articulate cleanly."""
    piv = Vector(pivot)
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
            wz = max(0.0, v.co.z) if clamp_floor else v.co.z
            combined_bm.verts.new(Vector((v.co.x, v.co.y, wz)) - piv)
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
    final_mesh = bpy.data.meshes.new(obj_name + "_mesh")
    combined_bm.normal_update()
    combined_bm.to_mesh(final_mesh)
    combined_bm.free()
    for m in mat_list:
        final_mesh.materials.append(m)

    final_obj = bpy.data.objects.new(obj_name, final_mesh)
    bpy.context.collection.objects.link(final_obj)
    final_obj.location = piv
    if parent_obj is not None:
        final_obj.parent = parent_obj
    return final_obj


def sculpt_uniform(co, name, dominant, heavy):
    """Fit the soft tissue and equipment to the skeleton in bind space."""
    x,y,z=co
    if dominant=='Head' or (dominant in ('Neck','Chest') and name.startswith(('RipstopSnood','StormFlap','HoodLiner'))):
        blend=1 if dominant=='Head' else smoothstep(1.425,1.57,z)
        # Bring the helmet over the clavicle. Preserve ear cups and optics as one unit.
        drop=.017 if heavy else .035
        x*=1-.047*blend
        y+=blend*(.013-.04*y)
        z-=drop*blend
        if name.startswith('RipstopSnood'):
            y-=.016*math.sin(21*z+x*32)*smoothstep(.036,.119,y)
            x*=.931
    if name.startswith(('G3Pants','Knee','FlexRib','Cinch','KneeLock','Bellows','CargoFlap','Holster','BossShin')):
        s=1 if x>0 else -1
        # Calf belly is high and posterior. Narrow the ankle above the boot.
        calf=math.exp(-((z-.334)/.072)**2)
        ankle=math.exp(-((z-.225)/.062)**2)
        thigh=math.exp(-((z-.692)/.094)**2)
        joint=math.exp(-((z-.502)/.097)**2)
        x=s*.122+(x-.122*s)*(1-.134*ankle-.058*joint-.043*thigh)
        y+=.009*thigh-.009*calf-.133*y*ankle
        if name.startswith('G3Pants'):
            # Wrap the thigh over the quadriceps and break the back crease.
            y+=.009*math.sin(x*42+s*.32)*thigh+.008*math.cos(71*z+s*2)*joint
            x+=s*.005*calf
    if name.startswith('DeltoidCap'):
        z+=.012-.28*max(0,abs(x)-.234)
        y-=.006
    if name.startswith(('FullSleeve','RolledSleeve')):
        # Flatten inner arm, build the outer deltoid and tension the sleeve hem.
        bulge=math.exp(-((z-1.324)/.078)**2)*smoothstep(.227,.29,abs(x))
        x+=math.copysign(.009*bulge,x)
        y+=.008*bulge
    return Vector((x,y,z))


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
            influences=eval_weight_rule(rule,co)
            combined_bm.verts.new(sculpt_uniform(co,obj.name,influences[0][0],'Boss' in mesh_name))
            vert_weights.append(influences)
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
def section_skin(name, sections, mat, segments=16, power=0.8, pleat=0.0):
    """Cross sections in metres: height, centre X/Y, radii X/Y. Continuous UV across folds."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    prev = None
    for row, (z, x, y, w, d) in enumerate(sections):
        ring = []
        for i in range(segments):
            theta = i * math.tau / segments
            a, b = math.cos(theta), math.sin(theta)
            fold = pleat * math.sin(3*theta + row*.6) * math.cos(2*theta - row*.45)
            ring.append(bm.verts.new((
                x + math.copysign(abs(a)**power, a)*(w+fold),
                y + math.copysign(abs(b)**power, b)*(d+fold),
                z + fold*.52)))
        if prev is not None:
            for i in range(segments):
                j = (i+1) % segments
                face = bm.faces.new([prev[i], prev[j], ring[j], ring[i]])
                face.smooth = True
                for loop, u in zip(face.loops, [i, i+1, i+1, i]):
                    loop[uv].uv = (u / segments * 1.8, loop.vert.co.z * 3.4)
        else:
            bm.faces.new(list(reversed(ring)))
        prev = ring
    bm.faces.new(prev)
    mesh = bpy.data.meshes.new(name + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mat)
    return obj


def soft_gear(name, size, loc, mat, rot=(0,0,0), bevel=0):
    """Fitted fabric, with inset reinforced corners and a compressed top welt."""
    w,d,h=(v*.5 for v in size)
    pad = name.startswith("Knee")
    glove = name.startswith(("Glove","CarbonKnuckle"))
    curve = [(-1,.50,.46),(-.78,.87,.84),(-.26,1,1),(.36,.98,1),(.81,.82,.77),(1,.54,.48)]
    if not pad and not glove:
        curve = [(-1,.7,.55),(-.88,.96,.87),(-.5,1,1.04),(.26,.97,1.01),(.73,.94,.91),(.87,.98,.94),(1,.79,.66)]
    rows=[]
    for z,a,b in curve:
        offset=d*(.11-.54*z*z) if pad else d*.07*math.sin(3.6*z)
        rows.append((z*h,0,offset,w*a,d*b))
    ob=section_skin(name,rows,mat,6 if glove else 12,.84 if pad else .67 if glove else .5,
                    0 if pad else min(.003,min(w,d,h)*.101))
    ob.location=loc
    ob.rotation_euler=rot
    return ob


def field_boot(wp, mats, side, x, bulk, leather):
    sole = mats['tac_black']
    bone = 'Foot_' + side
    def upper(name, rows, material):
        wp.append((section_skin(name, [(z,x,cy,w*bulk,d) for z,cy,w,d in rows],
                                material, segments=14, power=.64),bone))
    upper('LugSole',[(.004,.045,.053,.119),(.015,.055,.059,.138),
                     (.032,.055,.061,.139),(.039,.054,.058,.136)], sole)
    upper('HeelAndToe',[(.034,.054,.057,.135),(.055,.056,.058,.135),
                        (.078,.047,.056,.123),(.09,.026,.054,.101),
                        (.124,-.003,.052,.076),(.158,-.012,.055,.068),
                        (.182,-.014,.057,.069)],leather)
    upper('ReinforcedRand',[(.038,.054,.061,.137),(.057,.055,.061,.138),
                            (.067,.055,.058,.134)],sole)
    upper('ToeGuard',[(.049,.153,.058,.043),(.068,.15,.057,.045),(.081,.143,.048,.038),(.09,.133,.039,.025)],sole)
    for j in range(4):
        y,z = .061+j*.024, .137-j*.015
        for s in (-1,1):
            wp.append((p_cyl_between('BootLace',(x+s*.032,y-.01,z+.005),
                        (x-s*.032,y+.012,z-.006),.0034,.0034,sole,verts=5),bone))
    for j in range(6):
        wp.append((p_box('Tread',(.112*bulk,.021,.014),(x,-.056+j*.04,.007),sole,bevel=0),bone))


def field_kit(wp,mats,tier):
    suit = mats[['guard_bdu','elite_suit','boss_suit'][tier]]
    web = mats[['guard_vest','elite_armor','boss_plate'][tier]]
    trim = mats[['guard_patch','elite_crimson','boss_gold'][tier]]
    rubber, metal = mats['tac_black'], mats['gunmetal']
    def add(obj,bone='Head'):
        wp.append((obj,bone))
    def wire(points,rad,m,bone):
        for u,v in zip(points,points[1:]):
            add(p_cyl_between('Flex',u,v,rad,rad,m,verts=7),bone)
    # Overlap the helmet suspension with independent moving layers of the neck seal.
    width = [1.0,1.05,1.24][tier]
    seal = [(1.415,.007,.125,.114),(1.463,.001,.16,.127),
            (1.482,.002,.144,.121),(1.497,.011,.152,.124),
            (1.514,.014,.132,.117),(1.528,.016,.14,.118),
            (1.543,.012,.12,.103),(1.566,.001,.101,.102),
            (1.584,.002,.104,.102),(1.619,.001,.092,.093)]
    def hood_weight(co):
        h=smoothstep(1.47,1.61,co.z)
        return {'Chest':(1-h)*.78,'Head':h,'Neck':(1-h)*.22}
    snood=section_skin('RipstopSnood',[(z,0,y,w*width,d*width) for z,y,w,d in seal],
                     suit if tier!=0 else web,28,.97,.009)
    for vertex in snood.data.vertices:
        co=vertex.co
        co.z += math.sin(co.z*57)*co.x*.116 + co.x*.085 - max(0,co.y)*.071
    add(snood,hood_weight)
    add(section_skin('HoodLiner',[(1.536,0,0,.075,.087),(1.61,0,0,.101*width,.119*width),
         (1.695,0,0,.108*width,.118*width),(1.758,0,0,.093*width,.091*width)],
         mats['balaclava'],18,.88))
    # Field refit. The webbing follows the changing cross-section of the dome.
    # Keep the rails outside the laminate and leave the visor's eye line clear.
    girth=[1,1.028,1.14][tier]
    heavy = tier==2
    crown = (1.716 if heavy else 1.708+tier*.002)
    radius = [.138,.140,.158][tier]
    def dome_band(z, width, mat, lift):
        rows=[]
        for off,roll in [(-.5,0),(-.39,.003),(.39,.003),(.5,0)]:
            h=z+width*off
            r=math.sqrt(radius**2-((h-crown)/1.02)**2)
            rows.append((h,0,.004,r*(.98 if heavy else .95)+lift+roll,r*1.07+lift+roll))
        add(section_skin('HemBinding',rows,mat,28,1.0))
    dome_band(1.76 if not heavy else 1.791,.030,rubber,.012 if not heavy else .019)
    dome_band(1.763 if not heavy else 1.795,.009,web if not heavy else metal,.016 if not heavy else .023)
    if not heavy:
        add(soft_gear('Counterweight',(.153,.066,.085),(0,-.139,1.732),web,(-.19,0,0)))
        add(p_box('HelmetMarker',(.061,.075,.023),(0,-.042,1.849),rubber,(-.24,0,0)))
        add(p_box('Reflector',(.042,.025,.009),(0,-.046,1.86),trim,(-.24,0,0),bevel=.002))
        add(section_skin('Gimbal',[(1.719,0,.16,.042,.014),(1.735,0,.162,.048,.013),
            (1.778,0,.146,.031,.015),(1.799,0,.133,.019,.012)],metal,10,.43))
        add(p_box('OpticLock',(.046,.025,.039),(0,.164,1.753),rubber,(.30,0,0)))
        for s in (-1,1):
            wire([(s*.037,.131,1.771),(s*.061,.083,1.816),(s*.072,.011,1.829),
                  (s*.066,-.073,1.813),(s*.053,-.137,1.763)],.009,web,'Head')
            wire([(s*.112,.091,1.722),(s*.145,.038,1.742),(s*.146,-.047,1.737),
                  (s*.111,-.109,1.704)],.012,rubber,'Head')
            wire([(s*.137,.064,1.716),(s*.152,.027,1.67),(s*.152,-.014,1.639),
                  (s*.137,-.061,1.694)],.005,metal,'Head')
            for j in (-1,1):
                add(p_cyl('Fastener',.007,.007,.012,(s*.155,j*.035,1.739),metal,
                          verts=8,rot=(0,math.pi/2,0),bevel=0))
            # Cowl panels fall away diagonally over the trapezius.
            add(section_skin('StormFlap',[(1.372,s*.147,.013,.056,.103),
                (1.416,s*.149,-.008,.081,.116),(1.455,s*.138,-.018,.071,.112),
                (1.494,s*.125,-.021,.058,.103),(1.544,s*.099,-.015,.043,.083),
                (1.569,s*.094,-.012,.031,.068)],suit,14,.79,.006),hood_weight)
            wire([(s*.116,.061,1.537),(s*.149,.076,1.494),(s*.17,.088,1.445),
                  (s*.167,.096,1.405)],.007,rubber,'Chest')
        if tier==0:
            add(section_skin('HalfMask',[(1.552,0,.066,.043,.044),(1.589,0,.082,.079,.069),
              (1.622,0,.077,.086,.079),(1.645,0,.089,.061,.052),
              (1.671,0,.116,.017,.025)],rubber,14,.85))
            for s in (-1,1):
                for rad,y,m in [(.029,.15,metal),(.021,.161,rubber)]:
                    add(p_cyl('Valve',rad,rad,.018,(s*.046,y,1.603),m,
                              verts=12,rot=(math.pi/2,0,-s*.48),bevel=.002))
    # Belts tension the trousers either side of the folding knee.
    width = [1.,1.03,1.18][tier]
    for s in (-1,1):
        side='R' if s>0 else 'L'
        for z,leg,w in [(.558,'UpperLeg_',.096),(.442,'LowerLeg_',.087)]:
            tape=section_skin('Cinch',[(z+a,.121*s,.017,w*width+b,(w+.003)*width+b)
                for a,b in [(-.019,-.005),(-.016,.002),(.016,.002),(.019,-.005)]],
                suit,20,.91,.001)
            for v in tape.data.vertices:
                v.co.z+=(.018-v.co.y)*(.148 if z>.5 else -.139)
            add(tape,leg+side)
            add(p_box('KneeLock',(.016,.047,.038),(s*(.122+w*width),.025,z),rubber,
                      bevel=.004),leg+side)
        add(soft_gear('BeltPouch',(.081,.115,.143),(s*.208*girth,.075,.991),web,
                      rot=(.06,s*.12,-s*.47)),'Hips')
        add(soft_gear('SnapFlap',(.088,.119,.064),(s*.21*girth,.079,1.034),suit,
                      rot=(.06,s*.12,-s*.47)),'Hips')
        add(p_box('SnapLock',(.019,.028,.064),(s*.25*girth,.116,1.013),rubber,
                  rot=(0,0,-s*.82),bevel=.003),'Hips')
    if not heavy:
        add(soft_gear('DropPanel',(.203,.085,.108),(-.028,.145,1.011),web,rot=(.05,-.083,.04)),
            {'Spine':.65,'Hips':.35})
        wire([(-.109,.18,1.034),(-.065,.193,1.032),(.026,.193,1.024),(.059,.179,1.019)],
             .005,rubber,{'Spine':.65,'Hips':.35})
        for s in (-1,1):
            add(p_box('PullTag',(.016,.009,.04),(-.023+.013*s,.19,1.01),rubber,
                      rot=(0,-s*.38,0),bevel=.002),{'Spine':.65,'Hips':.35})
    # Contoured load bearing layer, padded shoulder returns and neck seal underlay.
    wrap = [(1.038,.166,.11),(1.047,.184,.139),(1.093,.201,.148),
            (1.173,.207,.149),(1.224,.203,.15),(1.244,.192,.14)]
    add(section_skin("RigCummerbund",[(z,0,.001,w*girth,d*girth) for z,w,d in wrap],
                     rubber,16,.76,.002),{'Spine':.23,'Chest':.77})
    add(section_skin("WaistWebbing",[(.889,0,0,.214*girth,.153*girth),
        (.896,0,0,.234*girth,.155*girth),(.939,0,0,.237*girth,.156*girth),
        (.946,0,0,.221*girth,.151*girth)],rubber,16,.86),'Hips')
    for s in [-1,1]:
        path=[(1.199,.14,.122),(1.25,.144,.129),(1.32,.14,.136),
              (1.38,.128,.13),(1.423,.114,.109),(1.461,.125,.059),(1.468,.132,.002)]
        add(section_skin("RigShoulder",[(z,s*x*girth,y*girth,.034,.017) for z,x,y in path],
                         web,8,.46,.0015),'Chest')
        # Retention buckles and layered shoulder webbing follow the full vest curve.
        for j in range(2):
            add(p_box("Retainer",(.063,.014,.013),(s*.141*girth,.151*girth,1.264+j*.037),
                      rubber,rot=(.09,0,-s*.24),bevel=.002),'Chest')
        for j in range(2):
            add(p_box("BeltLoop",(.027,.033,.083),(s*(.173+j*.038)*girth,(.116-j*.036)*girth,.922),
                      web,rot=(0,.05,s*(-.53-j*.18)),bevel=.004),'Hips')
    # Flexible handle, cinch tapes and hardware sit proud of the pack shell.
    depth=[.232,.254,.316][tier]
    height=[1.392,1.382,1.438][tier]
    wire([(-.061,-depth+.038,height-.031),(-.045,-depth+.029,height+.024),
          (.045,-depth+.029,height+.024),(.061,-depth+.038,height-.031)],.009,rubber,'Chest')
    for s in (-1,1):
        x=s*[.086,.093,.122][tier]
        d=depth-.005
        wire([(x,-d+.041,height-.013),(x,-d,height-.063),(x,-d-.002,1.204),
              (x,-d+.024,1.117)],.011,rubber,'Chest')
        add(p_box("PackLadderLock",(.042,.017,.038),(x,-d-.009,1.248),metal,bevel=.005),'Chest')
        add(p_box("PackWeb",(.024,.008,.05),(x,-d-.018,1.244),web,bevel=.002),'Chest')
        for j in range(3):
            y=.193 if tier==0 else .202
            if tier<2:
                add(p_box("MagWelt",(.069,.008,.009),(s*(.094 if tier==0 else .112),y,1.091+j*.028),
                    web,bevel=.002),'Chest')
    # The pocket is sewn over the pack. Keep its lip and crossed elastic on the outside.
    d=[.232,.254,.337][tier]
    w=[.104,.112,.139][tier]
    bottom=[1.111,1.091,1.123][tier]
    def sewn(name,rows,m,n=12,curve=.56,wrinkle=.0018):
        add(section_skin(name,rows,m,n,curve,wrinkle),'Chest')
    sewn("ExpandingPocket",[(z,0,-d-off,w*r,b) for z,off,r,b in [
        (bottom,-.006,.75,.014),(bottom+.012,.005,.96,.025),(bottom+.043,.013,1,.035),
        (1.191,.011,.98,.033),(1.211,.006,.96,.031),(1.221,.004,.91,.026),
        (1.248,-.005,.82,.017)]],suit,16,.52,.003)
    sewn("PocketLid",[(z,0,-d-off,w*r,b) for z,off,r,b in [
        (1.204,.041,.79,.006),(1.213,.037,.97,.012),(1.228,.023,1,.023),
        (1.246,.005,.98,.029),(1.255,-.003,.82,.02)]],web)
    sewn("Velcro",[(z,0,-d-.001,.078,.006) for z in ([1.312,1.368] if tier==2 else [1.282,1.338])],rubber,12,.32,0)
    for sign in [-1,1]:
        x=sign*w*.72
        sewn("CompressionTape",[(z,x,-d-off,.013,.004) for z,off in [
            (bottom+.008,.006),(bottom+.029,.041),(1.184,.048),(1.219,.05),
            (1.247,.029),(1.262,.006)]],rubber,8,.44,0)
        add(p_box("ClipTongue",(.033,.012,.024),(x,-d-.052,1.188),metal,bevel=.003),'Chest')
        add(p_box("ClipKeeper",(.02,.008,.024),(x,-d-.057,1.182),web,bevel=0),'Chest')
        if tier!=2:
            wire([(x,-d-.052,bottom+.038),(-x,-d-.053,1.19)],.0032,rubber,'Chest')
    # A canteen nestles against the left gusset. The right holds a rolled rain fly.
    for sign in [-1,1]:
        x=sign*(w+.038)
        y=-depth+.032
        z=1.135 if tier!=2 else 1.162
        if sign<0:
            sewn('Flask',[(z+a,x,y,b,c) for a,b,c in [
                (.034,.026,.029),(.132,.037,.043),(.155,.028,.034),(.165,.017,.019),
                (.176,.016,.016)]],metal,10,.73,0)
            add(p_cyl('FlaskCap',.02,.02,.021,(x,y,z+.183),rubber,verts=12,bevel=0),'Chest')
        else:
            sewn('FoldedFly',[(z+a,x,y,b,b*1.12) for a,b in [
                (-.017,.022),(.005,.036),(.077,.032),(.158,.038),(.171,.035),(.176,.024)]],suit,12,.86,.004)
        sewn('Gusset',[(z+a,x,y,b,b*1.18) for a,b in [
            (0,.022),(.012,.039),(.048,.042),(.079,.041),(.108,.039),(.115,.041)]],web)
        for a in [.037,.097]:
            sewn('GussetWeb',[(z+a+b,x,y,.044,.053) for b in [0,.014]],rubber,10,.54,0)
    # Counterweight tapes and stitched pull tab.
    if tier!=2:
        for x in [-.05,.05]:
            add(p_box('NVRetention',(.013,.008,.074),(x,-.172,1.731),rubber,rot=(-.19,0,0),bevel=.002))
    add(p_box('IFFStrip',(.052,.007,.013),(0,-d-.049,1.219),trim,rot=(-.12,0,0),bevel=.001),'Chest')
    # Distinct load-bearing hardware and harness transitions over the clavicle.
    for s in (-1,1):
        for j in range(3):
            add(p_box('WebCell',(.031,.046,.065), (s*(.096+j*.034),.146, .942),
                      web if j!=1 else rubber,bevel=.004),'Hips')
        add(p_box('SlingAnchor',(.061,.039,.116),(s*.134,.116,1.388),web,
                  rot=(.35,s*.15,0),bevel=.006),'Chest')
        add(p_box('Fastex',(.065,.044,.033),(s*.134,.13,1.382),rubber,bevel=.004),'Chest')
        add(p_box('Tab',(.033,.012,.016),(s*.134,.153,1.382),trim,bevel=0),'Chest')
        # Laminate the diagonal webbing over the load-bearing straps.
        wire([(s*.154*girth,.144,1.365),(s*.168*girth,.13,1.316),
              (s*.166*girth,.143,1.241),(s*.149*girth,.159,1.196)],.008,rubber,'Chest')
        # Segmented knee cups, floating over the articulated fabric, not the shin.
        for j in range(3):
            add(p_box('FlexRib',(.076-abs(j-1)*.014,.014,.011),
                      (s*.122,.025+.116*width,.5+(j-1)*.026),metal,bevel=.002),
                {'UpperLeg_'+('R' if s>0 else 'L'):.36,'LowerLeg_'+('R' if s>0 else 'L'):.64})
        if tier<2:
            # Forehead rail, mount hardware and raised helmet rim.
            wire([(s*.025,.149,1.731),(s*.077,.13,1.726),
                  (s*.117,.079,1.711),(s*.137,.024,1.706)],.0075,rubber,'Head')
            for j in range(3):
                add(p_cyl('RailRivet',.006,.006,.016,(s*.134,.057-j*.044,1.728),
                         metal,verts=8,rot=(0,math.pi/2,0),bevel=0))
            add(p_box('TempleBand',(.013,.074,.028),(s*.131,.004,1.763),web,bevel=.003))
            add(p_box('IDBar',(.017,.039,.008),(s*.132,.003,1.762),trim,bevel=0))
        else:
            add(p_cyl('ShieldHub',.043,.043,.042,(s*.149,.017,1.69),rubber,
                      verts=12,rot=(0,math.pi/2,0),bevel=.003))
            add(p_cyl('Hinge',.029,.029,.018,(s*.17,.017,1.69),metal,
                      verts=10,rot=(0,math.pi/2,0),bevel=.002))
            for j in range(3):
                add(p_box('FaceLouvre',(.046,.015,.009),(s*.065,.166,1.604+j*.017),rubber,
                          rot=(0,0,-s*.38),bevel=0))
    if tier==2:
        add(p_curved_arc_visor('BrowGuard',.169,.03,134,(0,.014,1.749),rubber,.018))
        add(p_curved_arc_visor('BlastChin',.158,.031,137,(0,.012,1.575),metal,.022))
        for s in (-1,1):
            wire([(s*.12,.105,1.603),(s*.146,.12,1.555),(s*.19,.104,1.502),
                  (s*.21,.024,1.44),(s*.199,-.094,1.407)],.017,rubber,hood_weight)
    else:
        wire([(-.144,.021,1.646),(-.144,.071,1.594),(-.106,.124,1.584),
              (-.056,.15,1.598)],.0045,metal,'Head')
        add(p_box('LipMic',(.043,.021,.019),(-.047,.151,1.6),rubber,
                  rot=(0,-.1,.27),bevel=.004))
        if tier==0:
            for s in (-1,1):
                wire([(s*.014,.129,1.656),(s*.036,.118,1.612),
                      (s*.076,.091,1.576)],.004,web,'Head')
            for j in range(3):
                add(p_box('FilterGrille',(.068-j*.008,.014,.006),
                    (0,.143-j*.004,1.625-j*.014),metal,bevel=0))
        else:
            for j in range(4):
                add(p_box('MountClasp',(.013,.019,.044),((j-1.5)*.04,.16,1.719),
                          metal,bevel=0))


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
            (hip.lerp(kn, 0.67), 0.101 * bulk, 0.104 * bulk, 0.005),
            (hip.lerp(kn, 0.77), 0.094 * bulk, 0.095 * bulk, 0.008),
            (hip.lerp(kn, 0.82), 0.099 * bulk, 0.099 * bulk, 0.006),
            (kn + Vector((0, -0.002, 0.042)), 0.090 * bulk, 0.092 * bulk, 0.007),
            (kn + Vector((0, 0.003, 0.014)), 0.086 * bulk, 0.089 * bulk, 0.008),
            (kn - Vector((0, -0.002, 0.014)), 0.085 * bulk, 0.088 * bulk, 0.008),
            (kn - Vector((0, 0.003, 0.042)), 0.084 * bulk, 0.087 * bulk, 0.007),
            (kn.lerp(an, 0.34), 0.086 * bulk, 0.090 * bulk, 0.005),          # upper calf muscle belly
            (kn.lerp(an, 0.53), 0.079 * bulk, 0.084 * bulk, 0.004),
            (kn.lerp(an, 0.62), 0.071 * bulk, 0.073 * bulk, 0.009),
            (kn.lerp(an, 0.68), 0.076 * bulk, 0.080 * bulk, 0.006),
            (kn.lerp(an, 0.73), 0.068 * bulk, 0.072 * bulk, 0.008),
            (kn.lerp(an, 0.78), 0.078 * bulk, 0.082 * bulk, 0.007),
            (an + Vector((0, 0, 0.062)), 0.076 * bulk, 0.080 * bulk, 0.008), # trouser blousing over boot cuff
            (an + Vector((0, 0, 0.020)), 0.062 * bulk, 0.065 * bulk, 0.003),
        ]
        wp.append((p_creased_limb(f"G3Pants_{side}", leg_stations, pants_mat, seg=18), leg_w))

        # Side wings tuck behind the impact cup. Split weights follow a bent leg.
        for sign in [-1,1]:
            wing=section_skin('KneeWing',[
                (kn.z+dz,kn.x+sign*dx*bulk,kn.y+dy*bulk,.014*bulk,.023*bulk)
                for dz,dx,dy in [(-.066,.048,.058),(-.044,.067,.059),(-.018,.071,.066),
                                 (.015,.073,.065),(.042,.068,.062),(.062,.053,.053)]],
                 mats['tac_black'],8,.83)
            wp.append((wing,{f"LowerLeg_{side}":.65,f"UpperLeg_{side}":.35}))
            wp.append((p_cyl("KneeStud",.007,.007,.009,
                (kn.x+sign*.067*bulk,kn.y+.089*bulk,kn.z+.008),mats['gunmetal'],
                rot=(math.pi/2,0,0),verts=8,bevel=0),{f"LowerLeg_{side}":.65,f"UpperLeg_{side}":.35}))

        # Thigh Bellows Cargo Pocket + Flap
        thigh_mid = hip.lerp(kn, 0.46)
        wp.append((soft_gear(
            f"BellowsCargo_{side}", (0.038, 0.132, 0.172),
            (thigh_mid.x + sx * 0.096 * bulk, thigh_mid.y + 0.008, thigh_mid.z),
            pants_mat, bevel=0.009
        ), f"UpperLeg_{side}"))
        wp.append((soft_gear(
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
        wp.append((soft_gear(
            f"KneeSurround_{side}", (0.159 * bulk, 0.068, 0.179),
            (kn.x, kn.y + 0.068 * bulk, kn.z),
            armor_mat, bevel=0.016
        ), {f"LowerLeg_{side}": 0.65, f"UpperLeg_{side}": 0.35}))
        wp.append((soft_gear(
            f"KneeCapShell_{side}", (0.121 * bulk, 0.043, 0.134),
            (kn.x, kn.y + 0.098 * bulk, kn.z),
            patch_mat if heavy_armor else mats['tac_black'], bevel=0.014
        ), {f"LowerLeg_{side}": 0.65, f"UpperLeg_{side}": 0.35}))
        if heavy_armor:
            shin = kn.lerp(an, 0.48)
            wp.append((p_sapi_plate(
                f"BossShinGreave_{side}", 0.132 * bulk, 0.024, 0.23,
                (shin.x, shin.y + 0.078 * bulk, shin.z),
                armor_mat, cut_x=0.16, cut_z=0.14, bow_y=0.024
            ), f"LowerLeg_{side}"))

        field_boot(wp, mats, side, an.x, bulk, boot_mat)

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
            shirt_mat, scale=(0.98, 0.96, 1.08), u_seg=12, v_seg=8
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
                (el.lerp(wr, 0.39), 0.058, 0.059, 0.003),
                (el.lerp(wr, 0.45), 0.054, 0.055, 0.003),
                (el.lerp(wr, 0.50), 0.056, 0.056, 0.003),
                (el.lerp(wr, 0.66), 0.049, 0.051, 0.001),
                (el.lerp(wr, 0.86), 0.044, 0.046, 0.001),
                (wr + l_dir * 0.014, 0.040, 0.042, 0.001),
            ]
            wp.append((p_creased_limb(f"ForearmWrap_{side}", forearm_stations, mats['guard_pants'], seg=16), arm_w))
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

        # Recessed patch field with a stitched double chevron. Form the axes
        # from the sleeve, not the world, so the badge bends with the arm.
        tangent = out_dir.cross(u_dir).normalized()
        panel = up_mid + out_dir*(.087*bulk)
        for offset in [-.016,.006]:
            for sign in [-1,1]:
                p0=panel+tangent*sign*.024+u_dir*(offset+.012)
                p1=panel+u_dir*(offset-.005)
                wp.append((p_cyl_between("Chevron",p0,p1,.004,.004,mats['tac_black'],verts=5),arm_w))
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
        wp.append((soft_gear(
            f"GlovePalm_{side}", (0.046 * bulk, 0.076, 0.080),
            h_mid, mats['tac_black'], rot=q_h.to_euler('XYZ'), bevel=0.015
        ), f"Hand_{side}"))
        wp.append((soft_gear(
            f"CarbonKnuckle_{side}", (0.052 * bulk, 0.034, 0.074),
            h_mid + h_right * (sx * 0.014) + h_dir * 0.010, armor_mat, rot=q_h.to_euler('XYZ'), bevel=0.008
        ), f"Hand_{side}"))
        # Individual knuckle guards and a short reinforced gauntlet seam.
        for i in range(4):
            pos=h_mid+h_right*(sx*.037)+h_dir*.012+h_up*((1.5-i)*.016)
            wp.append((p_cyl_between("KnuckleShield",pos-h_dir*.009,pos+h_dir*.007,
                    .008,.006,mats['tac_black'],verts=6),f"Hand_{side}"))
        # 4 Distinct Articulated Curled Grip Fingers
        for fi in range(4):
            fz_off = (1.5 - fi) * 0.018
            trig_ext = 0.014 if (side == "R" and fi == 0) else 0.0
            f_pos = hd + h_up * fz_off - h_right * (sx * 0.008) + h_dir * (0.008 + trig_ext)
            wp.append((soft_gear(
                f"GloveFinger_{side}_{fi}", (0.036 * bulk, 0.044 + trig_ext, 0.016),
                f_pos, mats['tac_black'], rot=q_h.to_euler('XYZ'), bevel=0.006
            ), f"Hand_{side}"))
        # Opposable Tactical Thumb wrapping top of pistol grip / M-LOK rail
        th_pos = h_mid + h_up * 0.042 - h_right * (sx * 0.012) + h_dir * 0.018
        wp.append((soft_gear(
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
        boot_mat=mats['guard_helm'],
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
    wp.append((soft_gear("G_AdminPouch", (0.168, 0.034, 0.095), (0.0, 0.164, 1.325), v_mat, rot=(math.radians(-5), 0, 0), bevel=0.008), "Chest"))
    wp.append((p_box("G_ShadowPatch", (0.118, 0.012, 0.044), (0.0, 0.180, 1.335), mats['guard_patch'], rot=(math.radians(-5), 0, 0), bevel=0.003), "Chest"))
    wp.append((p_cyl("G_AdminPen", 0.006, 0.006, 0.095, (0.102, 0.165, 1.325), mats['beacon_amber'], verts=10, bevel=0), "Chest"))

    # 3 Triple-Shingle 5.56 PMAG Pouches w/ Protruding Ribbed PMAGs & Magpul Pull Tabs!
    for mx in [-0.094, 0.0, 0.094]:
        wp.append((soft_gear(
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
    wp.append((soft_gear("G_FlatPack", (0.245, 0.095, 0.295), (0, -0.184, 1.245), v_mat, bevel=0.022), "Chest"))
    wp.append((soft_gear("G_PackLowerAdmin", (0.220, 0.048, 0.115), (0, -0.232, 1.168), v_mat, bevel=0.014), "Chest"))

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
    field_kit(wp, mats, 0)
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
            f"E_CrossSling_{si}", (0.038, 0.014, 0.066),
            (sx_p, sy_p, sz_p), tb, rot=(math.radians(-6), math.radians(-40), 0), bevel=0.003
        ), "Chest"))
    wp.append((p_box("E_SlingQDBuckle", (0.046, 0.018, 0.032), (-0.045, 0.182, 1.330), gm, rot=(0, math.radians(-40), 0), bevel=0.003), "Chest"))

    # 4 Recon Polymer Fast-Mag Shingles + Glowing Cyan-Emerald Chem-Light + Breacher Recon Pack
    for mx in [-0.112, -0.038, 0.038, 0.112]:
        wp.append((soft_gear(
            f"E_FastMagShell_{mx}", (0.062, 0.046, 0.115),
            (mx, 0.176, 1.125), tb, bevel=0.006
        ), {"Chest": 0.82, "Spine": 0.18}))
        wp.append((p_box(
            f"E_FastMagBody_{mx}", (0.054, 0.034, 0.052),
            (mx, 0.177, 1.196), ar, rot=(0, math.radians(-4), 0), bevel=0.004
        ), "Chest"))
    wp.append((p_cyl("E_IRChemStick", 0.0075, 0.0075, 0.115, (-0.145, 0.168, 1.285), mats['elite_nvg_glow'], verts=10, rot=(0, math.radians(16), 0), bevel=0), "Chest"))
    wp.append((soft_gear("E_ReconPack", (0.265, 0.115, 0.315), (0, -0.195, 1.225), ar, bevel=0.020), "Chest"))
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
    field_kit(wp, mats, 1)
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
    wp.append((soft_gear("B_HeavyAssaultPack", (0.34, 0.165, 0.385), (0, -0.232, 1.248), kev, bevel=0.024), "Chest"))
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
        "B_VisorSlitHousing", 0.177, 0.044, 88.0, (0, 0.014, 1.686),
        tb, thickness=0.014
    ), "Head"))
    wp.append((p_curved_arc_visor(
        "B_VisorGoldBrow", 0.181, 0.010, 90.0, (0, 0.014, 1.708),
        gd, thickness=0.012
    ), "Head"))
    wp.append((p_curved_arc_visor(
        "B_VisorGlowCore", 0.187, 0.020, 82.0, (0, 0.014, 1.686),
        mats['boss_visor_glow'], thickness=0.010
    ), "Head"))

    add_juggernaut_lmg(wp, mats)
    field_kit(wp, mats, 2)
    return join_skinned_parts("Mesh_Boss", wp, arm_obj)


# =============================================================================
# 6. SCULPTED PBR INTERACTIVE WORLD PROPS & 9 ARTICULATED LOOT CONTAINERS
#    (`z_blender = 0` -> `y_three = 0`, Front = `-Y_blender` -> `+Z_three`)
#    - Top-opening crates expose child `Lid` (hinged at rear `+Y_blender` so
#      `Lid.rotation.x = -1.12` in Three.js tilts open 64 deg upward!)
#    - Front/side cabinets expose child `Door` (hinged on vertical edge so
#      `Door.rotation.y = -1.25` in Three.js swings open 72 deg outward!)
# =============================================================================
def make_prop_root(name):
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    return root


def build_prop_med_cache(mats):
    """1. Prop_MedCache (战地医疗堆): White & olive trauma Pelican case w/ crimson cross on blue/slate tarp, IFAK pouch, surgical tray & green bio-LED."""
    root = make_prop_root("Prop_MedCache")
    tarp = mats['med_tarp']
    mw = mats['med_white']
    ol = mats['pelican_olive']
    mr = mats['med_red']
    tb = mats['tac_black']
    st = mats['steel_bright']
    bio = mats['bio_green']
    dec = mats['decal_mat']

    body = []
    # Folded blue/slate waterproof field tarp base (flush at z=0)
    body.append(p_box("MC_TarpBase", (0.98, 0.76, 0.024), (0.0, 0.0, 0.012), tarp, bevel=0.008, seg=2))
    body.append(p_box("MC_TarpFoldL", (0.34, 0.66, 0.020), (-0.30, 0.03, 0.026), tarp, rot=(0, math.radians(2), math.radians(4)), bevel=0.007))
    body.append(p_box("MC_TarpCorner", (0.28, 0.24, 0.018), (0.33, 0.22, 0.025), tarp, rot=(0, 0, math.radians(-11)), bevel=0.006))

    # Olive-drab & white waterproof Pelican trauma case lower tub (centered at x=-0.05, y=0.03)
    cx, cy = -0.05, 0.03
    # Hollow 4-wall tub + recessed interior tray so opening Lid reveals medical supplies!
    body.append(p_box("MC_TubFloor", (0.64, 0.44, 0.14), (cx, cy, 0.095), ol, bevel=0.016, seg=2))
    body.append(p_box("MC_WallF", (0.64, 0.045, 0.14), (cx, cy - 0.198, 0.22), ol, bevel=0.008))
    body.append(p_box("MC_WallB", (0.64, 0.045, 0.14), (cx, cy + 0.198, 0.22), ol, bevel=0.008))
    body.append(p_box("MC_WallL", (0.045, 0.40, 0.14), (cx - 0.298, cy, 0.22), ol, bevel=0.008))
    body.append(p_box("MC_WallR", (0.045, 0.40, 0.14), (cx + 0.298, cy, 0.22), ol, bevel=0.008))
    body.append(p_box("MC_Gasket", (0.66, 0.46, 0.022), (cx, cy, 0.284), tb, bevel=0.004))

    # Interior foam liner, sterile gauze packs, steel kidney dish & glowing green bio-vials
    body.append(p_box("MC_InFoam", (0.56, 0.35, 0.025), (cx, cy, 0.175), tb, bevel=0.004))
    body.append(p_box("MC_InGauzeA", (0.16, 0.14, 0.055), (cx - 0.16, cy + 0.04, 0.21), mw, bevel=0.008))
    body.append(p_box("MC_InGauzeB", (0.14, 0.12, 0.050), (cx - 0.16, cy - 0.09, 0.205), mr, bevel=0.008))
    body.append(p_box("MC_InTray", (0.20, 0.24, 0.028), (cx + 0.13, cy + 0.02, 0.20), st, bevel=0.006))
    for vx in [-0.04, 0.01, 0.06]:
        body.append(p_cyl(f"MC_BioVial_{vx}", 0.018, 0.018, 0.085, (cx + vx, cy - 0.06, 0.225), bio, verts=12))

    # Front carry handle, bumper ribs & glowing green bio-LED status bar (facing -Y_blender = +Z_three)
    body.append(p_box("MC_FrontHandle", (0.22, 0.055, 0.036), (cx, cy - 0.248, 0.18), tb, bevel=0.007))
    for rx in [-0.22, 0.22]:
        body.append(p_box(f"MC_Rib_{rx}", (0.048, 0.475, 0.24), (cx + rx, cy, 0.155), tb, bevel=0.006))
    body.append(p_box("MC_BioBezel", (0.19, 0.024, 0.046), (cx, cy - 0.230, 0.235), tb, bevel=0.003))
    body.append(p_box("MC_BioLED", (0.15, 0.016, 0.026), (cx, cy - 0.236, 0.235), bio, bevel=0.002))

    # Flanking crimson trauma first-aid pouch (right) & stainless surgical tray (front-left)
    body.append(p_box("MC_IFAKPouch", (0.20, 0.24, 0.22), (0.37, -0.04, 0.13), mr, rot=(0, 0, math.radians(-12)), bevel=0.024, seg=2))
    body.append(p_box("MC_IFAKStrap", (0.21, 0.045, 0.23), (0.37, -0.04, 0.13), tb, rot=(0, 0, math.radians(-12)), bevel=0.004))
    body.append(p_box("MC_IFAKCrossH", (0.085, 0.024, 0.026), (0.35, -0.155, 0.14), mw, rot=(0, 0, math.radians(-12)), bevel=0.002))
    body.append(p_box("MC_IFAKCrossV", (0.026, 0.024, 0.085), (0.35, -0.155, 0.14), mw, rot=(0, 0, math.radians(-12)), bevel=0.002))

    body.append(p_box("MC_SurgTray", (0.26, 0.18, 0.028), (-0.31, -0.25, 0.038), st, rot=(0, 0, math.radians(9)), bevel=0.006))
    body.append(p_cyl("MC_ScalpelA", 0.007, 0.005, 0.15, (-0.33, -0.25, 0.056), st, verts=8, rot=(0, math.pi / 2, math.radians(14)), bevel=0))
    body.append(p_cyl("MC_ExtAmpoule", 0.016, 0.016, 0.075, (-0.25, -0.24, 0.062), bio, verts=10, rot=(math.pi / 2, 0, math.radians(24))))

    join_static_parts_pivoted("Prop_MedCache_Body", body, parent_obj=root, pivot=(0.0, 0.0, 0.0), clamp_floor=True)

    # Hinged ceramic-white top Lid w/ crimson medical cross decal & sculpted cross relief
    lid_piv = (cx, cy + 0.225, 0.290)
    lid = []
    lid.append(p_box("MC_LidShell", (0.65, 0.45, 0.088), (cx, cy, 0.336), mw, bevel=0.018, seg=2))
    for rx in [-0.22, 0.22]:
        lid.append(p_box(f"MC_LidRib_{rx}", (0.046, 0.465, 0.094), (cx + rx, cy, 0.338), ol, bevel=0.006))
    for lx in [-0.15, 0.15]:
        lid.append(p_box(f"MC_Latch_{lx}", (0.062, 0.028, 0.096), (cx + lx, cy - 0.232, 0.302), st, bevel=0.004))
    emblem = p_box("MC_MedDecal", (0.28, 0.28, 0.010), (cx, cy, 0.382), dec, bevel=0.002)
    uv_rect(emblem, 0.02, 0.48, 0.52, 0.98, plane='XY')
    lid.append(emblem)
    lid.append(p_box("MC_CrossRelH", (0.19, 0.062, 0.014), (cx, cy, 0.386), mr, bevel=0.003))
    lid.append(p_box("MC_CrossRelV", (0.062, 0.19, 0.014), (cx, cy, 0.386), mr, bevel=0.003))

    join_static_parts_pivoted("Lid__MedCache", lid, parent_obj=root, pivot=lid_piv)
    return root


def build_prop_safe_box(mats):
    """2. Prop_SafeBox (电子保险箱): Heavy gunmetal armored floor safe (~0.84x0.96x0.76m) w/ brass trim, keypad, LEDs & chrome 3-spoke wheel on hinged Door."""
    root = make_prop_root("Prop_SafeBox")
    gm = mats['gunmetal']
    bp = mats['boss_plate']
    tb = mats['tac_black']
    br = mats['brass']
    gd = mats['boss_gold']
    st = mats['steel_bright']
    bio = mats['bio_green']
    amb = mats['beacon_amber']
    cr = mats['boss_crimson']

    body = []
    # Heavy bolted steel plinth base (0.84 x 0.76 footprint, flush at z=0)
    body.append(p_box("SB_BasePlinth", (0.86, 0.78, 0.075), (0.0, 0.0, 0.0375), tb, bevel=0.010))
    for bx in [-0.38, 0.38]:
        for by in [-0.34, 0.34]:
            body.append(p_cyl(f"SB_AnchorBolt_{bx}_{by}", 0.022, 0.022, 0.030, (bx, by, 0.082), br, verts=8))

    # Hollow armored vault walls (recessed interior opens toward -Y_blender = +Z_three!)
    body.append(p_box("SB_FloorSlab", (0.84, 0.74, 0.085), (0.0, 0.01, 0.115), bp, bevel=0.012, plate_uv=True))
    body.append(p_box("SB_RoofSlab", (0.84, 0.74, 0.085), (0.0, 0.01, 0.915), bp, bevel=0.014, seg=2, plate_uv=True))
    body.append(p_box("SB_BackWall", (0.84, 0.095, 0.74), (0.0, 0.332, 0.515), bp, bevel=0.012, plate_uv=True))
    body.append(p_box("SB_LeftWall", (0.085, 0.68, 0.74), (-0.378, 0.02, 0.515), bp, bevel=0.012, plate_uv=True))
    body.append(p_box("SB_RightWall", (0.085, 0.68, 0.74), (0.378, 0.02, 0.515), bp, bevel=0.012, plate_uv=True))

    # Brass/gold perimeter bevel trim rails (framing dark-gunmetal roof & front vault mouth)
    for sy in [-0.355, 0.355]:
        body.append(p_box(f"SB_CrownTrimY_{sy}", (0.855, 0.032, 0.026), (0.0, 0.01 + sy, 0.950), br, bevel=0.004))
    for sx in [-0.412, 0.412]:
        body.append(p_box(f"SB_CrownTrimX_{sx}", (0.032, 0.74, 0.026), (sx, 0.01, 0.950), br, bevel=0.004))
    body.append(p_box("SB_FrameTop", (0.76, 0.030, 0.028), (0.0, -0.326, 0.875), br, bevel=0.004))
    body.append(p_box("SB_FrameBot", (0.76, 0.030, 0.028), (0.0, -0.326, 0.155), br, bevel=0.004))

    # Recessed dark vault interior: steel shelf + gleaming gold bullion bars + classified dossier
    body.append(p_box("SB_InnerLining", (0.66, 0.54, 0.018), (0.0, 0.02, 0.162), tb, bevel=0.002))
    body.append(p_box("SB_MidShelf", (0.66, 0.50, 0.026), (0.0, 0.03, 0.515), gm, bevel=0.004))
    for gx in [-0.15, -0.02, 0.11]:
        body.append(p_box(f"SB_GoldBar_{gx}", (0.088, 0.19, 0.044), (gx, -0.04, 0.55), gd, rot=(0, 0, math.radians(6)), bevel=0.008))
    body.append(p_box("SB_Dossier", (0.24, 0.30, 0.036), (-0.14, 0.0, 0.19), cr, rot=(0, 0, math.radians(-8)), bevel=0.004))
    body.append(p_box("SB_CashBox", (0.22, 0.24, 0.11), (0.16, 0.02, 0.225), gm, bevel=0.008))

    # External left hinge mounts
    for hz in [0.28, 0.74]:
        body.append(p_cyl(f"SB_HingeMount_{hz}", 0.028, 0.028, 0.09, (-0.372, -0.352, hz), st, verts=12, bevel=0.003))

    join_static_parts_pivoted("Prop_SafeBox_Body", body, parent_obj=root, pivot=(0.0, 0.0, 0.0), clamp_floor=True)

    # Hinged armored front Door (pivoted at front-left vertical hinge so Door.rotation.y = -1.25 swings 72 deg OUTWARD!)
    door_piv = (-0.368, -0.352, 0.515)
    door = []
    door.append(p_box("SB_DoorSlab", (0.69, 0.068, 0.70), (0.0, -0.342, 0.515), gm, bevel=0.014, seg=2, plate_uv=True))
    for dz_t in [-0.305, 0.305]:
        door.append(p_box(f"SB_DoorTrimH_{dz_t}", (0.62, 0.014, 0.020), (0.0, -0.376, 0.515 + dz_t), br, bevel=0.003))
    for dx_t in [-0.30, 0.30]:
        door.append(p_box(f"SB_DoorTrimV_{dx_t}", (0.020, 0.014, 0.62), (dx_t, -0.376, 0.515), br, bevel=0.003))
    for hz in [0.28, 0.74]:
        door.append(p_cyl(f"SB_DoorBarrel_{hz}", 0.024, 0.024, 0.06, (-0.368, -0.352, hz), br, verts=12))
    # 3 thick chrome locking bolts on inner right edge
    for bz in [0.30, 0.515, 0.73]:
        door.append(p_cyl(f"SB_LockBolt_{bz}", 0.020, 0.020, 0.075, (0.335, -0.328, bz), st, verts=12, rot=(0, math.pi / 2, 0)))

    # Chrome 3-spoke combination wheel (left-center of door)
    wx, wy, wz = -0.13, -0.396, 0.515
    door.append(p_cyl("SB_WheelEscutcheon", 0.078, 0.088, 0.026, (wx, wy + 0.012, wz), br, verts=18, rot=(math.pi / 2, 0, 0), bevel=0.003))
    door.append(p_cyl("SB_WheelHub", 0.036, 0.032, 0.052, (wx, wy - 0.014, wz), st, verts=16, rot=(math.pi / 2, 0, 0), bevel=0.003))
    for si in range(3):
        ang = math.radians(si * 120.0 + 18.0)
        p1 = Vector((wx + math.cos(ang) * 0.135, wy - 0.028, wz + math.sin(ang) * 0.135))
        door.append(p_cyl_between(f"SB_Spoke_{si}", Vector((wx, wy - 0.022, wz)), p1, 0.012, 0.010, st, verts=10))
        door.append(p_sphere(f"SB_SpokeKnob_{si}", 0.018, p1, br, u_seg=10, v_seg=8))

    # Digital keypad + glowing emerald & amber status LEDs (right-center of door)
    kx, wz_k = 0.16, 0.555
    door.append(p_box("SB_KeypadHousing", (0.19, 0.032, 0.25), (kx, -0.388, wz_k), tb, bevel=0.006))
    door.append(p_box("SB_KeypadScreen", (0.14, 0.012, 0.048), (kx, -0.402, wz_k + 0.072), bio, bevel=0.002))
    door.append(p_box("SB_AmberLED", (0.036, 0.012, 0.018), (kx + 0.05, -0.402, wz_k + 0.018), amb, bevel=0.002))
    door.append(p_box("SB_GreenLED", (0.036, 0.012, 0.018), (kx - 0.05, -0.402, wz_k + 0.018), bio, bevel=0.002))
    for r_i in range(3):
        for c_i in range(3):
            door.append(p_box(
                f"SB_Key_{r_i}_{c_i}", (0.032, 0.012, 0.026),
                (kx + (c_i - 1) * 0.044, -0.402, wz_k - 0.030 - r_i * 0.036), st, bevel=0.002
            ))

    join_static_parts_pivoted("Door__SafeBox", door, parent_obj=root, pivot=door_piv)
    return root


def build_prop_courier_box(mats):
    """3. Prop_CourierBox (特快快递盒): Kraft-cardboard express parcels (0.68x0.48x0.54m + side parcel + bubble mailer) w/ tape, barcode waybill & FRAGILE tab."""
    root = make_prop_root("Prop_CourierBox")
    cb = mats['cardboard']
    tp = mats['pack_tape']
    fr = mats['fragile_red']
    mw = mats['med_white']
    tb = mats['tac_black']
    dec = mats['decal_mat']

    def kraft_box(name, size, loc, rot=(0, 0, 0), bevel=0.008):
        o = p_box(name, size, loc, cb, rot=rot, bevel=bevel, seg=2)
        return uv_rect(o, 0.54, 0.96, 0.04, 0.46, plane='BOX')

    body = []
    # Main hollow kraft parcel (0.68m X x 0.54m Y_depth x 0.46m Z_height, centered at x=-0.11, y=0.02)
    mx, my = -0.11, 0.02
    body.append(kraft_box("CB_MainFloor", (0.68, 0.54, 0.14), (mx, my, 0.07), bevel=0.010))
    body.append(kraft_box("CB_WallF", (0.68, 0.032, 0.33), (mx, my - 0.254, 0.295), bevel=0.006))
    body.append(kraft_box("CB_WallB", (0.68, 0.032, 0.33), (mx, my + 0.254, 0.295), bevel=0.006))
    body.append(kraft_box("CB_WallL", (0.032, 0.48, 0.33), (mx - 0.324, my, 0.295), bevel=0.006))
    body.append(kraft_box("CB_WallR", (0.032, 0.48, 0.33), (mx + 0.324, my, 0.295), bevel=0.006))

    # Interior protective white EPE foam cushions & inner tech box visible when flaps lift!
    body.append(p_box("CB_FoamL", (0.11, 0.42, 0.18), (mx - 0.23, my, 0.24), mw, bevel=0.008))
    body.append(p_box("CB_FoamR", (0.11, 0.42, 0.18), (mx + 0.23, my, 0.24), mw, bevel=0.008))
    body.append(p_box("CB_InnerTechBox", (0.32, 0.34, 0.16), (mx, my, 0.23), tb, bevel=0.010))

    # Glossy tan BOPP packing tape bands + red FRAGILE corner tab + front barcode waybill decal
    body.append(p_box("CB_SideTapeV", (0.70, 0.058, 0.28), (mx, my, 0.18), tp, bevel=0.003))
    body.append(p_box("CB_FrontTape", (0.058, 0.012, 0.34), (mx, my - 0.268, 0.26), tp, bevel=0.002))
    body.append(p_box("CB_FragileTabF", (0.13, 0.046, 0.075), (mx - 0.285, my - 0.252, 0.415), fr, bevel=0.004))
    wb_f = p_box("CB_FrontWaybill", (0.23, 0.008, 0.17), (mx + 0.16, my - 0.270, 0.31), dec, bevel=0.001)
    uv_rect(wb_f, 0.52, 0.98, 0.52, 0.98, plane='XZ')
    body.append(wb_f)

    # Smaller secondary side parcel (right) + leaning white/kraft padded bubble mailer (front-right)
    sx, sy = 0.39, 0.06
    s_rot = (0, 0, math.radians(-9))
    body.append(kraft_box("CB_SideParcel", (0.32, 0.30, 0.25), (sx, sy, 0.125), rot=s_rot, bevel=0.010))
    body.append(p_box("CB_SideParcelTape", (0.33, 0.048, 0.26), (sx, sy, 0.128), tp, rot=s_rot, bevel=0.003))
    wb_s = p_box("CB_SideWaybill", (0.15, 0.12, 0.008), (sx + 0.02, sy, 0.253), dec, rot=s_rot, bevel=0.001)
    uv_rect(wb_s, 0.52, 0.98, 0.52, 0.98, plane='XY')
    body.append(wb_s)

    m_rot = (math.radians(20), 0, math.radians(-12))
    body.append(p_box("CB_BubbleMailer", (0.28, 0.038, 0.23), (0.35, -0.18, 0.115), mw, rot=m_rot, bevel=0.014, seg=2))
    body.append(p_box("CB_MailerSeal", (0.27, 0.042, 0.032), (0.35, -0.145, 0.21), fr, rot=m_rot, bevel=0.003))

    join_static_parts_pivoted("Prop_CourierBox_Body", body, parent_obj=root, pivot=(0.0, 0.0, 0.0), clamp_floor=True)

    # Top cardboard flaps grouped under hinged Lid (pivoted at rear top carton crease)
    lid_piv = (mx, my + 0.265, 0.460)
    lid = []
    lid.append(kraft_box("CB_FlapL", (0.334, 0.535, 0.022), (mx - 0.170, my, 0.470), bevel=0.005))
    lid.append(kraft_box("CB_FlapR", (0.334, 0.535, 0.022), (mx + 0.170, my, 0.470), bevel=0.005))
    lid.append(p_box("CB_TopSeamTape", (0.064, 0.542, 0.026), (mx, my, 0.471), tp, bevel=0.002))
    lid.append(p_box("CB_TopCrossTape", (0.684, 0.058, 0.025), (mx, my, 0.471), tp, bevel=0.002))
    wb_top = p_box("CB_TopWaybill", (0.22, 0.17, 0.008), (mx - 0.16, my - 0.08, 0.483), dec, bevel=0.001)
    uv_rect(wb_top, 0.52, 0.98, 0.52, 0.98, plane='XY')
    lid.append(wb_top)
    lid.append(p_box("CB_TopFragile", (0.12, 0.075, 0.008), (mx + 0.19, my - 0.15, 0.483), fr, bevel=0.001))

    join_static_parts_pivoted("Lid__CourierBox", lid, parent_obj=root, pivot=lid_piv)
    return root


def build_prop_weapon_case(mats):
    """4. Prop_WeaponCase (重型武器箱): Long olive-drab & gunmetal ribbed Pelican rifle case (~1.46x0.42x0.68m) w/ 4 steel latches, orange tag & foam insert."""
    root = make_prop_root("Prop_WeaponCase")
    ol = mats['pelican_olive']
    gm = mats['gunmetal']
    tb = mats['tac_black']
    st = mats['steel_bright']
    vo = mats['vault_orange']
    br = mats['brass']

    body = []
    # Lower Pelican rifle tub (~1.46 x 0.68m footprint, z=0..0.28m)
    body.append(p_box("WC_LowerTub", (1.42, 0.64, 0.21), (0.0, 0.0, 0.105), ol, bevel=0.020, seg=2))
    body.append(p_box("WC_WallF", (1.42, 0.048, 0.075), (0.0, -0.296, 0.24), ol, bevel=0.008))
    body.append(p_box("WC_WallB", (1.42, 0.048, 0.075), (0.0, 0.296, 0.24), ol, bevel=0.008))
    body.append(p_box("WC_WallL", (0.055, 0.58, 0.075), (-0.682, 0.0, 0.24), ol, bevel=0.008))
    body.append(p_box("WC_WallR", (0.055, 0.58, 0.075), (0.682, 0.0, 0.24), ol, bevel=0.008))
    body.append(p_box("WC_SealLip", (1.45, 0.67, 0.024), (0.0, 0.0, 0.278), tb, bevel=0.004))

    # Structural lower ribs & corner guards
    for rx in [-0.56, -0.34, -0.11, 0.11, 0.34, 0.56]:
        body.append(p_box(f"WC_LowRib_{rx}", (0.058, 0.68, 0.265), (rx, 0.0, 0.135), gm if abs(rx) > 0.45 else ol, bevel=0.007))
    for sx in [-0.70, 0.70]:
        for sy in [-0.31, 0.31]:
            body.append(p_box(f"WC_Corner_{sx}_{sy}", (0.075, 0.075, 0.28), (sx, sy, 0.14), gm, bevel=0.009))
        body.append(p_box(f"WC_EndHandle_{sx}", (0.048, 0.24, 0.048), (sx * 1.035, 0.0, 0.19), tb, bevel=0.008))

    # Front fold-out carry handle & orange ordnance hazard tag
    body.append(p_box("WC_FrontHandle", (0.28, 0.062, 0.042), (0.0, -0.352, 0.18), tb, bevel=0.008))
    body.append(p_box("WC_OrangeTag", (0.14, 0.018, 0.068), (-0.45, -0.342, 0.20), vo, bevel=0.003))

    # Charcoal die-cut foam insert + dark carbine silhouette & brass rounds inside!
    body.append(p_box("WC_CharcoalFoam", (1.30, 0.54, 0.036), (0.0, 0.0, 0.225), tb, bevel=0.006))
    body.append(p_box("WC_InRifleBody", (0.58, 0.13, 0.038), (-0.06, 0.02, 0.252), gm, bevel=0.006))
    body.append(p_cyl("WC_InRifleBarrel", 0.018, 0.016, 0.44, (0.38, 0.04, 0.254), st, verts=12, rot=(0, math.pi / 2, 0)))
    body.append(p_box("WC_InOptic", (0.16, 0.055, 0.045), (-0.08, 0.10, 0.256), gm, bevel=0.005))
    for mx in [-0.46, -0.34]:
        body.append(p_box(f"WC_InMag_{mx}", (0.075, 0.17, 0.032), (mx, -0.10, 0.250), br, rot=(0, 0, math.radians(10)), bevel=0.004))

    join_static_parts_pivoted("Prop_WeaponCase_Body", body, parent_obj=root, pivot=(0.0, 0.0, 0.0), clamp_floor=True)

    # Hinged ribbed top Lid w/ 4 brushed-steel latches & upper charcoal foam
    lid_piv = (0.0, 0.335, 0.284)
    lid = []
    lid.append(p_box("WC_LidShell", (1.42, 0.64, 0.122), (0.0, 0.0, 0.350), ol, bevel=0.020, seg=2))
    lid.append(p_box("WC_LidUpperFoam", (1.28, 0.52, 0.022), (0.0, 0.0, 0.292), tb, bevel=0.004))
    for rx in [-0.56, -0.34, -0.11, 0.11, 0.34, 0.56]:
        lid.append(p_box(f"WC_TopRib_{rx}", (0.058, 0.68, 0.132), (rx, 0.0, 0.354), gm if abs(rx) > 0.45 else ol, bevel=0.007))
    # 4 steel front latches
    for lx in [-0.48, -0.19, 0.19, 0.48]:
        lid.append(p_box(f"WC_Latch_{lx}", (0.068, 0.032, 0.118), (lx, -0.338, 0.292), st, bevel=0.005))
    lid.append(p_box("WC_TopSpecPlate", (0.34, 0.18, 0.012), (0.0, -0.04, 0.416), gm, bevel=0.003, plate_uv=True))
    lid.append(p_box("WC_TopOrangeStripe", (0.22, 0.045, 0.014), (0.44, -0.18, 0.416), vo, bevel=0.002))

    join_static_parts_pivoted("Lid__WeaponCase", lid, parent_obj=root, pivot=lid_piv)
    return root


def build_prop_workstation_pc(mats):
    """5. Prop_WorkstationPC (加密机箱电脑): Field desk + ruggedized aluminum full-tower PC (~0.95x0.92x0.68m) w/ cyan fan rings, dual monitors, keyboard & hinged Door."""
    root = make_prop_root("Prop_WorkstationPC")
    al = mats['pc_aluminum']
    gm = mats['gunmetal']
    tb = mats['tac_black']
    st = mats['steel_bright']
    gl = mats['pc_glass']
    cy = mats['pc_cyan']
    scr = mats['decal_screen']
    vo = mats['vault_orange']

    body = []
    # Tactical field desk frame on left/center (x in [-0.47..+0.14], z=0..0.54m)
    dx = -0.165
    for lx in [-0.44, 0.11]:
        for ly in [-0.28, 0.26]:
            body.append(p_box(f"PC_DeskLeg_{lx}_{ly}", (0.048, 0.048, 0.52), (lx, ly, 0.26), gm, bevel=0.005))
            body.append(p_box(f"PC_LegFoot_{lx}_{ly}", (0.072, 0.072, 0.024), (lx, ly, 0.012), tb, bevel=0.004))
        body.append(p_box(f"PC_SideBrace_{lx}", (0.036, 0.52, 0.042), (lx, -0.01, 0.14), tb, bevel=0.004))
    body.append(p_box("PC_DeskTop", (0.64, 0.64, 0.044), (dx, -0.01, 0.535), gm, bevel=0.008, plate_uv=True))
    body.append(p_box("PC_DeskBumper", (0.66, 0.028, 0.048), (dx, -0.33, 0.535), vo, bevel=0.004))

    # Dual angled ruggedized monitors w/ glowing cyan telemetry HUD screens (facing -Y_blender = +Z_three)
    body.append(p_cyl("PC_DualStandPole", 0.026, 0.030, 0.26, (dx, 0.16, 0.67), tb, verts=12))
    body.append(p_box("PC_StandBase", (0.22, 0.16, 0.022), (dx, 0.15, 0.562), tb, bevel=0.004))
    for side, mx, yaw_deg in [("L", dx - 0.155, -14.0), ("R", dx + 0.155, 14.0)]:
        m_rot = (math.radians(-6), 0.0, math.radians(yaw_deg))
        body.append(p_box(f"PC_MonFrame_{side}", (0.30, 0.036, 0.22), (mx, 0.09, 0.78), tb, rot=m_rot, bevel=0.007))
        body.append(p_box(f"PC_MonHood_{side}", (0.31, 0.065, 0.016), (mx, 0.07, 0.892), gm, rot=m_rot, bevel=0.003))
        m_scr = p_box(f"PC_MonScreen_{side}", (0.268, 0.008, 0.184), (mx, 0.070, 0.78), scr, rot=m_rot, bevel=0.001)
        uv_rect(m_scr, 0.02, 0.48, 0.02, 0.48, plane='XZ')
        body.append(m_scr)

    # Backlit tactical tenkeyless keyboard deck & rugged mouse
    kb_rot = (math.radians(5), 0, 0)
    body.append(p_box("PC_KeyboardBase", (0.34, 0.15, 0.022), (dx - 0.04, -0.15, 0.566), tb, rot=kb_rot, bevel=0.004))
    body.append(p_box("PC_KeyboardGlow", (0.31, 0.11, 0.010), (dx - 0.04, -0.15, 0.578), cy, rot=kb_rot, bevel=0.002))
    body.append(p_box("PC_Keycaps", (0.30, 0.105, 0.012), (dx - 0.04, -0.15, 0.581), gm, rot=kb_rot, bevel=0.003))
    body.append(p_box("PC_MousePad", (0.16, 0.18, 0.008), (dx + 0.21, -0.15, 0.560), tb, bevel=0.002))
    body.append(p_box("PC_Mouse", (0.062, 0.105, 0.032), (dx + 0.21, -0.15, 0.574), gm, bevel=0.010, seg=2))

    # Ruggedized brushed-aluminum Full-Tower Workstation PC on right (x in [+0.15..+0.47], z=0..0.66m)
    px = 0.31
    body.append(p_box("PC_TowerSkid", (0.33, 0.60, 0.045), (px, 0.0, 0.0225), tb, bevel=0.006))
    body.append(p_box("PC_TowerFloor", (0.31, 0.58, 0.055), (px, 0.0, 0.065), al, bevel=0.008, plate_uv=True))
    body.append(p_box("PC_TowerTop", (0.31, 0.58, 0.065), (px, 0.0, 0.615), al, bevel=0.010, seg=2, plate_uv=True))
    body.append(p_box("PC_TowerLeftWall", (0.042, 0.56, 0.52), (px - 0.134, 0.0, 0.34), al, bevel=0.006, plate_uv=True))
    body.append(p_box("PC_TowerRearWall", (0.31, 0.055, 0.52), (px, 0.262, 0.34), gm, bevel=0.006))
    body.append(p_box("PC_TowerFrontFascia", (0.31, 0.065, 0.56), (px, -0.262, 0.34), tb, bevel=0.010, seg=2))
    for hx in [px - 0.11, px + 0.11]:
        body.append(p_box(f"PC_TopCarryHandle_{hx}", (0.032, 0.42, 0.045), (hx, 0.0, 0.665), gm, bevel=0.006))

    # 2 glowing cyan front cooling fan rings (facing -Y_blender = +Z_three)
    for fz in [0.22, 0.45]:
        body.append(p_cyl(f"PC_FanGlow_{fz}", 0.096, 0.096, 0.018, (px, -0.292, fz), cy, verts=20, rot=(math.pi / 2, 0, 0), bevel=0.002))
        body.append(p_cyl(f"PC_FanInnerDark_{fz}", 0.072, 0.072, 0.022, (px, -0.294, fz), tb, verts=18, rot=(math.pi / 2, 0, 0)))
        body.append(p_cyl(f"PC_FanHub_{fz}", 0.026, 0.026, 0.026, (px, -0.296, fz), st, verts=12, rot=(math.pi / 2, 0, 0)))

    # Internal motherboard, GPU shroud & glowing cyan RAM modules visible when side Door swings open!
    body.append(p_box("PC_MoboTray", (0.022, 0.44, 0.44), (px - 0.08, 0.0, 0.34), tb, bevel=0.003))
    body.append(p_box("PC_GPUCard", (0.14, 0.32, 0.068), (px + 0.01, 0.02, 0.28), al, bevel=0.006))
    body.append(p_box("PC_GPUGlowBar", (0.018, 0.26, 0.016), (px + 0.082, 0.02, 0.295), cy, bevel=0.002))
    body.append(p_cyl("PC_CPUCooler", 0.055, 0.055, 0.075, (px - 0.02, -0.04, 0.44), cy, verts=14, rot=(0, math.pi / 2, 0)))
    for ry in [-0.14, -0.115]:
        body.append(p_box(f"PC_RAMStick_{ry}", (0.045, 0.012, 0.11), (px - 0.03, ry, 0.44), cy, bevel=0.002))

    join_static_parts_pivoted("Prop_WorkstationPC_Body", body, parent_obj=root, pivot=(0.0, 0.0, 0.0), clamp_floor=True)

    # Hinged tempered-glass & aluminum side-panel Door on right exterior face (+X),
    # pivoted at FRONT vertical edge (+0.462, -0.24, 0.34) extending back to +0.24 (dz_three < 0)
    # so Door.rotation.y = -1.25 swings 72 deg OUTWARD to +X without touching the desk!
    door_piv = (px + 0.152, -0.235, 0.34)
    door = []
    door.append(p_box("PC_PanelFrameT", (0.024, 0.49, 0.046), (px + 0.152, 0.005, 0.562), al, bevel=0.004))
    door.append(p_box("PC_PanelFrameB", (0.024, 0.49, 0.046), (px + 0.152, 0.005, 0.118), al, bevel=0.004))
    door.append(p_box("PC_PanelFrameF", (0.024, 0.048, 0.48), (px + 0.152, -0.216, 0.34), al, bevel=0.004))
    door.append(p_box("PC_PanelFrameR", (0.024, 0.048, 0.48), (px + 0.152, 0.226, 0.34), al, bevel=0.004))
    door.append(p_box("PC_TemperedWindow", (0.014, 0.40, 0.40), (px + 0.150, 0.005, 0.34), gl, bevel=0.002))
    door.append(p_box("PC_PanelLatch", (0.028, 0.042, 0.11), (px + 0.162, 0.21, 0.34), st, bevel=0.004))

    join_static_parts_pivoted("Door__WorkstationPC", door, parent_obj=root, pivot=door_piv)
    return root


def build_prop_tac_locker(mats):
    """6. Prop_TacLocker (战术储物柜): Tall slate-steel industrial locker (~0.82x1.78x0.62m) w/ louvered vents, ID card holder, jacket hem inside & hinged Door."""
    root = make_prop_root("Prop_TacLocker")
    sl = mats['locker_slate']
    gm = mats['gunmetal']
    tb = mats['tac_black']
    st = mats['steel_bright']
    bdu = mats['guard_bdu']
    vest = mats['guard_vest']
    mw = mats['med_white']
    hz = mats['hazard']

    body = []
    # Plinth legs & hollow 0.82 x 0.62 x 1.78m slate-steel locker cabinet
    for lx in [-0.36, 0.36]:
        for ly in [-0.26, 0.26]:
            body.append(p_box(f"TL_Foot_{lx}_{ly}", (0.085, 0.085, 0.065), (lx, ly, 0.0325), tb, bevel=0.006))
    body.append(p_box("TL_Floor", (0.82, 0.60, 0.055), (0.0, 0.01, 0.085), sl, bevel=0.008, plate_uv=True))
    body.append(p_box("TL_Roof", (0.84, 0.62, 0.065), (0.0, 0.0, 1.747), sl, bevel=0.010, seg=2, plate_uv=True))
    body.append(p_box("TL_BackWall", (0.82, 0.048, 0.64 + 1.00), (0.0, 0.286, 0.915), sl, bevel=0.008, plate_uv=True))
    body.append(p_box("TL_LeftWall", (0.048, 0.58, 1.64), (-0.386, 0.01, 0.915), sl, bevel=0.008, plate_uv=True))
    body.append(p_box("TL_RightWall", (0.048, 0.58, 1.64), (0.386, 0.01, 0.915), sl, bevel=0.008, plate_uv=True))
    body.append(p_box("TL_HeaderTrim", (0.82, 0.045, 0.075), (0.0, -0.285, 1.69), gm, bevel=0.005))
    body.append(p_box("TL_BaseHazard", (0.82, 0.035, 0.055), (0.0, -0.292, 0.085), hz, bevel=0.003))

    # Interior shelf, hanging olive tactical field jacket torso/hem & coyote MOLLE ammo pouch!
    body.append(p_box("TL_UpperShelf", (0.72, 0.50, 0.026), (0.0, 0.02, 1.38), gm, bevel=0.004))
    body.append(p_sphere("TL_ShelfHelm", 0.135, (-0.15, 0.0, 1.48), mats['guard_helm'], scale=(0.95, 1.08, 0.82), u_seg=14, v_seg=10))
    body.append(p_box("TL_ShelfAmmoTin", (0.20, 0.26, 0.14), (0.16, 0.02, 1.46), mats['pelican_olive'], bevel=0.008))
    body.append(p_cyl("TL_CoatRod", 0.012, 0.012, 0.70, (0.0, 0.02, 1.32), st, verts=10, rot=(0, math.pi / 2, 0)))

    # Hanging olive tactical jacket & lower pouch visible when door swings open
    body.append(p_box("TL_JacketShoulders", (0.42, 0.16, 0.22), (-0.06, 0.02, 1.15), bdu, rot=(0, 0, math.radians(5)), bevel=0.032, seg=2))
    body.append(p_box("TL_JacketHem", (0.38, 0.18, 0.44), (-0.06, 0.02, 0.86), bdu, rot=(0, 0, math.radians(4)), bevel=0.030, seg=2))
    body.append(p_box("TL_JacketPocket", (0.14, 0.045, 0.15), (-0.12, -0.07, 0.82), vest, bevel=0.012))
    body.append(p_box("TL_FloorMolleBag", (0.32, 0.26, 0.22), (0.14, -0.02, 0.22), vest, rot=(0, 0, math.radians(-10)), bevel=0.024, seg=2))

    join_static_parts_pivoted("Prop_TacLocker_Body", body, parent_obj=root, pivot=(0.0, 0.0, 0.0), clamp_floor=True)

    # Hinged front slate-steel Door (pivoted at front-left vertical seam so Door.rotation.y = -1.25 swings 72 deg OUTWARD!)
    door_piv = (-0.365, -0.292, 0.90)
    door = []
    door.append(p_box("TL_DoorPanel", (0.72, 0.032, 1.54), (0.0, -0.288, 0.89), sl, bevel=0.008, plate_uv=True))
    door.append(p_box("TL_DoorStiffener", (0.58, 0.014, 1.42), (0.0, -0.272, 0.89), gm, bevel=0.004))

    # Upper & lower stacks of sculpted louvered air vents
    for vz_base in [1.44, 0.36]:
        for vi in range(5):
            door.append(p_box(
                f"TL_Louver_{vz_base}_{vi}", (0.44, 0.022, 0.022),
                (0.0, -0.306, vz_base + vi * 0.036), gm, rot=(math.radians(28), 0, 0), bevel=0.003
            ))

    # ID card holder & personnel badge + recessed chrome handle
    door.append(p_box("TL_IDFrame", (0.18, 0.016, 0.11), (0.0, -0.306, 1.24), st, bevel=0.003))
    door.append(p_box("TL_IDCard", (0.15, 0.010, 0.082), (0.0, -0.312, 1.24), mw, bevel=0.001))
    door.append(p_box("TL_LatchRecess", (0.068, 0.024, 0.22), (0.285, -0.302, 0.92), tb, bevel=0.004))
    door.append(p_box("TL_ChromeHandle", (0.026, 0.036, 0.14), (0.285, -0.316, 0.92), st, bevel=0.004))

    join_static_parts_pivoted("Door__TacLocker", door, parent_obj=root, pivot=door_piv)
    return root


def build_prop_airdrop_pod(mats):
    """7. Prop_AirdropPod (战略空投舱): Octagonal high-vis orange & gunmetal drop pod (~1.24x1.32x1.24m) w/ hazard stripes, nylon straps, amber beacon & pop-up Lid."""
    root = make_prop_root("Prop_AirdropPod")
    vo = mats['vault_orange']
    gm = mats['gunmetal']
    tb = mats['tac_black']
    st = mats['steel_bright']
    hz = mats['hazard']
    ol = mats['pelican_olive']
    amb = mats['beacon_amber']
    led = mats['led_teal']

    oct_rot = (0.0, 0.0, math.pi / 8.0)
    body = []
    # Heavy octagonal shock-absorbing landing base (~1.24 x 1.24m footprint, z=0..0.15m)
    body.append(p_cyl("AP_ShockBase", 0.62, 0.58, 0.14, (0.0, 0.0, 0.07), gm, verts=8, rot=oct_rot, bevel=0.012))
    # 4 yellow/black hazard-striped corner outrigger bumpers
    for bi in range(4):
        ang = math.radians(bi * 90.0 + 45.0)
        bx, by = math.cos(ang) * 0.52, math.sin(ang) * 0.52
        body.append(p_box(f"AP_Outrigger_{bi}", (0.24, 0.18, 0.15), (bx, by, 0.075), hz, rot=(0, 0, ang), bevel=0.010))

    # High-visibility strategic orange octagonal armored cargo hull (z=0.14..1.00m)
    body.append(p_cyl("AP_OrangeHull", 0.54, 0.52, 0.78, (0.0, 0.0, 0.53), vo, verts=8, rot=oct_rot, bevel=0.016))
    body.append(p_cyl("AP_MidArmorBand", 0.555, 0.555, 0.11, (0.0, 0.0, 0.54), gm, verts=8, rot=oct_rot, bevel=0.008))
    body.append(p_cyl("AP_UpperCollar", 0.55, 0.53, 0.10, (0.0, 0.0, 0.96), gm, verts=8, rot=oct_rot, bevel=0.010))

    # Interior cargo bay shelf visible at z=0.98..1.02m when Lid pops up (+0.18y) OR hinges open (-1.12rx)!
    body.append(p_cyl("AP_CargoBayWell", 0.44, 0.44, 0.05, (0.0, 0.0, 1.00), tb, verts=8, rot=oct_rot, bevel=0.004))
    body.append(p_box("AP_CargoPackA", (0.34, 0.24, 0.09), (-0.12, -0.06, 1.02), ol, bevel=0.010))
    body.append(p_box("AP_CargoPackB", (0.24, 0.28, 0.085), (0.16, 0.06, 1.02), gm, bevel=0.010))
    body.append(p_box("AP_CargoTealCore", (0.14, 0.14, 0.035), (0.02, -0.16, 1.035), led, bevel=0.004))

    # 4 heavy vertical black nylon harness straps + steel parachute D-ring shackles
    for si in range(4):
        ang = math.radians(si * 90.0)
        sx, sy = math.cos(ang) * 0.515, math.sin(ang) * 0.515
        body.append(p_box(f"AP_NylonStrap_{si}", (0.085, 0.034, 0.82), (sx, sy, 0.55), tb, rot=(0, 0, ang + math.pi / 2), bevel=0.004))
        body.append(p_box(f"AP_Buckle_{si}", (0.10, 0.048, 0.065), (sx, sy, 0.94), st, rot=(0, 0, ang + math.pi / 2), bevel=0.004))
    body.append(p_box("AP_FrontLED", (0.26, 0.024, 0.048), (0.0, -0.525, 0.54), amb, bevel=0.003))

    join_static_parts_pivoted("Prop_AirdropPod_Body", body, parent_obj=root, pivot=(0.0, 0.0, 0.0), clamp_floor=True)

    # Pop-up / Rear-hinged octagonal top Lid crowned w/ roll-cage & glowing amber beacon (z_top ~ 1.32m)
    lid_piv = (0.0, 0.48, 1.02)
    lid = []
    lid.append(p_cyl("AP_LidInnerLiner", 0.51, 0.51, 0.024, (0.0, 0.0, 1.024), gm, verts=8, rot=oct_rot, bevel=0.004))
    lid.append(p_cyl("AP_LidHazardRim", 0.555, 0.545, 0.048, (0.0, 0.0, 1.048), hz, verts=8, rot=oct_rot, bevel=0.006))
    lid.append(p_cyl("AP_LidDome", 0.53, 0.36, 0.13, (0.0, 0.0, 1.13), vo, verts=8, rot=oct_rot, bevel=0.014))
    lid.append(p_cyl("AP_BeaconBase", 0.16, 0.14, 0.048, (0.0, 0.0, 1.21), gm, verts=12, bevel=0.005))
    lid.append(p_sphere("AP_AmberBeacon", 0.082, (0.0, 0.0, 1.255), amb, u_seg=16, v_seg=12))
    for ci in range(2):
        lid.append(p_box(f"AP_BeaconGuard_{ci}", (0.24, 0.024, 0.11), (0.0, 0.0, 1.265), st, rot=(0, 0, ci * math.pi / 2), bevel=0.004))

    join_static_parts_pivoted("Lid__AirdropPod", lid, parent_obj=root, pivot=lid_piv)
    return root


def build_prop_supply_case(mats):
    """8. Prop_SupplyCase (工业物资箱): Upgraded yellow/gunmetal port mechanics crate (1.24x0.55x0.74m, z_top~0.548m for caseStencil) w/ hazard stripes & hinged Lid."""
    root = make_prop_root("Prop_SupplyCase")
    yw = mats['ind_yellow']
    gm = mats['gunmetal']
    tb = mats['tac_black']
    st = mats['steel_bright']
    hz = mats['hazard']
    led = mats['led_teal']

    body = []
    # Heavy industrial yellow & gunmetal lower crate tub (1.24 x 0.74m footprint, z=0..0.40m)
    body.append(p_box("SC_SkidRails", (1.22, 0.72, 0.055), (0.0, 0.0, 0.0275), gm, bevel=0.008))
    body.append(p_box("SC_LowerTub", (1.18, 0.68, 0.27), (0.0, 0.0, 0.185), yw, bevel=0.020, seg=2, plate_uv=True))
    body.append(p_box("SC_WallF", (1.18, 0.052, 0.085), (0.0, -0.314, 0.35), yw, bevel=0.008))
    body.append(p_box("SC_WallB", (1.18, 0.052, 0.085), (0.0, 0.314, 0.35), yw, bevel=0.008))
    body.append(p_box("SC_WallL", (0.055, 0.60, 0.085), (-0.562, 0.0, 0.35), yw, bevel=0.008))
    body.append(p_box("SC_WallR", (0.055, 0.60, 0.085), (0.562, 0.0, 0.35), yw, bevel=0.008))
    body.append(p_box("SC_Gasket", (1.22, 0.72, 0.028), (0.0, 0.0, 0.394), tb, bevel=0.005))

    # Hazard stripe side bands, 4 reinforced corner bumpers & side handles
    for sx in [-0.44, 0.44]:
        body.append(p_box(f"SC_HazardBand_{sx}", (0.11, 0.71, 0.35), (sx, 0.0, 0.21), hz, bevel=0.006))
    for rx in [-0.16, 0.16]:
        body.append(p_box(f"SC_MidRib_{rx}", (0.062, 0.72, 0.37), (rx, 0.0, 0.205), gm, bevel=0.007))
    for sx in [-0.58, 0.58]:
        for sy in [-0.33, 0.33]:
            body.append(p_box(f"SC_CornerBumper_{sx}_{sy}", (0.085, 0.085, 0.40), (sx, sy, 0.20), tb, bevel=0.010))
        body.append(p_box(f"SC_SideHandle_{sx}", (0.055, 0.26, 0.055), (sx * 1.03, 0.0, 0.28), tb, bevel=0.008))

    # Recessed mechanics tool-tray interior + teal LED status bars
    body.append(p_box("SC_InToolTray", (1.04, 0.54, 0.028), (0.0, 0.0, 0.325), tb, bevel=0.004))
    body.append(p_box("SC_InPartsBox", (0.34, 0.28, 0.052), (-0.26, 0.02, 0.355), gm, bevel=0.006))
    body.append(p_cyl("SC_InTorqueBar", 0.018, 0.018, 0.42, (0.20, -0.06, 0.352), st, verts=10, rot=(0, math.pi / 2, math.radians(12))))
    body.append(p_box("SC_InPowerCell", (0.18, 0.16, 0.042), (0.24, 0.10, 0.352), led, bevel=0.004))
    for sy in [-1, 1]:
        body.append(p_box(f"SC_LEDFrame_{sy}", (0.34, 0.026, 0.058), (0.0, sy * 0.356, 0.35), tb, bevel=0.004))
        body.append(p_box(f"SC_LEDBar_{sy}", (0.29, 0.018, 0.032), (0.0, sy * 0.362, 0.35), led, bevel=0.002))

    join_static_parts_pivoted("Prop_SupplyCase_Body", body, parent_obj=root, pivot=(0.0, 0.0, 0.0), clamp_floor=True)

    # Hinged yellow/gunmetal upper Lid (z_top = 0.548m so coast.js caseStencil at y=0.551 sits flush!)
    lid_piv = (0.0, 0.35, 0.402)
    lid = []
    lid.append(p_box("SC_LidShell", (1.18, 0.68, 0.128), (0.0, 0.0, 0.472), yw, bevel=0.020, seg=2, plate_uv=True))
    for rx in [-0.44, -0.16, 0.16, 0.44]:
        lid.append(p_box(f"SC_LidRib_{rx}", (0.065, 0.72, 0.136), (rx, 0.0, 0.474), gm, bevel=0.007))
    for sx in [-0.58, 0.58]:
        for sy in [-0.33, 0.33]:
            lid.append(p_box(f"SC_LidCorner_{sx}_{sy}", (0.085, 0.085, 0.140), (sx, sy, 0.474), tb, bevel=0.009))
    lid.append(p_box("SC_TopPlate", (0.56, 0.34, 0.014), (0.0, 0.0, 0.541), gm, bevel=0.004, plate_uv=True))
    for sy in [-1, 1]:
        for lx in [-0.30, 0.30]:
            lid.append(p_box(f"SC_Latch_{sy}_{lx}", (0.084, 0.032, 0.124), (lx, sy * 0.362, 0.405), st, bevel=0.005))

    join_static_parts_pivoted("Lid__SupplyCase", lid, parent_obj=root, pivot=lid_piv)
    return root


def build_prop_boss_crate(mats):
    """9. Prop_BossCrate (首领重装战利品): Exclusive black-gunmetal, crimson & gold armored Boss war-chest (~1.32x0.56x0.82m) w/ skull/star gold clasps & hinged Lid."""
    root = make_prop_root("Prop_BossCrate")
    bp = mats['boss_plate']
    cr = mats['boss_crimson']
    gd = mats['boss_gold']
    tb = mats['tac_black']
    vg = mats['boss_visor_glow']

    body = []
    # Armored black-gunmetal & crimson war-chest hull (~1.32 x 0.82m footprint, z=0..0.40m)
    body.append(p_box("BC_ArmoredSkid", (1.30, 0.80, 0.062), (0.0, 0.0, 0.031), tb, bevel=0.010))
    body.append(p_box("BC_HullCore", (1.24, 0.74, 0.27), (0.0, 0.0, 0.195), bp, bevel=0.022, seg=2, plate_uv=True))
    body.append(p_box("BC_WallF", (1.24, 0.058, 0.085), (0.0, -0.341, 0.358), bp, bevel=0.008))
    body.append(p_box("BC_WallB", (1.24, 0.058, 0.085), (0.0, 0.341, 0.358), bp, bevel=0.008))
    body.append(p_box("BC_WallL", (0.058, 0.64, 0.085), (-0.591, 0.0, 0.358), bp, bevel=0.008))
    body.append(p_box("BC_WallR", (0.058, 0.64, 0.085), (0.591, 0.0, 0.358), bp, bevel=0.008))
    body.append(p_box("BC_GoldBeltTrim", (1.27, 0.77, 0.026), (0.0, 0.0, 0.398), gd, bevel=0.004))

    # Crimson ballistic armor flank shields, 4 heavy bastion corners & gold carry handles
    for sy in [-1, 1]:
        body.append(p_box(f"BC_CrimsonShield_{sy}", (0.76, 0.028, 0.24), (0.0, sy * 0.376, 0.21), cr, bevel=0.008, plate_uv=True))
        body.append(p_box(f"BC_VisorGlow_{sy}", (0.28, 0.016, 0.024), (0.0, sy * 0.390, 0.33), vg, bevel=0.002))
    for sx in [-0.61, 0.61]:
        for sy in [-0.36, 0.36]:
            body.append(p_box(f"BC_CornerBastion_{sx}_{sy}", (0.10, 0.10, 0.40), (sx, sy, 0.205), cr, bevel=0.012))
            body.append(p_box(f"BC_CornerGoldCap_{sx}_{sy}", (0.108, 0.108, 0.036), (sx, sy, 0.055), gd, bevel=0.005))
        body.append(p_box(f"BC_GoldHandle_{sx}", (0.055, 0.28, 0.052), (sx * 1.05, 0.0, 0.26), gd, bevel=0.008))

    # Interior crimson velvet vault tray w/ gold bullion ingots, brass LMG belt & glowing Boss core!
    body.append(p_box("BC_InVaultTray", (1.10, 0.60, 0.030), (0.0, 0.0, 0.33), cr, bevel=0.004))
    for gx in [-0.36, -0.22, -0.08]:
        body.append(p_box(f"BC_InBullion_{gx}", (0.095, 0.24, 0.048), (gx, -0.04, 0.362), gd, rot=(0, 0, math.radians(5)), bevel=0.008))
    body.append(p_box("BC_InAmmoBox", (0.30, 0.26, 0.065), (0.28, 0.04, 0.368), bp, bevel=0.008))
    body.append(p_box("BC_InBossCore", (0.16, 0.16, 0.038), (0.05, 0.14, 0.362), vg, bevel=0.004))

    join_static_parts_pivoted("Prop_BossCrate_Body", body, parent_obj=root, pivot=(0.0, 0.0, 0.0), clamp_floor=True)

    # Hinged armored Boss war-chest Lid w/ crimson SAPI crest, sculpted gold skull/star clasps & visor glow
    lid_piv = (0.0, 0.38, 0.406)
    lid = []
    lid.append(p_box("BC_LidArmor", (1.24, 0.74, 0.132), (0.0, 0.0, 0.478), bp, bevel=0.022, seg=2, plate_uv=True))
    lid.append(p_sapi_plate("BC_TopCrimsonCrest", 0.72, 0.028, 0.48, (0.0, 0.0, 0.548), cr, rot=(math.pi / 2, 0, 0), bow_y=0.012))
    for rx in [-0.44, 0.44]:
        lid.append(p_box(f"BC_LidGoldStrut_{rx}", (0.058, 0.77, 0.142), (rx, 0.0, 0.480), gd, bevel=0.006))

    # Top sculpted gold Boss Star & Skull medallion
    for ang_d in [0.0, 45.0]:
        lid.append(p_box(f"BC_TopStar_{ang_d}", (0.19, 0.19, 0.018), (0.0, 0.0, 0.560), gd, rot=(0, 0, math.radians(ang_d)), bevel=0.003))
    lid.append(p_sphere("BC_TopSkullDome", 0.056, (0.0, 0.02, 0.566), gd, scale=(0.92, 1.12, 0.48), u_seg=14, v_seg=10))

    # Front heavy gold skull/star locking clasps (facing -Y_blender = +Z_three)
    for lx in [-0.34, 0.34]:
        lid.append(p_box(f"BC_GoldClasp_{lx}", (0.095, 0.038, 0.138), (lx, -0.384, 0.415), gd, bevel=0.006))
        lid.append(p_box(f"BC_ClaspStar_{lx}", (0.052, 0.016, 0.052), (lx, -0.404, 0.415), cr, rot=(0, math.radians(45), 0), bevel=0.002))
    lid.append(p_box("BC_CenterCrestEscutcheon", (0.16, 0.036, 0.15), (0.0, -0.384, 0.425), gd, bevel=0.006))
    lid.append(p_sphere("BC_FrontSkull", 0.044, (0.0, -0.404, 0.438), bp, scale=(0.88, 0.55, 1.05), u_seg=12, v_seg=10))
    lid.append(p_box("BC_FrontSkullJaw", (0.044, 0.022, 0.032), (0.0, -0.406, 0.398), gd, bevel=0.003))
    lid.append(p_box("BC_FrontSkullEyes", (0.054, 0.014, 0.014), (0.0, -0.420, 0.442), vg, bevel=0.002))

    join_static_parts_pivoted("Lid__BossCrate", lid, parent_obj=root, pivot=lid_piv)
    return root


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
def compact_skin(gltf, rest):
    """Replace dedicated float weight streams with lossless-sum UNORM16 vectors."""
    n, chunk = struct.unpack_from("<II", rest)
    assert chunk == 0x004E4942 and n+8 == len(rest)
    payload = memoryview(rest)[8:]
    views = gltf['bufferViews']
    packed = {}
    # Bake a short-radius ambient occlusion term into the garment vertices.
    # Build the BVH in the exported coordinate system, before compacting views.
    from mathutils.bvhtree import BVHTree
    def read_field(idx):
        a=gltf['accessors'][idx]
        view=views[a['bufferView']]
        dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        dim={'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
        assert not view.get('byteStride')
        return np.frombuffer(payload,dtype,a['count']*dim,
                view.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,dim)
    for mesh in gltf['meshes']:
        primitives=[p for p in mesh['primitives'] if 'WEIGHTS_0' in p['attributes']]
        if not primitives:continue
        vertices=[];faces=[]
        for p in primitives:
            at=p['attributes']
            ix=read_field(p['indices']).astype(np.int32).reshape(-1,3)
            joints=read_field(at['JOINTS_0'])[:,0]
            # Exclude the carried weapon so the chest stays clean when aiming.
            weapon=next(i for i,j in enumerate(gltf['skins'][0]['joints']) if gltf['nodes'][j]['name']=='Weapon_Bone')
            faces.extend((ix[np.all(joints[ix]!=weapon,axis=1)]+len(vertices)).tolist())
            vertices.extend(read_field(at['POSITION']).tolist())
        tree=BVHTree.FromPolygons(vertices,faces,all_triangles=True)
        cache={}
        for p in primitives:
            at=p['attributes']
            points=read_field(at['POSITION'])
            normals=read_field(at['NORMAL'])
            joints=read_field(at['JOINTS_0'])[:,0]
            ao=np.full((len(points),4),255,dtype=np.uint8)
            for row,(xyz,nrm) in enumerate(zip(points,normals)):
                if joints[row]==weapon:continue
                key=xyz.tobytes()+nrm.tobytes()
                if key not in cache:
                    pos=Vector(xyz);n=Vector(nrm).normalized()
                    if n.length<.99:continue
                    u=n.orthogonal().normalized()
                    v=n.cross(u)
                    occ=0.
                    for i in range(8):
                        angle=i*2.399963
                        h=.125+.119*i
                        direction=n*h+(u*math.cos(angle)+v*math.sin(angle))*math.sqrt(1-h*h)
                        dist=tree.ray_cast(pos+n*.0018,direction,.067)[3]
                        if dist is not None:occ+=1-dist/.067
                    cache[key]=int(255*(1-.082*occ))
                ao[row,:3]=cache[key]
            at['COLOR_0']=len(gltf['accessors'])
            gltf['accessors'].append(dict(bufferView=len(views),componentType=5121,count=len(ao),type="VEC4",normalized=True))
            packed[len(views)]=ao.tobytes()
            views.append(dict(buffer=0,byteLength=ao.nbytes,target=34962))
    # Signed normalized normals with a pad component for four-byte GPU alignment.
    for key in ['extensionsUsed','extensionsRequired']:
        if 'KHR_mesh_quantization' not in gltf.setdefault(key,[]):
            gltf[key].append('KHR_mesh_quantization')
    for mesh in gltf['meshes']:
        for prim in mesh['primitives']:
            normal=gltf['accessors'][prim['attributes']['NORMAL']]
            k=normal['bufferView']
            if k in packed:continue
            src=read_field(prim['attributes']['NORMAL'])
            assert views[k]['byteLength']==src.nbytes and normal['componentType']==5126
            rows=np.zeros((len(src),4),dtype=np.int8)
            rows[:,:3]=np.rint(np.clip(src,-1,1)*127)
            packed[k]=rows.tobytes()
            views[k]['byteStride']=4
            normal.update(componentType=5120,normalized=True)
            normal.pop('min',None)
            normal.pop('max',None)
    for mesh in gltf['meshes']:
        for prim in mesh['primitives']:
            i = prim['attributes'].get('WEIGHTS_0')
            if i is None:
                continue
            a = gltf['accessors'][i]
            k = a['bufferView']
            if k in packed:
                continue
            v = views[k]
            assert a['componentType']==5126 and a['type']=='VEC4' and not a.get('byteOffset')
            assert v['byteLength']==16*a['count'] and not v.get('byteStride')
            assert sum(t.get('bufferView') == k for t in gltf['accessors']) == 1
            data = np.frombuffer(payload, '<f4', a['count']*4, v.get('byteOffset',0)).reshape(-1,4)
            assert np.allclose(data.sum(axis=1), 1, atol=1e-5)
            q = np.rint(data*65535).astype(np.int32)
            q[np.arange(len(q)),q.argmax(axis=1)] += 65535-q.sum(axis=1)
            assert q.min()>=0 and q.max()<=65535
            packed[k] = q.astype('<u2').tobytes()
            a.update(componentType=5123,normalized=True)
            for key in ('min','max'):
                a.pop(key,None)
    out = bytearray()
    for k,v in enumerate(views):
        start = v.get('byteOffset',0)
        part = packed.get(k,payload[start:start+v['byteLength']])
        v.update(byteOffset=len(out),byteLength=len(part))
        out.extend(part)
        out.extend(bytes(-len(out)%4))
    gltf['buffers'][0]['byteLength'] = len(out)
    return struct.pack('<II',len(out),chunk)+out


def normalize_glb_hinge_names(glb_path):
    """Renames Blender-unique 'Lid__*' -> 'Lid' and 'Door__*' -> 'Door' inside the GLB JSON chunk."""
    with open(glb_path, "rb") as fh:
        raw = fh.read()
    magic, ver, _total = struct.unpack_from("<III", raw, 0)
    if magic != 0x46546C67:
        raise RuntimeError("Invalid GLB header magic")
    j_len, j_type = struct.unpack_from("<II", raw, 12)
    j_bytes = raw[20:20 + j_len]
    rest = raw[20 + j_len:]
    gltf = json.loads(j_bytes.decode("utf-8"))
    renamed = 0
    for nd in gltf.get("nodes", []):
        nm = nd.get("name", "")
        if nm.startswith("Lid__"):
            nd["name"] = "Lid"
            renamed += 1
        elif nm.startswith("Door__"):
            nd["name"] = "Door"
            renamed += 1
    rest = compact_skin(gltf, rest)
    new_j = json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    pad = (4 - (len(new_j) % 4)) % 4
    if pad:
        new_j += b" " * pad
    total_len = 12 + 8 + len(new_j) + len(rest)
    out = struct.pack("<III", magic, ver, total_len) + struct.pack("<II", len(new_j), j_type) + new_j + rest
    with open(glb_path, "wb") as fh:
        fh.write(out)
    return renamed


def count_tree_verts(root_obj):
    tot = len(root_obj.data.vertices) if getattr(root_obj, "data", None) and hasattr(root_obj.data, "vertices") else 0
    for ch in root_obj.children:
        tot += count_tree_verts(ch)
    return tot


def main():
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    reset_scene()

    print("[1/5] Baking 512x512 weathered Cordura, Ripstop Camo, Kevlar, Armor Edge-Wear & 256px Container Decal PBR textures...")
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

    print("[4/5] Constructing 9 articulated PBR searchable loot containers + mission world props...")
    containers = [
        build_prop_med_cache(mats),
        build_prop_safe_box(mats),
        build_prop_courier_box(mats),
        build_prop_weapon_case(mats),
        build_prop_workstation_pc(mats),
        build_prop_tac_locker(mats),
        build_prop_airdrop_pod(mats),
        build_prop_supply_case(mats),
        build_prop_boss_crate(mats),
    ]
    for c_obj in containers:
        hinges = [ch.name.split("__")[0] for ch in c_obj.children if "__" in ch.name]
        print(f"      - {c_obj.name}: {count_tree_verts(c_obj):,} verts | hinge={hinges}")
    p_core = build_prop_core_safe(mats)
    p_loot = build_prop_loot_drop(mats)
    p_relay = build_prop_relay(mats)
    p_bomb = build_prop_bomb(mats)
    for p_obj in (p_core, p_loot):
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
    renamed_hinges = normalize_glb_hinge_names(OUT_GLB)
    sz = os.path.getsize(OUT_GLB)
    mb = sz / (1024 * 1024)
    print(f"SUCCESS: Exported {OUT_GLB} ({sz:,} bytes / {mb:.2f} MB, {renamed_hinges} articulated Lid/Door nodes normalized)")
    if mb > 6.0:
        raise RuntimeError(f"GLB size {mb:.2f} MB exceeds 6.0 MB contract budget!")


if __name__ == "__main__":
    main()
