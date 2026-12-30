#!/usr/bin/env python3
r"""
《断潮行动 · RIPTIDE》 v3.0 — COD: Modern Warfare High-Detail PBR Arsenal,
CC0 Realistic Mesh Integration, Articulated Moving Parts, True See-Through 3D Optics,
Split First-Person Tactical Arms (Arm_L / Arm_R) & Operator Q Skill Gadgets (.glb Builder)

Run headless with Blender 5.3.0:
  E:\ai\blender.exe --background --python E:\ai\Claude-Work\riptide\scripts\build_weapons_glb.py

Coordinate Contract (glTF 2.0 export_yup=True):
  (x_three, y_three, z_three) = (x_blender, z_blender, -y_blender)
  - Gun barrels point toward +Y_blender -> -Z_three
  - Rearward blowback (+Z_three) -> -Y_blender
  - Top Picatinny rail points toward +Z_blender -> +Y_three
  - Right ejection port points toward +X_blender -> +X_three
"""

import os
import sys
import math
import json
import struct
import zlib
import time
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
TEX_CACHE_DIR = os.path.join(SCRIPT_DIR, "_tex_cache")
CC0_CACHE_DIR = os.path.join(SCRIPT_DIR, "_cc0_cache")
OUT_DIR = os.path.join(PROJECT_ROOT, "assets", "models")
OUT_GLB = os.path.join(OUT_DIR, "riptide_weapons.glb")

os.makedirs(TEX_CACHE_DIR, exist_ok=True)
os.makedirs(CC0_CACHE_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)


# ==============================================================================
# 1. 512x512 PROCEDURAL BAKED COD MILITARY WEATHERED PBR TEXTURE SUITE
# ==============================================================================
_FONT_5X7 = {
    'A': ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    'B': ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    'C': ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    'D': ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    'E': ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    'F': ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    'G': ["01111", "10000", "10000", "10011", "10001", "10001", "01111"],
    'H': ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    'I': ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    'K': ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    'L': ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    'M': ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    'N': ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    'O': ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    'P': ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    'R': ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    'S': ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    'T': ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    'U': ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    'V': ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    'X': ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    '0': ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    '1': ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    '2': ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    '3': ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    '4': ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    '5': ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
    '6': ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    '7': ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    '8': ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    '9': ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    '-': ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    '.': ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    '/': ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    ':': ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    ' ': ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def _stamp_stencil(mask, text, x0, y0, scale=2, spacing=1, strength=1.0):
    """Rasters crisp 5x7 military laser-etched stencil markings onto a 2D float32 mask."""
    h, w = mask.shape
    cx = x0
    for ch in text.upper():
        glyph = _FONT_5X7.get(ch, _FONT_5X7[' '])
        for gy in range(7):
            row = glyph[gy]
            for gx in range(5):
                if row[gx] == '1':
                    py0 = (y0 + gy * scale) % h
                    px0 = (cx + gx * scale) % w
                    for dy in range(scale):
                        for dx in range(scale):
                            mask[(py0 + dy) % h, (px0 + dx) % w] = max(
                                mask[(py0 + dy) % h, (px0 + dx) % w], strength
                            )
        cx += (5 + spacing) * scale


def _tileable_fbm(rng, n=512, power=1.75, min_freq=2.0, max_freq=96.0):
    """Fast, 100% seamless band-limited 2D multi-octave noise via FFT spectral shaping."""
    white = rng.standard_normal((n, n)).astype(np.float32)
    spec = np.fft.rfft2(white)
    fy = np.fft.fftfreq(n)[:, None] * n
    fx = np.fft.rfftfreq(n)[None, :] * n
    freq = np.sqrt(fx * fx + fy * fy)
    band = (freq >= min_freq) & (freq <= max_freq)
    weight = np.zeros_like(freq, dtype=np.float32)
    weight[band] = 1.0 / np.maximum(freq[band], 1.0) ** power
    field = np.fft.irfft2(spec * weight, s=(n, n)).astype(np.float32)
    std = float(np.std(field)) or 1.0
    return np.clip(field / (std * 2.6), -1.0, 1.0)


def _scratch_field(rng, n=512, count=68):
    """Generates seamless ballistic silver hairline micro-scratches for worn military metal."""
    canvas = np.zeros((n, n), dtype=np.float32)
    for _ in range(count):
        x0 = rng.uniform(0, n)
        y0 = rng.uniform(0, n)
        ang = rng.uniform(-0.42, 0.42) if rng.random() < 0.65 else rng.uniform(0, math.pi)
        length = rng.uniform(14.0, 62.0)
        steps = int(length * 1.5)
        t = np.linspace(0.0, 1.0, steps, dtype=np.float32)
        taper = np.maximum(np.sin(np.pi * t), 0.0) ** 0.75
        xs = (x0 + np.cos(ang) * (t * length) + np.sin(t * 9.0) * 0.6).astype(np.int32) % n
        ys = (y0 + np.sin(ang) * (t * length)).astype(np.int32) % n
        amp = rng.uniform(0.35, 0.95)
        np.maximum.at(canvas, (ys, xs), taper * amp)
    # Soft 1px anti-alias halo
    blur = 0.55 * canvas + 0.1125 * (
        np.roll(canvas, 1, 0) + np.roll(canvas, -1, 0) + np.roll(canvas, 1, 1) + np.roll(canvas, -1, 1)
    )
    return np.clip(blur, 0.0, 1.0)


def save_rgba_png(name, rgba_float, is_data=False):
    """Saves an HxWx4 float32 [0..1] array to TEX_CACHE_DIR/<name>.png (6-bit/7-bit clean quantization for lean PNG DEFLATE)."""
    path = os.path.join(TEX_CACHE_DIR, f"{name}.png")
    h, w, _ = rgba_float.shape
    img = bpy.data.images.new(name=f"IMG_{name}", width=w, height=h, alpha=False)
    # Cleanly quantize to 1/128 steps before PNG save to eliminate incompressible float LSB static while keeping crisp 512px detail
    arr = np.clip(rgba_float[::-1, :, :], 0.0, 1.0)
    arr = (np.round(arr * 128.0) / 128.0).astype(np.float32)
    arr[:, :, 3] = 1.0
    img.pixels.foreach_set(arr.ravel())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)

    loaded = bpy.data.images.load(path, check_existing=True)
    loaded.colorspace_settings.name = 'Non-Color' if is_data else 'sRGB'
    return loaded


def height_to_normal_rgba(height_field, strength=2.4):
    """Computes a seamless tileable 512x512 tangent-space normal map [0..1] from a 2D heightfield."""
    dh_dx = (np.roll(height_field, -1, axis=1) - np.roll(height_field, 1, axis=1)) * 0.5 * strength
    dh_dy = (np.roll(height_field, -1, axis=0) - np.roll(height_field, 1, axis=0)) * 0.5 * strength
    nx = -dh_dx
    ny = -dh_dy
    nz = np.ones_like(height_field)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    r = nx * inv_len * 0.5 + 0.5
    g = ny * inv_len * 0.5 + 0.5
    b = nz * inv_len * 0.5 + 0.5
    a = np.ones_like(height_field)
    return np.stack([r, g, b, a], axis=-1)


def generate_procedural_textures():
    """Generates rich 512x512 baked military weathered PBR maps packed into riptide_weapons.glb."""
    rng = np.random.default_rng(202630)
    tex = {}
    N = 512
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N

    macro_noise = _tileable_fbm(rng, N, power=1.9, min_freq=2.0, max_freq=24.0)
    mid_noise = _tileable_fbm(rng, N, power=1.55, min_freq=8.0, max_freq=64.0)
    micro_grain = _tileable_fbm(rng, N, power=1.35, min_freq=18.0, max_freq=84.0)
    scratches = _scratch_field(rng, N, count=76)

    # Directional anisotropic CNC horizontal brush streaks + subtle circular end-mill toolpaths
    brush_base = _tileable_fbm(rng, N, power=1.3, min_freq=10.0, max_freq=96.0)
    streak = np.zeros((N, N), dtype=np.float32)
    for shift in range(-10, 11):
        streak += np.roll(brush_base, shift * 2, axis=1) * math.exp(-(shift * shift) / 30.0)
    streak /= 8.2
    endmill = 0.08 * np.sin(2.0 * math.pi * (y * 38.0 + 0.18 * np.sin(2.0 * math.pi * x * 3.0)))

    # Machined billet trim grooves (horizontal & vertical panel recesses -> cavity oil/carbon grime + worn bevel edges!)
    groove_y = np.exp(-((np.sin(math.pi * y * 4.0)) ** 2) * 190.0)
    groove_x = np.exp(-((np.sin(math.pi * x * 2.0)) ** 2) * 220.0) * 0.65
    cavity_grime = np.clip((groove_y + groove_x) * (0.65 + 0.35 * macro_noise) + np.maximum(0.0, -macro_noise) * 0.32, 0.0, 1.0)

    # Raised bevel ridges adjacent to machined grooves -> silver anodized edge-wear highlights!
    ridge_y = np.exp(-((np.abs(np.sin(math.pi * y * 4.0)) - 0.11) ** 2) * 420.0)
    ridge_x = np.exp(-((np.abs(np.sin(math.pi * x * 2.0)) - 0.09) ** 2) * 460.0) * 0.6
    edge_wear = np.clip(
        (ridge_y + ridge_x) * np.clip(0.45 + 0.75 * mid_noise, 0.0, 1.0) * 0.72 + scratches * 0.82,
        0.0, 1.0
    )

    # Laser-etched white military rail & caliber markings mask (512x512 crisp bitmap stencils)
    laser_gm = np.zeros((N, N), dtype=np.float32)
    _stamp_stencil(laser_gm, "T2   T4   T6   T8   T10   T12   T14", 16, 44, scale=2, spacing=1, strength=0.82)
    _stamp_stencil(laser_gm, "CAL 5.56X45 NATO // MOD-3 TAC", 22, 186, scale=2, spacing=1, strength=0.76)
    _stamp_stencil(laser_gm, "SAFE // SEMI // AUTO   LOT 07-82", 180, 314, scale=2, spacing=1, strength=0.72)
    # Alignment witness ticks along rail band
    for tx in range(12, N, 32):
        laser_gm[34:41, tx:tx + 2] = 0.75

    # --- A. Type-III Hard-Coat Anodized Gunmetal (512x512) ---
    h_metal = streak * 0.46 + micro_grain * 0.18 + endmill - cavity_grime * 0.52 + scratches * 0.28 - laser_gm * 0.12
    base_gm_r = 0.175 + streak * 0.032 + macro_noise * 0.018
    base_gm_g = 0.204 + streak * 0.034 + macro_noise * 0.019
    base_gm_b = 0.232 + streak * 0.037 + macro_noise * 0.021
    # Apply recessed oil/carbon darkening, bright silver 7075-T6 edge-wear, and crisp white/silver laser markings
    gm_r = base_gm_r * (1.0 - 0.46 * cavity_grime) * (1.0 - edge_wear * 0.65) + 0.70 * (edge_wear * 0.65)
    gm_g = base_gm_g * (1.0 - 0.47 * cavity_grime) * (1.0 - edge_wear * 0.65) + 0.74 * (edge_wear * 0.65)
    gm_b = base_gm_b * (1.0 - 0.45 * cavity_grime) * (1.0 - edge_wear * 0.65) + 0.78 * (edge_wear * 0.65)
    gm_r = gm_r * (1.0 - laser_gm * 0.58) + 0.84 * (laser_gm * 0.58)
    gm_g = gm_g * (1.0 - laser_gm * 0.58) + 0.86 * (laser_gm * 0.58)
    gm_b = gm_b * (1.0 - laser_gm * 0.58) + 0.88 * (laser_gm * 0.58)
    tex['gunmetal_albedo'] = save_rgba_png(
        "gunmetal_albedo",
        np.stack([gm_r, gm_g, gm_b, np.ones((N, N), dtype=np.float32)], axis=-1),
        is_data=False
    )
    gm_rough = np.clip(
        0.31 - streak * 0.04 + cavity_grime * 0.14 - edge_wear * 0.15 + np.abs(micro_grain) * 0.04,
        0.14, 0.56
    )
    gm_metal = np.clip(0.89 + edge_wear * 0.09 - cavity_grime * 0.16, 0.68, 0.99)
    tex['gunmetal_mr'] = save_rgba_png(
        "gunmetal_mr",
        np.stack([gm_rough, gm_rough, gm_metal, np.ones_like(gm_rough)], axis=-1),
        is_data=True
    )
    tex['gunmetal_norm'] = save_rgba_png("gunmetal_norm", height_to_normal_rgba(h_metal, strength=2.15), is_data=True)

    # --- B. Parkerized Ordnance Steel & DLC Slide Steel (512x512) ---
    st_wear = np.clip(edge_wear * 0.75 + scratches * 0.55, 0.0, 1.0)
    st_base = 0.112 + micro_grain * 0.022 + macro_noise * 0.016 + streak * 0.014
    st_r = st_base * (1.0 - 0.42 * cavity_grime) * (1.0 - st_wear * 0.52) + 0.64 * (st_wear * 0.52)
    st_g = (st_base + 0.013) * (1.0 - 0.42 * cavity_grime) * (1.0 - st_wear * 0.52) + 0.67 * (st_wear * 0.52)
    st_b = (st_base + 0.028) * (1.0 - 0.40 * cavity_grime) * (1.0 - st_wear * 0.52) + 0.72 * (st_wear * 0.52)
    tex['steel_albedo'] = save_rgba_png(
        "steel_albedo",
        np.stack([st_r, st_g, st_b, np.ones((N, N), dtype=np.float32)], axis=-1),
        is_data=False
    )
    st_rough = np.clip(0.37 + micro_grain * 0.06 + cavity_grime * 0.12 - st_wear * 0.18, 0.16, 0.60)
    st_metal = np.clip(0.86 + st_wear * 0.12 - cavity_grime * 0.14, 0.65, 0.99)
    tex['steel_mr'] = save_rgba_png(
        "steel_mr",
        np.stack([st_rough, st_rough, st_metal, np.ones_like(st_rough)], axis=-1),
        is_data=True
    )

    # --- C. Burnt-Bronze DDC Alloy & Weathered FDE Cerakote w/ Military Stencils (512x512) ---
    br_wear = np.clip(edge_wear * 0.55, 0.0, 1.0)
    br_r = (0.615 + streak * 0.042 + macro_noise * 0.02) * (1.0 - 0.32 * cavity_grime) + br_wear * 0.16
    br_g = (0.478 + streak * 0.034 + macro_noise * 0.016) * (1.0 - 0.32 * cavity_grime) + br_wear * 0.18
    br_b = (0.312 + streak * 0.025 + macro_noise * 0.012) * (1.0 - 0.30 * cavity_grime) + br_wear * 0.22
    tex['bronze_albedo'] = save_rgba_png(
        "bronze_albedo",
        np.stack([br_r, br_g, br_b, np.ones((N, N), dtype=np.float32)], axis=-1),
        is_data=False
    )

    laser_fde = np.zeros((N, N), dtype=np.float32)
    _stamp_stencil(laser_fde, "MIL-STD-1913 // 7.62 NATO", 24, 62, scale=2, spacing=1, strength=0.72)
    _stamp_stencil(laser_fde, "CAGE 8R302 // CERAKOTE H-265", 164, 248, scale=2, spacing=1, strength=0.68)
    fde_soot = np.clip(cavity_grime * 0.85 + np.maximum(0.0, -mid_noise) * 0.22, 0.0, 1.0)
    fde_chip = np.clip(edge_wear * 0.48, 0.0, 1.0)
    fde_r = (0.608 + macro_noise * 0.028 + micro_grain * 0.014) * (1.0 - 0.36 * fde_soot) * (1.0 - fde_chip * 0.4) + 0.56 * (fde_chip * 0.4)
    fde_g = (0.520 + macro_noise * 0.024 + micro_grain * 0.012) * (1.0 - 0.37 * fde_soot) * (1.0 - fde_chip * 0.4) + 0.58 * (fde_chip * 0.4)
    fde_b = (0.392 + macro_noise * 0.019 + micro_grain * 0.010) * (1.0 - 0.38 * fde_soot) * (1.0 - fde_chip * 0.4) + 0.61 * (fde_chip * 0.4)
    fde_r = fde_r * (1.0 - laser_fde * 0.42) + 0.88 * (laser_fde * 0.42)
    fde_g = fde_g * (1.0 - laser_fde * 0.42) + 0.86 * (laser_fde * 0.42)
    fde_b = fde_b * (1.0 - laser_fde * 0.42) + 0.80 * (laser_fde * 0.42)
    tex['fde_albedo'] = save_rgba_png(
        "fde_albedo",
        np.stack([fde_r, fde_g, fde_b, np.ones((N, N), dtype=np.float32)], axis=-1),
        is_data=False
    )

    # --- D. High-Frequency 45-Deg Diamond Knurled / Laser-Stippled Polymer (512x512) ---
    knurl_freq = 44.0
    ku = (x + y) * knurl_freq
    kv = (x - y) * knurl_freq
    diamond_pyr = (1.0 - np.abs(2.0 * (ku - np.floor(ku)) - 1.0)) * (1.0 - np.abs(2.0 * (kv - np.floor(kv)) - 1.0))
    stipple_h = diamond_pyr * 0.82 + micro_grain * 0.14 - groove_y * 0.35
    poly_v = 0.122 + diamond_pyr * 0.028 + macro_noise * 0.014 - cavity_grime * 0.025
    tex['poly_albedo'] = save_rgba_png(
        "poly_albedo",
        np.stack([poly_v * 0.96, poly_v * 1.02, poly_v * 1.09, np.ones((N, N), dtype=np.float32)], axis=-1),
        is_data=False
    )
    poly_rough = np.clip(0.70 - diamond_pyr * 0.14 + micro_grain * 0.05, 0.44, 0.88)
    poly_metal = np.full((N, N), 0.04, dtype=np.float32)
    tex['poly_mr'] = save_rgba_png(
        "poly_mr",
        np.stack([poly_rough, poly_rough, poly_metal, np.ones_like(poly_rough)], axis=-1),
        is_data=True
    )
    tex['poly_norm'] = save_rgba_png("poly_norm", height_to_normal_rgba(stipple_h, strength=2.65), is_data=True)

    # --- E. COD Multicam / Slate-Olive Ripstop Tactical Cloth Sleeve w/ Double-Needle Seam Stitching (512x512) ---
    rx_grid = np.exp(-((np.sin(math.pi * x * 42.0)) ** 2) * 34.0)
    ry_grid = np.exp(-((np.sin(math.pi * y * 42.0)) ** 2) * 34.0)
    twill_fine = 0.18 * np.sin(2.0 * math.pi * (x * 168.0 + y * 168.0))
    # Double-needle tactical seam lines + dashed thread stitches at y = 0.25 and y = 0.75
    seam_band = np.exp(-((np.sin(math.pi * y * 2.0)) ** 2) * 420.0)
    stitch_row1 = np.exp(-(((y * N - 122.0) % 256.0 - 4.0) ** 2) / 1.8)
    stitch_row2 = np.exp(-(((y * N - 134.0) % 256.0 - 4.0) ** 2) / 1.8)
    stitch_dash = np.clip(np.sin(math.pi * x * 96.0), 0.0, 1.0) ** 1.6
    stitches = (stitch_row1 + stitch_row2) * stitch_dash

    rip_h = np.maximum(rx_grid, ry_grid) * 0.45 + twill_fine - seam_band * 0.65 + stitches * 0.85
    # Layered Slate / Olive / Coyote tactical camo blotches
    camo_a = (macro_noise + 0.35 * mid_noise) > 0.16
    camo_b = (macro_noise - 0.30 * mid_noise) < -0.22
    rip_r = np.where(camo_a, 0.268, np.where(camo_b, 0.172, 0.218)) + rip_h * 0.022 + stitches * 0.08 - seam_band * 0.05
    rip_g = np.where(camo_a, 0.292, np.where(camo_b, 0.205, 0.256)) + rip_h * 0.024 + stitches * 0.08 - seam_band * 0.05
    rip_b = np.where(camo_a, 0.242, np.where(camo_b, 0.212, 0.244)) + rip_h * 0.022 + stitches * 0.07 - seam_band * 0.05
    tex['ripstop_albedo'] = save_rgba_png(
        "ripstop_albedo",
        np.stack([rip_r, rip_g, rip_b, np.ones((N, N), dtype=np.float32)], axis=-1),
        is_data=False
    )
    rip_rough = np.clip(0.80 - rip_h * 0.07 - stitches * 0.12, 0.58, 0.92)
    tex['ripstop_mr'] = save_rgba_png(
        "ripstop_mr",
        np.stack([rip_rough, rip_rough, np.full((N, N), 0.03, dtype=np.float32), np.ones_like(rip_rough)], axis=-1),
        is_data=True
    )
    tex['ripstop_norm'] = save_rgba_png("ripstop_norm", height_to_normal_rgba(rip_h, strength=2.2), is_data=True)

    # --- F. Goatskin Tactical Glove Leather w/ Stitching & 2x2 Twill Carbon-Fiber Hard-Knuckle Weave (512x512) ---
    # Pebbled leather grain + breathable micro-pores + stitched palm panel seams
    pebble = np.sin(2.0 * math.pi * (x * 42.0 + mid_noise * 0.85)) * np.cos(2.0 * math.pi * (y * 42.0 - mid_noise * 0.85))
    pores = np.exp(-(((x * 28.0 - np.floor(x * 28.0) - 0.5) ** 2 + (y * 28.0 - np.floor(y * 28.0) - 0.5) ** 2) * 24.0))
    leather_h = pebble * 0.36 - pores * 0.42 + stitches * 0.75 - seam_band * 0.45 + macro_noise * 0.15
    l_wear = np.clip(0.5 + 0.5 * macro_noise, 0.0, 1.0) * 0.035
    l_r = 0.105 + l_wear + pebble * 0.012 + stitches * 0.09
    l_g = 0.112 + l_wear + pebble * 0.012 + stitches * 0.09
    l_b = 0.120 + l_wear * 1.05 + pebble * 0.013 + stitches * 0.08
    tex['leather_albedo'] = save_rgba_png(
        "leather_albedo",
        np.stack([l_r, l_g, l_b, np.ones((N, N), dtype=np.float32)], axis=-1),
        is_data=False
    )
    l_rough = np.clip(0.56 - l_wear * 2.2 + pores * 0.12 - pebble * 0.05, 0.38, 0.78)
    tex['leather_mr'] = save_rgba_png(
        "leather_mr",
        np.stack([l_rough, l_rough, np.full((N, N), 0.04, dtype=np.float32), np.ones_like(l_rough)], axis=-1),
        is_data=True
    )
    tex['leather_norm'] = save_rgba_png("leather_norm", height_to_normal_rgba(leather_h, strength=2.1), is_data=True)

    # 2x2 Twill Carbon-Fiber Hard-Knuckle Armor Shell (512x512)
    cf_x = np.floor(x * 64.0)
    cf_y = np.floor(y * 64.0)
    diag = ((cf_x + cf_y) % 4.0) < 2.0
    tow_u = np.sin(math.pi * ((x * 64.0) % 1.0))
    tow_v = np.sin(math.pi * ((y * 64.0) % 1.0))
    twill_h = np.where(diag, tow_u * 0.55, -tow_v * 0.55).astype(np.float32) + scratches * 0.25
    cf_sheen = np.where(diag, 0.052, -0.036).astype(np.float32) + scratches * 0.18
    tex['carbon_albedo'] = save_rgba_png(
        "carbon_albedo",
        np.stack([
            0.128 + cf_sheen,
            0.144 + cf_sheen * 1.04,
            0.162 + cf_sheen * 1.08,
            np.ones((N, N), dtype=np.float32),
        ], axis=-1),
        is_data=False
    )
    cf_rough = np.clip(np.where(diag, 0.26, 0.38).astype(np.float32) - scratches * 0.08, 0.16, 0.48)
    cf_metal = np.full((N, N), 0.28, dtype=np.float32)
    tex['carbon_mr'] = save_rgba_png(
        "carbon_mr",
        np.stack([cf_rough, cf_rough, cf_metal, np.ones_like(cf_rough)], axis=-1),
        is_data=True
    )
    tex['carbon_norm'] = save_rgba_png("carbon_norm", height_to_normal_rgba(twill_h, strength=2.3), is_data=True)

    return tex


# ==============================================================================
# 2. GLTF 2.0 PRINCIPLED BSDF MATERIAL FACTORY
# ==============================================================================
def make_textured_mat(name, albedo_img, mr_img=None, norm_img=None, norm_scale=0.72,
                      metallic=0.5, roughness=0.5, backface_cull=True):
    mat = bpy.data.materials.new(name=name)
    mat.use_backface_culling = backface_cull
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')

    tc = nt.nodes.new('ShaderNodeTexImage')
    tc.image = albedo_img
    nt.links.new(tc.outputs['Color'], bsdf.inputs['Base Color'])

    if mr_img is not None:
        tmr = nt.nodes.new('ShaderNodeTexImage')
        tmr.image = mr_img
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(tmr.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    else:
        bsdf.inputs['Metallic'].default_value = metallic
        bsdf.inputs['Roughness'].default_value = roughness

    if norm_img is not None:
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = norm_img
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = norm_scale
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])

    return mat


def make_solid_mat(name, color=(0.5, 0.5, 0.5), metallic=0.8, roughness=0.3,
                   alpha=1.0, emissive=None, emissive_strength=1.0, backface_cull=True):
    mat = bpy.data.materials.new(name=name)
    mat.use_backface_culling = backface_cull and (alpha >= 0.999)
    if alpha < 0.999:
        if hasattr(mat, 'surface_render_method'):
            mat.surface_render_method = 'BLENDED'
        if hasattr(mat, 'blend_method'):
            mat.blend_method = 'BLEND'
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, alpha)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Alpha'].default_value = alpha
    if emissive is not None:
        bsdf.inputs['Emission Color'].default_value = (*emissive, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emissive_strength
    return mat


def build_material_palette(tex):
    return {
        # 512x512 Baked Weathered COD Military PBR Materials
        'gunmetal': make_textured_mat(
            'MAT_ANODIZED_GUNMETAL', tex['gunmetal_albedo'], tex['gunmetal_mr'], tex['gunmetal_norm'], norm_scale=0.68
        ),
        'steel': make_textured_mat(
            'MAT_PARKERIZED_STEEL', tex['steel_albedo'], tex['steel_mr'], tex['gunmetal_norm'], norm_scale=0.48
        ),
        'fde_metal': make_textured_mat(
            'MAT_CERAKOTE_FDE', tex['fde_albedo'], tex['steel_mr'], tex['gunmetal_norm'], norm_scale=0.45
        ),
        'fde_poly': make_textured_mat(
            'MAT_POLYMER_FDE', tex['fde_albedo'], tex['poly_mr'], tex['poly_norm'], norm_scale=0.82
        ),
        'poly_black': make_textured_mat(
            'MAT_POLYMER_STIPPLE', tex['poly_albedo'], tex['poly_mr'], tex['poly_norm'], norm_scale=0.88
        ),
        'bronze': make_textured_mat(
            'MAT_ANODIZED_BRONZE', tex['bronze_albedo'], tex['gunmetal_mr'], tex['gunmetal_norm'], norm_scale=0.52
        ),
        'ripstop': make_textured_mat(
            'MAT_RIPSTOP_SLEEVE', tex['ripstop_albedo'], tex['ripstop_mr'], tex['ripstop_norm'], norm_scale=0.85
        ),
        'leather': make_textured_mat(
            'MAT_GLOVE_LEATHER', tex['leather_albedo'], tex['leather_mr'], tex['leather_norm'], norm_scale=0.80
        ),
        'carbon': make_textured_mat(
            'MAT_CARBON_WEAVE', tex['carbon_albedo'], tex['carbon_mr'], tex['carbon_norm'], norm_scale=0.82
        ),
        # Precision Metallic Accents, Ordnance Brass, & Operator Sleeves
        'chrome': make_solid_mat('MAT_CHROME_BOLT', (0.80, 0.83, 0.87), metallic=0.97, roughness=0.16),
        'titanium': make_solid_mat('MAT_TITANIUM_SLATE', (0.38, 0.43, 0.47), metallic=0.92, roughness=0.25),
        'brass': make_solid_mat('MAT_BRASS_CARTRIDGE', (0.92, 0.72, 0.29), metallic=0.96, roughness=0.19),
        'copper': make_solid_mat('MAT_COPPER_FMJ', (0.86, 0.46, 0.25), metallic=0.94, roughness=0.22),
        'shell_crimson': make_solid_mat('MAT_SHELL_CRIMSON', (0.78, 0.11, 0.12), metallic=0.06, roughness=0.38),
        'rubber': make_solid_mat('MAT_TACTICAL_RUBBER', (0.088, 0.095, 0.104), metallic=0.03, roughness=0.86),
        'bore_black': make_solid_mat('MAT_BORE_VOID', (0.018, 0.020, 0.024), metallic=0.15, roughness=0.92),
        'orange_anod': make_solid_mat('MAT_ANODIZED_ORANGE', (0.92, 0.43, 0.11), metallic=0.89, roughness=0.24),
        'gold_trim': make_solid_mat('MAT_GOLD_ARMOR_TRIM', (0.95, 0.74, 0.24), metallic=0.94, roughness=0.20, emissive=(0.14, 0.09, 0.01)),
        'med_sleeve': make_solid_mat('MAT_SLEEVE_MEDICAL', (0.19, 0.29, 0.27), metallic=0.06, roughness=0.76),
        'recon_sleeve': make_solid_mat('MAT_SLEEVE_RECON', (0.18, 0.25, 0.29), metallic=0.08, roughness=0.74),
        'assault_sleeve': make_solid_mat('MAT_SLEEVE_ASSAULT', (0.28, 0.23, 0.19), metallic=0.07, roughness=0.76),
        # True 3D See-Through Collimator Optics & Translucent Lenses (Exact Contract Names!)
        'optic_glass_clear': make_solid_mat(
            'MAT_Optic_Glass', (0.38, 0.86, 0.96), metallic=0.12, roughness=0.04,
            alpha=0.09, emissive=(0.02, 0.09, 0.12), backface_cull=False
        ),
        'reticle_3d': make_solid_mat(
            'MAT_Reticle', (1.0, 0.20, 0.06), metallic=0.05, roughness=0.08,
            alpha=0.94, emissive=(1.0, 0.24, 0.06), emissive_strength=2.2, backface_cull=False
        ),
        'glow_tritium': make_solid_mat(
            'MAT_Tritium', (0.24, 1.0, 0.46), metallic=0.08, roughness=0.14,
            emissive=(0.26, 1.0, 0.46), emissive_strength=1.8
        ),
        'glass_cyan': make_solid_mat(
            'MAT_OPTIC_GLASS_CYAN', (0.14, 0.78, 0.96), metallic=0.18, roughness=0.05,
            alpha=0.34, emissive=(0.05, 0.28, 0.36), backface_cull=False
        ),
        'glass_ruby': make_solid_mat(
            'MAT_OPTIC_GLASS_RUBY', (0.96, 0.34, 0.12), metallic=0.28, roughness=0.06,
            alpha=0.50, emissive=(0.30, 0.07, 0.02), backface_cull=False
        ),
        'glass_window': make_solid_mat(
            'MAT_PMAG_WINDOW', (0.16, 0.18, 0.20), metallic=0.08, roughness=0.11,
            alpha=0.32, backface_cull=False
        ),
        'glass_emerald': make_solid_mat(
            'MAT_MED_GLASS_EMERALD', (0.16, 0.94, 0.70), metallic=0.12, roughness=0.06,
            alpha=0.38, emissive=(0.08, 0.42, 0.30), backface_cull=False
        ),
        'glow_red': make_solid_mat('MAT_GLOW_RETICLE_RED', (1.0, 0.22, 0.09), metallic=0.1, roughness=0.12, emissive=(1.0, 0.22, 0.08), backface_cull=False),
        'glow_cyan': make_solid_mat('MAT_GLOW_HOLO_CYAN', (0.30, 0.95, 1.0), metallic=0.1, roughness=0.12, emissive=(0.30, 0.95, 1.0), backface_cull=False),
        'glow_emerald': make_solid_mat('MAT_GLOW_BIO_EMERALD', (0.28, 1.0, 0.75), metallic=0.1, roughness=0.14, emissive=(0.28, 1.0, 0.75)),
        'glow_orange': make_solid_mat('MAT_GLOW_EXO_ORANGE', (1.0, 0.56, 0.14), metallic=0.1, roughness=0.15, emissive=(1.0, 0.56, 0.14)),
    }


# ==============================================================================
# 3. CC0 OPEN-SOURCE MESH IMPORTER + HARD-SURFACE CNC BMESH HELPERS
# ==============================================================================
_TMP_COUNTER = 0
_CC0_BMESH_CACHE = {}


def _next_id(prefix="p"):
    global _TMP_COUNTER
    _TMP_COUNTER += 1
    return f"_{prefix}_{_TMP_COUNTER}"


def apply_box_uv(mesh, scale=4.5):
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_data = mesh.uv_layers.active.data
    verts = mesh.vertices
    loops = mesh.loops
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            co = verts[loops[li].vertex_index].co
            if ax >= ay and ax >= az:
                uv_data[li].uv = (co.y * scale, co.z * scale)
            elif ay >= ax and ay >= az:
                uv_data[li].uv = (co.x * scale, co.z * scale)
            else:
                uv_data[li].uv = (co.x * scale, co.y * scale)


def _load_cc0_file_meshes(rel_path, target_subnames=None, decimate_ratio=0.45):
    """Imports a cached CC0 .gltf/.glb once, snapshots requested sub-meshes in world coords, and cleans temporary objects."""
    cache_key = (rel_path, tuple(target_subnames or ()), round(decimate_ratio, 3))
    if cache_key in _CC0_BMESH_CACHE:
        return _CC0_BMESH_CACHE[cache_key]

    full_path = os.path.join(CC0_CACHE_DIR, rel_path)
    if not os.path.exists(full_path):
        try:
            import source_cc0_models
            source_cc0_models.ensure_cc0_cache()
        except Exception as exc:
            print(f"[riptide-weapons] CC0 cache auto-fetch skipped: {exc}")
    if not os.path.exists(full_path):
        _CC0_BMESH_CACHE[cache_key] = []
        return []

    before_objs = set(bpy.data.objects)
    before_meshes = set(bpy.data.meshes)
    before_mats = set(bpy.data.materials)
    before_imgs = set(bpy.data.images)

    bpy.ops.import_scene.gltf(filepath=full_path)
    bpy.context.view_layer.update()
    new_objs = [o for o in bpy.data.objects if o not in before_objs]

    extracted = []
    deps = bpy.context.evaluated_depsgraph_get()
    for obj in new_objs:
        if obj.type != 'MESH':
            continue
        base_nm = obj.name.split('.')[0]
        if target_subnames is not None and not any((t == obj.name or t == base_nm or obj.name.startswith(t)) for t in target_subnames):
            continue

        if decimate_ratio < 0.99 and len(obj.data.polygons) > 350:
            dec = obj.modifiers.new(name="CC0Dec", type='DECIMATE')
            dec.ratio = decimate_ratio
            bpy.context.view_layer.update()
            deps = bpy.context.evaluated_depsgraph_get()

        eo = obj.evaluated_get(deps)
        tm = bpy.data.meshes.new_from_object(eo)
        tm.transform(obj.matrix_world)
        verts = [tuple(v.co) for v in tm.vertices]
        faces = [tuple(p.vertices) for p in tm.polygons if len(p.vertices) >= 3]
        bpy.data.meshes.remove(tm)
        extracted.append((base_nm, verts, faces))

    # Clean up all temporary imported Blender datablocks so main scene stays spotless
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m not in before_meshes and m.users == 0:
            bpy.data.meshes.remove(m)
    for mt in list(bpy.data.materials):
        if mt not in before_mats and mt.users == 0:
            bpy.data.materials.remove(mt)
    for im in list(bpy.data.images):
        if im not in before_imgs and im.users == 0:
            bpy.data.images.remove(im)

    _CC0_BMESH_CACHE[cache_key] = extracted
    return extracted


def add_cc0_submesh(parts, rel_path, subnames, mat, pre_offset=(0, 0, 0), scale=(1, 1, 1),
                    rot=(0, 0, 0), loc=(0, 0, 0), decimate_ratio=0.45, uv_scale=4.5, clip_z_min=None):
    """Instantiates verified CC0 sub-mesh geometry transformed into Riptide weapon coordinates with baked COD PBR UVs."""
    records = _load_cc0_file_meshes(rel_path, subnames, decimate_ratio=decimate_ratio)
    if not records:
        return False

    pre_v = Vector(pre_offset)
    sc_m = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    tr_m = Matrix.Translation(loc) @ rot_m @ sc_m

    bm = bmesh.new()
    for _, verts, faces in records:
        off = len(bm.verts)
        for vx, vy, vz in verts:
            p = tr_m @ (Vector((vx, vy, vz)) + pre_v)
            if clip_z_min is not None and p.z < clip_z_min:
                p.z = clip_z_min
            bm.verts.new(p)
        bm.verts.ensure_lookup_table()
        for f_idx in faces:
            try:
                f = bm.faces.new([bm.verts[off + i] for i in f_idx])
                f.smooth = True
            except ValueError:
                pass

    if len(bm.faces) == 0:
        bm.free()
        return False

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    parts.append(_finalize_part_obj(bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, uv_scale=uv_scale))
    return True


def _finalize_part_obj(bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, bevel_segs=2, uv_scale=4.5):
    nm = _next_id()
    mesh = bpy.data.meshes.new(nm + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    apply_box_uv(mesh, scale=uv_scale)

    obj = bpy.data.objects.new(nm, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    if rot != (0, 0, 0):
        obj.rotation_euler = rot
    obj.data.materials.append(mat)
    if bevel > 0.0:
        mod = obj.modifiers.new(name="Bevel", type='BEVEL')
        mod.width = bevel
        mod.segments = bevel_segs
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(32)
    return obj


def add_box(parts, mat, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0022, segs=None,
            taper_top_x=1.0, taper_top_y=1.0, shear_y_top=0.0, shear_z_front=0.0, uv_scale=4.5):
    """Creates a precision CNC quad box with optional billet taper/shear and smooth chamfer bevels."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        if z > 0:
            x *= taper_top_x
            y *= taper_top_y
            y += shear_y_top / max(sy, 1e-5)
        if y > 0:
            z += shear_z_front / max(sz, 1e-5)
        v.co.x = x * sx
        v.co.y = y * sy
        v.co.z = z * sz
    effective_bevel = bevel if (bevel >= 0.0014 and min(size) >= 0.009) else 0.0
    eff_segs = segs if segs is not None else (2 if max(size) >= 0.09 and min(size) >= 0.020 else 1)
    parts.append(_finalize_part_obj(bm, mat, loc=loc, rot=rot, bevel=effective_bevel, bevel_segs=eff_segs, uv_scale=uv_scale))


def add_cyl(parts, mat, r1, r2, length, loc=(0, 0, 0), axis='Y', verts=16,
            rot=None, scale=(1, 1, 1), bevel=0.0, uv_scale=4.5):
    """Creates a cylinder/cone aligned cleanly along 'X', 'Y' (barrel axis), or 'Z' (vertical)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=r1, radius2=r2, depth=length)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    if axis == 'Y':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'), verts=bm.verts)
    elif axis == 'X':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'), verts=bm.verts)
    for f in bm.faces:
        f.smooth = True
    parts.append(_finalize_part_obj(bm, mat, loc=loc, rot=rot or (0, 0, 0), bevel=0.0, bevel_segs=1, uv_scale=uv_scale))


def add_tube(parts, mat, r_out1, r_out2, r_in, length, loc=(0, 0, 0), axis='Y',
             verts=20, rot=None, bevel=0.0, uv_scale=4.5):
    """Creates a true hollow machined tube (outer wall + inner bore + front/rear annular faces)."""
    bm = bmesh.new()
    half = length * 0.5
    rings = []
    specs = [(-half, r_out1), (half, r_out2), (half, r_in), (-half, r_in)]
    for z_pos, rad in specs:
        ring = []
        for i in range(verts):
            ang = (i / verts) * math.pi * 2.0
            ring.append(bm.verts.new((math.cos(ang) * rad, math.sin(ang) * rad, z_pos)))
        rings.append(ring)

    for r_idx in range(4):
        r_a = rings[r_idx]
        r_b = rings[(r_idx + 1) % 4]
        is_cap = r_idx in (1, 3)
        for i in range(verts):
            ni = (i + 1) % verts
            f = bm.faces.new([r_a[i], r_a[ni], r_b[ni], r_b[i]])
            f.smooth = not is_cap

    if axis == 'Y':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'), verts=bm.verts)
        bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='Y')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    elif axis == 'X':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'), verts=bm.verts)

    parts.append(_finalize_part_obj(bm, mat, loc=loc, rot=rot or (0, 0, 0), bevel=0.0, bevel_segs=1, uv_scale=uv_scale))


def add_torus_ring(parts, mat, major_r, minor_r, loc=(0, 0, 0), axis='Z', maj_seg=20, min_seg=6, uv_scale=4.0):
    maj_seg = min(maj_seg, 24)
    min_seg = min(min_seg, 8)
    bm = bmesh.new()
    rings = []
    for i in range(maj_seg):
        a = (i / maj_seg) * math.pi * 2.0
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(min_seg):
            b = (j / min_seg) * math.pi * 2.0
            r = major_r + math.cos(b) * minor_r
            z = math.sin(b) * minor_r
            ring.append(bm.verts.new((ca * r, sa * r, z)))
        rings.append(ring)
    for i in range(maj_seg):
        r0 = rings[i]
        r1 = rings[(i + 1) % maj_seg]
        for j in range(min_seg):
            nj = (j + 1) % min_seg
            f = bm.faces.new([r0[j], r1[j], r1[nj], r0[nj]])
            f.smooth = True
    if axis == 'Y':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'), verts=bm.verts)
    elif axis == 'X':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'), verts=bm.verts)
    parts.append(_finalize_part_obj(bm, mat, loc=loc, bevel=0.0, uv_scale=uv_scale))


def add_loft_path(parts, mat, stations, segs=12, cap_ends=True, rect_power=1.0, uv_scale=3.8):
    segs = min(segs, 14)
    bm = bmesh.new()
    pts = [Vector(s[0]) for s in stations]
    n_st = len(stations)
    tangents = []
    for i in range(n_st):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n_st - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        tangents.append(t)

    t0 = tangents[0]
    up_ref = Vector((0, 0, 1)) if abs(t0.z) < 0.92 else Vector((1, 0, 0))
    normal = (up_ref - t0 * up_ref.dot(t0)).normalized()
    binormal = t0.cross(normal).normalized()

    ring_verts = []
    for i, (pt, rx, rz) in enumerate(stations):
        t = tangents[i]
        if i > 0:
            rot_q = tangents[i - 1].rotation_difference(t)
            normal = (rot_q @ normal).normalized()
            binormal = t.cross(normal).normalized()
            normal = binormal.cross(t).normalized()

        rv = []
        for s in range(segs):
            ang = (s / segs) * math.pi * 2.0
            ca, sa = math.cos(ang), math.sin(ang)
            if rect_power != 1.0:
                ca = math.copysign(abs(ca) ** rect_power, ca)
                sa = math.copysign(abs(sa) ** rect_power, sa)
            pos = Vector(pt) + binormal * (ca * rx) + normal * (sa * rz)
            rv.append(bm.verts.new(pos))
        ring_verts.append(rv)

    for r in range(n_st - 1):
        r0, r1 = ring_verts[r], ring_verts[r + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new([r0[s], r0[ns], r1[ns], r1[s]])
            f.smooth = True

    if cap_ends:
        f0 = bm.faces.new(list(reversed(ring_verts[0])))
        f1 = bm.faces.new(ring_verts[-1])
        f0.smooth = False
        f1.smooth = False

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    parts.append(_finalize_part_obj(bm, mat, bevel=0.0, uv_scale=uv_scale))


def add_picatinny_rail(parts, mat_rail, mat_dark, y_start, y_end, z_top, width=0.0212):
    """Models a NATO STANAG 4694 / MIL-STD-1913 Picatinny rail with beveled dovetail spine and chamfered recoil lugs."""
    length = y_end - y_start
    y_mid = (y_start + y_end) * 0.5
    add_box(parts, mat_dark, (width * 0.84, length, 0.0052), (0, y_mid, z_top - 0.0064), bevel=0.0008, segs=1)
    step = 0.0108
    count = max(2, int(length / step))
    span = (count - 1) * step
    y0 = y_mid - span * 0.5
    for i in range(count):
        ty = y0 + i * step
        add_box(
            parts, mat_rail, (width, 0.0058, 0.0040), (0, ty, z_top - 0.0020),
            bevel=0.0, taper_top_x=0.84, taper_top_y=0.92
        )


def add_mlok_handguard(parts, mat_body, mat_slot, y_start, y_end, z_center=0.018,
                       width=0.048, height=0.056, slots=5):
    """Models an octagonal CNC M-LOK free-float handguard with hollow bore, QD sling sockets & ventilated M-LOK bays."""
    length = y_end - y_start
    y_mid = (y_start + y_end) * 0.5
    add_tube(parts, mat_body, width * 0.50, width * 0.49, width * 0.34, length, (0, y_mid, z_center), axis='Y', verts=8)
    add_box(parts, mat_body, (0.0235, length, 0.024), (0, y_mid, z_center + height * 0.38), bevel=0.0018, segs=2, taper_top_x=0.92)
    bot_h = 0.010
    add_box(parts, mat_body, (0.0225, length * 0.96, bot_h), (0, y_mid, -0.028 + bot_h * 0.5), bevel=0.0015, segs=1)
    # Barrel nut clamping collar + dual Torx cross-locking bolts + anti-rotation tabs + QD sling cups
    add_cyl(parts, mat_body, width * 0.525, width * 0.525, 0.038, (0, y_start + 0.020, z_center), axis='Y', verts=16)
    for bi in range(2):
        by = y_start + 0.011 + bi * 0.016
        add_cyl(parts, mat_slot, 0.0036, 0.0036, width * 0.98, (0, by, -0.020), axis='X', verts=10)
    for sx in (-1, 1):
        add_tube(parts, mat_slot, 0.0068, 0.0068, 0.0044, 0.006, (sx * (width * 0.49), y_start + 0.026, z_center + 0.004), axis='X', verts=14)

    slot_len = min(0.036, (length - 0.056) / max(slots, 1) * 0.68)
    step = (length - 0.058) / max(slots, 1)
    for i in range(slots):
        sy = y_start + 0.045 + (i + 0.5) * step
        for side in (-1, 1):
            add_box(parts, mat_slot, (0.0048, slot_len, 0.0098), (side * (width * 0.485), sy, z_center), bevel=0.0009, segs=1)
            add_box(
                parts, mat_slot, (0.0042, slot_len * 0.82, 0.0074),
                (side * (width * 0.36), sy, z_center + 0.019),
                rot=(0, side * math.radians(-38), 0), bevel=0.0006, segs=1
            )


def add_ergonomic_pistol_grip(parts, mat_grip, mat_dark, y_top=-0.004, z_top=-0.030, rake_deg=21.0, fde_cap=False, mat_cap=None):
    """Models a diamond-stippled COD tactical pistol grip with beavertail tang & finger grooves."""
    rake = math.radians(-rake_deg)
    stations = [
        ((0, y_top + 0.004, z_top + 0.006), 0.0156, 0.025),
        ((0, y_top - 0.004, z_top - 0.022), 0.0164, 0.0242),
        ((0, y_top - 0.016, z_top - 0.055), 0.0172, 0.0258),
        ((0, y_top - 0.029, z_top - 0.090), 0.0170, 0.0268),
        ((0, y_top - 0.041, z_top - 0.118), 0.0178, 0.0278),
    ]
    add_loft_path(parts, mat_grip, stations, segs=14, rect_power=0.62, uv_scale=5.2)
    add_box(parts, mat_grip, (0.029, 0.028, 0.034), (0, y_top - 0.022, z_top - 0.004), rot=(rake * 1.15, 0, 0), bevel=0.004, segs=2)
    for fi in range(3):
        t = (fi + 1) / 4.0
        fy = y_top + 0.016 - t * 0.036
        fz = z_top - 0.024 - t * 0.076
        add_box(parts, mat_dark, (0.0315, 0.008, 0.007), (0, fy, fz), rot=(rake, 0, 0), bevel=0.0018, segs=1)
    add_box(
        parts, mat_cap if (fde_cap and mat_cap) else mat_dark,
        (0.0355, 0.055, 0.011), (0, y_top - 0.043, z_top - 0.122),
        rot=(math.radians(-8), 0, 0), bevel=0.0022, segs=2
    )


def _bake_subparts(parts, sub, loc, rot=(0, 0, 0), uv_scale=6.0):
    rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    trans_m = Matrix.Translation(loc) @ rot_m
    deps = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    mat_slots = []
    mat_idx_map = {}
    for o in sub:
        eo = o.evaluated_get(deps)
        tm = bpy.data.meshes.new_from_object(eo)
        tm.transform(trans_m @ o.matrix_world)
        m_name = tm.materials[0].name
        if m_name not in mat_idx_map:
            mat_idx_map[m_name] = len(mat_slots)
            mat_slots.append(tm.materials[0])
        mi = mat_idx_map[m_name]
        off = len(bm.verts)
        for v in tm.vertices:
            bm.verts.new(v.co)
        bm.verts.ensure_lookup_table()
        for p_poly in tm.polygons:
            f = bm.faces.new([bm.verts[off + vi] for vi in p_poly.vertices])
            f.smooth = True
            f.material_index = mi
        bpy.data.meshes.remove(tm)
        bpy.data.objects.remove(o, do_unlink=True)

    nm = _next_id("sub")
    mesh = bpy.data.meshes.new(nm + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    apply_box_uv(mesh, scale=uv_scale)
    obj = bpy.data.objects.new(nm, mesh)
    bpy.context.collection.objects.link(obj)
    for m_slot in mat_slots:
        obj.data.materials.append(m_slot)
    parts.append(obj)


def add_cartridge_556(parts, mat_brass, mat_copper, loc, rot=(0, 0, 0), scale=1.0):
    sub = []
    add_cyl(sub, mat_brass, 0.0048 * scale, 0.0045 * scale, 0.032 * scale, (0, -0.007 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, mat_brass, 0.0045 * scale, 0.0030 * scale, 0.006 * scale, (0, 0.012 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, mat_copper, 0.0029 * scale, 0.0007 * scale, 0.014 * scale, (0, 0.022 * scale, 0), axis='Y', verts=12)
    _bake_subparts(parts, sub, loc, rot=rot, uv_scale=6.0)


def add_shell_12ga(parts, m, loc, rot=(0, 0, 0), scale=1.0):
    sub = []
    add_cyl(sub, m['brass'], 0.0106 * scale, 0.0106 * scale, 0.0024 * scale, (0, 0, 0.0285 * scale), axis='Z', verts=14)
    add_cyl(sub, m['chrome'], 0.0034 * scale, 0.0034 * scale, 0.0012 * scale, (0, 0, 0.0298 * scale), axis='Z', verts=10)
    add_cyl(sub, m['brass'], 0.0099 * scale, 0.0098 * scale, 0.0155 * scale, (0, 0, 0.0200 * scale), axis='Z', verts=14)
    add_cyl(sub, m['shell_crimson'], 0.0095 * scale, 0.0096 * scale, 0.0405 * scale, (0, 0, -0.0078 * scale), axis='Z', verts=14)
    add_cyl(sub, m['bore_black'], 0.0074 * scale, 0.0074 * scale, 0.0016 * scale, (0, 0, -0.0280 * scale), axis='Z', verts=12)
    _bake_subparts(parts, sub, loc, rot=rot, uv_scale=6.5)


def add_belt_linked_round(parts, m, loc, rot=(0, 0, 0), scale=1.05):
    sub = []
    add_cyl(sub, m['brass'], 0.0059 * scale, 0.0059 * scale, 0.0020 * scale, (0, -0.027 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, m['brass'], 0.0056 * scale, 0.0053 * scale, 0.036 * scale, (0, -0.007 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, m['brass'], 0.0053 * scale, 0.0036 * scale, 0.0068 * scale, (0, 0.0144 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, m['copper'], 0.0035 * scale, 0.0008 * scale, 0.0165 * scale, (0, 0.0260 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, m['steel'], 0.0066 * scale, 0.0065 * scale, 0.0100 * scale, (0, -0.0075 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, m['steel'], 0.0063 * scale, 0.0061 * scale, 0.0074 * scale, (0, 0.0052 * scale, 0), axis='Y', verts=12)
    add_box(sub, m['titanium'], (0.0036 * scale, 0.021 * scale, 0.0056 * scale), (-0.0056 * scale, -0.001 * scale, 0), bevel=0.0)
    add_box(sub, m['steel'], (0.0044 * scale, 0.0085 * scale, 0.0095 * scale), (0.001 * scale, -0.001 * scale, 0.0082 * scale), bevel=0.0)
    _bake_subparts(parts, sub, loc, rot=rot, uv_scale=6.5)


def merge_parts_into_node(node_name, parts, sharp_deg=42.0):
    """Bakes all bevels/transforms into a single crisp multi-material mesh with Weighted Normals."""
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
                f.smooth = True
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

    final_mesh = bpy.data.meshes.new(node_name + "_mesh")
    bmesh.ops.triangulate(combined_bm, faces=combined_bm.faces[:])
    combined_bm.normal_update()
    combined_bm.to_mesh(final_mesh)
    combined_bm.free()

    for m in mat_list:
        final_mesh.materials.append(m)

    final_mesh.shade_smooth()
    final_mesh.set_sharp_from_angle(angle=math.radians(sharp_deg))

    final_obj = bpy.data.objects.new(node_name, final_mesh)
    bpy.context.collection.objects.link(final_obj)
    final_obj.location = (0.0, 0.0, 0.0)
    final_obj.rotation_euler = (0.0, 0.0, 0.0)
    final_obj.scale = (1.0, 1.0, 1.0)

    wn = final_obj.modifiers.new(name="WeightedNormal", type='WEIGHTED_NORMAL')
    wn.keep_sharp = True
    wn.weight = 50
    return final_obj


def attach_sockets(weapon_obj, tag, socket_coords):
    for s_name, co in socket_coords.items():
        emp = bpy.data.objects.new(f"{s_name}__{tag}", None)
        emp.empty_display_size = 0.03
        emp.empty_display_type = 'PLAIN_AXES'
        bpy.context.collection.objects.link(emp)
        emp.parent = weapon_obj
        emp.matrix_parent_inverse = Matrix.Identity(4)
        emp.location = co
        emp.rotation_euler = (0.0, 0.0, 0.0)
        emp.scale = (1.0, 1.0, 1.0)


def attach_child_mesh(parent_obj, child_base_name, tag, parts, pivot=(0.0, 0.0, 0.0), sharp_deg=42.0):
    """Parents an articulated child mesh (Anim_Bolt, Anim_Handle, Anim_Mag, Anim_Shell, Arm_L, Arm_R, Reticle_3D) cleanly."""
    if not parts:
        return None
    piv = Vector(pivot)
    if piv.length_squared > 1e-10:
        for o in parts:
            o.location = Vector(o.location) - piv
    bpy.context.view_layer.update()
    child_obj = merge_parts_into_node(f"{child_base_name}__{tag}", parts, sharp_deg=sharp_deg)
    child_obj.parent = parent_obj
    child_obj.matrix_parent_inverse = Matrix.Identity(4)
    child_obj.location = tuple(piv)
    child_obj.rotation_euler = (0.0, 0.0, 0.0)
    child_obj.scale = (1.0, 1.0, 1.0)
    return child_obj


# ==============================================================================
# 4. BUILD 6 COD: MODERN WARFARE FIREARMS + ARTICULATED MECHANICAL NODES
# ==============================================================================
def add_common_receiver_controls(p, m, y_offset=0.0, is_fde=False):
    """Adds bolt catch, ambi fire selector, takedown pins, winter trigger guard, and skeletonized match trigger."""
    ctrl_mat = m['steel']
    pin_mat = m['titanium']
    for py in (-0.062 + y_offset, 0.138 + y_offset):
        add_cyl(p, pin_mat, 0.0043, 0.0043, 0.052, (0, py, -0.016), axis='X', verts=12)
    # Left-side ping-pong bolt-catch upper & lower paddles + pivot boss
    add_box(p, ctrl_mat, (0.006, 0.018, 0.028), (-0.025, 0.062 + y_offset, 0.006), bevel=0.0014)
    add_box(p, pin_mat, (0.0075, 0.012, 0.010), (-0.0255, 0.062 + y_offset, 0.015), bevel=0.001)
    # Right-side fenced magazine catch & knurled button
    add_box(p, m['fde_metal'] if is_fde else m['gunmetal'], (0.0042, 0.046, 0.022), (0.024, 0.082 + y_offset, -0.014), bevel=0.0012)
    add_cyl(p, ctrl_mat, 0.0056, 0.0056, 0.008, (0.0265, 0.078 + y_offset, -0.014), axis='X', verts=14)
    # Ambidextrous 45/90 fire selector levers + crimson fire-mode witness pip
    for sx in (-1, 1):
        add_cyl(p, ctrl_mat, 0.0054, 0.0054, 0.006, (sx * 0.024, -0.014 + y_offset, -0.010), axis='X', verts=12)
        add_box(p, ctrl_mat, (0.0052, 0.025, 0.0072), (sx * 0.0265, -0.005 + y_offset, -0.013), rot=(math.radians(-18), 0, 0), bevel=0.0012)
    add_box(p, m['shell_crimson'], (0.0016, 0.009, 0.0026), (-0.029, -0.005 + y_offset, -0.013), rot=(math.radians(-18), 0, 0), bevel=0.0)

    # Enlarged winter trigger guard + flat-bow Geissele match trigger
    add_box(p, ctrl_mat, (0.015, 0.064, 0.0056), (0, 0.036 + y_offset, -0.062), rot=(math.radians(6), 0, 0), bevel=0.0014)
    add_box(p, ctrl_mat, (0.015, 0.006, 0.024), (0, 0.067 + y_offset, -0.050), rot=(math.radians(-16), 0, 0), bevel=0.001)
    add_loft_path(p, m['titanium'], [
        ((0, 0.038 + y_offset, -0.026), 0.0033, 0.0046),
        ((0, 0.041 + y_offset, -0.041), 0.0031, 0.0043),
        ((0, 0.036 + y_offset, -0.055), 0.0027, 0.0034),
    ], segs=10, rect_power=0.7)


def _add_raptor_charging_handle(anim_h, m, y_base=-0.072, z_pos=0.054, is_fde=False):
    """Builds an articulated Radian Raptor winged T-charging handle + 0.13m internal pull rod for Anim_Handle."""
    wing_mat = m['bronze'] if is_fde else m['titanium']
    add_box(anim_h, m['steel'], (0.011, 0.135, 0.0072), (0, y_base + 0.062, z_pos), bevel=0.0012)
    add_box(anim_h, m['steel'], (0.017, 0.034, 0.0095), (0, y_base, z_pos), bevel=0.0016)
    for sx in (-1, 1):
        add_box(
            anim_h, wing_mat, (0.025, 0.015, 0.0105), (sx * 0.0195, y_base - 0.011, z_pos),
            rot=(0, 0, sx * math.radians(-15)), bevel=0.0018
        )


def build_weapon_0_ar17(m):
    """Weapon_0: AR-17 — HK416D / M4A1 SOPMOD Block II Tactical Assault Carbine (~0.685m bare)."""
    p, bolt_p, handle_p = [], [], []

    # Forged HK416 Billet Upper & Lower Receivers + Flared Winter Magwell
    add_box(p, m['gunmetal'], (0.048, 0.238, 0.053), (0, 0.042, 0.038), bevel=0.0036, taper_top_x=0.68)
    add_box(p, m['gunmetal'], (0.045, 0.166, 0.046), (0, 0.012, -0.008), bevel=0.0032)
    add_box(p, m['gunmetal'], (0.047, 0.080, 0.056), (0, 0.118, -0.020), bevel=0.003, shear_y_top=-0.006)
    add_box(p, m['steel'], (0.0515, 0.085, 0.0115), (0, 0.118, -0.046), bevel=0.0022, taper_top_x=0.92)
    add_box(p, m['bore_black'], (0.034, 0.068, 0.014), (0, 0.118, -0.045), bevel=0.0)

    # Deep Open Right Ejection Port Cavity + Brass Chamber Throat + Hinged Open FDE Dust Cover + Brass Deflector & Forward Assist
    add_box(p, m['bore_black'], (0.015, 0.076, 0.022), (0.017, 0.082, 0.034), bevel=0.0)
    add_cyl(p, m['brass'], 0.0058, 0.0058, 0.016, (0.006, 0.122, 0.034), axis='Y', verts=12)  # Visible chamber throat when bolt cycles!
    add_box(p, m['fde_metal'], (0.0036, 0.075, 0.020), (0.0258, 0.082, 0.015), rot=(0, math.radians(20), 0), bevel=0.001)
    add_cyl(p, m['steel'], 0.0024, 0.0024, 0.078, (0.0245, 0.082, 0.023), axis='Y', verts=10)  # Dust-cover hinge rod & spring
    add_box(p, m['gunmetal'], (0.0165, 0.023, 0.023), (0.0245, 0.031, 0.034), rot=(0, 0, math.radians(-26)), bevel=0.0022)
    add_cyl(p, m['steel'], 0.0070, 0.0070, 0.032, (0.0245, -0.018, 0.029), axis='Y', verts=14, rot=(0, 0, math.radians(-20)))

    # Articulated Anim_Bolt: Full Chrome/DLC Bolt Carrier Group w/ Extractor Claw & 3 Gas Vent Ports!
    add_cyl(bolt_p, m['chrome'], 0.0108, 0.0108, 0.104, (0.0125, 0.072, 0.034), axis='Y', verts=18)
    add_box(bolt_p, m['titanium'], (0.0042, 0.034, 0.0072), (0.0215, 0.094, 0.034), bevel=0.001)  # Extractor flat
    for gy in (0.076, 0.083, 0.090):
        add_cyl(bolt_p, m['bore_black'], 0.0018, 0.0018, 0.004, (0.0225, gy, 0.031), axis='X', verts=8)

    # Articulated Anim_Handle: Raptor Ambidextrous T-Charging Handle
    _add_raptor_charging_handle(handle_p, m, y_base=-0.072, z_pos=0.054, is_fde=False)

    # Rear receiver buffer tower + castle nut + QD endplate (Socket_4 at y=-0.092, z=+0.016)
    add_box(p, m['steel'], (0.044, 0.012, 0.052), (0, -0.076, 0.010), bevel=0.002)
    add_cyl(p, m['steel'], 0.0208, 0.0208, 0.016, (0, -0.085, 0.016), axis='Y', verts=18)
    add_tube(p, m['gunmetal'], 0.0165, 0.0165, 0.012, 0.014, (0, -0.092, 0.016), axis='Y', verts=18)

    add_common_receiver_controls(p, m, y_offset=0.0, is_fde=False)
    add_ergonomic_pistol_grip(p, m['poly_black'], m['steel'], y_top=-0.006, z_top=-0.028, rake_deg=20.5)

    # HK416 Geissele SMR Octagonal M-LOK Handguard + Continuous STANAG Top Picatinny Rail (z_top = +0.076)
    add_mlok_handguard(p, m['gunmetal'], m['steel'], 0.160, 0.468, z_center=0.018, width=0.0485, height=0.056, slots=6)
    add_picatinny_rail(p, m['gunmetal'], m['steel'], -0.068, 0.466, z_top=0.076, width=0.0212)
    for sx in (-1, 1):
        add_box(p, m['fde_poly'], (0.0046, 0.092, 0.0135), (sx * 0.0252, 0.335, 0.018), bevel=0.0015)

    # 14.5" Heavy SOCOM Profile Barrel + Pinned Gas Block +Piston/Gas Tube extending to y = +0.590
    add_cyl(p, m['steel'], 0.0108, 0.0096, 0.28, (0, 0.30, 0.018), axis='Y', verts=20)
    add_box(p, m['steel'], (0.0225, 0.038, 0.035), (0, 0.425, 0.024), bevel=0.0022)
    add_cyl(p, m['chrome'], 0.0036, 0.0036, 0.25, (0, 0.29, 0.036), axis='Y', verts=10)
    add_tube(p, m['steel'], 0.0098, 0.0093, 0.0046, 0.155, (0, 0.512, 0.018), axis='Y', verts=22)

    w = merge_parts_into_node("Weapon_0", p)
    attach_child_mesh(w, "Anim_Bolt", "w0", bolt_p)
    attach_child_mesh(w, "Anim_Handle", "w0", handle_p)
    attach_sockets(w, "w0", {
        "Socket_0": (0.0, 0.085, 0.076),
        "Socket_1": (0.0, 0.590, 0.018),
        "Socket_2": (0.0, 0.335, -0.028),
        "Socket_3": (0.0, 0.118, -0.048),
        "Socket_4": (0.0, -0.092, 0.016),
        "Socket_Flash": (0.0, 0.715, 0.018),
    })
    return w


def build_weapon_1_vx9(m):
    """Weapon_1: VX-9 — SIG MPX / HK MP5 MLI Tactical 9mm CQB SMG (~0.500m bare)."""
    p, bolt_p, handle_p = [], [], []

    # Sculpted MPX/MP5 Billet Monolithic Upper w/ MP5-style Longitudinal Receiver Stiffening Flutes!
    add_box(p, m['steel'], (0.046, 0.218, 0.050), (0, 0.036, 0.040), bevel=0.0034, taper_top_x=0.72)
    for sx in (-1, 1):
        add_box(p, m['gunmetal'], (0.0035, 0.168, 0.011), (sx * 0.0225, 0.028, 0.046), bevel=0.0012)
    add_box(p, m['gunmetal'], (0.044, 0.146, 0.044), (0, 0.004, -0.006), bevel=0.003)
    # Raked Pistol-Caliber 9mm Magwell Housing + MP5 Paddle Mag Release
    add_box(p, m['titanium'], (0.046, 0.086, 0.066), (0, 0.108, -0.018), bevel=0.003, shear_y_top=-0.016)
    add_box(p, m['steel'], (0.049, 0.072, 0.011), (0, 0.112, -0.048), bevel=0.002)
    add_box(p, m['bore_black'], (0.030, 0.056, 0.012), (0, 0.112, -0.047), bevel=0.0)
    add_box(p, m['steel'], (0.014, 0.016, 0.020), (0, 0.068, -0.048), rot=(math.radians(18), 0, 0), bevel=0.0015)

    # Open 9mm Right Ejection Port + Brass Deflector Lip
    for sx in (-1, 1):
        add_box(p, m['gunmetal'], (0.0036, 0.052, 0.016), (sx * 0.0235, 0.105, -0.014), rot=(math.radians(-14), 0, 0), bevel=0.001)
    add_box(p, m['bore_black'], (0.014, 0.058, 0.019), (0.016, 0.078, 0.036), bevel=0.0)
    add_box(p, m['steel'], (0.012, 0.016, 0.019), (0.023, 0.042, 0.036), rot=(0, 0, math.radians(-24)), bevel=0.0018)

    # Articulated Anim_Bolt: Burnt-Bronze TiN Fluted 9mm Bolt Carrier visible inside open ejection port!
    add_cyl(bolt_p, m['bronze'], 0.0098, 0.0098, 0.082, (0.012, 0.074, 0.036), axis='Y', verts=16)
    add_box(bolt_p, m['steel'], (0.0038, 0.024, 0.0055), (0.0205, 0.088, 0.036), bevel=0.0008)

    # Rear 1913 Vertical Stock Adapter Block (Socket_4 at y=-0.085, z=+0.016)
    add_box(p, m['steel'], (0.038, 0.016, 0.056), (0, -0.076, 0.012), bevel=0.0022)
    add_tube(p, m['titanium'], 0.016, 0.016, 0.011, 0.012, (0, -0.085, 0.016), axis='Y', verts=16)

    add_common_receiver_controls(p, m, y_offset=-0.006, is_fde=False)
    add_ergonomic_pistol_grip(p, m['poly_black'], m['titanium'], y_top=-0.010, z_top=-0.026, rake_deg=15.0)

    # Compact Vented CQB M-LOK Handguard + MP5 Forward Cocking Tube & Integrated Barricade Hand-Stop
    add_mlok_handguard(p, m['steel'], m['titanium'], 0.145, 0.340, z_center=0.018, width=0.046, height=0.054, slots=3)
    add_cyl(p, m['gunmetal'], 0.0115, 0.0115, 0.175, (0, 0.242, 0.044), axis='Y', verts=16)  # Upper MP5 cocking tube
    add_box(p, m['bore_black'], (0.010, 0.098, 0.007), (-0.012, 0.228, 0.044), bevel=0.0)  # Cocking slot channel
    add_box(p, m['gunmetal'], (0.030, 0.016, 0.022), (0, 0.334, -0.033), rot=(math.radians(16), 0, 0), bevel=0.002)
    add_picatinny_rail(p, m['steel'], m['gunmetal'], -0.068, 0.338, z_top=0.076, width=0.0212)

    # Articulated Anim_Handle: Left-Side MP5/MPX Knurled Slap Charging Handle + Internal Shuttle Rod!
    add_cyl(handle_p, m['steel'], 0.0085, 0.0085, 0.088, (0, 0.232, 0.044), axis='Y', verts=14)
    add_box(handle_p, m['titanium'], (0.022, 0.012, 0.009), (-0.018, 0.258, 0.044), bevel=0.0015)
    add_cyl(handle_p, m['poly_black'], 0.0062, 0.0074, 0.026, (-0.033, 0.258, 0.044), axis='X', verts=14)

    # Short Heavy 9mm Barrel + HK 3-Lug Navy QD Muzzle Adapter ending at y = +0.415m
    add_cyl(p, m['gunmetal'], 0.0105, 0.010, 0.20, (0, 0.25, 0.018), axis='Y', verts=18)
    add_cyl(p, m['titanium'], 0.0120, 0.0120, 0.024, (0, 0.365, 0.018), axis='Y', verts=18)
    for li in range(3):
        ang = math.radians(90 + li * 120)
        add_box(p, m['titanium'], (0.0045, 0.010, 0.0045), (math.cos(ang) * 0.0125, 0.372, 0.018 + math.sin(ang) * 0.0125), rot=(0, -ang, 0), bevel=0.0008)
    add_tube(p, m['steel'], 0.0092, 0.0090, 0.0048, 0.078, (0, 0.376, 0.018), axis='Y', verts=20)

    w = merge_parts_into_node("Weapon_1", p)
    attach_child_mesh(w, "Anim_Bolt", "w1", bolt_p)
    attach_child_mesh(w, "Anim_Handle", "w1", handle_p)
    attach_sockets(w, "w1", {
        "Socket_0": (0.0, 0.075, 0.076),
        "Socket_1": (0.0, 0.415, 0.018),
        "Socket_2": (0.0, 0.260, -0.028),
        "Socket_3": (0.0, 0.112, -0.048),
        "Socket_4": (0.0, -0.085, 0.016),
        "Socket_Flash": (0.0, 0.535, 0.018),
    })
    return w


def build_weapon_2_lr62(m):
    """Weapon_2: LR-62 — KAC SR-25 / M110 SASS 7.62 NATO FDE Designated Marksman Rifle (~0.840m bare)."""
    p, bolt_p, handle_p = [], [], []

    # Heavy 7.62x51 NATO Slab-Side Billet Upper & Lower Receivers in Weathered FDE Cerakote
    add_box(p, m['fde_metal'], (0.050, 0.256, 0.054), (0, 0.048, 0.038), bevel=0.0036, taper_top_x=0.68)
    add_box(p, m['fde_metal'], (0.047, 0.180, 0.048), (0, 0.016, -0.009), bevel=0.0032)
    add_box(p, m['fde_metal'], (0.049, 0.092, 0.058), (0, 0.124, -0.021), bevel=0.003, shear_y_top=-0.004)
    for ri in range(2):
        add_box(p, m['gunmetal'], (0.051, 0.068, 0.0055), (0, 0.124, -0.018 - ri * 0.014), bevel=0.001)
    add_box(p, m['gunmetal'], (0.052, 0.096, 0.011), (0, 0.124, -0.048), bevel=0.002)
    add_box(p, m['bore_black'], (0.035, 0.080, 0.013), (0, 0.124, -0.047), bevel=0.0)

    # Large 7.62 Ejection Port Cavity + Brass Chamber Throat + Hinged Gunmetal Dust Cover & Deflector
    add_box(p, m['bore_black'], (0.016, 0.088, 0.023), (0.017, 0.090, 0.034), bevel=0.0)
    add_cyl(p, m['brass'], 0.0068, 0.0068, 0.018, (0.006, 0.136, 0.034), axis='Y', verts=12)
    add_box(p, m['steel'], (0.0036, 0.086, 0.020), (0.0268, 0.090, 0.015), rot=(0, math.radians(18), 0), bevel=0.001)
    add_box(p, m['fde_metal'], (0.0175, 0.024, 0.023), (0.025, 0.031, 0.034), rot=(0, 0, math.radians(-26)), bevel=0.0022)

    # Articulated Anim_Bolt: KAC Sand-Cutter Chrome 7.62 Bolt Carrier Group w/ Diagonal Debris Cuts!
    add_cyl(bolt_p, m['chrome'], 0.0116, 0.0116, 0.114, (0.013, 0.082, 0.034), axis='Y', verts=18)
    for sci in range(4):
        add_box(
            bolt_p, m['titanium'], (0.0032, 0.0045, 0.016),
            (0.0228, 0.064 + sci * 0.016, 0.034), rot=(math.radians(32), 0, 0), bevel=0.0
        )

    # Articulated Anim_Handle: Burnt-Bronze Marksman Ambidextrous T-Charging Handle
    _add_raptor_charging_handle(handle_p, m, y_base=-0.076, z_pos=0.054, is_fde=True)

    # Rear buffer interface (Socket_4 at y=-0.095, z=+0.016)
    add_box(p, m['steel'], (0.046, 0.014, 0.054), (0, -0.080, 0.010), bevel=0.002)
    add_cyl(p, m['steel'], 0.021, 0.021, 0.016, (0, -0.088, 0.016), axis='Y', verts=18)
    add_tube(p, m['gunmetal'], 0.017, 0.017, 0.012, 0.012, (0, -0.095, 0.016), axis='Y', verts=18)

    add_common_receiver_controls(p, m, y_offset=0.004, is_fde=True)
    add_ergonomic_pistol_grip(p, m['poly_black'], m['steel'], y_top=-0.005, z_top=-0.028, rake_deg=19.0, fde_cap=True, mat_cap=m['fde_poly'])

    # Long 15" URX-4 FDE Free-Float Marksman Handguard + Monolithic Top Picatinny Rail
    add_mlok_handguard(p, m['fde_metal'], m['gunmetal'], 0.172, 0.558, z_center=0.018, width=0.050, height=0.057, slots=7)
    add_picatinny_rail(p, m['fde_metal'], m['gunmetal'], -0.072, 0.556, z_top=0.076, width=0.0212)

    # 20" Fluted Match Barrel + Adjustable Click-Detent Gas Block + Stainless Gas Tube ending at y = +0.745m
    add_cyl(p, m['steel'], 0.0122, 0.0114, 0.36, (0, 0.35, 0.018), axis='Y', verts=22)
    add_box(p, m['gunmetal'], (0.025, 0.042, 0.038), (0, 0.578, 0.024), bevel=0.0022)
    add_cyl(p, m['bronze'], 0.0048, 0.0048, 0.016, (0, 0.602, 0.036), axis='Y', verts=12)
    add_cyl(p, m['chrome'], 0.0035, 0.0035, 0.38, (0, 0.37, 0.037), axis='Y', verts=10)
    add_tube(p, m['steel'], 0.0112, 0.0102, 0.0050, 0.152, (0, 0.669, 0.018), axis='Y', verts=24)
    for fi in range(6):
        ang = (fi / 6.0) * math.pi * 2.0 + math.pi / 6.0
        add_cyl(
            p, m['titanium'], 0.0018, 0.0016, 0.118,
            (math.cos(ang) * 0.0102, 0.664, 0.018 + math.sin(ang) * 0.0102), axis='Y', verts=8
        )

    w = merge_parts_into_node("Weapon_2", p)
    attach_child_mesh(w, "Anim_Bolt", "w2", bolt_p)
    attach_child_mesh(w, "Anim_Handle", "w2", handle_p)
    attach_sockets(w, "w2", {
        "Socket_0": (0.0, 0.095, 0.076),
        "Socket_1": (0.0, 0.745, 0.018),
        "Socket_2": (0.0, 0.385, -0.028),
        "Socket_3": (0.0, 0.124, -0.048),
        "Socket_4": (0.0, -0.095, 0.016),
        "Socket_Flash": (0.0, 0.875, 0.018),
    })
    return w


def build_weapon_3_p12(m):
    """
    Weapon_3: P-12 — Custom COD Tactical Pistol w/ Poly Haven CC0 service_pistol Integration,
    Milled Slide Lightening Cuts, Compensator Contour, Articulated Slide (Anim_Bolt),
    Slide-Stop Lever (Anim_Handle), and Detachable Double-Stack Mag w/ Brass Round (Anim_Mag).
    """
    p, slide_p, handle_p, mag_p = [], [], [], []

    # 1. Integrate Poly Haven CC0 'service_pistol' (Mateusz Sadek, CC0-1.0) sculpted lower frame, trigger & hammer!
    # In service_pistol_1k.gltf: +X is barrel forward, -Y is right side, +Z is up -> rot=(0, 0, +pi/2) maps +X -> +Y_b!
    add_cc0_submesh(
        p, os.path.join("polyhaven", "service_pistol", "service_pistol_1k.gltf"),
        ["service_pistol_pistol_a"], m['fde_poly'],
        pre_offset=(0.0, 0.0, 0.0), scale=(0.98, 0.96, 0.98),
        rot=(0.0, 0.0, math.pi * 0.5), loc=(0.0, -0.004, -0.004),
        decimate_ratio=0.36, uv_scale=5.5
    )
    add_cc0_submesh(
        p, os.path.join("polyhaven", "service_pistol", "service_pistol_1k.gltf"),
        ["service_pistol_trigger_a", "service_pistol_hammer_a"], m['titanium'],
        pre_offset=(0.0, 0.0, 0.0), scale=(0.98, 0.96, 0.98),
        rot=(0.0, 0.0, math.pi * 0.5), loc=(0.0, -0.004, -0.004),
        decimate_ratio=0.60, uv_scale=6.0
    )

    # Custom COD Polymer/FDE Combat Frame Reinforcement, Beavertail, 1913 Dust-Cover Rail & Compensator Lower Contour
    add_box(p, m['fde_poly'], (0.031, 0.212, 0.021), (0, 0.050, 0.038), bevel=0.0028)
    add_box(p, m['fde_poly'], (0.029, 0.032, 0.014), (0, -0.056, 0.042), rot=(math.radians(14), 0, 0), bevel=0.003)
    add_box(p, m['fde_poly'], (0.0275, 0.078, 0.0105), (0, 0.120, 0.025), bevel=0.0016)
    for si in range(3):
        add_box(p, m['steel'], (0.0295, 0.0045, 0.0045), (0, 0.096 + si * 0.019, 0.021), bevel=0.0)

    # Front Frame-Mounted Flush Compensator Nose & Ported Muzzle Block (stationary with barrel!)
    add_box(p, m['gunmetal'], (0.0315, 0.024, 0.038), (0, 0.171, 0.056), bevel=0.003, taper_top_x=0.82)
    add_box(p, m['bore_black'], (0.012, 0.013, 0.008), (0, 0.170, 0.076), bevel=0.0)  # Top compensator blast port
    add_tube(p, m['steel'], 0.0082, 0.0082, 0.0046, 0.010, (0, 0.181, 0.068), axis='Y', verts=20)

    # Stationary Burnt-Bronze TiN Match Barrel + Brass Chamber Throat & Stainless Guide Rod
    # (Dramatically exposed when Anim_Bolt translates +Z_three / -Y_blender by +0.038m!)
    add_cyl(p, m['bronze'], 0.0074, 0.0074, 0.122, (0, 0.106, 0.068), axis='Y', verts=20)
    add_box(p, m['bronze'], (0.0175, 0.044, 0.017), (0.002, 0.046, 0.073), bevel=0.0016)  # TiN Locking Chamber Hood
    add_cyl(p, m['brass'], 0.0052, 0.0052, 0.018, (0.0, 0.022, 0.068), axis='Y', verts=14)  # Brass chamber / feed ramp
    add_cyl(p, m['chrome'], 0.0042, 0.0042, 0.092, (0, 0.118, 0.050), axis='Y', verts=14)  # Stainless recoil guide rod

    # Undercut Trigger Guard, Takedown Lever, Stippled Full-Height Grip Sleeve & Flared Competition Magwell Funnel
    add_box(p, m['fde_poly'], (0.016, 0.058, 0.006), (0, 0.050, -0.004), bevel=0.0015)
    add_box(p, m['fde_poly'], (0.016, 0.007, 0.034), (0, 0.078, 0.013), rot=(math.radians(-10), 0, 0), bevel=0.0015)
    add_box(p, m['steel'], (0.005, 0.018, 0.011), (-0.017, 0.074, 0.038), rot=(math.radians(22), 0, 0), bevel=0.001)
    add_loft_path(p, m['poly_black'], [
        ((0, -0.002, 0.028), 0.0156, 0.0255),
        ((0, -0.010, -0.008), 0.0163, 0.0260),
        ((0, -0.022, -0.052), 0.0167, 0.0268),
        ((0, -0.034, -0.095), 0.0170, 0.0274),
    ], segs=14, rect_power=0.60, uv_scale=5.5)
    add_box(p, m['gunmetal'], (0.0385, 0.063, 0.012), (0, -0.035, -0.098), rot=(math.radians(-14), 0, 0), bevel=0.0024)

    # 2. Articulated Anim_Bolt: Entire CNC-Milled DLC Upper Slide + CC0 Slide Core + Window Cuts + 3-Dot MAT_Tritium Sights!
    add_cc0_submesh(
        slide_p, os.path.join("polyhaven", "service_pistol", "service_pistol_1k.gltf"),
        ["service_pistol_slide_a"], m['steel'],
        pre_offset=(0.0, 0.0, 0.0), scale=(0.98, 0.98, 0.96),
        rot=(0.0, 0.0, math.pi * 0.5), loc=(0.0, -0.002, 0.006),
        decimate_ratio=0.38, uv_scale=5.5
    )
    # Rear breechblock (-0.054..+0.024) + Left slide wall + Lower rails + Front slide collar (+0.070..+0.158)
    # Leaving genuine open RIGHT EJECTION PORT (y=+0.024..+0.070) & CNC SIDE LIGHTENING WINDOW CUTS (y=+0.082..+0.128)!
    add_box(slide_p, m['steel'], (0.032, 0.078, 0.040), (0, -0.015, 0.068), bevel=0.0034, taper_top_x=0.80)
    add_box(slide_p, m['steel'], (0.0085, 0.052, 0.039), (-0.0115, 0.047, 0.068), bevel=0.0022)  # Left wall opposite ejection port
    add_box(slide_p, m['steel'], (0.032, 0.088, 0.016), (0, 0.114, 0.056), bevel=0.0024)  # Lower forward slide rails
    add_box(slide_p, m['steel'], (0.027, 0.088, 0.010), (0, 0.114, 0.083), bevel=0.0022, taper_top_x=0.84)  # Top forward slide bridge
    add_box(slide_p, m['steel'], (0.032, 0.026, 0.040), (0, 0.145, 0.068), bevel=0.0032, taper_top_x=0.80)  # Front muzzle bushing hood
    # Angled Front & Rear Slide Cocking Serrations
    for base_y, count in ((-0.042, 6), (0.132, 4)):
        for i in range(count):
            sy = base_y + i * 0.0068
            add_box(slide_p, m['gunmetal'], (0.0332, 0.0026, 0.024), (0, sy, 0.065), rot=(math.radians(-16), 0, 0), bevel=0.0)

    # 3-Dot Glowing Green MAT_Tritium Night Sights on Slide (z_b = +0.103m -> exact sightY = 0.103m!)
    add_box(slide_p, m['steel'], (0.024, 0.016, 0.006), (0, -0.040, 0.090), bevel=0.001)
    for sx in (-1, 1):
        add_box(slide_p, m['steel'], (0.0078, 0.015, 0.014), (sx * 0.0078, -0.040, 0.099), bevel=0.0012)
        add_cyl(slide_p, m['glow_tritium'], 0.0018, 0.0018, 0.003, (sx * 0.0078, -0.047, 0.103), axis='Y', verts=10)
    add_box(slide_p, m['steel'], (0.0044, 0.016, 0.018), (0, 0.146, 0.097), bevel=0.0009, shear_y_top=-0.003)
    add_cyl(slide_p, m['glow_tritium'], 0.0019, 0.0019, 0.003, (0, 0.138, 0.103), axis='Y', verts=10)

    # 3. Articulated Anim_Handle: Left-Side Extended Serrated Slide-Stop / Slide-Release Lever
    add_box(handle_p, m['titanium'], (0.0055, 0.030, 0.010), (-0.0175, 0.036, 0.043), bevel=0.0012)
    add_box(handle_p, m['steel'], (0.0072, 0.011, 0.008), (-0.0185, 0.023, 0.045), bevel=0.001)

    # 4. Articulated Anim_Mag: Detachable CC0 Steel Pistol Magazine + Extended Basepad + Top 9mm Brass Round!
    has_cc0_mag = add_cc0_submesh(
        mag_p, os.path.join("polyhaven", "service_pistol", "service_pistol_1k.gltf"),
        ["service_pistol_magazine_empty"], m['steel'],
        pre_offset=(0.0993, 0.0, -0.1508), scale=(0.82, 0.90, 1.05),
        rot=(0.0, 0.0, math.pi * 0.5), loc=(0.0, -0.019, -0.034),
        decimate_ratio=0.35, uv_scale=6.0
    )
    if not has_cc0_mag:
        add_box(mag_p, m['steel'], (0.021, 0.032, 0.135), (0, -0.019, -0.034), rot=(math.radians(-14), 0, 0), bevel=0.002)
    # Extended competition titanium basepad + gleaming 9x19mm brass round seated in top feed lips!
    add_box(mag_p, m['titanium'], (0.0345, 0.058, 0.0145), (0, -0.038, -0.110), rot=(math.radians(-14), 0, 0), bevel=0.0024)
    add_cyl(mag_p, m['brass'], 0.0048, 0.0048, 0.019, (0, -0.002, 0.042), axis='Y', verts=12)
    add_cyl(mag_p, m['copper'], 0.0045, 0.0024, 0.009, (0, 0.011, 0.042), axis='Y', verts=12)

    w = merge_parts_into_node("Weapon_3", p)
    attach_child_mesh(w, "Anim_Bolt", "w3", slide_p)
    attach_child_mesh(w, "Anim_Handle", "w3", handle_p, pivot=(-0.0175, 0.046, 0.044))
    attach_child_mesh(w, "Anim_Mag", "w3", mag_p)
    attach_sockets(w, "w3", {
        "Socket_Flash": (0.0, 0.186, 0.068),
    })
    return w


def build_weapon_4_sg12(m):
    """
    Weapon_4: SG-12 — M1014 / Benelli M4 Combat Shotgun (~0.720m bare) w/ Perforated Barrel Heatshield,
    5-Shell Side-Saddle, Articulated Ribbed Pump Forend + Bolt (Anim_Bolt), Combat Handle (Anim_Handle),
    and 12ga Crimson Shell under Loading Gate (Anim_Shell).
    """
    p, pump_p, handle_p, shell_p = [], [], [], []

    # Anodized Billet M1014 Shotgun Receiver with Sloped Fast-Shoulder Rear Profile
    add_box(p, m['gunmetal'], (0.048, 0.246, 0.052), (0, 0.044, 0.038), bevel=0.0036, taper_top_x=0.68)
    add_box(p, m['titanium'], (0.044, 0.038, 0.042), (0, -0.068, 0.032), bevel=0.003, shear_y_top=0.010, taper_top_x=0.72)
    add_box(p, m['gunmetal'], (0.046, 0.172, 0.046), (0, 0.016, -0.008), bevel=0.003)

    # Bottom Loading Gate / Magwell Collar (Socket_3 at y=+0.114, z=-0.048) + Chrome Shell Lifter Spoon
    add_box(p, m['gunmetal'], (0.049, 0.084, 0.054), (0, 0.114, -0.020), bevel=0.0028, shear_y_top=-0.005)
    add_box(p, m['steel'], (0.052, 0.088, 0.011), (0, 0.114, -0.046), bevel=0.002, taper_top_x=0.92)
    add_box(p, m['bore_black'], (0.034, 0.072, 0.014), (0, 0.114, -0.044), bevel=0.0)
    add_box(p, m['chrome'], (0.022, 0.056, 0.004), (0, 0.082, -0.031), rot=(math.radians(6), 0, 0), bevel=0.0008)

    # Deep Open 3" Magnum 12-Gauge Right Ejection Port + Brass Chamber Ring + Bolt Release Paddle
    add_box(p, m['bore_black'], (0.016, 0.090, 0.023), (0.016, 0.082, 0.036), bevel=0.0)
    add_cyl(p, m['brass'], 0.0096, 0.0096, 0.014, (0.004, 0.132, 0.036), axis='Y', verts=14)
    add_box(p, m['bronze'], (0.005, 0.022, 0.011), (0.025, 0.128, 0.006), bevel=0.001)

    # Left-Side 5-Shell Tactical Side-Saddle Carrier (5 Crimson-Hull High-Brass 12ga Buckshot Shells, clear of stampGun!)
    add_box(p, m['steel'], (0.006, 0.126, 0.036), (-0.026, 0.018, 0.028), bevel=0.0015)
    add_box(p, m['poly_black'], (0.009, 0.120, 0.026), (-0.030, 0.018, 0.026), bevel=0.0015)
    for sy_bolt in (-0.038, 0.074):
        add_cyl(p, m['titanium'], 0.0032, 0.0032, 0.006, (-0.029, sy_bolt, 0.038), axis='X', verts=10)
    for si in range(5):
        sy = -0.028 + si * 0.023
        add_tube(p, m['poly_black'], 0.0114, 0.0114, 0.0097, 0.022, (-0.0365, sy, 0.024), axis='Z', verts=14)
        add_shell_12ga(p, m, (-0.0365, sy, 0.025), rot=(0.0, math.radians(-2.5), 0.0), scale=0.96)

    # Rear Receiver Stock Boss (Socket_4 at y=-0.092, z=+0.016) + Cross-Bolt Safety + Trigger & Grip
    add_box(p, m['steel'], (0.044, 0.014, 0.050), (0, -0.078, 0.010), bevel=0.002)
    add_cyl(p, m['steel'], 0.020, 0.020, 0.014, (0, -0.085, 0.016), axis='Y', verts=18)
    add_tube(p, m['gunmetal'], 0.0165, 0.0165, 0.0118, 0.012, (0, -0.092, 0.016), axis='Y', verts=18)

    add_cyl(p, m['steel'], 0.0048, 0.0048, 0.052, (0, -0.004, -0.018), axis='X', verts=12)
    add_cyl(p, m['shell_crimson'], 0.0052, 0.0052, 0.004, (-0.024, -0.004, -0.018), axis='X', verts=12)
    add_box(p, m['steel'], (0.015, 0.062, 0.0058), (0, 0.036, -0.060), rot=(math.radians(5), 0, 0), bevel=0.0012)
    add_box(p, m['steel'], (0.015, 0.006, 0.024), (0, 0.066, -0.048), rot=(math.radians(-16), 0, 0), bevel=0.001)
    add_loft_path(p, m['titanium'], [
        ((0, 0.038, -0.026), 0.0032, 0.0045),
        ((0, 0.041, -0.041), 0.0030, 0.0042),
        ((0, 0.034, -0.053), 0.0026, 0.0032),
    ], segs=10, rect_power=0.7)
    add_ergonomic_pistol_grip(p, m['poly_black'], m['steel'], y_top=-0.006, z_top=-0.028, rake_deg=19.5)

    # Top MIL-STD-1913 Receiver Optic Rail (z_top=+0.076)
    add_box(p, m['gunmetal'], (0.024, 0.088, 0.020), (0, 0.208, 0.060), bevel=0.0018, taper_top_x=0.88)
    add_picatinny_rail(p, m['gunmetal'], m['steel'], -0.068, 0.252, z_top=0.076, width=0.0212)

    # Perforated Steel Combat Shotgun Barrel Heatshield (y=+0.255 .. +0.535, z_top <= +0.056 so ADS sightY is 100% clear!)
    add_tube(p, m['steel'], 0.0185, 0.0178, 0.0142, 0.280, (0, 0.395, 0.036), axis='Y', verts=16)
    for hi in range(8):
        hy = 0.274 + hi * 0.034
        for sx in (-1, 1):
            add_cyl(p, m['bore_black'], 0.0044, 0.0044, 0.005, (sx * 0.0165, hy, 0.044), axis='X', verts=10)
            add_cyl(p, m['bore_black'], 0.0038, 0.0038, 0.005, (sx * 0.0180, hy, 0.033), axis='X', verts=10)

    # 18.5" Heavy 12-Gauge Barrel (z=+0.034) + Ported Tactical Breacher Choke (muzzle at y=+0.628) + Front Fiber-Optic Bead
    add_cyl(p, m['steel'], 0.0132, 0.0120, 0.420, (0, 0.376, 0.034), axis='Y', verts=20)
    add_tube(p, m['titanium'], 0.0128, 0.0126, 0.0090, 0.048, (0, 0.605, 0.034), axis='Y', verts=22)
    add_torus_ring(p, m['gunmetal'], 0.0129, 0.0009, (0, 0.616, 0.034), axis='Y', maj_seg=18, min_seg=5)
    add_cyl(p, m['bore_black'], 0.0089, 0.0089, 0.040, (0, 0.602, 0.034), axis='Y', verts=16)
    add_box(p, m['steel'], (0.0085, 0.022, 0.008), (0, 0.596, 0.056), bevel=0.0008)
    add_cyl(p, m['glow_tritium'], 0.0020, 0.0020, 0.012, (0, 0.595, 0.061), axis='Y', verts=10)

    # Full-Length Underbarrel 7+1 Titanium Tubular Magazine (z=+0.003, y=+0.168..+0.616) + Figure-8 Barrel Clamp!
    add_cyl(p, m['titanium'], 0.0126, 0.0126, 0.445, (0, 0.392, 0.003), axis='Y', verts=20)
    add_cyl(p, m['steel'], 0.0138, 0.0134, 0.024, (0, 0.606, 0.003), axis='Y', verts=20)
    add_box(p, m['gunmetal'], (0.030, 0.026, 0.058), (0, 0.552, 0.0185), bevel=0.0022)
    add_cyl(p, m['titanium'], 0.0035, 0.0035, 0.034, (0, 0.552, 0.0185), axis='X', verts=10)

    # Articulated Anim_Bolt: Ribbed Combat Pump-Action Forend + Dual Steel Action Bars + Chrome Rotating Bolt Carrier!
    add_box(pump_p, m['poly_black'], (0.052, 0.214, 0.044), (0, 0.302, -0.004), bevel=0.0045, taper_top_x=0.86)
    add_box(pump_p, m['gunmetal'], (0.023, 0.196, 0.008), (0, 0.302, -0.024), bevel=0.0012)
    for ri in range(8):
        ry = 0.214 + ri * 0.025
        add_box(pump_p, m['steel'], (0.054, 0.008, 0.034), (0, ry, -0.005), bevel=0.0015)
    for sx in (-1, 1):
        add_box(pump_p, m['titanium'], (0.0035, 0.130, 0.0065), (sx * 0.017, 0.165, 0.006), bevel=0.0006)  # Dual pump action bars
    add_cyl(pump_p, m['chrome'], 0.0116, 0.0116, 0.094, (0.013, 0.082, 0.036), axis='Y', verts=16)  # Linked Chrome Bolt Carrier!

    # Articulated Anim_Handle: Oversized Knurled Titanium Benelli M1014 Combat Bolt Handle
    add_cyl(handle_p, m['steel'], 0.0045, 0.0045, 0.018, (0.025, 0.106, 0.036), axis='X', verts=12)
    add_cyl(handle_p, m['titanium'], 0.0078, 0.0068, 0.017, (0.038, 0.106, 0.036), axis='X', verts=16)
    add_torus_ring(handle_p, m['gunmetal'], 0.0077, 0.0009, (0.039, 0.106, 0.036), axis='X', maj_seg=16, min_seg=5)

    # Articulated Anim_Shell: Crimson-Hull High-Brass 12ga Shell tucked under Loading Gate for Shell-Feed Reload!
    add_shell_12ga(shell_p, m, (0.0, 0.086, -0.028), rot=(math.radians(-84), 0.0, 0.0), scale=0.95)

    w = merge_parts_into_node("Weapon_4", p)
    attach_child_mesh(w, "Anim_Bolt", "w4", pump_p)
    attach_child_mesh(w, "Anim_Handle", "w4", handle_p)
    attach_child_mesh(w, "Anim_Shell", "w4", shell_p)
    attach_sockets(w, "w4", {
        "Socket_0": (0.0, 0.075, 0.076),
        "Socket_1": (0.0, 0.628, 0.034),
        "Socket_2": (0.0, 0.305, -0.028),
        "Socket_3": (0.0, 0.114, -0.048),
        "Socket_4": (0.0, -0.092, 0.016),
        "Socket_Flash": (0.0, 0.748, 0.034),
    })
    return w


def build_weapon_5_mg24(m):
    """
    Weapon_5: MG-24 — FN Mk48 / M249 Para Belt-Fed Squad LMG (~0.822m bare) w/ Perforated Barrel Shroud,
    Folded Bipod, Articulated Bolt (Anim_Bolt), Side Charging Handle (Anim_Handle), and Detachable
    Poly Haven CC0 Ammo-Box + 8-Round Brass Disintegrating Cartridge Belt (Anim_Mag).
    """
    p, bolt_p, handle_p, mag_p = [], [], [], []

    # Heavy Machined & Riveted Boxy Mk48 LMG Receiver
    add_box(p, m['gunmetal'], (0.056, 0.284, 0.072), (0, 0.046, 0.007), bevel=0.0034)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0045, 0.256, 0.016), (sx * 0.0285, 0.044, 0.018), bevel=0.0012)
        add_box(p, m['titanium'], (0.0040, 0.068, 0.056), (sx * 0.0285, 0.148, 0.008), bevel=0.0015)
    for ry_pin in (-0.072, -0.010, 0.145, 0.172):
        add_cyl(p, m['titanium'], 0.0038, 0.0038, 0.062, (0, ry_pin, -0.014), axis='X', verts=10)

    # Right-Side Non-Reciprocating Charging Guide Track + Open Spent-Brass Port & Upper M13 Link Chute
    add_box(p, m['steel'], (0.007, 0.138, 0.012), (0.030, 0.086, 0.012), bevel=0.001)
    add_box(p, m['bore_black'], (0.016, 0.074, 0.019), (0.022, 0.084, -0.006), bevel=0.0)
    add_box(p, m['fde_metal'], (0.0035, 0.070, 0.016), (0.030, 0.084, -0.016), rot=(0, math.radians(22), 0), bevel=0.0008)
    add_box(p, m['bore_black'], (0.010, 0.048, 0.012), (0.026, 0.052, 0.038), bevel=0.0)
    for li in range(2):
        add_cyl(p, m['steel'], 0.0058, 0.0058, 0.012, (0.032 + li * 0.006, 0.048 + li * 0.009, 0.036 - li * 0.003), axis='Y', verts=10)

    # Articulated Anim_Bolt: Heavy Chrome LMG Square-Profile Bolt & Piston Carrier inside Ejection Port!
    add_box(bolt_p, m['chrome'], (0.018, 0.092, 0.017), (0.018, 0.080, -0.005), bevel=0.0018)
    add_cyl(bolt_p, m['titanium'], 0.0055, 0.0055, 0.095, (0.018, 0.080, 0.006), axis='Y', verts=12)

    # Articulated Anim_Handle: Right-Side Folding Knurled LMG Charging Handle
    add_box(handle_p, m['titanium'], (0.024, 0.015, 0.012), (0.038, 0.138, 0.012), bevel=0.0015)
    add_cyl(handle_p, m['gunmetal'], 0.0058, 0.0058, 0.028, (0.048, 0.138, 0.012), axis='Z', verts=14)

    # Hinged FDE Coyote Cerakote Top Feed-Tray Cover + Chrome Feed-Tray Bed + Top Picatinny Rail (z_top=+0.078)
    add_box(p, m['titanium'], (0.060, 0.155, 0.008), (0, 0.056, 0.039), bevel=0.0012)
    add_cyl(p, m['chrome'], 0.0042, 0.0042, 0.072, (-0.029, 0.052, 0.036), axis='Y', verts=12)
    add_box(p, m['fde_metal'], (0.054, 0.254, 0.024), (0, 0.052, 0.056), bevel=0.0035, taper_top_x=0.76)
    add_box(p, m['gunmetal'], (0.036, 0.022, 0.018), (0, 0.178, 0.056), bevel=0.002)
    add_cyl(p, m['steel'], 0.0046, 0.0046, 0.046, (0, 0.180, 0.057), axis='X', verts=12)
    for sx in (-1, 1):
        add_box(p, m['gunmetal'], (0.006, 0.024, 0.012), (sx * 0.026, -0.066, 0.053), bevel=0.0012)

    add_picatinny_rail(p, m['gunmetal'], m['steel'], -0.070, 0.168, z_top=0.078, width=0.0212)
    add_box(p, m['gunmetal'], (0.024, 0.168, 0.014), (0, 0.278, 0.066), bevel=0.0016, taper_top_x=0.88)
    add_picatinny_rail(p, m['gunmetal'], m['steel'], 0.194, 0.360, z_top=0.078, width=0.0212)

    # Under-Receiver Belt-Box Hanger & Forward Auxiliary STANAG Collar (Socket_3 at y=+0.122, z=-0.048)
    add_box(p, m['steel'], (0.052, 0.124, 0.018), (0, 0.094, -0.038), bevel=0.0022)
    add_box(p, m['gunmetal'], (0.054, 0.078, 0.010), (0, 0.122, -0.045), bevel=0.0018)
    add_box(p, m['bore_black'], (0.034, 0.064, 0.012), (0, 0.122, -0.046), bevel=0.0)
    add_box(p, m['titanium'], (0.014, 0.056, 0.010), (-0.022, 0.046, -0.046), rot=(0, math.radians(28), 0), bevel=0.0012)

    # Articulated Anim_Mag: Poly Haven CC0 'ammo_box' (DanKit, CC0-1.0) Side-Cant 100-Rd Assault Box + 8-Round Brass Belt!
    # Placed at y=+0.044, x=-0.038, z=-0.092 (100% clear of Socket_3 at y=+0.122 AND stampGun at y=+0.088..+0.154!)
    has_cc0_box = add_cc0_submesh(
        mag_p, os.path.join("polyhaven", "ammo_box", "ammo_box_1k.gltf"),
        ["ammo_box", "ammo_box_latch", "ammo_box_handle_ring_a", "ammo_box_handle_ring_b"], m['fde_poly'],
        pre_offset=(0.0, 0.0, -0.080), scale=(0.68, 0.25, 0.56),
        rot=(0.0, math.radians(12), 0.0), loc=(-0.034, 0.046, -0.094),
        decimate_ratio=0.18, uv_scale=5.0
    )
    if not has_cc0_box:
        add_box(mag_p, m['fde_poly'], (0.058, 0.066, 0.088), (-0.034, 0.046, -0.094), rot=(0, math.radians(12), 0), bevel=0.003)
    add_box(mag_p, m['gunmetal'], (0.048, 0.060, 0.012), (-0.026, 0.046, -0.050), rot=(0, math.radians(12), 0), bevel=0.0016)
    belt_stations = [
        ((-0.026, 0.053, -0.046), (0.0, math.radians(-42), math.radians(-3))),
        ((-0.036, 0.052, -0.033), (0.0, math.radians(-28), math.radians(-2))),
        ((-0.043, 0.052, -0.018), (0.0, math.radians(-12), math.radians(-1))),
        ((-0.046, 0.051, -0.001), (0.0, math.radians(4), 0.0)),
        ((-0.044, 0.050, 0.016), (0.0, math.radians(25), math.radians(1))),
        ((-0.036, 0.050, 0.030), (0.0, math.radians(54), math.radians(2))),
        ((-0.022, 0.049, 0.038), (0.0, math.radians(82), 0.0)),
        ((-0.007, 0.049, 0.039), (0.0, math.radians(90), 0.0)),
    ]
    for b_loc, b_rot in belt_stations:
        add_belt_linked_round(mag_p, m, b_loc, rot=b_rot, scale=1.06)

    # Rear Hydraulic Buffer Housing & Stock Trunnion (Socket_4 at y=-0.100, z=+0.016) + Trigger & Grip
    add_box(p, m['steel'], (0.052, 0.016, 0.068), (0, -0.092, 0.008), bevel=0.0022)
    add_cyl(p, m['titanium'], 0.0205, 0.0205, 0.014, (0, -0.096, 0.016), axis='Y', verts=18)
    add_tube(p, m['gunmetal'], 0.017, 0.017, 0.012, 0.012, (0, -0.100, 0.016), axis='Y', verts=18)

    add_cyl(p, m['steel'], 0.0048, 0.0048, 0.058, (0, -0.006, -0.020), axis='X', verts=12)
    add_box(p, m['steel'], (0.016, 0.066, 0.006), (0, 0.034, -0.063), rot=(math.radians(5), 0, 0), bevel=0.0012)
    add_box(p, m['steel'], (0.016, 0.006, 0.026), (0, 0.066, -0.050), rot=(math.radians(-15), 0, 0), bevel=0.001)
    add_loft_path(p, m['titanium'], [
        ((0, 0.036, -0.028), 0.0034, 0.0048),
        ((0, 0.040, -0.043), 0.0032, 0.0045),
        ((0, 0.032, -0.056), 0.0028, 0.0035),
    ], segs=10, rect_power=0.7)
    add_ergonomic_pistol_grip(p, m['poly_black'], m['steel'], y_top=-0.006, z_top=-0.030, rake_deg=18.5, fde_cap=True, mat_cap=m['fde_poly'])

    # Perforated Barrel Heat-Shield Shroud + Quick-Change Barrel Carry Handle (x=+0.062, clear of ADS!)
    add_tube(p, m['steel'], 0.0255, 0.0245, 0.0195, 0.296, (0, 0.338, 0.032), axis='Y', verts=14)
    for row_z, row_x in ((0.046, 0.0205), (0.030, 0.0252)):
        for hi in range(7):
            hy = 0.214 + hi * 0.039
            for sx in (-1, 1):
                add_cyl(p, m['bore_black'], 0.0056, 0.0056, 0.005, (sx * row_x, hy, row_z), axis='X', verts=10)

    add_box(p, m['titanium'], (0.016, 0.026, 0.022), (0.024, 0.212, 0.040), bevel=0.0018)
    add_box(p, m['steel'], (0.044, 0.014, 0.009), (0.043, 0.214, 0.049), rot=(0, math.radians(-24), 0), bevel=0.0015)
    add_cyl(p, m['fde_poly'], 0.0108, 0.0102, 0.088, (0.062, 0.252, 0.058), axis='Y', verts=16)
    for gy in (0.224, 0.242, 0.260, 0.278):
        add_torus_ring(p, m['rubber'], 0.0108, 0.0011, (0.062, gy, 0.058), axis='Y', maj_seg=16, min_seg=5)
    add_cyl(p, m['steel'], 0.0114, 0.0114, 0.010, (0.062, 0.208, 0.058), axis='Y', verts=16)
    add_cyl(p, m['steel'], 0.0112, 0.0108, 0.010, (0.062, 0.298, 0.058), axis='Y', verts=16)

    # Lower Railed LMG Handguard + Gas Cylinder + Folded Steel Squad Bipod + Quick-Change Heavy Barrel
    add_box(p, m['poly_black'], (0.052, 0.266, 0.042), (0, 0.323, -0.005), bevel=0.0035, taper_top_x=0.92)
    add_box(p, m['gunmetal'], (0.023, 0.256, 0.009), (0, 0.323, -0.0255), bevel=0.0012)
    for sx in (-1, 1):
        add_box(p, m['fde_poly'], (0.005, 0.145, 0.014), (sx * 0.027, 0.330, 0.002), bevel=0.0012)

    add_cyl(p, m['titanium'], 0.0112, 0.0108, 0.130, (0, 0.505, -0.004), axis='Y', verts=18)
    add_box(p, m['gunmetal'], (0.028, 0.044, 0.054), (0, 0.548, 0.012), bevel=0.0024)
    add_cyl(p, m['bronze'], 0.0068, 0.0062, 0.020, (0, 0.575, -0.004), axis='Y', verts=14)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0038, 0.018, 0.022), (sx * 0.010, 0.550, 0.054), rot=(0, sx * math.radians(-8), 0), bevel=0.0008)

    add_box(p, m['steel'], (0.056, 0.024, 0.022), (0, 0.518, -0.018), bevel=0.002)
    for sx in (-1, 1):
        add_cyl(p, m['steel'], 0.0068, 0.0062, 0.185, (sx * 0.033, 0.420, -0.020), axis='Y', verts=12)
        add_cyl(p, m['chrome'], 0.0046, 0.0046, 0.082, (sx * 0.033, 0.292, -0.020), axis='Y', verts=10)
        add_box(p, m['gunmetal'], (0.018, 0.032, 0.008), (sx * 0.035, 0.250, -0.024), rot=(math.radians(14), 0, sx * math.radians(10)), bevel=0.0012)

    add_cyl(p, m['steel'], 0.0142, 0.0128, 0.365, (0, 0.372, 0.024), axis='Y', verts=20)
    add_tube(p, m['steel'], 0.0124, 0.0116, 0.0052, 0.168, (0, 0.636, 0.024), axis='Y', verts=22)
    add_cyl(p, m['titanium'], 0.0132, 0.0132, 0.018, (0, 0.708, 0.024), axis='Y', verts=20)

    w = merge_parts_into_node("Weapon_5", p)
    attach_child_mesh(w, "Anim_Bolt", "w5", bolt_p)
    attach_child_mesh(w, "Anim_Handle", "w5", handle_p)
    attach_child_mesh(w, "Anim_Mag", "w5", mag_p)
    attach_sockets(w, "w5", {
        "Socket_0": (0.0, 0.055, 0.078),
        "Socket_1": (0.0, 0.720, 0.024),
        "Socket_2": (0.0, 0.315, -0.030),
        "Socket_3": (0.0, 0.122, -0.048),
        "Socket_4": (0.0, -0.100, 0.016),
        "Socket_Flash": (0.0, 0.848, 0.024),
    })
    return w


# ==============================================================================
# 5. BUILD 19 MODULAR 5-SLOT ATTACHMENTS (TRUE SEE-THROUGH 3D OPTICS & CC0 PARTS)
# ==============================================================================
def add_optic_rail_clamp(p, m, mat_clamp, y_center, length, knob_side=1):
    add_box(p, mat_clamp, (0.029, length, 0.012), (0, y_center, 0.004), bevel=0.0018)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0045, length * 0.92, 0.009), (sx * 0.0135, y_center, -0.002), bevel=0.0008)
    for ky in (y_center - length * 0.28, y_center + length * 0.28):
        add_cyl(p, m['titanium'], 0.0052, 0.0052, 0.036, (knob_side * 0.003, ky, 0.003), axis='X', verts=12)


def build_optics(m):
    """
    Slot 0:
      Part_0_0: True See-Through Flip-Up BUIS Iron Sights (open ghost-ring peep + MAT_Tritium front post at z=+0.052, x=0)
      Part_0_1: True See-Through COD EOTech EXPS3 1x Sight (open 36x28mm window, MAT_Optic_Glass, child Reticle_3D w/ MAT_Reticle)
      Part_0_2: Trijicon ACOG / Prism 2x Scope (w/ CC0 prism_3x detail)
      Part_0_3: 1-4x24 LPVO Precision Sniper Scope on Bronze Cantilever Mount
    """
    SIGHT_Z = 0.052

    # --- Part_0_0: True Unobstructed Flip-Up Ghost-Ring Iron Sights (sightline z = +0.052, x = 0.0) ---
    p = []
    # Rear BUIS base + split left/right U-cradle arms supporting an OPEN Ghost-Ring Peep Tube (r_in=0.0086m, ZERO central block!)
    add_optic_rail_clamp(p, m, m['gunmetal'], -0.125, 0.034, knob_side=1)
    add_box(p, m['gunmetal'], (0.024, 0.015, 0.022), (0, -0.125, 0.018), bevel=0.0018)
    for sx in (-1, 1):
        add_box(p, m['gunmetal'], (0.0046, 0.013, 0.028), (sx * 0.0112, -0.127, 0.038), bevel=0.0012)
        add_box(p, m['steel'], (0.0038, 0.012, 0.022), (sx * 0.0145, -0.128, 0.055), rot=(0, sx * math.radians(7), 0), bevel=0.001)
    add_tube(p, m['steel'], 0.0132, 0.0132, 0.0086, 0.0065, (0, -0.128, SIGHT_Z), axis='Y', verts=24)
    add_cyl(p, m['titanium'], 0.0052, 0.0052, 0.033, (0.003, -0.125, 0.024), axis='X', verts=12)

    # Front BUIS base + protective HK/Troy flared side wings + slim steel post + crisp MAT_Tritium tip centered at (0, +0.198, +0.052)!
    add_optic_rail_clamp(p, m, m['gunmetal'], 0.196, 0.034, knob_side=-1)
    add_box(p, m['gunmetal'], (0.024, 0.016, 0.024), (0, 0.196, 0.020), bevel=0.0018)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0040, 0.014, 0.038), (sx * 0.0132, 0.198, 0.049), rot=(0, sx * math.radians(-8), 0), bevel=0.0012)
    add_cyl(p, m['steel'], 0.0016, 0.0014, 0.020, (0, 0.198, 0.040), axis='Z', verts=10)
    add_cyl(p, m['glow_tritium'], 0.0016, 0.0015, 0.0042, (0, 0.198, SIGHT_Z), axis='Z', verts=12)
    merge_parts_into_node("Part_0_0", p)

    # --- Part_0_1: COD EOTech EXPS3 1x Holographic Sight (Open 36x28mm Window + MAT_Optic_Glass + Child Reticle_3D!) ---
    p, ret_p = [], []
    add_optic_rail_clamp(p, m, m['steel'], 0.0, 0.074, knob_side=-1)
    # Integrate CC0 holo.glb clamp bolts & elevation/windage dial hardware (all seated low at z <= 0.034, outside window!)
    add_cc0_submesh(
        p, os.path.join("fc_cc0", "holo.glb"),
        ["clamp_bolt_l", "clamp_bolt_r", "dial"], m['titanium'],
        scale=(1.0, 1.0, 0.85), loc=(0.0, 0.0, 0.0), decimate_ratio=0.55, uv_scale=6.0
    )
    add_box(p, m['titanium'], (0.006, 0.046, 0.010), (-0.018, -0.004, 0.006), bevel=0.0012)  # QD throw lever
    # Lower electronics base (top sill strictly at z = +0.036 -> 16mm below SIGHT_Z = 0.052!)
    add_box(p, m['poly_black'], (0.045, 0.084, 0.020), (0, 0.002, 0.0185), bevel=0.0026, taper_top_x=0.94)
    add_box(p, m['steel'], (0.040, 0.068, 0.0080), (0, -0.002, 0.0320), bevel=0.0015)
    # Low-slung transverse CR123 battery compartment at front (top at z = 0.0285, completely below window sill 0.036!)
    add_cyl(p, m['fde_metal'], 0.0096, 0.0096, 0.048, (0.003, 0.033, 0.0188), axis='X', verts=16)
    add_cyl(p, m['titanium'], 0.0104, 0.0104, 0.007, (0.026, 0.033, 0.0188), axis='X', verts=16)

    # Rugged Outer FDE Protective Aluminum Hood & Inner Matte Black Window Frame
    # Clear unobstructed window opening: width = 0.038m (x = -0.019..+0.019), height = 0.031m (z = +0.0365..+0.0675), center z = +0.052!
    for sx in (-1, 1):
        add_box(p, m['fde_metal'], (0.0056, 0.068, 0.045), (sx * 0.0248, -0.004, 0.052), bevel=0.0018)
        add_box(p, m['steel'], (0.0030, 0.052, 0.035), (sx * 0.0205, -0.004, 0.052), bevel=0.0008)
    add_box(p, m['fde_metal'], (0.055, 0.068, 0.0068), (0, -0.004, 0.076), bevel=0.002, taper_top_x=0.86)
    add_box(p, m['steel'], (0.044, 0.052, 0.0030), (0, -0.004, 0.0690), bevel=0.0008)

    # Faint Anti-Reflective Optical Glass Pane (MAT_Optic_Glass, alphaMode='BLEND', opacity ~0.09)
    add_box(p, m['optic_glass_clear'], (0.038, 0.0016, 0.031), (0, 0.002, SIGHT_Z), bevel=0.0)

    # Separate Child Node 'Reticle_3D' (MAT_Reticle, alphaMode='BLEND', rest offset (0,0,0), centered at (0, 0, +0.052))!
    add_torus_ring(ret_p, m['reticle_3d'], 0.0060, 0.00044, (0, 0.0, SIGHT_Z), axis='Y', maj_seg=24, min_seg=6)
    add_cyl(ret_p, m['reticle_3d'], 0.00090, 0.00090, 0.0010, (0, 0.0, SIGHT_Z), axis='Y', verts=10)
    for ang_deg in (0, 90, 180, 270):
        ar = math.radians(ang_deg)
        tx = math.cos(ar) * 0.0070
        tz = SIGHT_Z + math.sin(ar) * 0.0070
        add_box(ret_p, m['reticle_3d'], (0.0020 if ang_deg in (0, 180) else 0.00065, 0.0008, 0.00065 if ang_deg in (0, 180) else 0.0020), (tx, 0.0, tz), bevel=0.0)

    holo_obj = merge_parts_into_node("Part_0_1", p)
    attach_child_mesh(holo_obj, "Reticle_3D", "p01", ret_p)

    # --- Part_0_2: Trijicon ACOG TA31 / Elcan 2x Combat Prism Scope (w/ CC0 prism_3x details) ---
    p = []
    add_optic_rail_clamp(p, m, m['gunmetal'], 0.0, 0.088, knob_side=1)
    add_cc0_submesh(
        p, os.path.join("fc_cc0", "prism_3x.glb"),
        ["body_seam", "objective_lip", "turret_side", "turret_side_cap"], m['titanium'],
        scale=(0.95, 1.08, 0.95), loc=(0.0, 0.004, 0.024), decimate_ratio=0.35, uv_scale=5.0
    )
    add_box(p, m['gunmetal'], (0.024, 0.076, 0.040), (0, -0.002, 0.028), bevel=0.0025, taper_top_x=0.78, shear_y_top=-0.008)
    add_cyl(p, m['gunmetal'], 0.020, 0.0185, 0.075, (0, -0.005, 0.064), axis='Y', verts=20)
    add_tube(p, m['gunmetal'], 0.0185, 0.0245, 0.0195, 0.056, (0, 0.058, 0.064), axis='Y', verts=22)
    add_tube(p, m['rubber'], 0.0215, 0.019, 0.0155, 0.046, (0, -0.062, 0.064), axis='Y', verts=22)
    add_cyl(p, m['glass_ruby'], 0.0196, 0.0196, 0.003, (0, 0.078, 0.064), axis='Y', verts=20)
    add_cyl(p, m['glass_cyan'], 0.0156, 0.0156, 0.003, (0, -0.078, 0.064), axis='Y', verts=20)
    add_cyl(p, m['steel'], 0.0095, 0.0095, 0.016, (0, -0.012, 0.087), axis='Z', verts=14)
    add_cyl(p, m['steel'], 0.0095, 0.0095, 0.016, (0.024, -0.012, 0.064), axis='X', verts=14)
    add_box(p, m['steel'], (0.012, 0.012, 0.010), (0, 0.016, 0.086), bevel=0.001)
    add_box(p, m['steel'], (0.012, 0.012, 0.010), (0, 0.072, 0.090), bevel=0.001)
    add_loft_path(p, m['glow_red'], [
        ((0, 0.014, 0.089), 0.0034, 0.0034),
        ((0, 0.044, 0.092), 0.0036, 0.0036),
        ((0, 0.074, 0.093), 0.0034, 0.0034),
    ], segs=10)
    merge_parts_into_node("Part_0_2", p)

    # --- Part_0_3: Vortex Razor / Nightforce 1-4x24 LPVO Precision Sniper Scope on Bronze Cantilever Mount ---
    p = []
    add_optic_rail_clamp(p, m, m['bronze'], -0.005, 0.098, knob_side=-1)
    for ry in (-0.036, 0.048):
        add_box(p, m['bronze'], (0.016, 0.024, 0.048), (0, ry - 0.012, 0.032), bevel=0.002, shear_y_top=0.022)
        add_tube(p, m['bronze'], 0.0195, 0.0195, 0.0155, 0.020, (0, ry, 0.066), axis='Y', verts=22)
        for sx in (-1, 1):
            add_box(p, m['bronze'], (0.007, 0.020, 0.008), (sx * 0.021, ry, 0.066), bevel=0.001)

    add_cyl(p, m['steel'], 0.0152, 0.0152, 0.185, (0, 0.018, 0.066), axis='Y', verts=22)
    add_box(p, m['gunmetal'], (0.035, 0.036, 0.035), (0, 0.006, 0.066), bevel=0.003)
    add_cyl(p, m['gunmetal'], 0.0115, 0.0115, 0.020, (0, 0.006, 0.091), axis='Z', verts=16)
    add_cyl(p, m['gunmetal'], 0.0110, 0.0110, 0.018, (0.024, 0.006, 0.066), axis='X', verts=16)
    add_cyl(p, m['gunmetal'], 0.0105, 0.0105, 0.015, (-0.023, 0.006, 0.066), axis='X', verts=16)
    add_cyl(p, m['orange_anod'], 0.0118, 0.0118, 0.003, (0, 0.006, 0.084), axis='Z', verts=16)

    add_tube(p, m['gunmetal'], 0.0215, 0.0175, 0.0175, 0.064, (0, -0.092, 0.066), axis='Y', verts=22)
    add_cyl(p, m['titanium'], 0.0195, 0.0195, 0.018, (0, -0.058, 0.066), axis='Y', verts=22)
    add_box(p, m['bronze'], (0.007, 0.010, 0.026), (-0.018, -0.058, 0.081), rot=(0, math.radians(-38), 0), bevel=0.0015)
    add_tube(p, m['steel'], 0.0155, 0.0205, 0.0168, 0.055, (0, 0.125, 0.066), axis='Y', verts=22)
    add_cyl(p, m['glass_cyan'], 0.0169, 0.0169, 0.003, (0, 0.145, 0.066), axis='Y', verts=20)
    add_cyl(p, m['glass_cyan'], 0.0176, 0.0176, 0.003, (0, -0.116, 0.066), axis='Y', verts=20)
    merge_parts_into_node("Part_0_3", p)


def build_muzzles(m):
    """Slot 1: Part_1_0 (A2 Birdcage), Part_1_1 (3-Prong Flash Hider), Part_1_2 (CC0+CNC Muzzle Brake), Part_1_3 (SOCOM Suppressor)."""

    # --- Part_1_0: NATO A2 Birdcage Flash Compensator ---
    p = []
    add_cyl(p, m['titanium'], 0.0112, 0.0112, 0.008, (0, 0.002, 0), axis='Y', verts=18)
    add_box(p, m['steel'], (0.0195, 0.014, 0.0195), (0, 0.012, 0), bevel=0.0018)
    add_tube(p, m['steel'], 0.0112, 0.0112, 0.0068, 0.044, (0, 0.040, 0), axis='Y', verts=22)
    add_cyl(p, m['bore_black'], 0.0066, 0.0066, 0.036, (0, 0.036, 0), axis='Y', verts=14)
    for gi in range(3):
        add_torus_ring(p, m['gunmetal'], 0.0113, 0.0009, (0, 0.024 + gi * 0.009, 0), axis='Y', maj_seg=22, min_seg=6)
    for a_deg in (-50, -25, 0, 25, 50):
        ang = math.radians(a_deg)
        add_box(p, m['bore_black'], (0.0032, 0.022, 0.0045), (math.sin(ang) * 0.0098, 0.043, math.cos(ang) * 0.0098), rot=(0, -ang, 0), bevel=0.0)
    merge_parts_into_node("Part_1_0", p)

    # --- Part_1_1: SureFire 3-Prong Tactical Flash Hider ---
    p = []
    add_cyl(p, m['bronze'], 0.0124, 0.0124, 0.012, (0, 0.004, 0), axis='Y', verts=20)
    add_tube(p, m['steel'], 0.0120, 0.0116, 0.0068, 0.022, (0, 0.020, 0), axis='Y', verts=22)
    add_cyl(p, m['bore_black'], 0.0066, 0.0066, 0.016, (0, 0.018, 0), axis='Y', verts=14)
    for pi in range(3):
        ang = math.radians(90 + pi * 120)
        add_box(
            p, m['steel'], (0.0058, 0.048, 0.0048), (math.cos(ang) * 0.0086, 0.054, math.sin(ang) * 0.0086),
            rot=(0, -ang + math.pi / 2, 0), bevel=0.0011, taper_top_x=0.82
        )
    merge_parts_into_node("Part_1_1", p)

    # --- Part_1_2: Dual-Chamber Precision Muzzle Brake (integrating CC0 compensator.glb collar & ports) ---
    p = []
    add_cc0_submesh(
        p, os.path.join("fc_cc0", "compensator.glb"),
        ["collar", "port_a", "port_b", "port_c"], m['titanium'],
        scale=(0.82, 1.05, 0.80), loc=(0.0, 0.004, 0.0), decimate_ratio=0.55, uv_scale=6.0
    )
    add_cyl(p, m['steel'], 0.0125, 0.0125, 0.012, (0, 0.004, 0), axis='Y', verts=20)
    for sz in (-1, 1):
        add_box(p, m['gunmetal'], (0.028, 0.070, 0.0062), (0, 0.044, sz * 0.0102), bevel=0.0014)
    for by in (0.015, 0.042, 0.068):
        add_box(p, m['gunmetal'], (0.030, 0.010, 0.026), (0, by, 0), bevel=0.0015)
        add_tube(p, m['steel'], 0.0085, 0.0085, 0.0052, 0.012, (0, by, 0), axis='Y', verts=18)
    add_cyl(p, m['bore_black'], 0.0052, 0.0052, 0.066, (0, 0.042, 0), axis='Y', verts=14)
    merge_parts_into_node("Part_1_2", p)

    # --- Part_1_3: SureFire SOCOM556-RC2 Tactical Suppressor ---
    p = []
    add_cyl(p, m['bronze'], 0.0195, 0.0205, 0.032, (0, 0.014, 0), axis='Y', verts=24)
    add_box(p, m['steel'], (0.008, 0.016, 0.007), (0.019, 0.016, 0.006), bevel=0.001)
    add_tube(p, m['gunmetal'], 0.0205, 0.0205, 0.0062, 0.156, (0, 0.108, 0), axis='Y', verts=26)
    add_cyl(p, m['bore_black'], 0.0060, 0.0060, 0.150, (0, 0.106, 0), axis='Y', verts=14)
    add_cyl(p, m['fde_metal'], 0.0211, 0.0211, 0.034, (0, 0.072, 0), axis='Y', verts=26)
    for ry in (0.044, 0.102, 0.126, 0.150, 0.172):
        add_torus_ring(p, m['steel'], 0.0206, 0.0012, (0, ry, 0), axis='Y', maj_seg=24, min_seg=6)
    for fi in range(6):
        ang = (fi / 6.0) * math.pi * 2.0
        add_box(p, m['steel'], (0.004, 0.005, 0.006), (math.cos(ang) * 0.014, 0.186, math.sin(ang) * 0.014), rot=(0, -ang, 0), bevel=0.0008)
    merge_parts_into_node("Part_1_3", p)


def build_foregrips(m):
    """Slot 2: Part_2_1 (AFG Angled w/ CC0 integration), Part_2_2 (Knurled Vertical), Part_2_3 (Hera CQR Triangle)."""

    # --- Part_2_1: Magpul AFG-2 M-LOK Angled Foregrip ---
    p = []
    add_cc0_submesh(
        p, os.path.join("fc_cc0", "angled_grip.glb"),
        ["clamp", "clamp_screw", "ramp", "nose"], m['poly_black'],
        scale=(0.94, 1.05, 0.96), loc=(0.0, 0.0, 0.002), decimate_ratio=0.75, uv_scale=5.2
    )
    add_box(p, m['steel'], (0.026, 0.106, 0.010), (0, 0.0, -0.002), bevel=0.0016)
    for sy in (-0.034, 0.034):
        add_cyl(p, m['titanium'], 0.0036, 0.0036, 0.028, (0, sy, -0.002), axis='X', verts=10)
    add_box(p, m['poly_black'], (0.031, 0.094, 0.024), (0, -0.002, -0.032), rot=(math.radians(28), 0, 0), bevel=0.0035, taper_top_x=0.88)
    add_box(p, m['fde_poly'], (0.033, 0.022, 0.012), (0, 0.002, -0.033), rot=(math.radians(28), 0, 0), bevel=0.002)
    add_box(p, m['poly_black'], (0.030, 0.016, 0.028), (0, 0.046, -0.016), rot=(math.radians(-14), 0, 0), bevel=0.0025)
    for ri in range(4):
        add_box(p, m['steel'], (0.0325, 0.005, 0.006), (0, -0.034 + ri * 0.014, -0.048 + ri * 0.0075), rot=(math.radians(28), 0, 0), bevel=0.0008)
    merge_parts_into_node("Part_2_1", p)

    # --- Part_2_2: Knurled Vertical Tactical Foregrip ---
    p = []
    add_box(p, m['gunmetal'], (0.030, 0.056, 0.014), (0, 0.0, -0.004), bevel=0.002)
    add_cyl(p, m['titanium'], 0.0048, 0.0048, 0.034, (0, 0.0, -0.004), axis='X', verts=12)
    add_cyl(p, m['poly_black'], 0.0165, 0.0155, 0.092, (0, 0.0, -0.054), axis='Z', verts=20)
    for ki in range(5):
        add_torus_ring(p, m['steel'], 0.0163, 0.0014, (0, 0.0, -0.026 - ki * 0.014), axis='Z', maj_seg=20, min_seg=6)
    add_cyl(p, m['gunmetal'], 0.0178, 0.0165, 0.014, (0, 0.0, -0.104), axis='Z', verts=20)
    merge_parts_into_node("Part_2_2", p)

    # --- Part_2_3: Hera CQR Skeletonized Closed-Triangle Stability Foregrip ---
    p = []
    add_box(p, m['gunmetal'], (0.028, 0.118, 0.012), (0, 0.0, -0.003), bevel=0.0018)
    for sy in (-0.042, 0.042):
        add_cyl(p, m['bronze'], 0.0038, 0.0038, 0.030, (0, sy, -0.003), axis='X', verts=10)
    add_box(p, m['poly_black'], (0.030, 0.028, 0.096), (0, 0.026, -0.050), rot=(math.radians(24), 0, 0), bevel=0.0032)
    add_box(p, m['fde_poly'], (0.032, 0.018, 0.058), (0, 0.029, -0.052), rot=(math.radians(24), 0, 0), bevel=0.002)
    add_box(p, m['gunmetal'], (0.026, 0.022, 0.094), (0, -0.028, -0.048), rot=(math.radians(-26), 0, 0), bevel=0.0028)
    add_box(p, m['poly_black'], (0.031, 0.042, 0.018), (0, 0.0, -0.092), bevel=0.0028)
    add_box(p, m['gunmetal'], (0.028, 0.016, 0.024), (0, 0.052, -0.016), rot=(math.radians(-16), 0, 0), bevel=0.002)
    merge_parts_into_node("Part_2_3", p)


def _add_mag_feed_tower(p, m):
    add_box(p, m['steel'], (0.023, 0.058, 0.026), (0, 0.0, 0.010), bevel=0.0016)
    for sx in (-1, 1):
        add_box(p, m['titanium'], (0.004, 0.046, 0.006), (sx * 0.009, 0.002, 0.024), bevel=0.0008)
    add_cartridge_556(p, m['brass'], m['copper'], (0, 0.003, 0.021), rot=(0, 0, 0), scale=0.95)


def build_magazines(m):
    """Slot 3: Part_3_0 (Windowed PMAG + Brass Rounds), Part_3_1 (Fast-Pull Ranger Loop), Part_3_2 (45rd Quad-Stack), Part_3_3 (60rd Drum)."""

    # --- Part_3_0: 30rd PMAG Gen M3 with Translucent Windows & 6 Visible Stacked Brass Cartridges ---
    p = []
    _add_mag_feed_tower(p, m)
    add_box(p, m['poly_black'], (0.025, 0.062, 0.036), (0, 0.002, -0.018), rot=(math.radians(5), 0, 0), bevel=0.002)
    add_box(p, m['poly_black'], (0.025, 0.018, 0.102), (0, 0.030, -0.084), rot=(math.radians(11), 0, 0), bevel=0.002)
    add_box(p, m['poly_black'], (0.025, 0.018, 0.102), (0, -0.016, -0.084), rot=(math.radians(11), 0, 0), bevel=0.002)
    add_box(p, m['bore_black'], (0.011, 0.034, 0.096), (0, 0.007, -0.084), rot=(math.radians(11), 0, 0), bevel=0.0)
    for ci in range(6):
        t = ci / 5.0
        cz = -0.046 - ci * 0.0145
        cy = 0.003 + ci * 0.0028
        cx = 0.0018 if (ci % 2 == 0) else -0.0018
        add_cartridge_556(p, m['brass'], m['copper'], (cx, cy, cz), rot=(math.radians(10 + t * 4), 0, 0), scale=0.92)
    add_box(p, m['orange_anod'], (0.016, 0.012, 0.008), (0, 0.016, -0.128), rot=(math.radians(13), 0, 0), bevel=0.001)
    for sx in (-1, 1):
        add_box(p, m['glass_window'], (0.0018, 0.030, 0.092), (sx * 0.0115, 0.007, -0.084), rot=(math.radians(11), 0, 0), bevel=0.0)
    add_box(p, m['poly_black'], (0.0255, 0.063, 0.048), (0, 0.018, -0.152), rot=(math.radians(16), 0, 0), bevel=0.0022)
    for ri in range(3):
        add_box(p, m['steel'], (0.027, 0.052, 0.0045), (0, 0.016 + ri * 0.003, -0.138 - ri * 0.013), rot=(math.radians(16), 0, 0), bevel=0.0008)
    add_box(p, m['poly_black'], (0.0285, 0.068, 0.012), (0, 0.026, -0.176), rot=(math.radians(17), 0, 0), bevel=0.002)
    merge_parts_into_node("Part_3_0", p)

    # --- Part_3_1: Fast-Pull Brushed STANAG Mag with FDE Band & Rubber Magpul Ranger Loop ---
    p = []
    _add_mag_feed_tower(p, m)
    for seg in range(5):
        ang = math.radians(5 + seg * 3.0)
        sy = 0.002 + seg * 0.0036
        sz = -0.018 - seg * 0.031
        mat_seg = m['fde_poly'] if seg >= 3 else m['titanium']
        add_box(p, mat_seg, (0.024, 0.061, 0.034), (0, sy, sz), rot=(ang, 0, 0), bevel=0.002)
        if seg < 3:
            for ry_off in (-0.014, 0.014):
                add_box(p, m['steel'], (0.0255, 0.005, 0.028), (0, sy + ry_off, sz), rot=(ang, 0, 0), bevel=0.0)
    add_box(p, m['fde_poly'], (0.0275, 0.065, 0.022), (0, 0.019, -0.156), rot=(math.radians(16), 0, 0), bevel=0.0024)
    add_loft_path(p, m['rubber'], [
        ((0, -0.010, -0.162), 0.0095, 0.0036),
        ((0, -0.014, -0.192), 0.0095, 0.0036),
        ((0, 0.008, -0.208), 0.0095, 0.0036),
        ((0, 0.038, -0.196), 0.0095, 0.0036),
        ((0, 0.044, -0.166), 0.0095, 0.0036),
    ], segs=12, cap_ends=True, rect_power=0.65)
    merge_parts_into_node("Part_3_1", p)

    # --- Part_3_2: 45-Round Extended Quad-Stack "Coffin" Tactical Magazine ---
    p = []
    _add_mag_feed_tower(p, m)
    add_box(p, m['gunmetal'], (0.025, 0.062, 0.036), (0, 0.002, -0.016), rot=(math.radians(4), 0, 0), bevel=0.002)
    add_box(p, m['gunmetal'], (0.039, 0.064, 0.034), (0, 0.005, -0.048), rot=(math.radians(7), 0, 0), bevel=0.0025, taper_top_x=0.64)
    for seg in range(4):
        ang = math.radians(9 + seg * 2.8)
        sy = 0.010 + seg * 0.0055
        sz = -0.082 - seg * 0.038
        add_box(p, m['poly_black'], (0.039, 0.065, 0.041), (0, sy, sz), rot=(ang, 0, 0), bevel=0.0026)
        add_box(p, m['gunmetal'], (0.041, 0.046, 0.006), (0, sy, sz), rot=(ang, 0, 0), bevel=0.001)
    add_box(p, m['bronze'], (0.042, 0.069, 0.020), (0, 0.032, -0.220), rot=(math.radians(18), 0, 0), bevel=0.0028)
    merge_parts_into_node("Part_3_2", p)

    # --- Part_3_3: Magpul PMAG D-60 60-Round Cylindrical Drum Magazine ---
    p = []
    _add_mag_feed_tower(p, m)
    add_box(p, m['poly_black'], (0.026, 0.060, 0.052), (0, 0.0, -0.024), bevel=0.0025)
    drum_z = -0.112
    add_cyl(p, m['poly_black'], 0.066, 0.066, 0.066, (0, 0.002, drum_z), axis='Y', verts=28)
    add_cyl(p, m['gunmetal'], 0.052, 0.052, 0.070, (0, 0.002, drum_z), axis='Y', verts=24)
    add_cyl(p, m['titanium'], 0.020, 0.020, 0.074, (0, 0.002, drum_z), axis='Y', verts=18)
    add_box(p, m['bronze'], (0.014, 0.008, 0.048), (0.014, 0.038, drum_z + 0.014), rot=(0, math.radians(-28), 0), bevel=0.0015)
    for ri in range(10):
        ang = (ri / 10.0) * math.pi * 2.0
        add_box(p, m['steel'], (0.007, 0.054, 0.007), (math.cos(ang) * 0.0655, 0.002, drum_z + math.sin(ang) * 0.0655), rot=(0, -ang, 0), bevel=0.001)
    add_box(p, m['bore_black'], (0.016, 0.006, 0.036), (0.028, -0.030, drum_z), bevel=0.0)
    for bi in range(-1, 2):
        add_cyl(p, m['brass'], 0.0042, 0.0042, 0.010, (0.028, -0.029, drum_z + bi * 0.010), axis='X', verts=10)
    add_box(p, m['glass_window'], (0.016, 0.002, 0.036), (0.028, -0.034, drum_z), bevel=0.0)
    merge_parts_into_node("Part_3_3", p)


def build_stocks(m):
    """Slot 4: Part_4_0 (SOPMOD Crane), Part_4_1 (CC0+CNC Skeletonized), Part_4_2 (CTR Buffer), Part_4_3 (CC0+CNC PRS Marksman)."""

    # --- Part_4_0: B5 / LMT SOPMOD Crane Cheek-Weld Buttstock ---
    p = []
    add_cyl(p, m['gunmetal'], 0.0185, 0.0185, 0.016, (0, -0.006, 0), axis='Y', verts=20)
    add_cyl(p, m['gunmetal'], 0.0152, 0.0152, 0.195, (0, -0.102, 0), axis='Y', verts=20)
    add_box(p, m['poly_black'], (0.038, 0.172, 0.044), (0, -0.132, 0.002), bevel=0.0035, taper_top_x=0.84)
    for sx in (-1, 1):
        add_cyl(p, m['fde_poly'], 0.0115, 0.0115, 0.155, (sx * 0.019, -0.136, -0.008), axis='Y', verts=16)
    add_box(p, m['poly_black'], (0.028, 0.135, 0.026), (0, -0.152, -0.046), rot=(math.radians(24), 0, 0), bevel=0.0025)
    add_box(p, m['steel'], (0.022, 0.068, 0.012), (0, -0.118, -0.030), rot=(math.radians(8), 0, 0), bevel=0.0012)
    add_tube(p, m['titanium'], 0.008, 0.008, 0.0048, 0.034, (0, -0.192, -0.026), axis='X', verts=14)
    add_box(p, m['poly_black'], (0.044, 0.024, 0.122), (0, -0.212, -0.036), bevel=0.003)
    add_box(p, m['rubber'], (0.045, 0.014, 0.124), (0, -0.228, -0.036), bevel=0.0028)
    merge_parts_into_node("Part_4_0", p)

    # --- Part_4_1: JMac / SIG MCX Skeletonized Folding Billet Stock (integrating CC0 stock_skeleton.glb) ---
    p = []
    add_cc0_submesh(
        p, os.path.join("fc_cc0", "stock_skeleton.glb"),
        ["cheek_sleeve", "pad", "rib0", "rib2", "rib4", "rib6", "rib8"], m['poly_black'],
        scale=(0.95, 0.98, 0.95), loc=(0.0, 0.0, 0.0), decimate_ratio=0.55, uv_scale=5.0
    )
    add_box(p, m['steel'], (0.032, 0.024, 0.046), (0, -0.010, -0.004), bevel=0.0022)
    add_cyl(p, m['titanium'], 0.009, 0.009, 0.048, (-0.016, -0.014, -0.004), axis='Z', verts=16)
    add_cyl(p, m['orange_anod'], 0.0055, 0.0055, 0.052, (-0.016, -0.014, -0.004), axis='Z', verts=12)
    add_box(p, m['titanium'], (0.016, 0.168, 0.014), (0, -0.104, 0.010), bevel=0.002)
    add_box(p, m['titanium'], (0.015, 0.176, 0.013), (0, -0.104, -0.038), rot=(math.radians(17), 0, 0), bevel=0.002)
    add_box(p, m['gunmetal'], (0.013, 0.011, 0.044), (0, -0.082, -0.008), rot=(math.radians(-22), 0, 0), bevel=0.0014)
    add_box(p, m['gunmetal'], (0.013, 0.011, 0.068), (0, -0.142, -0.022), rot=(math.radians(18), 0, 0), bevel=0.0014)
    add_box(p, m['gunmetal'], (0.028, 0.016, 0.108), (0, -0.190, -0.032), bevel=0.0022)
    add_box(p, m['rubber'], (0.030, 0.011, 0.110), (0, -0.201, -0.032), bevel=0.002)
    merge_parts_into_node("Part_4_1", p)

    # --- Part_4_2: Magpul CTR Friction-Lock Padded Recoil-Buffer Stock ---
    p = []
    add_cyl(p, m['steel'], 0.0185, 0.0185, 0.016, (0, -0.006, 0), axis='Y', verts=20)
    add_cyl(p, m['gunmetal'], 0.0155, 0.0155, 0.205, (0, -0.106, 0), axis='Y', verts=20)
    add_box(p, m['poly_black'], (0.038, 0.175, 0.038), (0, -0.132, 0.004), bevel=0.0032, taper_top_x=0.84)
    add_box(p, m['poly_black'], (0.026, 0.165, 0.018), (0, -0.142, -0.052), rot=(math.radians(26), 0, 0), bevel=0.0025)
    add_box(p, m['poly_black'], (0.040, 0.028, 0.126), (0, -0.214, -0.038), bevel=0.0028)
    add_cyl(p, m['bronze'], 0.0085, 0.0085, 0.082, (0, -0.138, -0.024), axis='Y', verts=16)
    add_box(p, m['fde_poly'], (0.022, 0.048, 0.012), (0, -0.106, -0.028), bevel=0.0015)
    add_box(p, m['rubber'], (0.042, 0.022, 0.128), (0, -0.236, -0.038), bevel=0.003)
    for vz in (-0.068, -0.038, -0.008):
        add_box(p, m['bore_black'], (0.044, 0.008, 0.009), (0, -0.235, vz), bevel=0.0)
    merge_parts_into_node("Part_4_2", p)

    # --- Part_4_3: Magpul PRS Gen3 Precision Adjustable Marksman Stock (integrating CC0 stock_precision.glb) ---
    p = []
    add_cc0_submesh(
        p, os.path.join("fc_cc0", "stock_precision.glb"),
        ["cheek_wheel", "post0", "bar0"], m['titanium'],
        scale=(1.0, 1.05, 1.0), loc=(0.0, -0.022, -0.008), decimate_ratio=0.50, uv_scale=5.0
    )
    add_cyl(p, m['steel'], 0.019, 0.019, 0.020, (0, -0.008, 0), axis='Y', verts=20)
    add_box(p, m['fde_poly'], (0.040, 0.225, 0.040), (0, -0.122, 0.002), bevel=0.0035, taper_top_x=0.86)
    add_box(p, m['fde_poly'], (0.034, 0.205, 0.024), (0, -0.132, -0.068), rot=(math.radians(14), 0, 0), bevel=0.003)
    add_box(p, m['fde_poly'], (0.040, 0.042, 0.072), (0, -0.038, -0.030), bevel=0.0028)
    add_box(p, m['fde_poly'], (0.042, 0.045, 0.118), (0, -0.218, -0.040), bevel=0.003)
    for dy in (-0.105, -0.162):
        add_cyl(p, m['chrome'], 0.0042, 0.0042, 0.068, (0, dy, -0.036), axis='Z', verts=12)
        add_cyl(p, m['gunmetal'], 0.0185, 0.0185, 0.014, (0, dy, -0.036), axis='Z', verts=20)
    for py in (-0.100, -0.170):
        add_cyl(p, m['chrome'], 0.0048, 0.0048, 0.024, (0, py, 0.022), axis='Z', verts=12)
    add_box(p, m['poly_black'], (0.044, 0.128, 0.018), (0, -0.135, 0.032), bevel=0.0035, taper_top_x=0.82)
    add_box(p, m['gunmetal'], (0.024, 0.075, 0.010), (0, -0.175, -0.085), rot=(math.radians(14), 0, 0), bevel=0.0015)
    for pz in (-0.010, -0.070):
        add_cyl(p, m['chrome'], 0.0048, 0.0048, 0.022, (0, -0.240, pz), axis='Y', verts=12)
    add_box(p, m['gunmetal'], (0.042, 0.012, 0.130), (0, -0.248, -0.040), bevel=0.002)
    add_box(p, m['rubber'], (0.044, 0.018, 0.132), (0, -0.260, -0.040), bevel=0.003)
    merge_parts_into_node("Part_4_3", p)


# ==============================================================================
# 6. SPLIT FIRST-PERSON ARMS (Arm_L & Arm_R) & 4 OPERATOR Q SKILL GADGETS
# ==============================================================================
def add_sculpted_tactical_arm(p, m, sleeve_mat, accent_mat, shoulder_pt, elbow_pt, wrist_pt, palm_pt,
                              is_left=True, with_watch=False, finger_pose="rifle_support"):
    """
    Sculpts a COD Tier-1 Ripstop combat sleeve with seam stitching & forearm folds, Velcro cuff,
    Poly Haven CC0 digital_wrist_watch GPS field watch (on Arm_L), goatskin leather glove,
    and 2x2 twill carbon-fiber hard-knuckle armor shell + 5 articulated fingers!
    """
    sh = Vector(shoulder_pt)
    el = Vector(elbow_pt)
    wr = Vector(wrist_pt)
    pm = Vector(palm_pt)
    sx = -1.0 if is_left else 1.0

    # Extend upper-arm anchor ~16cm further back/down toward shoulder so sleeve cap never enters bottom viewport
    upper_dir = (sh - el).normalized()
    sh_back = sh + upper_dir * 0.165
    fore_dir = (wr - el).normalized()
    hand_dir = (pm - wr).normalized()

    # 1. Ripstop Combat Sleeve extending from deep shoulder anchor all the way past wrist_pt (wr + 1.8cm)
    p1 = sh.lerp(el, 0.50)
    p2 = el.lerp(wr, 0.34)
    p3 = el.lerp(wr, 0.70)
    p4 = el.lerp(wr, 0.90)
    wr_cuff_end = wr + hand_dir * 0.018
    add_loft_path(p, sleeve_mat, [
        (sh_back, 0.060, 0.058),
        (sh, 0.056, 0.054),
        (p1, 0.053, 0.051),
        (el, 0.051, 0.049),
        (p2, 0.048, 0.045),
        (p3, 0.045, 0.042),
        (p4, 0.040, 0.037),
        (wr, 0.038, 0.035),
        (wr_cuff_end, 0.036, 0.033),
    ], segs=14, rect_power=0.82, uv_scale=3.8)

    # 2. 100% Airtight Continuous Inner Wrist-to-Palm Gauntlet Loft (bridges deep inside forearm el.lerp(wr,0.68) -> wr -> pm!)
    add_loft_path(p, m['leather'], [
        (el.lerp(wr, 0.68), 0.034, 0.031),
        (el.lerp(wr, 0.88), 0.034, 0.030),
        (wr, 0.034, 0.029),
        (wr.lerp(pm, 0.24), 0.033, 0.026),
        (wr.lerp(pm, 0.52), 0.035, 0.023),
        (wr.lerp(pm, 0.82), 0.036, 0.020),
        (pm + hand_dir * 0.018, 0.033, 0.017),
    ], segs=14, rect_power=0.72, uv_scale=6.0)

    cuff_rot = Vector((0, 1, 0)).rotation_difference(fore_dir).to_euler('XYZ')
    h_rot = Vector((0, 1, 0)).rotation_difference(hand_dir).to_euler('XYZ')
    cuff_pt = el.lerp(wr, 0.92)
    add_cyl(p, sleeve_mat, 0.0415, 0.0395, 0.030, tuple(cuff_pt), axis='Y', verts=16, rot=tuple(cuff_rot))
    # Overlapping Velcro neoprene glove gauntlet cuff spanning across the entire wrist joint
    add_cyl(p, m['rubber'], 0.0372, 0.0355, 0.046, tuple(wr.lerp(pm, 0.14)), axis='Y', verts=16, rot=tuple(h_rot))
    if accent_mat is not None:
        acc_pt = el.lerp(wr, 0.96)
        add_cyl(p, accent_mat, 0.0385, 0.0385, 0.007, tuple(acc_pt), axis='Y', verts=16, rot=tuple(cuff_rot))

    # 3. Left-Wrist Poly Haven CC0 Digital GPS Tactical Watch seated snug on a 360-deg tactical watch strap (zero gap!)
    if with_watch and is_left:
        strap_center = wr.lerp(pm, 0.08)
        watch_up = Vector((0.013, -0.005, 0.021))
        w_pos = strap_center + watch_up
        w_rot = (math.radians(-24), math.radians(26), math.radians(-14))
        add_cyl(p, m['rubber'], 0.0388, 0.0382, 0.026, tuple(strap_center), axis='Y', verts=18, rot=tuple(h_rot))
        add_box(p, m['rubber'], (0.028, 0.026, 0.014), tuple(strap_center + watch_up * 0.65), rot=w_rot, bevel=0.002)
        has_cc0_watch = add_cc0_submesh(
            p, os.path.join("polyhaven", "digital_wrist_watch", "digital_wrist_watch_1k.gltf"),
            ["digital_wrist_watch"], m['titanium'],
            scale=(1.12, 1.12, 1.25), rot=w_rot, loc=tuple(w_pos),
            decimate_ratio=0.14, uv_scale=8.0
        )
        if not has_cc0_watch:
            add_cyl(p, m['titanium'], 0.019, 0.020, 0.011, tuple(w_pos), axis='Z', verts=20, rot=w_rot)
        add_cyl(p, m['bore_black'], 0.0148, 0.0148, 0.010, tuple(w_pos + Vector((0.001, -0.001, 0.003))), axis='Z', verts=18, rot=w_rot)
        add_box(p, m['glow_cyan'], (0.017, 0.011, 0.0022), tuple(w_pos + Vector((0.002, -0.002, 0.0075))), rot=w_rot, bevel=0.0)

    # 4. Goatskin Leather Tactical Glove Palm + 2x2 Twill Carbon-Fiber Hard-Knuckle Armor Shell!
    mid_hand = wr.lerp(pm, 0.56)
    add_box(p, m['leather'], (0.045, 0.092, 0.029), tuple(mid_hand), rot=tuple(h_rot), bevel=0.005, uv_scale=6.5)
    add_box(p, m['carbon'], (0.046, 0.028, 0.0125), tuple(pm + Vector((sx * 0.008, -0.004, 0.015))), rot=tuple(h_rot), bevel=0.003, uv_scale=7.5)

    # 5 Articulated Leather & Carbon-Backed Gloved Fingers
    if finger_pose == "rifle_trigger":
        add_loft_path(p, m['leather'], [
            (pm + Vector((0.018, 0.010, 0.028)), 0.0068, 0.0068),
            (pm + Vector((0.016, 0.036, 0.036)), 0.0060, 0.0060),
            (pm + Vector((0.003, 0.048, 0.038)), 0.0052, 0.0052),
        ], segs=10, uv_scale=6.5)
        for fi, dz in enumerate((0.006, -0.012, -0.030)):
            add_loft_path(p, m['leather'], [
                (pm + Vector((0.018, 0.006 - fi * 0.004, dz)), 0.0070, 0.0068),
                (pm + Vector((0.004, 0.024 - fi * 0.004, dz + 0.002)), 0.0064, 0.0062),
                (pm + Vector((-0.014, 0.016 - fi * 0.004, dz + 0.001)), 0.0056, 0.0054),
            ], segs=10, uv_scale=6.5)
        add_loft_path(p, m['carbon'], [
            (pm + Vector((0.010, -0.014, 0.032)), 0.0080, 0.0075),
            (pm + Vector((-0.012, -0.010, 0.042)), 0.0070, 0.0068),
            (pm + Vector((-0.022, 0.008, 0.040)), 0.0060, 0.0058),
        ], segs=10, uv_scale=7.0)

    elif finger_pose == "rifle_support":
        for fi in range(4):
            fy = -0.024 + fi * 0.016
            add_loft_path(p, m['leather'], [
                (pm + Vector((-0.016, fy, -0.010)), 0.0068, 0.0066),
                (pm + Vector((0.004, fy + 0.004, -0.014)), 0.0063, 0.0062),
                (pm + Vector((0.022, fy + 0.004, -0.002)), 0.0056, 0.0055),
            ], segs=10, uv_scale=6.5)
        add_loft_path(p, m['carbon'], [
            (pm + Vector((-0.020, -0.016, 0.012)), 0.0078, 0.0072),
            (pm + Vector((-0.024, 0.014, 0.028)), 0.0068, 0.0064),
            (pm + Vector((-0.023, 0.040, 0.032)), 0.0058, 0.0056),
        ], segs=10, uv_scale=7.0)

    elif finger_pose == "pistol_support":
        for fi in range(4):
            dz = 0.016 - fi * 0.016
            add_loft_path(p, m['leather'], [
                (pm + Vector((-0.014, 0.004, dz)), 0.0068, 0.0065),
                (pm + Vector((0.006, 0.024, dz + 0.002)), 0.0062, 0.0060),
                (pm + Vector((0.020, 0.016, dz + 0.002)), 0.0055, 0.0054),
            ], segs=10, uv_scale=6.5)
        add_loft_path(p, m['carbon'], [
            (pm + Vector((-0.016, 0.004, 0.034)), 0.0076, 0.0072),
            (pm + Vector((-0.019, 0.036, 0.048)), 0.0066, 0.0062),
            (pm + Vector((-0.018, 0.064, 0.052)), 0.0056, 0.0054),
        ], segs=10, uv_scale=7.0)

    else:
        for fi in range(4):
            dz = 0.022 - fi * 0.015
            add_loft_path(p, m['leather'], [
                (pm + Vector((-0.012, 0.010, dz)), 0.0068, 0.0066),
                (pm + Vector((0.014, 0.022, dz)), 0.0062, 0.0060),
                (pm + Vector((0.026, 0.002, dz)), 0.0056, 0.0054),
            ], segs=10, uv_scale=6.5)
        add_loft_path(p, m['carbon'], [
            (pm + Vector((-0.014, -0.006, 0.030)), 0.0078, 0.0072),
            (pm + Vector((0.008, 0.018, 0.038)), 0.0066, 0.0062),
        ], segs=10, uv_scale=7.0)


def _create_split_arms_group(group_name, tag, left_parts, right_parts):
    """Creates a clean parent Group node containing two distinct child mesh nodes: Arm_L and Arm_R at rest (0,0,0)!"""
    root = bpy.data.objects.new(group_name, None)
    root.empty_display_size = 0.05
    root.empty_display_type = 'PLAIN_AXES'
    bpy.context.collection.objects.link(root)
    root.location = (0.0, 0.0, 0.0)
    root.rotation_euler = (0.0, 0.0, 0.0)
    root.scale = (1.0, 1.0, 1.0)
    attach_child_mesh(root, "Arm_L", tag, left_parts, sharp_deg=52.0)
    attach_child_mesh(root, "Arm_R", tag, right_parts, sharp_deg=52.0)
    return root


def build_fps_arms(m):
    """Builds FPS_Arms_Rifle and FPS_Arms_Pistol with separate Arm_L and Arm_R child nodes!"""
    # --- 1. FPS_Arms_Rifle ---
    ar_l, ar_r = [], []
    add_sculpted_tactical_arm(
        ar_r, m, m['ripstop'], m['titanium'],
        shoulder_pt=(0.26, -0.36, -0.50),
        elbow_pt=(0.15, -0.20, -0.29),
        wrist_pt=(0.058, -0.088, -0.145),
        palm_pt=(0.016, -0.024, -0.084),
        is_left=False, with_watch=False, finger_pose="rifle_trigger"
    )
    add_sculpted_tactical_arm(
        ar_l, m, m['ripstop'], m['bronze'],
        shoulder_pt=(-0.34, -0.19, -0.49),
        elbow_pt=(-0.19, 0.04, -0.24),
        wrist_pt=(-0.068, 0.185, -0.082),
        palm_pt=(-0.014, 0.252, -0.028),
        is_left=True, with_watch=True, finger_pose="rifle_support"
    )
    _create_split_arms_group("FPS_Arms_Rifle", "ar", ar_l, ar_r)

    # --- 2. FPS_Arms_Pistol ---
    ap_l, ap_r = [], []
    add_sculpted_tactical_arm(
        ap_r, m, m['ripstop'], m['titanium'],
        shoulder_pt=(0.24, -0.34, -0.47),
        elbow_pt=(0.13, -0.18, -0.25),
        wrist_pt=(0.048, -0.075, -0.095),
        palm_pt=(0.015, -0.016, -0.032),
        is_left=False, with_watch=False, finger_pose="rifle_trigger"
    )
    add_sculpted_tactical_arm(
        ap_l, m, m['ripstop'], m['bronze'],
        shoulder_pt=(-0.30, -0.26, -0.47),
        elbow_pt=(-0.16, -0.12, -0.24),
        wrist_pt=(-0.062, -0.045, -0.088),
        palm_pt=(-0.018, 0.002, -0.034),
        is_left=True, with_watch=True, finger_pose="pistol_support"
    )
    _create_split_arms_group("FPS_Arms_Pistol", "ap", ap_l, ap_r)


def _finalize_skill_gadget(root_name, child_base_name, tag, body_parts, anim_parts, anim_pivot_blender):
    root_obj = merge_parts_into_node(root_name, body_parts)
    attach_child_mesh(root_obj, child_base_name, tag, anim_parts, pivot=anim_pivot_blender)
    return root_obj


def build_skill_gadgets(m):
    """Builds the 4 Operator Q Skill Gadgets matched to models.js / raid.js."""
    # --- 1. Skill_0_Scanner ---
    body, anim = [], []
    add_sculpted_tactical_arm(
        body, m, m['recon_sleeve'], m['glow_cyan'],
        shoulder_pt=(-0.44, -0.28, -0.48),
        elbow_pt=(-0.25, -0.13, -0.27),
        wrist_pt=(-0.10, -0.01, -0.08),
        palm_pt=(-0.05, 0.03, -0.04),
        is_left=True, with_watch=False, finger_pose="gadget"
    )
    w_rot = (math.radians(-18), math.radians(-14), math.radians(16))
    add_box(body, m['gunmetal'], (0.135, 0.172, 0.042), (-0.038, 0.024, 0.028), rot=w_rot, bevel=0.004)
    add_box(body, m['titanium'], (0.118, 0.152, 0.014), (-0.036, 0.025, 0.048), rot=w_rot, bevel=0.0025)
    add_box(body, m['bore_black'], (0.098, 0.130, 0.006), (-0.035, 0.025, 0.054), rot=w_rot, bevel=0.0)
    for gi in range(-2, 3):
        add_box(body, m['glow_cyan'], (0.006, 0.096, 0.004), (-0.035 + gi * 0.016, 0.026, 0.058), rot=w_rot, bevel=0.0)
    add_cyl(body, m['steel'], 0.006, 0.004, 0.062, (-0.095, 0.082, 0.056), axis='Z', verts=12)
    add_cyl(body, m['glow_cyan'], 0.0075, 0.0075, 0.014, (-0.095, 0.082, 0.090), axis='Z', verts=12)

    piv0 = (-0.032, 0.030, 0.096)
    add_torus_ring(anim, m['glow_cyan'], 0.068, 0.0048, piv0, axis='Z', maj_seg=24, min_seg=6)
    add_torus_ring(anim, m['glow_cyan'], 0.041, 0.0036, piv0, axis='Z', maj_seg=22, min_seg=6)
    for j in range(4):
        ang = j * math.pi * 0.5
        add_box(anim, m['glow_cyan'], (0.018, 0.005, 0.005), (piv0[0] + math.cos(ang) * 0.056, piv0[1] + math.sin(ang) * 0.056, piv0[2]), rot=(0, 0, ang), bevel=0.0)
    add_cyl(anim, m['glow_cyan'], 0.012, 0.012, 0.016, piv0, axis='Z', verts=16)
    _finalize_skill_gadget("Skill_0_Scanner", "RadarHolo", "s0", body, anim, piv0)

    # --- 2. Skill_1_Injector ---
    body, anim = [], []
    add_sculpted_tactical_arm(
        body, m, m['med_sleeve'], m['glow_emerald'],
        shoulder_pt=(-0.42, -0.26, -0.46),
        elbow_pt=(-0.23, -0.13, -0.25),
        wrist_pt=(-0.09, -0.02, -0.07),
        palm_pt=(-0.03, 0.005, -0.015),
        is_left=True, with_watch=False, finger_pose="gadget"
    )
    inj_c = (-0.01, 0.01, 0.02)
    add_cyl(body, m['titanium'], 0.031, 0.031, 0.036, (inj_c[0], inj_c[1], inj_c[2] + 0.092), axis='Z', verts=20)
    add_cyl(body, m['titanium'], 0.032, 0.032, 0.034, (inj_c[0], inj_c[1], inj_c[2] - 0.092), axis='Z', verts=20)
    for sx in (-1, 1):
        add_box(body, m['gunmetal'], (0.008, 0.016, 0.165), (inj_c[0] + sx * 0.027, inj_c[1], inj_c[2]), bevel=0.0015)
    add_cyl(body, m['glow_emerald'], 0.012, 0.012, 0.135, inj_c, axis='Z', verts=16)
    for hi in range(-2, 3):
        add_torus_ring(body, m['chrome'], 0.015, 0.0018, (inj_c[0], inj_c[1], inj_c[2] + hi * 0.024), axis='Z', maj_seg=18, min_seg=6)
    add_cyl(body, m['glass_emerald'], 0.024, 0.024, 0.148, inj_c, axis='Z', verts=22)
    add_cyl(body, m['chrome'], 0.014, 0.011, 0.048, (inj_c[0], inj_c[1], inj_c[2] - 0.130), axis='Z', verts=18)
    add_torus_ring(body, m['glow_emerald'], 0.016, 0.0025, (inj_c[0], inj_c[1], inj_c[2] - 0.152), axis='Z', maj_seg=18, min_seg=6)

    piv1 = (inj_c[0], inj_c[1], inj_c[2] + 0.135)
    add_cyl(anim, m['chrome'], 0.011, 0.011, 0.072, (piv1[0], piv1[1], piv1[2] + 0.010), axis='Z', verts=16)
    add_cyl(anim, m['gunmetal'], 0.027, 0.027, 0.018, (piv1[0], piv1[1], piv1[2] + 0.046), axis='Z', verts=20)
    add_cyl(anim, m['glow_emerald'], 0.020, 0.020, 0.006, (piv1[0], piv1[1], piv1[2] + 0.056), axis='Z', verts=18)
    _finalize_skill_gadget("Skill_1_Injector", "PlungerCap", "s1", body, anim, piv1)

    # --- 3. Skill_2_Throttle ---
    body, anim = [], []
    add_sculpted_tactical_arm(
        body, m, m['assault_sleeve'], m['orange_anod'],
        shoulder_pt=(-0.43, -0.26, -0.46),
        elbow_pt=(-0.24, -0.13, -0.25),
        wrist_pt=(-0.095, -0.02, -0.075),
        palm_pt=(-0.035, 0.005, -0.025),
        is_left=True, with_watch=False, finger_pose="gadget"
    )
    pk = (-0.015, 0.015, 0.018)
    add_box(body, m['gunmetal'], (0.102, 0.092, 0.182), pk, bevel=0.0045)
    add_box(body, m['titanium'], (0.080, 0.014, 0.145), (pk[0], pk[1] - 0.046, pk[2] + 0.008), bevel=0.002)
    for sx in (-1, 1):
        add_cyl(body, m['orange_anod'], 0.019, 0.019, 0.152, (pk[0] + sx * 0.054, pk[1] + 0.008, pk[2]), axis='Z', verts=18)
        for rz in (-0.05, 0.05):
            add_torus_ring(body, m['steel'], 0.0195, 0.0018, (pk[0] + sx * 0.054, pk[1] + 0.008, pk[2] + rz), axis='Z', maj_seg=18, min_seg=6)
    add_box(body, m['glow_orange'], (0.058, 0.012, 0.112), (pk[0], pk[1] + 0.046, pk[2] + 0.008), bevel=0.0015)
    for ci in (-1, 0, 1):
        add_box(body, m['orange_anod'], (0.064, 0.006, 0.010), (pk[0], pk[1] - 0.052, pk[2] - 0.036 + ci * 0.026), rot=(0, math.radians(16), 0), bevel=0.0)

    piv2 = (pk[0], pk[1], pk[2] + 0.098)
    add_box(anim, m['steel'], (0.084, 0.078, 0.032), (piv2[0], piv2[1], piv2[2] + 0.016), bevel=0.003)
    add_box(anim, m['glow_orange'], (0.058, 0.052, 0.014), (piv2[0], piv2[1], piv2[2] + 0.034), bevel=0.002)
    _finalize_skill_gadget("Skill_2_Throttle", "ThrottleCap", "s2", body, anim, piv2)

    # --- 4. Skill_3_Plate ---
    body, anim = [], []
    add_sculpted_tactical_arm(
        body, m, m['ripstop'], m['gold_trim'],
        shoulder_pt=(-0.45, -0.28, -0.45),
        elbow_pt=(-0.28, -0.15, -0.25),
        wrist_pt=(-0.17, -0.05, -0.08),
        palm_pt=(-0.125, -0.01, -0.01),
        is_left=True, with_watch=False, finger_pose="gadget"
    )
    piv3 = (0.01, 0.02, 0.015)
    for side, ang_deg, x_off, y_off, pw in ((-1, 13, -0.076, -0.009, 0.095), (0, 0, 0.0, 0.0, 0.115), (1, -13, 0.076, -0.009, 0.095)):
        p_rot = (0, 0, math.radians(ang_deg))
        loc_p = (piv3[0] + x_off, piv3[1] + y_off, piv3[2])
        add_box(anim, m['carbon'], (pw, 0.032, 0.295), loc_p, rot=p_rot, bevel=0.005, taper_top_x=0.72 if side != 0 else 0.94)
        add_box(anim, m['gunmetal'], (pw * 0.86, 0.010, 0.255), (loc_p[0], loc_p[1] - 0.017, loc_p[2] + 0.006), rot=p_rot, bevel=0.002, taper_top_x=0.74 if side != 0 else 0.94)
        if side != 0:
            add_box(anim, m['gold_trim'], (0.015, 0.009, 0.205), (loc_p[0] + side * 0.012, loc_p[1] - 0.021, loc_p[2]), rot=p_rot, bevel=0.0015)
            add_box(anim, m['steel'], (0.044, 0.038, 0.056), (loc_p[0] + side * 0.028, loc_p[1], loc_p[2] + 0.115), rot=(0, math.radians(side * 34), math.radians(ang_deg)), bevel=0.0025)
    add_box(anim, m['gold_trim'], (0.145, 0.009, 0.018), (piv3[0], piv3[1] - 0.022, piv3[2] + 0.104), bevel=0.0018)
    add_box(anim, m['gold_trim'], (0.115, 0.008, 0.010), (piv3[0], piv3[1] - 0.023, piv3[2] + 0.076), bevel=0.0012)
    add_box(anim, m['poly_black'], (0.135, 0.012, 0.082), (piv3[0], piv3[1] - 0.022, piv3[2] - 0.048), bevel=0.002)
    for mi in (-1, 0, 1):
        add_box(anim, m['titanium'], (0.022, 0.008, 0.056), (piv3[0] + mi * 0.040, piv3[1] - 0.028, piv3[2] - 0.048), bevel=0.0012)
    _finalize_skill_gadget("Skill_3_Plate", "ArmorPlate", "s3", body, anim, piv3)


# ==============================================================================
# 7. GLB EXPORT & EXACT SOCKET / ARTICULATED NODE / BLEND MATERIAL NORMALIZATION
# ==============================================================================
def _encode_optimal_rgb_png_from_cached(img_name):
    """Encodes our cached 512x512 opaque texture directly as a high-compression 24-bit RGB PNG (zlib level 9 + Sub/Up filter)."""
    src_path = os.path.join(TEX_CACHE_DIR, f"{img_name}.png")
    if not os.path.exists(src_path):
        return None
    im = bpy.data.images.load(src_path, check_existing=False)
    w, h = im.size[0], im.size[1]
    px = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(px)
    bpy.data.images.remove(im)
    # Flip Y back to top-to-bottom PNG scanlines and drop redundant 4th alpha channel (keep 24-bit RGB @ 5-bit/6-bit clean precision)
    rgba = px.reshape((h, w, 4))[::-1, :, :3]
    rgb_u8 = (np.round(np.clip(rgba, 0.0, 1.0) * 63.0) * 4.0).clip(0, 255).astype(np.uint8)

    # Test PNG filter 1 (Sub) vs filter 2 (Up) per row for tight lossless DEFLATE compression
    raw_rows = bytearray()
    prev = np.zeros((w, 3), dtype=np.int16)
    for row_idx in range(h):
        cur = rgb_u8[row_idx].astype(np.int16)
        # Sub filter (left neighbor diff)
        left = np.zeros_like(cur)
        left[1:] = cur[:-1]
        sub_d = ((cur - left) & 0xFF).astype(np.uint8)
        # Up filter (above neighbor diff)
        up_d = ((cur - prev) & 0xFF).astype(np.uint8)
        if int(np.sum(np.minimum(sub_d, 256 - sub_d.astype(np.int16)))) <= int(np.sum(np.minimum(up_d, 256 - up_d.astype(np.int16)))):
            raw_rows.append(1)
            raw_rows.extend(sub_d.tobytes())
        else:
            raw_rows.append(2)
            raw_rows.extend(up_d.tobytes())
        prev = cur

    compressed = zlib.compress(bytes(raw_rows), level=9)

    def _png_chunk(tag, payload):
        crc = zlib.crc32(tag + payload) & 0xFFFFFFFF
        return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)  # 8-bit truecolor RGB (color_type=2)
    return b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", ihdr) + _png_chunk(b"IDAT", compressed) + _png_chunk(b"IEND", b"")


def normalize_glb_child_socket_names(glb_path):
    """
    1. Strips temporary '__<tag>' suffixes from child node names ('Socket_0__w0' -> 'Socket_0',
       'Anim_Bolt__w0' -> 'Anim_Bolt', 'Arm_L__ar' -> 'Arm_L', 'Reticle_3D__p01' -> 'Reticle_3D').
    2. Enforces glTF 2.0 alphaMode='BLEND' and doubleSided=True on MAT_Optic_Glass, MAT_Reticle, and glass materials.
    3. Re-packs all embedded 512x512 PNG bufferViews as high-compression 24-bit RGB PNGs so total GLB stays <= 6.2 MB!
    """
    with open(glb_path, "rb") as f:
        raw = f.read()

    magic, version, total_len = struct.unpack_from("<III", raw, 0)
    assert magic == 0x46546C67 and version == 2, "Invalid GLB header"
    json_len, json_type = struct.unpack_from("<II", raw, 12)
    assert json_type == 0x4E4F534A, "Missing JSON chunk"
    json_bytes = raw[20:20 + json_len]
    bin_header_off = 20 + json_len
    bin_len, bin_type = struct.unpack_from("<II", raw, bin_header_off)
    assert bin_type == 0x004E4942, "Missing BIN chunk"
    bin_data = raw[bin_header_off + 8:bin_header_off + 8 + bin_len]

    gltf = json.loads(json_bytes.decode("utf-8"))
    renamed = 0
    for node in gltf.get("nodes", []):
        nm = node.get("name", "")
        if "__" in nm:
            node["name"] = nm.split("__", 1)[0]
            renamed += 1

    blend_alphas = {
        "MAT_Optic_Glass": 0.09,
        "MAT_Reticle": 0.94,
        "MAT_OPTIC_GLASS_CYAN": 0.34,
        "MAT_OPTIC_GLASS_RUBY": 0.50,
        "MAT_PMAG_WINDOW": 0.32,
        "MAT_MED_GLASS_EMERALD": 0.38,
    }
    for mat in gltf.get("materials", []):
        mn = mat.get("name", "")
        if mn in blend_alphas:
            mat["alphaMode"] = "BLEND"
            mat["doubleSided"] = True
            pbr = mat.setdefault("pbrMetallicRoughness", {})
            bcf = list(pbr.get("baseColorFactor", [1.0, 1.0, 1.0, 1.0]))
            bcf[3] = blend_alphas[mn]
            pbr["baseColorFactor"] = bcf

    # Rebuild binary bufferViews with optimized 512x512 RGB PNG payloads
    img_bv_replacements = {}
    for im in gltf.get("images", []):
        bv_idx = im.get("bufferView")
        im_name = im.get("name", "").replace("IMG_", "")
        if bv_idx is not None:
            opt_png = _encode_optimal_rgb_png_from_cached(im_name)
            if opt_png is not None:
                img_bv_replacements[bv_idx] = opt_png

    new_bin = bytearray()
    for bv_idx, bv in enumerate(gltf.get("bufferViews", [])):
        old_off = bv.get("byteOffset", 0)
        old_len = bv["byteLength"]
        chunk = img_bv_replacements.get(bv_idx, bin_data[old_off:old_off + old_len])
        align_pad = (4 - (len(new_bin) % 4)) % 4
        if align_pad:
            new_bin.extend(b"\x00" * align_pad)
        bv["byteOffset"] = len(new_bin)
        bv["byteLength"] = len(chunk)
        new_bin.extend(chunk)

    bin_pad = (4 - (len(new_bin) % 4)) % 4
    if bin_pad:
        new_bin.extend(b"\x00" * bin_pad)
    if gltf.get("buffers"):
        gltf["buffers"][0]["byteLength"] = len(new_bin)

    new_json = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    pad = (4 - (len(new_json) % 4)) % 4
    if pad:
        new_json += b" " * pad

    new_total = 12 + 8 + len(new_json) + 8 + len(new_bin)
    out = bytearray()
    out += struct.pack("<III", magic, version, new_total)
    out += struct.pack("<II", len(new_json), json_type)
    out += new_json
    out += struct.pack("<II", len(new_bin), bin_type)
    out += new_bin

    with open(glb_path, "wb") as f:
        f.write(out)
    return renamed, new_total


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    print("[riptide-weapons] Generating 512x512 weathered COD military PBR PNG maps...")
    tex = generate_procedural_textures()
    mats = build_material_palette(tex)

    print("[riptide-weapons] Sculpting 6 COD firearms (Weapon_0..5) + CC0 sub-meshes + articulated Anim_* nodes...")
    build_weapon_0_ar17(mats)
    build_weapon_1_vx9(mats)
    build_weapon_2_lr62(mats)
    build_weapon_3_p12(mats)
    build_weapon_4_sg12(mats)
    build_weapon_5_mg24(mats)

    print("[riptide-weapons] Sculpting 19 modular 5-slot attachments (true see-through optics & Reticle_3D)...")
    build_optics(mats)
    build_muzzles(mats)
    build_foregrips(mats)
    build_magazines(mats)
    build_stocks(mats)

    print("[riptide-weapons] Sculpting split First-Person tactical arms (Arm_L / Arm_R) & 4 Operator Q skill gadgets...")
    build_fps_arms(mats)
    build_skill_gadgets(mats)

    bpy.context.view_layer.update()

    print(f"[riptide-weapons] Exporting glTF 2.0 binary -> {OUT_GLB}")
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials='EXPORT',
        export_image_format='AUTO',
        export_draco_mesh_compression_enable=False,
        export_animations=False,
        export_skins=False,
        export_cameras=False,
        export_lights=False,
    )

    renamed, final_bytes = normalize_glb_child_socket_names(OUT_GLB)
    dt = time.time() - t0
    print(f"[riptide-weapons] SUCCESS in {dt:.2f}s! Normalized {renamed} socket/articulated child names. Size: {final_bytes / (1024 * 1024):.3f} MB ({final_bytes} bytes)")


if __name__ == "__main__":
    main()
