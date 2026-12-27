#!/usr/bin/env python3
r"""
《断潮行动 · RIPTIDE》 v2.0 — Modular Modern Tactical PBR Weapons, 5-Slot Attachments,
First-Person Tactical Gloved Arms & Operator Q Skill Gadgets (.glb Asset Pack Builder)

Run headless with Blender 5.3.0:
  E:\ai\blender.exe --background --python E:\ai\Claude-Work\riptide\scripts\build_weapons_glb.py

Coordinate Contract (glTF 2.0 export_yup=True):
  (x_three, y_three, z_three) = (x_blender, z_blender, -y_blender)
  - Gun barrels point toward +Y_blender -> -Z_three
  - Top Picatinny rail points toward +Z_blender -> +Y_three
  - Right ejection port points toward +X_blender -> +X_three
  - Receiver / pistol-grip junction sits near (0, 0, 0)
"""

import os
import sys
import math
import json
import struct
import time
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
TEX_CACHE_DIR = os.path.join(SCRIPT_DIR, "_tex_cache")
OUT_DIR = os.path.join(PROJECT_ROOT, "assets", "models")
OUT_GLB = os.path.join(OUT_DIR, "riptide_weapons.glb")

os.makedirs(TEX_CACHE_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)


# ==============================================================================
# 1. PROCEDURAL PBR TEXTURE GENERATOR (NUMPY -> PNG PACKED INTO GLB)
# ==============================================================================
def save_rgba_png(name, rgba_float, is_data=False):
    """Saves an HxWx4 float32 [0..1] array to TEX_CACHE_DIR/<name>.png via Blender Image API."""
    path = os.path.join(TEX_CACHE_DIR, f"{name}.png")
    h, w, _ = rgba_float.shape
    img = bpy.data.images.new(name=f"IMG_{name}", width=w, height=h, alpha=True)
    # Flip Y so row 0 is top in image space
    arr = np.clip(rgba_float[::-1, :, :], 0.0, 1.0).astype(np.float32)
    img.pixels.foreach_set(arr.ravel())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)

    loaded = bpy.data.images.load(path, check_existing=True)
    loaded.colorspace_settings.name = 'Non-Color' if is_data else 'sRGB'
    return loaded


def height_to_normal_rgba(height_field, strength=2.2):
    """Computes a seamless tileable tangent-space normal map [0..1] from a 2D heightfield."""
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
    """Generates seamless tileable PBR Albedo, MetallicRoughness (G=Rough, B=Metal), and Normal maps."""
    rng = np.random.default_rng(202602)
    tex = {}

    # --- A. Brushed Type-III Hard-Coat Anodized Gunmetal (128x128 seamless tile @ 4.5x/m) ---
    N = 128
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    raw_noise = rng.normal(0.0, 1.0, (N, N)).astype(np.float32)
    fine_noise = 0.5 * raw_noise + 0.25 * (np.roll(raw_noise, 1, 0) + np.roll(raw_noise, 1, 1))
    # Horizontal anisotropic brush streaks
    streak = np.zeros((N, N), dtype=np.float32)
    for shift in range(-8, 9):
        w_k = math.exp(-(shift * shift) / 24.0)
        streak += np.roll(fine_noise, shift, axis=1) * w_k
    streak /= 6.8
    micro_pit = fine_noise * 0.18
    machining = 0.14 * np.sin(2.0 * math.pi * y * 24.0) + 0.08 * np.sin(2.0 * math.pi * (x * 4.0 + y * 14.0))
    h_metal = streak * 0.55 + micro_pit * 0.25 + machining

    # Gunmetal Albedo (#272e34 base with brushed metallic tonal micro-streaks)
    v_var = np.clip(streak * 0.032 + micro_pit * 0.016, -0.05, 0.06)
    gm_rgb = np.stack([
        0.165 + v_var * 0.92,
        0.192 + v_var * 0.98,
        0.218 + v_var * 1.06,
        np.ones((N, N), dtype=np.float32)
    ], axis=-1)
    tex['gunmetal_albedo'] = save_rgba_png("gunmetal_albedo", gm_rgb, is_data=False)

    # Gunmetal MetallicRoughness (glTF: G = Roughness ~0.29, B = Metallic ~0.90)
    gm_rough = np.clip(0.29 - streak * 0.045 + np.abs(micro_pit) * 0.05, 0.18, 0.44)
    gm_metal = np.clip(0.90 + streak * 0.02, 0.84, 0.96)
    gm_mr = np.stack([np.ones_like(gm_rough), gm_rough, gm_metal, np.ones_like(gm_rough)], axis=-1)
    tex['gunmetal_mr'] = save_rgba_png("gunmetal_mr", gm_mr, is_data=True)
    tex['gunmetal_norm'] = save_rgba_png("gunmetal_norm", height_to_normal_rgba(h_metal, strength=1.45), is_data=True)

    # --- B. Parkerized Dark Barrel / DLC Slide Steel (128x128) ---
    crystal = rng.uniform(-0.4, 0.4, (N, N)).astype(np.float32)
    crystal_blur = 0.25 * (crystal + np.roll(crystal, 1, 0) + np.roll(crystal, 1, 1) + np.roll(crystal, -1, 0))
    st_rgb = np.stack([
        0.098 + crystal_blur * 0.032 + streak * 0.014,
        0.112 + crystal_blur * 0.035 + streak * 0.015,
        0.128 + crystal_blur * 0.038 + streak * 0.017,
        np.ones((N, N), dtype=np.float32)
    ], axis=-1)
    tex['steel_albedo'] = save_rgba_png("steel_albedo", st_rgb, is_data=False)
    st_rough = np.clip(0.38 + crystal_blur * 0.09, 0.26, 0.52)
    st_metal = np.full((N, N), 0.86, dtype=np.float32)
    tex['steel_mr'] = save_rgba_png("steel_mr", np.stack([np.ones_like(st_rough), st_rough, st_metal, np.ones_like(st_rough)], axis=-1), is_data=True)

    # --- C. Anodized Burnt-Bronze / DDC Alloy (128x128) ---
    N2 = 128
    s2 = streak[:N2, :N2]
    br_rgb = np.stack([
        0.610 + s2 * 0.045,
        0.472 + s2 * 0.036,
        0.305 + s2 * 0.025,
        np.ones((N2, N2), dtype=np.float32)
    ], axis=-1)
    tex['bronze_albedo'] = save_rgba_png("bronze_albedo", br_rgb, is_data=False)

    # --- D. FDE Coyote Cerakote & Laser-Stippled Tactical Polymer (128x128) ---
    # Stipple hexagonal / cellular grip pattern
    gx = x * 28.0
    gy = y * 28.0
    row_shift = (np.floor(gy) % 2.0) * 0.5
    cx = (gx + row_shift) - np.floor(gx + row_shift) - 0.5
    cy = gy - np.floor(gy) - 0.5
    dist2 = cx * cx + cy * cy
    dimple = np.exp(-dist2 * 16.0) * -0.60
    stipple_h = dimple + crystal_blur * 0.14

    fde_var = crystal_blur * 0.03 + dimple * 0.025
    fde_rgb = np.stack([
        0.605 + fde_var,
        0.518 + fde_var * 0.90,
        0.388 + fde_var * 0.75,
        np.ones((N, N), dtype=np.float32)
    ], axis=-1)
    tex['fde_albedo'] = save_rgba_png("fde_albedo", fde_rgb, is_data=False)

    poly_var = crystal_blur * 0.02 + dimple * 0.022
    poly_rgb = np.stack([
        0.118 + poly_var,
        0.132 + poly_var,
        0.146 + poly_var * 1.05,
        np.ones((N, N), dtype=np.float32)
    ], axis=-1)
    tex['poly_albedo'] = save_rgba_png("poly_albedo", poly_rgb, is_data=False)

    poly_rough = np.clip(0.64 - dimple * 0.14 + crystal_blur * 0.04, 0.46, 0.84)
    poly_metal = np.full((N, N), 0.05, dtype=np.float32)
    tex['poly_mr'] = save_rgba_png("poly_mr", np.stack([np.ones_like(poly_rough), poly_rough, poly_metal, np.ones_like(poly_rough)], axis=-1), is_data=True)
    tex['poly_norm'] = save_rgba_png("poly_norm", height_to_normal_rgba(stipple_h, strength=2.1), is_data=True)

    # --- E. Ripstop Combat Uniform Sleeve Fabric (128x128) ---
    rx_grid = np.exp(-((np.sin(math.pi * x * 20.0)) ** 2) * 28.0)
    ry_grid = np.exp(-((np.sin(math.pi * y * 20.0)) ** 2) * 28.0)
    weave_fine = 0.18 * np.sin(2.0 * math.pi * x * 64.0) * np.sin(2.0 * math.pi * y * 64.0)
    rip_h = np.maximum(rx_grid, ry_grid) * 0.55 + weave_fine
    camo_patch = (
        0.045 * np.sin(2.0 * math.pi * (x * 2.0 + y * 1.0))
        + 0.035 * np.cos(2.0 * math.pi * (x * 3.0 - y * 2.0))
        + crystal_blur * 0.018
    )
    rip_rgb = np.stack([
        0.235 + camo_patch * 0.85 + rip_h * 0.025,
        0.278 + camo_patch * 0.95 + rip_h * 0.028,
        0.248 + camo_patch * 0.78 + rip_h * 0.025,
        np.ones((N, N), dtype=np.float32)
    ], axis=-1)
    tex['ripstop_albedo'] = save_rgba_png("ripstop_albedo", rip_rgb, is_data=False)
    rip_rough = np.clip(0.78 - rip_h * 0.08, 0.62, 0.90)
    rip_mr = np.stack([np.ones_like(rip_rough), rip_rough, np.full((N, N), 0.04, dtype=np.float32), np.ones_like(rip_rough)], axis=-1)
    tex['ripstop_mr'] = save_rgba_png("ripstop_mr", rip_mr, is_data=True)
    tex['ripstop_norm'] = save_rgba_png("ripstop_norm", height_to_normal_rgba(rip_h, strength=1.85), is_data=True)

    # --- F. 2x2 Twill Carbon-Fiber / Kevlar Armor Weave (128x128) ---
    yy, xx = np.mgrid[0:N2, 0:N2].astype(np.float32) / N2
    diag = ((np.floor(xx * 32.0) + np.floor(yy * 32.0)) % 4.0) < 2.0
    twill_h = np.where(diag, 0.45, -0.45).astype(np.float32)
    twill_h += 0.15 * np.sin(2.0 * math.pi * xx * 64.0) * np.cos(2.0 * math.pi * yy * 64.0)
    cf_rgb = np.stack([
        0.135 + twill_h * 0.045,
        0.155 + twill_h * 0.048,
        0.175 + twill_h * 0.052,
        np.ones((N2, N2), dtype=np.float32)
    ], axis=-1)
    tex['carbon_albedo'] = save_rgba_png("carbon_albedo", cf_rgb, is_data=False)
    tex['carbon_norm'] = save_rgba_png("carbon_norm", height_to_normal_rgba(twill_h, strength=1.9), is_data=True)

    return tex


# ==============================================================================
# 2. GLTF 2.0 PRINCIPLED BSDF MATERIAL FACTORY
# ==============================================================================
def make_textured_mat(name, albedo_img, mr_img=None, norm_img=None, norm_scale=0.65,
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
                   alpha=1.0, emissive=None, backface_cull=True):
    mat = bpy.data.materials.new(name=name)
    mat.use_backface_culling = backface_cull and (alpha >= 0.999)
    if alpha < 0.999 and hasattr(mat, 'surface_render_method'):
        mat.surface_render_method = 'BLENDED'
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Alpha'].default_value = alpha
    if emissive is not None:
        bsdf.inputs['Emission Color'].default_value = (*emissive, 1.0)
        bsdf.inputs['Emission Strength'].default_value = 1.0
    return mat


def build_material_palette(tex):
    return {
        # Textured primary tactical materials
        'gunmetal': make_textured_mat(
            'MAT_ANODIZED_GUNMETAL', tex['gunmetal_albedo'], tex['gunmetal_mr'], tex['gunmetal_norm'], norm_scale=0.55
        ),
        'steel': make_textured_mat(
            'MAT_PARKERIZED_STEEL', tex['steel_albedo'], tex['steel_mr'], tex['gunmetal_norm'], norm_scale=0.35
        ),
        'fde_metal': make_textured_mat(
            'MAT_CERAKOTE_FDE', tex['fde_albedo'], tex['steel_mr'], tex['gunmetal_norm'], norm_scale=0.35
        ),
        'fde_poly': make_textured_mat(
            'MAT_POLYMER_FDE', tex['fde_albedo'], tex['poly_mr'], tex['poly_norm'], norm_scale=0.72
        ),
        'poly_black': make_textured_mat(
            'MAT_POLYMER_STIPPLE', tex['poly_albedo'], tex['poly_mr'], tex['poly_norm'], norm_scale=0.78
        ),
        'bronze': make_textured_mat(
            'MAT_ANODIZED_BRONZE', tex['bronze_albedo'], tex['gunmetal_mr'], tex['gunmetal_norm'], norm_scale=0.45
        ),
        'ripstop': make_textured_mat(
            'MAT_RIPSTOP_SLEEVE', tex['ripstop_albedo'], tex['ripstop_mr'], tex['ripstop_norm'], norm_scale=0.75
        ),
        'carbon': make_textured_mat(
            'MAT_CARBON_WEAVE', tex['carbon_albedo'], None, tex['carbon_norm'],
            norm_scale=0.70, metallic=0.22, roughness=0.38
        ),
        # Precision analytic PBR accents, cartridges, coated glass & glowing emitters
        'chrome': make_solid_mat('MAT_CHROME_BOLT', (0.78, 0.81, 0.85), metallic=0.96, roughness=0.17),
        'titanium': make_solid_mat('MAT_TITANIUM_SLATE', (0.36, 0.41, 0.45), metallic=0.91, roughness=0.26),
        'brass': make_solid_mat('MAT_BRASS_CARTRIDGE', (0.91, 0.71, 0.28), metallic=0.95, roughness=0.20),
        'copper': make_solid_mat('MAT_COPPER_FMJ', (0.85, 0.45, 0.24), metallic=0.93, roughness=0.23),
        'shell_crimson': make_solid_mat('MAT_SHELL_CRIMSON', (0.76, 0.11, 0.12), metallic=0.06, roughness=0.40),
        'rubber': make_solid_mat('MAT_TACTICAL_RUBBER', (0.085, 0.092, 0.10), metallic=0.03, roughness=0.88),
        'bore_black': make_solid_mat('MAT_BORE_VOID', (0.02, 0.022, 0.025), metallic=0.15, roughness=0.92),
        'orange_anod': make_solid_mat('MAT_ANODIZED_ORANGE', (0.90, 0.42, 0.11), metallic=0.88, roughness=0.25),
        'gold_trim': make_solid_mat('MAT_GOLD_ARMOR_TRIM', (0.95, 0.74, 0.24), metallic=0.93, roughness=0.21, emissive=(0.14, 0.09, 0.01)),
        'med_sleeve': make_solid_mat('MAT_SLEEVE_MEDICAL', (0.19, 0.29, 0.27), metallic=0.06, roughness=0.76),
        'recon_sleeve': make_solid_mat('MAT_SLEEVE_RECON', (0.18, 0.25, 0.29), metallic=0.08, roughness=0.74),
        'assault_sleeve': make_solid_mat('MAT_SLEEVE_ASSAULT', (0.28, 0.23, 0.19), metallic=0.07, roughness=0.76),
        # Translucent optics & magazine windows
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
        # High-visibility tactical emissive accents
        'glow_tritium': make_solid_mat('MAT_GLOW_TRITIUM', (0.22, 1.0, 0.44), metallic=0.1, roughness=0.15, emissive=(0.24, 1.0, 0.44)),
        'glow_red': make_solid_mat('MAT_GLOW_RETICLE_RED', (1.0, 0.22, 0.09), metallic=0.1, roughness=0.12, emissive=(1.0, 0.22, 0.08), backface_cull=False),
        'glow_cyan': make_solid_mat('MAT_GLOW_HOLO_CYAN', (0.30, 0.95, 1.0), metallic=0.1, roughness=0.12, emissive=(0.30, 0.95, 1.0), backface_cull=False),
        'glow_emerald': make_solid_mat('MAT_GLOW_BIO_EMERALD', (0.28, 1.0, 0.75), metallic=0.1, roughness=0.14, emissive=(0.28, 1.0, 0.75)),
        'glow_orange': make_solid_mat('MAT_GLOW_EXO_ORANGE', (1.0, 0.56, 0.14), metallic=0.1, roughness=0.15, emissive=(1.0, 0.56, 0.14)),
    }


# ==============================================================================
# 3. HARD-SURFACE BMESH GEOMETRY HELPERS & WEIGHTED-NORMAL MERGER
# ==============================================================================
_TMP_COUNTER = 0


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


def add_box(parts, mat, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0022, segs=1,
            taper_top_x=1.0, taper_top_y=1.0, shear_y_top=0.0, shear_z_front=0.0, uv_scale=4.5):
    """Creates a precision quad box with optional billet taper/shear and crisp 45-deg chamfer bevels."""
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
    effective_bevel = bevel if (bevel >= 0.0018 and min(size) >= 0.012) else 0.0
    parts.append(_finalize_part_obj(bm, mat, loc=loc, rot=rot, bevel=effective_bevel, bevel_segs=segs, uv_scale=uv_scale))


def add_cyl(parts, mat, r1, r2, length, loc=(0, 0, 0), axis='Y', verts=14,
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
             verts=16, rot=None, bevel=0.0, uv_scale=4.5):
    """Creates a true hollow machined tube (outer wall + inner bore + front/rear annular faces)."""
    bm = bmesh.new()
    half = length * 0.5
    rings = []
    # 4 rings forming closed quad torus-tube cross section: outer_back, outer_front, inner_front, inner_back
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
        # Note: +90 deg X maps +Z_local -> -Y; flip Y so r_out1 is at -half Y and r_out2 is at +half Y
        bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='Y')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    elif axis == 'X':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'), verts=bm.verts)

    parts.append(_finalize_part_obj(bm, mat, loc=loc, rot=rot or (0, 0, 0), bevel=0.0, bevel_segs=1, uv_scale=uv_scale))


def add_torus_ring(parts, mat, major_r, minor_r, loc=(0, 0, 0), axis='Z', maj_seg=16, min_seg=5, uv_scale=4.0):
    """Creates a smooth quad torus ring (for radar rings, sling loops, lens bezels, pull rings)."""
    maj_seg = min(maj_seg, 18)
    min_seg = min(min_seg, 6)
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


def add_loft_path(parts, mat, stations, segs=10, cap_ends=True, rect_power=1.0, uv_scale=3.6):
    segs = min(segs, 12)
    """
    Lofts a smooth 3D tube/limb/grip along arbitrary 3D stations:
      stations = list of (Vector(x,y,z), rx, rz)
    rect_power = 1.0 gives ellipse; rect_power = 0.55 gives rounded superellipse (forearms/grips/handles!).
    """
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

    # Parallel-transport frame to prevent twisting!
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
    """Models a NATO STANAG 4694 / MIL-STD-1913 Picatinny rail with beveled spine and chamfered recoil-lug teeth."""
    length = y_end - y_start
    y_mid = (y_start + y_end) * 0.5
    # Dovetail rail spine base (z_top - 0.009 to z_top - 0.0038)
    add_box(parts, mat_dark, (width * 0.82, length, 0.0052), (0, y_mid, z_top - 0.0064), bevel=0.0007)
    # Machined trapezoidal recoil teeth along top surface reaching z_top (zero-bloat crisp 12-tri chamfered lugs!)
    step = 0.0112
    count = max(2, int(length / step))
    span = (count - 1) * step
    y0 = y_mid - span * 0.5
    for i in range(count):
        ty = y0 + i * step
        add_box(
            parts, mat_rail, (width, 0.0058, 0.0040), (0, ty, z_top - 0.0020),
            bevel=0.0, taper_top_x=0.86, taper_top_y=0.92
        )


def add_mlok_handguard(parts, mat_body, mat_slot, y_start, y_end, z_center=0.018,
                       width=0.048, height=0.056, slots=5):
    """Models an octagonal CNC M-LOK free-float handguard with hollow bore & ventilated M-LOK cutouts."""
    length = y_end - y_start
    y_mid = (y_start + y_end) * 0.5
    # Hollow octagonal outer shroud via tube + chamfered side/bottom M-LOK flats
    add_tube(parts, mat_body, width * 0.50, width * 0.49, width * 0.34, length, (0, y_mid, z_center), axis='Y', verts=8, bevel=0.0014)
    # Top spine bridge meeting Picatinny rail
    add_box(parts, mat_body, (0.023, length, 0.024), (0, y_mid, z_center + height * 0.38), bevel=0.0015, taper_top_x=0.92)
    # 6-o'clock bottom flat rail bar (bottom face at z_b = -0.028 for Socket_2!)
    bot_h = 0.010
    add_box(parts, mat_body, (0.022, length * 0.96, bot_h), (0, y_mid, -0.028 + bot_h * 0.5), bevel=0.0012)
    # Barrel nut clamping collar + dual cross-locking hex bolts at rear of handguard
    add_cyl(parts, mat_body, width * 0.52, width * 0.52, 0.036, (0, y_start + 0.019, z_center), axis='Y', verts=16, bevel=0.0012)
    for bi in range(2):
        by = y_start + 0.011 + bi * 0.015
        add_cyl(parts, mat_slot, 0.0035, 0.0035, width * 0.96, (0, by, -0.020), axis='X', verts=10, bevel=0.0005)

    # Ventilated elongated M-LOK slots on Left/Right (3 & 9 o'clock) + angled 45-deg cooling vents
    slot_len = min(0.036, (length - 0.055) / max(slots, 1) * 0.68)
    step = (length - 0.058) / max(slots, 1)
    for i in range(slots):
        sy = y_start + 0.044 + (i + 0.5) * step
        for side in (-1, 1):
            add_box(parts, mat_slot, (0.0045, slot_len, 0.0095), (side * (width * 0.485), sy, z_center), bevel=0.0008)
            add_box(
                parts, mat_slot, (0.004, slot_len * 0.82, 0.0072),
                (side * (width * 0.36), sy, z_center + 0.019),
                rot=(0, side * math.radians(-38), 0), bevel=0.0006
            )


def add_ergonomic_pistol_grip(parts, mat_grip, mat_dark, y_top=-0.004, z_top=-0.030, rake_deg=21.0, fde_cap=False, mat_cap=None):
    """Models a sculpted stippled tactical pistol grip with beavertail backstrap & finger grooves."""
    rake = math.radians(-rake_deg)
    stations = [
        ((0, y_top + 0.004, z_top + 0.006), 0.0155, 0.025),
        ((0, y_top - 0.004, z_top - 0.022), 0.0162, 0.024),
        ((0, y_top - 0.016, z_top - 0.055), 0.0170, 0.0255),
        ((0, y_top - 0.029, z_top - 0.090), 0.0168, 0.0265),
        ((0, y_top - 0.041, z_top - 0.118), 0.0176, 0.0275),
    ]
    add_loft_path(parts, mat_grip, stations, segs=16, rect_power=0.62, uv_scale=5.2)
    # Swept beavertail tang blending seamlessly into rear lower receiver
    add_box(parts, mat_grip, (0.029, 0.028, 0.034), (0, y_top - 0.022, z_top - 0.004), rot=(rake * 1.15, 0, 0), bevel=0.004)
    # Tactile front finger-swell ribs
    for fi in range(3):
        t = (fi + 1) / 4.0
        fy = y_top + 0.016 - t * 0.036
        fz = z_top - 0.024 - t * 0.076
        add_box(parts, mat_dark, (0.031, 0.008, 0.007), (0, fy, fz), rot=(rake, 0, 0), bevel=0.0018)
    # Flared grip storage floorplate
    add_box(
        parts, mat_cap if (fde_cap and mat_cap) else mat_dark,
        (0.035, 0.055, 0.011), (0, y_top - 0.043, z_top - 0.122),
        rot=(math.radians(-8), 0, 0), bevel=0.0022
    )


def add_cartridge_556(parts, mat_brass, mat_copper, loc, rot=(0, 0, 0), scale=1.0):
    """Models a gleaming 5.56x45mm NATO brass cartridge + bottleneck shoulder + copper FMJ bullet tip."""
    # Case body (pointing +Y by default)
    sub = []
    add_cyl(sub, mat_brass, 0.0048 * scale, 0.0045 * scale, 0.032 * scale, (0, -0.007 * scale, 0), axis='Y', verts=12, bevel=0.0003)
    add_cyl(sub, mat_brass, 0.0045 * scale, 0.0030 * scale, 0.006 * scale, (0, 0.012 * scale, 0), axis='Y', verts=12, bevel=0.0)
    add_cyl(sub, mat_copper, 0.0029 * scale, 0.0007 * scale, 0.014 * scale, (0, 0.022 * scale, 0), axis='Y', verts=12, bevel=0.0003)
    # Transform all sub-parts into requested loc & rot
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
        for p in tm.polygons:
            f = bm.faces.new([bm.verts[off + vi] for vi in p.vertices])
            f.smooth = True
            f.material_index = mi
        bpy.data.meshes.remove(tm)
        bpy.data.objects.remove(o, do_unlink=True)

    nm = _next_id("rnd")
    mesh = bpy.data.meshes.new(nm + "_m")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    apply_box_uv(mesh, scale=6.0)
    obj = bpy.data.objects.new(nm, mesh)
    bpy.context.collection.objects.link(obj)
    for m in mat_slots:
        obj.data.materials.append(m)
    parts.append(obj)


def merge_parts_into_node(node_name, parts, sharp_deg=42.0):
    """Bakes all bevels/transforms into a single crisp multi-material mesh with Weighted Normals!"""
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

    # Hard-surface auto-sharp + Weighted Normals for mirror-flat billet faces & gleaming bevels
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
    """Parents Empty socket nodes (Socket_0..4, Socket_Flash) to weapon_obj with temporary unique suffix __<tag>."""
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


# ==============================================================================
# 4. BUILD 4 BASE FIREARMS (Weapon_0, Weapon_1, Weapon_2, Weapon_3)
# ==============================================================================
def add_common_receiver_controls(p, m, y_offset=0.0, is_fde=False):
    """Adds bolt catch, ambi fire selector, takedown pins, trigger guard, curved match trigger, and Raptor charging handle."""
    ctrl_mat = m['steel']
    pin_mat = m['titanium']
    # Takedown & pivot pins
    for py in (-0.062 + y_offset, 0.138 + y_offset):
        add_cyl(p, pin_mat, 0.0042, 0.0042, 0.052, (0, py, -0.016), axis='X', verts=12, bevel=0.0006)
    # Left-side ping-pong bolt-catch paddle & mag catch bar
    add_box(p, ctrl_mat, (0.006, 0.018, 0.026), (-0.025, 0.062 + y_offset, 0.006), bevel=0.001)
    # Right-side fenced magazine release button
    add_box(p, m['fde_metal'] if is_fde else m['gunmetal'], (0.004, 0.044, 0.022), (0.024, 0.082 + y_offset, -0.014), bevel=0.001)
    add_cyl(p, ctrl_mat, 0.0055, 0.0055, 0.008, (0.026, 0.078 + y_offset, -0.014), axis='X', verts=12, bevel=0.0008)
    # Ambidextrous 45/90 fire selector levers + red indicator pip
    for sx in (-1, 1):
        add_cyl(p, ctrl_mat, 0.0052, 0.0052, 0.006, (sx * 0.024, -0.014 + y_offset, -0.010), axis='X', verts=12, bevel=0.0006)
        add_box(p, ctrl_mat, (0.005, 0.024, 0.007), (sx * 0.026, -0.005 + y_offset, -0.013), rot=(math.radians(-18), 0, 0), bevel=0.001)
    add_box(p, m['orange_anod'], (0.0015, 0.008, 0.0025), (-0.0285, -0.005 + y_offset, -0.013), rot=(math.radians(-18), 0, 0), bevel=0.0003)

    # Enlarged winter trigger guard + curved skeletonized match trigger
    add_box(p, ctrl_mat, (0.015, 0.062, 0.0055), (0, 0.036 + y_offset, -0.062), rot=(math.radians(6), 0, 0), bevel=0.0012)
    add_box(p, ctrl_mat, (0.015, 0.006, 0.024), (0, 0.066 + y_offset, -0.050), rot=(math.radians(-16), 0, 0), bevel=0.001)
    add_loft_path(p, m['titanium'], [
        ((0, 0.038 + y_offset, -0.026), 0.0032, 0.0045),
        ((0, 0.041 + y_offset, -0.041), 0.0030, 0.0042),
        ((0, 0.034 + y_offset, -0.054), 0.0026, 0.0032),
    ], segs=10, rect_power=0.7)

    # Raptor ambidextrous winged T-charging handle at top rear of upper receiver
    add_box(p, ctrl_mat, (0.016, 0.036, 0.009), (0, -0.072, 0.054), bevel=0.0015)
    for sx in (-1, 1):
        add_box(
            p, m['bronze'] if is_fde else ctrl_mat,
            (0.024, 0.014, 0.010), (sx * 0.019, -0.083, 0.054),
            rot=(0, 0, sx * math.radians(-14)), bevel=0.0016
        )


def build_weapon_0_ar17(m):
    """Weapon_0: AR-17 — HK416D / M4A1 SOPMOD Tactical Assault Carbine (~0.685m bare)."""
    p = []
    # Forged Billet Upper Receiver (trapezoidal top taper) + Lower Receiver + Flared Beveled Magwell
    add_box(p, m['gunmetal'], (0.048, 0.235, 0.052), (0, 0.042, 0.038), bevel=0.0035, taper_top_x=0.68)
    add_box(p, m['gunmetal'], (0.045, 0.165, 0.046), (0, 0.012, -0.008), bevel=0.003)
    add_box(p, m['gunmetal'], (0.047, 0.078, 0.056), (0, 0.118, -0.020), bevel=0.0028, shear_y_top=-0.006)
    # Flared magwell lip collar + dark magwell interior cavity
    add_box(p, m['steel'], (0.051, 0.084, 0.011), (0, 0.118, -0.046), bevel=0.002, taper_top_x=0.92)
    add_box(p, m['bore_black'], (0.034, 0.068, 0.014), (0, 0.118, -0.045), bevel=0.0005)

    # Right Ejection Port + Chrome/Titanium Bolt Carrier Group + FDE Dust Cover & Brass Deflector + Forward Assist!
    add_box(p, m['bore_black'], (0.008, 0.074, 0.021), (0.021, 0.082, 0.034), bevel=0.0006)
    add_cyl(p, m['chrome'], 0.0105, 0.0105, 0.070, (0.015, 0.082, 0.034), axis='Y', verts=16, bevel=0.0008)
    add_box(p, m['fde_metal'], (0.0035, 0.074, 0.020), (0.0255, 0.082, 0.016), rot=(0, math.radians(18), 0), bevel=0.0008)
    # Pyramidal brass shell deflector + angled forward assist plunger
    add_box(p, m['gunmetal'], (0.016, 0.022, 0.022), (0.024, 0.032, 0.034), rot=(0, 0, math.radians(-26)), bevel=0.002)
    add_cyl(p, m['steel'], 0.0068, 0.0068, 0.030, (0.024, -0.018, 0.029), axis='Y', verts=14, rot=(0, 0, math.radians(-20)), bevel=0.001)

    # Rear receiver buffer tower + castle nut + QD endplate + stub ring (Socket_4 sits at y=-0.092, z=+0.016)
    add_box(p, m['steel'], (0.044, 0.012, 0.052), (0, -0.076, 0.010), bevel=0.002)
    add_cyl(p, m['steel'], 0.0205, 0.0205, 0.016, (0, -0.085, 0.016), axis='Y', verts=18, bevel=0.0012)
    add_tube(p, m['gunmetal'], 0.0165, 0.0165, 0.012, 0.014, (0, -0.092, 0.016), axis='Y', verts=18)

    add_common_receiver_controls(p, m, y_offset=0.0, is_fde=False)
    add_ergonomic_pistol_grip(p, m['poly_black'], m['steel'], y_top=-0.006, z_top=-0.028, rake_deg=21.0)

    # Octagonal M-LOK Handguard (y = +0.160 .. +0.468) + Continuous Top Picatinny Rail (z_top = +0.076)
    add_mlok_handguard(p, m['gunmetal'], m['steel'], 0.160, 0.468, z_center=0.018, width=0.048, height=0.056, slots=5)
    add_picatinny_rail(p, m['gunmetal'], m['steel'], -0.068, 0.466, z_top=0.076, width=0.0212)
    # Two FDE rail ladder covers on forward handguard sides for tactical Delta Force contrast
    for sx in (-1, 1):
        add_box(p, m['fde_poly'], (0.0045, 0.086, 0.013), (sx * 0.025, 0.335, 0.018), bevel=0.0012)

    # 14.5" Chrome-Moly Barrel visible inside M-LOK slots & extending to muzzle shoulder at y = +0.590!
    add_cyl(p, m['steel'], 0.0105, 0.0095, 0.28, (0, 0.30, 0.018), axis='Y', verts=20, bevel=0.0)
    add_box(p, m['steel'], (0.022, 0.036, 0.034), (0, 0.425, 0.024), bevel=0.002)  # Low-profile gas block
    add_cyl(p, m['chrome'], 0.0032, 0.0032, 0.25, (0, 0.29, 0.036), axis='Y', verts=10, bevel=0.0)  # Stainless gas tube
    add_tube(p, m['steel'], 0.0096, 0.0092, 0.0046, 0.155, (0, 0.512, 0.018), axis='Y', verts=22, bevel=0.0008)

    w = merge_parts_into_node("Weapon_0", p)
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
    """Weapon_1: VX-9 — SIG MPX / KRISS Vector CQB Tactical 9mm SMG (~0.500m bare)."""
    p = []
    # Futuristic Angular Billet Monolithic Upper + Slanted Vector-Style Forward Recoil Block!
    add_box(p, m['steel'], (0.046, 0.215, 0.050), (0, 0.036, 0.040), bevel=0.0032, taper_top_x=0.72)
    add_box(p, m['gunmetal'], (0.044, 0.145, 0.044), (0, 0.004, -0.006), bevel=0.0028)
    # Angled Vector/MPX forward recoil-mitigation housing & raked magwell block
    add_box(
        p, m['titanium'], (0.046, 0.088, 0.066), (0, 0.108, -0.018),
        bevel=0.003, shear_y_top=-0.018
    )
    add_box(p, m['steel'], (0.049, 0.072, 0.011), (0, 0.112, -0.048), bevel=0.0018)
    add_box(p, m['bore_black'], (0.030, 0.056, 0.012), (0, 0.112, -0.047), bevel=0.0005)
    # Side lightening pockets & bronze TiN bolt carrier visible through compact 9mm ejection port
    for sx in (-1, 1):
        add_box(p, m['gunmetal'], (0.0035, 0.052, 0.016), (sx * 0.023, 0.105, -0.014), rot=(math.radians(-14), 0, 0), bevel=0.0008)
    add_box(p, m['bore_black'], (0.008, 0.056, 0.018), (0.020, 0.078, 0.036), bevel=0.0006)
    add_cyl(p, m['bronze'], 0.0095, 0.0095, 0.054, (0.014, 0.078, 0.036), axis='Y', verts=16, bevel=0.0006)

    # Rear 1913 vertical Picatinny stock adapter block + buffer boss (Socket_4 at y = -0.085, z = +0.016)
    add_box(p, m['steel'], (0.038, 0.016, 0.056), (0, -0.076, 0.012), bevel=0.002)
    add_tube(p, m['titanium'], 0.016, 0.016, 0.011, 0.012, (0, -0.085, 0.016), axis='Y', verts=16)

    add_common_receiver_controls(p, m, y_offset=-0.006, is_fde=False)
    # Steep 15-degree CQB pistol grip
    add_ergonomic_pistol_grip(p, m['poly_black'], m['titanium'], y_top=-0.010, z_top=-0.026, rake_deg=15.0)

    # Compact Vented CQB Shroud (y = +0.145 .. +0.340) + Integrated Front Barricade Hand-Stop Lip!
    add_mlok_handguard(p, m['steel'], m['titanium'], 0.145, 0.340, z_center=0.018, width=0.046, height=0.054, slots=3)
    add_box(p, m['gunmetal'], (0.030, 0.016, 0.022), (0, 0.334, -0.033), rot=(math.radians(16), 0, 0), bevel=0.002)
    # Left-side folding non-reciprocating SMG charging handle
    add_cyl(p, m['titanium'], 0.0052, 0.0062, 0.030, (-0.033, 0.235, 0.040), axis='X', verts=12, bevel=0.001)
    add_picatinny_rail(p, m['steel'], m['gunmetal'], -0.068, 0.338, z_top=0.076, width=0.0212)

    # Short Heavy 9mm Barrel + Tri-Lug Collar ending at y = +0.415m (total bare length = 0.500m!)
    add_cyl(p, m['gunmetal'], 0.0105, 0.010, 0.20, (0, 0.25, 0.018), axis='Y', verts=18, bevel=0.0)
    add_cyl(p, m['titanium'], 0.0122, 0.0122, 0.024, (0, 0.365, 0.018), axis='Y', verts=18, bevel=0.001)
    add_tube(p, m['steel'], 0.0092, 0.0090, 0.0048, 0.078, (0, 0.376, 0.018), axis='Y', verts=20, bevel=0.0008)

    w = merge_parts_into_node("Weapon_1", p)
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
    """Weapon_2: LR-62 — KAC SR-25 / M110 SASS FDE/Gunmetal Designated Marksman Rifle (~0.840m bare)."""
    p = []
    # Heavy 7.62x51 NATO Billet Upper & Lower Receivers in FDE Coyote Cerakote!
    add_box(p, m['fde_metal'], (0.050, 0.255, 0.054), (0, 0.048, 0.038), bevel=0.0036, taper_top_x=0.68)
    add_box(p, m['fde_metal'], (0.047, 0.180, 0.048), (0, 0.016, -0.009), bevel=0.0032)
    # Elongated 7.62 NATO reinforced billet magwell with horizontal lightening ribs
    add_box(p, m['fde_metal'], (0.049, 0.092, 0.058), (0, 0.124, -0.021), bevel=0.003, shear_y_top=-0.004)
    for ri in range(2):
        add_box(p, m['gunmetal'], (0.051, 0.068, 0.0055), (0, 0.124, -0.018 - ri * 0.014), bevel=0.001)
    add_box(p, m['gunmetal'], (0.052, 0.096, 0.011), (0, 0.124, -0.048), bevel=0.002)
    add_box(p, m['bore_black'], (0.035, 0.080, 0.013), (0, 0.124, -0.047), bevel=0.0005)

    # Large 7.62 Ejection Port + KAC Sand-Cutter Chrome Bolt Carrier + Gunmetal Dust Cover & Deflector
    add_box(p, m['bore_black'], (0.009, 0.086, 0.022), (0.022, 0.090, 0.034), bevel=0.0006)
    add_cyl(p, m['chrome'], 0.0115, 0.0115, 0.082, (0.015, 0.090, 0.034), axis='Y', verts=18, bevel=0.0008)
    add_box(p, m['steel'], (0.0036, 0.086, 0.020), (0.0265, 0.090, 0.015), rot=(0, math.radians(18), 0), bevel=0.0008)
    add_box(p, m['fde_metal'], (0.017, 0.024, 0.023), (0.025, 0.032, 0.034), rot=(0, 0, math.radians(-26)), bevel=0.002)

    # Rear buffer interface (Socket_4 at y = -0.095, z = +0.016)
    add_box(p, m['steel'], (0.046, 0.014, 0.054), (0, -0.080, 0.010), bevel=0.002)
    add_cyl(p, m['steel'], 0.021, 0.021, 0.016, (0, -0.088, 0.016), axis='Y', verts=18, bevel=0.0012)
    add_tube(p, m['gunmetal'], 0.017, 0.017, 0.012, 0.012, (0, -0.095, 0.016), axis='Y', verts=18)

    add_common_receiver_controls(p, m, y_offset=0.004, is_fde=True)
    # Ergonomic Marksman Grip with FDE palm-shelf floorplate
    add_ergonomic_pistol_grip(p, m['poly_black'], m['steel'], y_top=-0.005, z_top=-0.028, rake_deg=19.0, fde_cap=True, mat_cap=m['fde_poly'])

    # Long 15" URX-4 FDE Free-Float Marksman Handguard (y = +0.172 .. +0.558) + Continuous Top Picatinny Rail
    add_mlok_handguard(p, m['fde_metal'], m['gunmetal'], 0.172, 0.558, z_center=0.018, width=0.050, height=0.057, slots=7)
    add_picatinny_rail(p, m['fde_metal'], m['gunmetal'], -0.072, 0.556, z_top=0.076, width=0.0212)

    # Long 20" Fluted Free-Float Match Barrel + Adjustable Gas Block + Stainless Gas Tube ending at y = +0.745m!
    add_cyl(p, m['steel'], 0.0122, 0.0114, 0.36, (0, 0.35, 0.018), axis='Y', verts=22, bevel=0.0)
    # Exposed Adjustable Match Gas Block right ahead of handguard (y = +0.578)
    add_box(p, m['gunmetal'], (0.025, 0.042, 0.038), (0, 0.578, 0.024), bevel=0.0022)
    add_cyl(p, m['bronze'], 0.0045, 0.0045, 0.016, (0, 0.602, 0.036), axis='Y', verts=12, bevel=0.0006)
    add_cyl(p, m['chrome'], 0.0035, 0.0035, 0.38, (0, 0.37, 0.037), axis='Y', verts=10, bevel=0.0)
    # Forward Fluted Match Barrel section (y = +0.595 .. +0.745) with 6 machined longitudinal flutes!
    add_tube(p, m['steel'], 0.0112, 0.0102, 0.0050, 0.152, (0, 0.669, 0.018), axis='Y', verts=24, bevel=0.0008)
    for fi in range(6):
        ang = (fi / 6.0) * math.pi * 2.0 + math.pi / 6.0
        fx = math.cos(ang) * 0.0102
        fz = 0.018 + math.sin(ang) * 0.0102
        add_cyl(p, m['titanium'], 0.0018, 0.0016, 0.115, (fx, 0.664, fz), axis='Y', verts=8, bevel=0.0)

    w = merge_parts_into_node("Weapon_2", p)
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
    """Weapon_3: P-12 — SIG P320 M17 / Staccato P Tactical Sidearm Pistol (~0.225m, tritium sights at z_b = +0.103)."""
    p = []
    # Polymer/Alloy Tactical Frame with Beavertail Tang & Undercut Accessory Dust-Cover Rail (y = -0.062 .. +0.152)
    add_box(p, m['fde_poly'], (0.031, 0.205, 0.022), (0, 0.046, 0.038), bevel=0.0028)
    #Swept rear beavertail tang
    add_box(p, m['fde_poly'], (0.029, 0.032, 0.014), (0, -0.056, 0.042), rot=(math.radians(14), 0, 0), bevel=0.003)
    # Underbarrel 1913 tactical light/laser accessory rail + 3 cross slots
    add_box(p, m['fde_poly'], (0.027, 0.068, 0.010), (0, 0.114, 0.025), bevel=0.0014)
    for si in range(3):
        add_box(p, m['steel'], (0.029, 0.0045, 0.0045), (0, 0.094 + si * 0.018, 0.021), bevel=0.0005)

    # Machined DLC Dark Steel Slide (y = -0.054 .. +0.160, top at z_b = +0.088) with Chamfered Top Flats!
    add_box(p, m['steel'], (0.032, 0.214, 0.040), (0, 0.053, 0.068), bevel=0.0038, taper_top_x=0.80)
    # Right/Top Ejection Port Cutout + Gleaming Burnt-Bronze TiN Match Barrel Hood & Hollow Muzzle Crown!
    add_box(p, m['bore_black'], (0.016, 0.048, 0.018), (0.009, 0.046, 0.077), bevel=0.0006)
    add_box(p, m['bronze'], (0.018, 0.045, 0.017), (0.004, 0.046, 0.074), bevel=0.0015)
    add_tube(p, m['bronze'], 0.0074, 0.0074, 0.0045, 0.016, (0, 0.156, 0.068), axis='Y', verts=20, bevel=0.0007)
    add_cyl(p, m['steel'], 0.0045, 0.0045, 0.012, (0, 0.156, 0.050), axis='Y', verts=14, bevel=0.0006)  # Recoil guide rod

    # Angled Front & Rear Slide Cocking Serrations
    for base_y, count in ((-0.038, 6), (0.106, 5)):
        for i in range(count):
            sy = base_y + i * 0.0072
            add_box(p, m['gunmetal'], (0.0332, 0.0028, 0.025), (0, sy, 0.065), rot=(math.radians(-16), 0, 0), bevel=0.0004)

    # Undercut Double-Stack Trigger Guard + Flat Competition Trigger + Controls
    add_box(p, m['fde_poly'], (0.016, 0.058, 0.006), (0, 0.050, -0.004), bevel=0.0015)
    add_box(p, m['fde_poly'], (0.016, 0.007, 0.034), (0, 0.078, 0.013), rot=(math.radians(-10), 0, 0), bevel=0.0015)
    add_box(p, m['titanium'], (0.007, 0.009, 0.026), (0, 0.048, 0.015), rot=(math.radians(16), 0, 0), bevel=0.0012)
    add_box(p, m['steel'], (0.005, 0.026, 0.010), (-0.017, 0.038, 0.042), bevel=0.001)  # Slide catch lever
    add_box(p, m['steel'], (0.005, 0.018, 0.011), (-0.017, 0.074, 0.038), rot=(math.radians(22), 0, 0), bevel=0.001)  # Takedown lever

    # Ergonomic Stippled Combat Grip + Flared Tactical Magwell + Extended Aluminum Magazine Basepad
    add_loft_path(p, m['poly_black'], [
        ((0, -0.002, 0.028), 0.0155, 0.0255),
        ((0, -0.010, -0.008), 0.0162, 0.0260),
        ((0, -0.022, -0.052), 0.0166, 0.0268),
        ((0, -0.034, -0.096), 0.0170, 0.0275),
    ], segs=16, rect_power=0.60, uv_scale=5.5)
    add_box(p, m['gunmetal'], (0.038, 0.062, 0.012), (0, -0.035, -0.098), rot=(math.radians(-14), 0, 0), bevel=0.0022)
    add_box(p, m['titanium'], (0.034, 0.058, 0.014), (0, -0.038, -0.110), rot=(math.radians(-14), 0, 0), bevel=0.0022)

    # 3-Dot Glowing Green Tritium Night Sights aligned precisely at z_b = +0.103m (matches raid.js adsY = -0.103!)
    # Rear notch towers (left & right of center sight channel!)
    add_box(p, m['steel'], (0.024, 0.016, 0.006), (0, -0.040, 0.090), bevel=0.001)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0078, 0.015, 0.014), (sx * 0.0078, -0.040, 0.099), bevel=0.0012)
        add_cyl(p, m['glow_tritium'], 0.0018, 0.0018, 0.003, (sx * 0.0078, -0.047, 0.1025), axis='Y', verts=10, bevel=0.0)
    # Front sight blade + glowing tritium dot facing shooter (-Y_b) AND crisp front profile
    add_box(p, m['steel'], (0.0044, 0.016, 0.018), (0, 0.145, 0.097), bevel=0.0009, shear_y_top=-0.003)
    add_cyl(p, m['glow_tritium'], 0.0019, 0.0019, 0.003, (0, 0.137, 0.103), axis='Y', verts=10, bevel=0.0)

    w = merge_parts_into_node("Weapon_3", p)
    attach_sockets(w, "w3", {
        "Socket_Flash": (0.0, 0.180, 0.068),
    })
    return w


def _bake_subparts(parts, sub, loc, rot=(0, 0, 0), uv_scale=6.0):
    """Transforms temporary sub-mesh parts into (loc, rot) and appends a single multi-material object."""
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


def add_shell_12ga(parts, m, loc, rot=(0, 0, 0), scale=1.0):
    """Models a 12-gauge tactical buckshot shell (crimson polymer hull + high-brass rimmed base along +Z)."""
    sub = []
    # High-brass rimmed extractor flange + silver primer cap at top (+Z) for tactical brass-up side-saddle carry
    add_cyl(sub, m['brass'], 0.0106 * scale, 0.0106 * scale, 0.0024 * scale, (0, 0, 0.0285 * scale), axis='Z', verts=14)
    add_cyl(sub, m['chrome'], 0.0034 * scale, 0.0034 * scale, 0.0012 * scale, (0, 0, 0.0298 * scale), axis='Z', verts=10)
    add_cyl(sub, m['brass'], 0.0099 * scale, 0.0098 * scale, 0.0155 * scale, (0, 0, 0.0200 * scale), axis='Z', verts=14)
    # Ribbed crimson polymer 12-gauge hull + crimped mouth
    add_cyl(sub, m['shell_crimson'], 0.0095 * scale, 0.0096 * scale, 0.0405 * scale, (0, 0, -0.0078 * scale), axis='Z', verts=14)
    add_cyl(sub, m['bore_black'], 0.0074 * scale, 0.0074 * scale, 0.0016 * scale, (0, 0, -0.0280 * scale), axis='Z', verts=12)
    _bake_subparts(parts, sub, loc, rot=rot, uv_scale=6.5)


def add_belt_linked_round(parts, m, loc, rot=(0, 0, 0), scale=1.05):
    """Models a 7.62/6.8mm NATO gleaming brass round clasped inside a dark steel M13 disintegrating belt link."""
    sub = []
    # Gleaming brass bottleneck cartridge + copper FMJ spitzer projectile pointing +Y_blender
    add_cyl(sub, m['brass'], 0.0059 * scale, 0.0059 * scale, 0.0020 * scale, (0, -0.027 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, m['brass'], 0.0056 * scale, 0.0053 * scale, 0.036 * scale, (0, -0.007 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, m['brass'], 0.0053 * scale, 0.0036 * scale, 0.0068 * scale, (0, 0.0144 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, m['copper'], 0.0035 * scale, 0.0008 * scale, 0.0165 * scale, (0, 0.0260 * scale, 0), axis='Y', verts=12)
    # Dark Parkerized steel M13 disintegrating double-loop link + inter-link hinge tab
    add_cyl(sub, m['steel'], 0.0066 * scale, 0.0065 * scale, 0.0100 * scale, (0, -0.0075 * scale, 0), axis='Y', verts=12)
    add_cyl(sub, m['steel'], 0.0063 * scale, 0.0061 * scale, 0.0074 * scale, (0, 0.0052 * scale, 0), axis='Y', verts=12)
    add_box(sub, m['titanium'], (0.0036 * scale, 0.021 * scale, 0.0056 * scale), (-0.0056 * scale, -0.001 * scale, 0), bevel=0.0)
    add_box(sub, m['steel'], (0.0044 * scale, 0.0085 * scale, 0.0095 * scale), (0.001 * scale, -0.001 * scale, 0.0082 * scale), bevel=0.0)
    _bake_subparts(parts, sub, loc, rot=rot, uv_scale=6.5)


def build_weapon_4_sg12(m):
    """Weapon_4: SG-12 — Benelli M4 / Genesis-12 Tactical Semi-Auto 12-Gauge Combat Shotgun (~0.720m bare)."""
    p = []
    # Anodized Billet Shotgun Upper & Lower Receiver with Sloped Benelli-Style Fast-Shoulder Rear Profile
    add_box(p, m['gunmetal'], (0.048, 0.246, 0.052), (0, 0.044, 0.038), bevel=0.0036, taper_top_x=0.68)
    add_box(p, m['titanium'], (0.044, 0.038, 0.042), (0, -0.068, 0.032), bevel=0.003, shear_y_top=0.010, taper_top_x=0.72)
    add_box(p, m['gunmetal'], (0.046, 0.172, 0.046), (0, 0.016, -0.008), bevel=0.003)

    # Genesis-12 Flared Billet 12-Gauge Shell-Box Magwell / Loading Port (Socket_3 at y=+0.114, z=-0.048)
    add_box(p, m['gunmetal'], (0.049, 0.084, 0.054), (0, 0.114, -0.020), bevel=0.0028, shear_y_top=-0.005)
    add_box(p, m['steel'], (0.052, 0.088, 0.011), (0, 0.114, -0.046), bevel=0.002, taper_top_x=0.92)
    add_box(p, m['bore_black'], (0.034, 0.072, 0.013), (0, 0.114, -0.045), bevel=0.0005)
    add_box(p, m['chrome'], (0.022, 0.056, 0.004), (0, 0.082, -0.031), rot=(math.radians(6), 0, 0), bevel=0.0008)  # Chrome shell lifter spoon

    # Oversized 3" Magnum 12-Gauge Right Ejection Port + Chrome Rotating Bolt + Knurled Titanium Combat Bolt Handle!
    add_box(p, m['bore_black'], (0.009, 0.088, 0.022), (0.021, 0.082, 0.036), bevel=0.0006)
    add_cyl(p, m['chrome'], 0.0116, 0.0116, 0.084, (0.014, 0.082, 0.036), axis='Y', verts=16)
    # Oversized knurled Benelli M4 rotating bolt charging handle projecting to +X
    add_cyl(p, m['steel'], 0.0045, 0.0045, 0.018, (0.025, 0.106, 0.036), axis='X', verts=12)
    add_cyl(p, m['titanium'], 0.0076, 0.0068, 0.016, (0.038, 0.106, 0.036), axis='X', verts=16)
    add_torus_ring(p, m['gunmetal'], 0.0075, 0.0009, (0.039, 0.106, 0.036), axis='X', maj_seg=16, min_seg=5)
    # Right-side cartridge drop lever & oversized tactical bolt-release paddle
    add_box(p, m['bronze'], (0.005, 0.022, 0.011), (0.025, 0.128, 0.006), bevel=0.001)

    # Left-Side 5-Shell Tactical Side-Saddle Carrier (弹壳侧鞍座 holding 5 Crimson-Hull Brass-Base 12ga Shells!)
    # Positioned on upper-mid left receiver (y = -0.044 .. +0.080, z = +0.006 .. +0.056) cleanly clear of stampGun!
    add_box(p, m['steel'], (0.006, 0.126, 0.036), (-0.026, 0.018, 0.028), bevel=0.0015)
    add_box(p, m['poly_black'], (0.009, 0.120, 0.026), (-0.030, 0.018, 0.026), bevel=0.0015)
    for sy_bolt in (-0.038, 0.074):
        add_cyl(p, m['titanium'], 0.0032, 0.0032, 0.006, (-0.029, sy_bolt, 0.038), axis='X', verts=10)
    for si in range(5):
        sy = -0.028 + si * 0.023
        # Individual scalloped shell retention C-clip + gleaming crimson/brass 12-gauge shell!
        add_tube(p, m['poly_black'], 0.0114, 0.0114, 0.0097, 0.022, (-0.0365, sy, 0.024), axis='Z', verts=14)
        add_shell_12ga(p, m, (-0.0365, sy, 0.025), rot=(0.0, math.radians(-2.5), 0.0), scale=0.96)

    # Rear Receiver Recoil-Tube Boss & Stock Mount Collar (Socket_4 at y=-0.092, z=+0.016)
    add_box(p, m['steel'], (0.044, 0.014, 0.050), (0, -0.078, 0.010), bevel=0.002)
    add_cyl(p, m['steel'], 0.020, 0.020, 0.014, (0, -0.085, 0.016), axis='Y', verts=18)
    add_tube(p, m['gunmetal'], 0.0165, 0.0165, 0.0118, 0.012, (0, -0.092, 0.016), axis='Y', verts=18)

    # Shotgun Cross-Bolt Safety (with crimson READY ring), Trigger Guard, Match Trigger & Stippled Pistol Grip
    add_cyl(p, m['steel'], 0.0048, 0.0048, 0.052, (0, -0.004, -0.018), axis='X', verts=12)
    add_cyl(p, m['shell_crimson'], 0.0051, 0.0051, 0.004, (-0.024, -0.004, -0.018), axis='X', verts=12)
    add_box(p, m['steel'], (0.015, 0.062, 0.0058), (0, 0.036, -0.060), rot=(math.radians(5), 0, 0), bevel=0.0012)
    add_box(p, m['steel'], (0.015, 0.006, 0.024), (0, 0.066, -0.048), rot=(math.radians(-16), 0, 0), bevel=0.001)
    add_loft_path(p, m['titanium'], [
        ((0, 0.038, -0.026), 0.0032, 0.0045),
        ((0, 0.041, -0.041), 0.0030, 0.0042),
        ((0, 0.034, -0.053), 0.0026, 0.0032),
    ], segs=10, rect_power=0.7)
    add_ergonomic_pistol_grip(p, m['poly_black'], m['steel'], y_top=-0.006, z_top=-0.028, rake_deg=19.5)

    # Top MIL-STD-1913 Picatinny Rail across Receiver & Rear Barrel Hood (y=-0.068 .. +0.285, z_top=+0.076)
    add_box(p, m['gunmetal'], (0.024, 0.122, 0.020), (0, 0.226, 0.060), bevel=0.0018, taper_top_x=0.88)
    add_picatinny_rail(p, m['gunmetal'], m['steel'], -0.068, 0.284, z_top=0.076, width=0.0212)

    # Briley / M4 M-LOK Tactical Forend wrapping Lower Barrel & Mag Tube (y=+0.168 .. +0.432, bottom at z=-0.028)
    add_box(p, m['poly_black'], (0.050, 0.262, 0.046), (0, 0.300, -0.002), bevel=0.004, taper_top_x=0.86)
    add_box(p, m['gunmetal'], (0.023, 0.252, 0.009), (0, 0.300, -0.0235), bevel=0.0012)  # 6-o'clock bottom rail flat
    add_box(p, m['poly_black'], (0.032, 0.018, 0.016), (0, 0.422, -0.031), rot=(math.radians(18), 0, 0), bevel=0.002)  # Front hand-stop
    for i in range(4):
        sy = 0.205 + i * 0.058
        for side in (-1, 1):
            add_box(p, m['steel'], (0.005, 0.038, 0.010), (side * 0.0245, sy, 0.002), bevel=0.0008)
            add_box(p, m['fde_poly'], (0.0035, 0.034, 0.007), (side * 0.0252, sy, -0.012), bevel=0.0006)
    # Dual Benelli ARGO gas piston blocks tucked ahead of forend
    for sx in (-1, 1):
        add_cyl(p, m['titanium'], 0.0058, 0.0055, 0.048, (sx * 0.012, 0.446, 0.019), axis='Y', verts=12)

    # 18.5" Heavy 12-Gauge Smoothbore Barrel (z=+0.034) + Extended Knurled Ported Choke Tube (muzzle at y=+0.628)!
    add_cyl(p, m['steel'], 0.0132, 0.0120, 0.420, (0, 0.376, 0.034), axis='Y', verts=20)
    add_tube(p, m['titanium'], 0.0126, 0.0124, 0.0090, 0.046, (0, 0.605, 0.034), axis='Y', verts=22)  # Extended 12ga choke
    add_torus_ring(p, m['gunmetal'], 0.0127, 0.0009, (0, 0.616, 0.034), axis='Y', maj_seg=18, min_seg=5)
    add_cyl(p, m['bore_black'], 0.0089, 0.0089, 0.040, (0, 0.602, 0.034), axis='Y', verts=16)

    # Ventilated Top Shotgun Barrel Rib (散热通风肋条, y=+0.286 .. +0.604, z_top=+0.062) + Glowing Fiber-Optic Bead!
    add_box(p, m['steel'], (0.0115, 0.320, 0.0048), (0, 0.446, 0.060), bevel=0.0008)
    for pi in range(9):
        py = 0.298 + pi * 0.037
        add_box(p, m['gunmetal'], (0.0095, 0.013, 0.014), (0, py, 0.051), bevel=0.0006)
    add_box(p, m['steel'], (0.0085, 0.022, 0.007), (0, 0.596, 0.065), bevel=0.0008)
    add_cyl(p, m['glow_tritium'], 0.0020, 0.0020, 0.012, (0, 0.595, 0.0685), axis='Y', verts=10)

    # Full-Length Underbarrel 7+1 Tubular Magazine (z=+0.003, extending to y=+0.616) + Figure-8 Barrel Clamp!
    add_cyl(p, m['titanium'], 0.0126, 0.0126, 0.195, (0, 0.505, 0.003), axis='Y', verts=20)
    add_cyl(p, m['steel'], 0.0136, 0.0132, 0.024, (0, 0.606, 0.003), axis='Y', verts=20)  # Knurled mag tube cap
    add_torus_ring(p, m['gunmetal'], 0.0137, 0.0009, (0, 0.608, 0.003), axis='Y', maj_seg=18, min_seg=5)
    # CNC Figure-8 Barrel / Mag-Tube Tactical Clamp + Cross Bolts at y=+0.542
    add_box(p, m['gunmetal'], (0.030, 0.026, 0.058), (0, 0.542, 0.0185), bevel=0.0022)
    add_cyl(p, m['titanium'], 0.0034, 0.0034, 0.033, (0, 0.542, 0.0185), axis='X', verts=10)

    w = merge_parts_into_node("Weapon_4", p)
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
    """Weapon_5: MG-24 — M249 Para / SIG XM250 Belt-Fed Squad Light Machine Gun (~0.822m bare)."""
    p = []
    # Heavy Machined & Stamped Boxy LMG Receiver (width=0.056m, y=-0.096 .. +0.188, z=-0.030 .. +0.044)
    add_box(p, m['gunmetal'], (0.056, 0.284, 0.072), (0, 0.046, 0.007), bevel=0.0034)
    # Longitudinal stamped steel side stiffening ribs & trunnion reinforcement plates
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0045, 0.256, 0.016), (sx * 0.0285, 0.044, 0.018), bevel=0.0012)
        add_box(p, m['titanium'], (0.0040, 0.068, 0.056), (sx * 0.0285, 0.148, 0.008), bevel=0.0015)
    for ry_pin in (-0.072, -0.010, 0.145, 0.172):
        add_cyl(p, m['titanium'], 0.0038, 0.0038, 0.062, (0, ry_pin, -0.014), axis='X', verts=10)

    # Right-Side Non-Reciprocating LMG Charging Guide Track + Folding Knurled T-Handle + Dual Case/Link Ports!
    add_box(p, m['steel'], (0.007, 0.132, 0.012), (0.030, 0.086, 0.012), bevel=0.001)
    add_box(p, m['titanium'], (0.022, 0.014, 0.012), (0.038, 0.138, 0.012), bevel=0.0014)
    add_cyl(p, m['gunmetal'], 0.0055, 0.0055, 0.026, (0.047, 0.138, 0.012), axis='Z', verts=12)
    # Right lower spent-brass ejection port + upper disintegrating steel link chute with 2 spent steel links!
    add_box(p, m['bore_black'], (0.008, 0.072, 0.018), (0.026, 0.084, -0.006), bevel=0.0005)
    add_box(p, m['fde_metal'], (0.0035, 0.070, 0.016), (0.030, 0.084, -0.016), rot=(0, math.radians(22), 0), bevel=0.0008)
    add_box(p, m['bore_black'], (0.010, 0.048, 0.012), (0.026, 0.052, 0.038), bevel=0.0005)
    for li in range(2):
        add_cyl(p, m['steel'], 0.0058, 0.0058, 0.012, (0.032 + li * 0.006, 0.048 + li * 0.009, 0.036 - li * 0.003), axis='Y', verts=10)

    # Hinged FDE Coyote Cerakote / Gunmetal Top Feed-Tray Cover (y=-0.076 .. +0.182, z=+0.044 .. +0.070)
    # Chrome feed-tray bed + left feed-pawl guide rollers underneath cover
    add_box(p, m['titanium'], (0.060, 0.155, 0.008), (0, 0.056, 0.039), bevel=0.0012)
    add_cyl(p, m['chrome'], 0.0042, 0.0042, 0.072, (-0.029, 0.052, 0.036), axis='Y', verts=12)
    # Sculpted FDE top cover with front dual-knuckle hinge pin & rear dual spring release latches
    add_box(p, m['fde_metal'], (0.054, 0.254, 0.024), (0, 0.052, 0.056), bevel=0.0035, taper_top_x=0.76)
    add_box(p, m['gunmetal'], (0.036, 0.022, 0.018), (0, 0.178, 0.056), bevel=0.002)
    add_cyl(p, m['steel'], 0.0046, 0.0046, 0.046, (0, 0.180, 0.057), axis='X', verts=12)  # Front hinge pin
    for sx in (-1, 1):
        add_box(p, m['gunmetal'], (0.006, 0.024, 0.012), (sx * 0.026, -0.066, 0.053), bevel=0.0012)  # Rear cover latches

    # Top Feed-Cover Picatinny Optic Rail + Forward Monolithic Trunnion Rail (z_top=+0.078, fits Part_0_0..3!)
    add_picatinny_rail(p, m['gunmetal'], m['steel'], -0.070, 0.168, z_top=0.078, width=0.0212)
    add_box(p, m['gunmetal'], (0.024, 0.168, 0.014), (0, 0.278, 0.066), bevel=0.0016, taper_top_x=0.88)
    add_picatinny_rail(p, m['gunmetal'], m['steel'], 0.194, 0.360, z_top=0.078, width=0.0212)

    # Under-Receiver Belt-Box Hanger & STANAG/Assault-Box Feed Collar (Socket_3 at y=+0.108, z=-0.048)
    add_box(p, m['steel'], (0.052, 0.118, 0.018), (0, 0.088, -0.038), bevel=0.0022)
    add_box(p, m['gunmetal'], (0.054, 0.084, 0.010), (0, 0.108, -0.045), bevel=0.0018)
    add_box(p, m['bore_black'], (0.034, 0.068, 0.012), (0, 0.108, -0.046), bevel=0.0005)
    # Left-side curved steel belt-guide apron feeding from lower belt-box hanger up toward feed tray
    add_box(p, m['titanium'], (0.014, 0.058, 0.010), (-0.022, 0.052, -0.046), rot=(0, math.radians(28), 0), bevel=0.0012)

    # Visible Linked Brass Cartridge Belt (外露黄铜金属弹链 — 8 Sculpted 3D Brass Rounds & Dark Steel Links!)
    # Drapes cleanly along y = +0.046..+0.056 (100% clear of left-receiver stampGun at y = +0.088..+0.154!)
    belt_stations = [
        ((-0.020, 0.055, -0.050), (0.0, math.radians(-46), math.radians(-3))),
        ((-0.033, 0.054, -0.036), (0.0, math.radians(-30), math.radians(-2))),
        ((-0.042, 0.053, -0.020), (0.0, math.radians(-14), math.radians(-1))),
        ((-0.046, 0.052, -0.002), (0.0, math.radians(3), 0.0)),
        ((-0.044, 0.051, 0.016), (0.0, math.radians(24), math.radians(1))),
        ((-0.036, 0.050, 0.030), (0.0, math.radians(54), math.radians(2))),
        ((-0.022, 0.049, 0.038), (0.0, math.radians(82), 0.0)),
        ((-0.007, 0.049, 0.039), (0.0, math.radians(90), 0.0)),
    ]
    for b_loc, b_rot in belt_stations:
        add_belt_linked_round(p, m, b_loc, rot=b_rot, scale=1.06)

    # Rear Hydraulic Buffer Housing & Stock Trunnion (Socket_4 at y=-0.100, z=+0.016)
    add_box(p, m['steel'], (0.052, 0.016, 0.068), (0, -0.092, 0.008), bevel=0.0022)
    add_cyl(p, m['titanium'], 0.0205, 0.0205, 0.014, (0, -0.096, 0.016), axis='Y', verts=18)
    add_tube(p, m['gunmetal'], 0.017, 0.017, 0.012, 0.012, (0, -0.100, 0.016), axis='Y', verts=18)

    # Heavy LMG Trigger Housing, Cross-Bolt Safety, Winter Trigger Guard & Heavy Stippled Pistol Grip
    add_cyl(p, m['steel'], 0.0048, 0.0048, 0.058, (0, -0.006, -0.020), axis='X', verts=12)
    add_box(p, m['steel'], (0.016, 0.066, 0.006), (0, 0.034, -0.063), rot=(math.radians(5), 0, 0), bevel=0.0012)
    add_box(p, m['steel'], (0.016, 0.006, 0.026), (0, 0.066, -0.050), rot=(math.radians(-15), 0, 0), bevel=0.001)
    add_loft_path(p, m['titanium'], [
        ((0, 0.036, -0.028), 0.0034, 0.0048),
        ((0, 0.040, -0.043), 0.0032, 0.0045),
        ((0, 0.032, -0.056), 0.0028, 0.0035),
    ], segs=10, rect_power=0.7)
    add_ergonomic_pistol_grip(p, m['poly_black'], m['steel'], y_top=-0.006, z_top=-0.030, rake_deg=18.5, fde_cap=True, mat_cap=m['fde_poly'])

    # Perforated Barrel Heat-Shield Shroud (穿孔散热护罩, y=+0.190 .. +0.488) + Quick-Change Barrel Handle!
    add_tube(p, m['steel'], 0.0255, 0.0245, 0.0195, 0.296, (0, 0.338, 0.032), axis='Y', verts=12)
    for row_z, row_x in ((0.046, 0.0205), (0.030, 0.0252)):
        for hi in range(7):
            hy = 0.214 + hi * 0.039
            for sx in (-1, 1):
                add_cyl(p, m['bore_black'], 0.0056, 0.0056, 0.005, (sx * row_x, hy, row_z), axis='X', verts=10)

    # Quick-Change Barrel Locking Latch & Right-Angled Insulated Carry Handle (x=+0.062, clear of ADS sightline!)
    add_box(p, m['titanium'], (0.016, 0.026, 0.022), (0.024, 0.212, 0.040), bevel=0.0018)
    add_box(p, m['steel'], (0.044, 0.014, 0.009), (0.043, 0.214, 0.049), rot=(0, math.radians(-24), 0), bevel=0.0015)
    add_cyl(p, m['fde_poly'], 0.0108, 0.0102, 0.088, (0.062, 0.252, 0.058), axis='Y', verts=16)
    for gy in (0.224, 0.242, 0.260, 0.278):
        add_torus_ring(p, m['rubber'], 0.0108, 0.0011, (0.062, gy, 0.058), axis='Y', maj_seg=16, min_seg=5)
    add_cyl(p, m['steel'], 0.0114, 0.0114, 0.010, (0.062, 0.208, 0.058), axis='Y', verts=16)
    add_cyl(p, m['steel'], 0.0112, 0.0108, 0.010, (0.062, 0.298, 0.058), axis='Y', verts=16)

    # Lower Railed Tactical LMG Handguard (y=+0.190 .. +0.456, 6-o'clock rail at z=-0.030 for Socket_2!)
    add_box(p, m['poly_black'], (0.052, 0.266, 0.042), (0, 0.323, -0.005), bevel=0.0035, taper_top_x=0.92)
    add_box(p, m['gunmetal'], (0.023, 0.256, 0.009), (0, 0.323, -0.0255), bevel=0.0012)
    for sx in (-1, 1):
        add_box(p, m['fde_poly'], (0.005, 0.145, 0.014), (sx * 0.027, 0.330, 0.002), bevel=0.0012)

    # Heavy Under-Barrel Gas Cylinder + Front Gas Regulator Block + Folded Telescoping Steel Bipod!
    add_cyl(p, m['titanium'], 0.0112, 0.0108, 0.130, (0, 0.505, -0.004), axis='Y', verts=18)
    add_box(p, m['gunmetal'], (0.028, 0.044, 0.054), (0, 0.548, 0.012), bevel=0.0024)
    add_cyl(p, m['bronze'], 0.0068, 0.0062, 0.020, (0, 0.575, -0.004), axis='Y', verts=14)  # Gas regulator dial
    # Low-profile hooded front gas-block ears (kept <= z=+0.068 so ADS sightY ~0.134 is 100% unobstructed!)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0038, 0.018, 0.022), (sx * 0.010, 0.550, 0.054), rot=(0, sx * math.radians(-8), 0), bevel=0.0008)

    # Folded Steel Squad Bipod (折叠两脚架, pivoted at y=+0.520 and tucked rearward along x=±0.033, z=-0.020)
    add_box(p, m['steel'], (0.056, 0.024, 0.022), (0, 0.518, -0.018), bevel=0.002)
    for sx in (-1, 1):
        add_cyl(p, m['steel'], 0.0068, 0.0062, 0.185, (sx * 0.033, 0.420, -0.020), axis='Y', verts=12)
        add_cyl(p, m['chrome'], 0.0046, 0.0046, 0.082, (sx * 0.033, 0.292, -0.020), axis='Y', verts=10)
        add_box(p, m['gunmetal'], (0.018, 0.032, 0.008), (sx * 0.035, 0.250, -0.024), rot=(math.radians(14), 0, sx * math.radians(10)), bevel=0.0012)

    # Heavy Stepped Quick-Change Chrome-Moly Machine-Gun Barrel (muzzle thread at y=+0.720, z=+0.024)!
    add_cyl(p, m['steel'], 0.0142, 0.0128, 0.365, (0, 0.372, 0.024), axis='Y', verts=20)
    add_tube(p, m['steel'], 0.0124, 0.0116, 0.0052, 0.168, (0, 0.636, 0.024), axis='Y', verts=22)
    add_cyl(p, m['titanium'], 0.0132, 0.0132, 0.018, (0, 0.708, 0.024), axis='Y', verts=20)  # Muzzle shoulder collar

    w = merge_parts_into_node("Weapon_5", p)
    attach_sockets(w, "w5", {
        "Socket_0": (0.0, 0.055, 0.078),
        "Socket_1": (0.0, 0.720, 0.024),
        "Socket_2": (0.0, 0.315, -0.030),
        "Socket_3": (0.0, 0.108, -0.048),
        "Socket_4": (0.0, -0.100, 0.016),
        "Socket_Flash": (0.0, 0.848, 0.024),
    })
    return w


# ==============================================================================
# 5. BUILD 19 MODULAR 5-SLOT ATTACHMENTS (Part_<slot>_<choice>)
# ==============================================================================
def add_optic_rail_clamp(p, m, mat_clamp, y_center, length, knob_side=1):
    """Adds a low-profile Picatinny rail grabber base sitting right at z_b = 0.0."""
    add_box(p, mat_clamp, (0.029, length, 0.013), (0, y_center, 0.004), bevel=0.0018)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0045, length * 0.92, 0.009), (sx * 0.0135, y_center, -0.002), bevel=0.0008)
    for ky in (y_center - length * 0.28, y_center + length * 0.28):
        add_cyl(p, m['titanium'], 0.0052, 0.0052, 0.036, (knob_side * 0.003, ky, 0.003), axis='X', verts=12, bevel=0.0008)


def build_optics(m):
    """Slot 0: Part_0_0 (Iron Sights), Part_0_1 (EOTech EXPS3), Part_0_2 (ACOG 2x), Part_0_3 (4x24 LPVO).
    Optical centerline aligns precisely with attachments.js dynamic ADS sightY bounding-box ratio!"""

    # --- Part_0_0: Flip-Up Tactical BUIS Iron Sights (Rear Peep + Front Tritium Winged Post, sight z = +0.056) ---
    p = []
    add_optic_rail_clamp(p, m, m['gunmetal'], -0.125, 0.036, knob_side=1)
    add_box(p, m['gunmetal'], (0.022, 0.014, 0.044), (0, -0.125, 0.028), rot=(math.radians(-6), 0, 0), bevel=0.0018, taper_top_x=0.78)
    add_tube(p, m['steel'], 0.0125, 0.0125, 0.0058, 0.007, (0, -0.128, 0.056), axis='Y', verts=20, bevel=0.0008)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0038, 0.012, 0.026), (sx * 0.0125, -0.128, 0.078), rot=(0, sx * math.radians(8), 0), bevel=0.0008)
    add_cyl(p, m['titanium'], 0.0062, 0.0062, 0.032, (0.004, -0.125, 0.040), axis='X', verts=12, bevel=0.0008)

    add_optic_rail_clamp(p, m, m['gunmetal'], 0.195, 0.036, knob_side=-1)
    add_box(p, m['gunmetal'], (0.022, 0.016, 0.034), (0, 0.195, 0.024), rot=(math.radians(8), 0, 0), bevel=0.0018)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.0042, 0.014, 0.046), (sx * 0.0115, 0.198, 0.068), rot=(0, sx * math.radians(-8), 0), bevel=0.001)
    add_cyl(p, m['steel'], 0.0019, 0.0016, 0.020, (0, 0.198, 0.047), axis='Z', verts=10, bevel=0.0003)
    add_cyl(p, m['glow_tritium'], 0.0018, 0.0018, 0.004, (0, 0.198, 0.056), axis='Z', verts=10, bevel=0.0)
    merge_parts_into_node("Part_0_0", p)

    # --- Part_0_1: EOTech EXPS3 Holographic Reflex Sight (Reticle & Window centered at z = +0.058!) ---
    p = []
    add_optic_rail_clamp(p, m, m['steel'], 0.0, 0.076, knob_side=-1)
    add_box(p, m['titanium'], (0.006, 0.046, 0.011), (-0.018, -0.004, 0.006), bevel=0.0012)
    add_box(p, m['poly_black'], (0.044, 0.088, 0.024), (0, 0.002, 0.020), bevel=0.0028, taper_top_x=0.92)
    add_cyl(p, m['fde_metal'], 0.0115, 0.0115, 0.052, (0.004, 0.034, 0.023), axis='X', verts=16, bevel=0.0016)
    add_cyl(p, m['titanium'], 0.0122, 0.0122, 0.008, (0.028, 0.034, 0.023), axis='X', verts=16, bevel=0.001)

    for sx in (-1, 1):
        add_box(p, m['fde_metal'], (0.0065, 0.076, 0.068), (sx * 0.0245, -0.004, 0.065), bevel=0.0018)
    add_box(p, m['fde_metal'], (0.054, 0.076, 0.0075), (0, -0.004, 0.100), bevel=0.002, taper_top_x=0.86)
    for sx in (-1, 1):
        add_box(p, m['steel'], (0.004, 0.052, 0.050), (sx * 0.0185, -0.004, 0.060), bevel=0.0008)
    add_box(p, m['steel'], (0.040, 0.052, 0.004), (0, -0.004, 0.086), bevel=0.0008)
    add_box(p, m['glass_cyan'], (0.033, 0.0025, 0.044), (0, 0.002, 0.059), bevel=0.0)
    add_torus_ring(p, m['glow_red'], 0.0085, 0.0007, (0, 0.0, 0.058), axis='Y', maj_seg=22, min_seg=6)
    add_cyl(p, m['glow_red'], 0.0013, 0.0013, 0.0015, (0, 0.0, 0.058), axis='Y', verts=8, bevel=0.0)
    merge_parts_into_node("Part_0_1", p)

    # --- Part_0_2: Trijicon ACOG TA31 / Elcan 2x Combat Prism Scope (Optical Axis z = +0.064) ---
    p = []
    add_optic_rail_clamp(p, m, m['gunmetal'], 0.0, 0.088, knob_side=1)
    add_box(p, m['gunmetal'], (0.024, 0.076, 0.040), (0, -0.002, 0.028), bevel=0.0025, taper_top_x=0.78, shear_y_top=-0.008)
    add_cyl(p, m['gunmetal'], 0.020, 0.0185, 0.075, (0, -0.005, 0.064), axis='Y', verts=20, bevel=0.0015)
    add_tube(p, m['gunmetal'], 0.0185, 0.0245, 0.0195, 0.056, (0, 0.058, 0.064), axis='Y', verts=22, bevel=0.0012)
    add_tube(p, m['rubber'], 0.0215, 0.019, 0.0155, 0.046, (0, -0.062, 0.064), axis='Y', verts=22, bevel=0.0012)
    add_cyl(p, m['glass_ruby'], 0.0196, 0.0196, 0.003, (0, 0.078, 0.064), axis='Y', verts=20, bevel=0.0)
    add_cyl(p, m['glass_cyan'], 0.0156, 0.0156, 0.003, (0, -0.078, 0.064), axis='Y', verts=20, bevel=0.0)
    add_cyl(p, m['steel'], 0.0095, 0.0095, 0.016, (0, -0.012, 0.087), axis='Z', verts=14, bevel=0.0012)
    add_cyl(p, m['steel'], 0.0095, 0.0095, 0.016, (0.024, -0.012, 0.064), axis='X', verts=14, bevel=0.0012)
    add_box(p, m['steel'], (0.012, 0.012, 0.010), (0, 0.016, 0.086), bevel=0.001)
    add_box(p, m['steel'], (0.012, 0.012, 0.010), (0, 0.072, 0.090), bevel=0.001)
    add_loft_path(p, m['glow_red'], [
        ((0, 0.014, 0.089), 0.0034, 0.0034),
        ((0, 0.044, 0.092), 0.0036, 0.0036),
        ((0, 0.074, 0.093), 0.0034, 0.0034),
    ], segs=10)
    merge_parts_into_node("Part_0_2", p)

    # --- Part_0_3: 1-4x24 LPVO Precision Sniper Scope on Bronze Cantilever Mount (Optical Axis z = +0.066) ---
    p = []
    add_optic_rail_clamp(p, m, m['bronze'], -0.005, 0.098, knob_side=-1)
    for ry in (-0.036, 0.048):
        add_box(
            p, m['bronze'], (0.016, 0.024, 0.048), (0, ry - 0.012, 0.032),
            bevel=0.002, shear_y_top=0.022
        )
        add_tube(p, m['bronze'], 0.0195, 0.0195, 0.0155, 0.020, (0, ry, 0.066), axis='Y', verts=22, bevel=0.0012)
        for sx in (-1, 1):
            add_box(p, m['bronze'], (0.007, 0.020, 0.008), (sx * 0.021, ry, 0.066), bevel=0.001)

    add_cyl(p, m['steel'], 0.0152, 0.0152, 0.185, (0, 0.018, 0.066), axis='Y', verts=22, bevel=0.001)
    add_box(p, m['gunmetal'], (0.035, 0.036, 0.035), (0, 0.006, 0.066), bevel=0.003)
    add_cyl(p, m['gunmetal'], 0.0115, 0.0115, 0.020, (0, 0.006, 0.091), axis='Z', verts=16, bevel=0.0015)
    add_cyl(p, m['gunmetal'], 0.0110, 0.0110, 0.018, (0.024, 0.006, 0.066), axis='X', verts=16, bevel=0.0015)
    add_cyl(p, m['gunmetal'], 0.0105, 0.0105, 0.015, (-0.023, 0.006, 0.066), axis='X', verts=16, bevel=0.0015)
    add_cyl(p, m['orange_anod'], 0.0118, 0.0118, 0.003, (0, 0.006, 0.084), axis='Z', verts=16, bevel=0.0)

    add_tube(p, m['gunmetal'], 0.0215, 0.0175, 0.0175, 0.064, (0, -0.092, 0.066), axis='Y', verts=22, bevel=0.0012)
    add_cyl(p, m['titanium'], 0.0195, 0.0195, 0.018, (0, -0.058, 0.066), axis='Y', verts=22, bevel=0.0012)
    add_box(p, m['bronze'], (0.007, 0.010, 0.026), (-0.018, -0.058, 0.081), rot=(0, math.radians(-38), 0), bevel=0.0015)
    add_tube(p, m['steel'], 0.0155, 0.0205, 0.0168, 0.055, (0, 0.125, 0.066), axis='Y', verts=22, bevel=0.0012)
    add_cyl(p, m['glass_cyan'], 0.0169, 0.0169, 0.003, (0, 0.145, 0.066), axis='Y', verts=20, bevel=0.0)
    add_cyl(p, m['glass_cyan'], 0.0176, 0.0176, 0.003, (0, -0.116, 0.066), axis='Y', verts=20, bevel=0.0)
    merge_parts_into_node("Part_0_3", p)


def build_muzzles(m):
    """Slot 1: Part_1_0..3 centered at barrel thread (0,0,0), extending forward toward +Y_blender."""

    # --- Part_1_0: NATO A2 Birdcage Flash Compensator ---
    p = []
    add_cyl(p, m['titanium'], 0.0112, 0.0112, 0.008, (0, 0.002, 0), axis='Y', verts=18, bevel=0.0008)  # Crush washer
    add_box(p, m['steel'], (0.0195, 0.014, 0.0195), (0, 0.012, 0), bevel=0.0018)  # Wrench flats
    add_tube(p, m['steel'], 0.0112, 0.0112, 0.0068, 0.044, (0, 0.040, 0), axis='Y', verts=22, bevel=0.001)
    add_cyl(p, m['bore_black'], 0.0066, 0.0066, 0.036, (0, 0.036, 0), axis='Y', verts=14, bevel=0.0)
    for gi in range(3):
        add_torus_ring(p, m['gunmetal'], 0.0113, 0.0009, (0, 0.024 + gi * 0.009, 0), axis='Y', maj_seg=22, min_seg=8)
    # 5 upper birdcage compensator port ribs
    for a_deg in (-50, -25, 0, 25, 50):
        ang = math.radians(a_deg)
        add_box(p, m['bore_black'], (0.0032, 0.022, 0.0045), (math.sin(ang) * 0.0098, 0.043, math.cos(ang) * 0.0098), rot=(0, -ang, 0), bevel=0.0004)
    merge_parts_into_node("Part_1_0", p)

    # --- Part_1_1: SureFire 3-Prong Tactical Flash Hider ---
    p = []
    add_cyl(p, m['bronze'], 0.0124, 0.0124, 0.012, (0, 0.004, 0), axis='Y', verts=20, bevel=0.0008)
    add_tube(p, m['steel'], 0.0120, 0.0116, 0.0068, 0.022, (0, 0.020, 0), axis='Y', verts=22, bevel=0.001)
    add_cyl(p, m['bore_black'], 0.0066, 0.0066, 0.016, (0, 0.018, 0), axis='Y', verts=14, bevel=0.0)
    # 3 Sculpted Tuning-Fork Prongs extending from y = +0.030 to +0.078 surrounding open central bore!
    for pi in range(3):
        ang = math.radians(90 + pi * 120)
        px = math.cos(ang) * 0.0086
        pz = math.sin(ang) * 0.0086
        add_box(
            p, m['steel'], (0.0058, 0.048, 0.0048), (px, 0.054, pz),
            rot=(0, -ang + math.pi / 2, 0), bevel=0.0011, taper_top_x=0.82
        )
    merge_parts_into_node("Part_1_1", p)

    # --- Part_1_2: Dual-Chamber Precision Muzzle Brake ---
    p = []
    add_cyl(p, m['steel'], 0.0125, 0.0125, 0.012, (0, 0.004, 0), axis='Y', verts=20, bevel=0.001)
    # Top & bottom machined rails + 3 angled vertical baffle walls creating 2 open side-blast chambers!
    for sz in (-1, 1):
        add_box(p, m['gunmetal'], (0.028, 0.070, 0.0062), (0, 0.044, sz * 0.0102), bevel=0.0014)
    for bi, by in enumerate((0.015, 0.042, 0.068)):
        add_box(p, m['gunmetal'], (0.030, 0.010, 0.026), (0, by, 0), bevel=0.0015)
        add_tube(p, m['steel'], 0.0085, 0.0085, 0.0052, 0.012, (0, by, 0), axis='Y', verts=18, bevel=0.0006)
    # Dark expansion core + top anti-rise gas jet ports
    add_cyl(p, m['bore_black'], 0.0052, 0.0052, 0.066, (0, 0.042, 0), axis='Y', verts=14, bevel=0.0)
    for py in (0.028, 0.055):
        add_cyl(p, m['bore_black'], 0.0028, 0.0028, 0.008, (0, py, 0.011), axis='Z', verts=10, bevel=0.0)
    merge_parts_into_node("Part_1_2", p)

    # --- Part_1_3: SureFire SOCOM556-RC2 Tactical Suppressor (Bronze QD Collar + Heat Ribs) ---
    p = []
    # Burnt-Bronze Fast-Attach Ratcheting Locking Collar (y = 0 .. +0.034)
    add_cyl(p, m['bronze'], 0.0195, 0.0205, 0.032, (0, 0.014, 0), axis='Y', verts=26, bevel=0.0015)
    add_box(p, m['steel'], (0.008, 0.016, 0.007), (0.019, 0.016, 0.006), bevel=0.001)  # QD latch tab
    # Main Cerakote/Gunmetal Suppressor Can (y = +0.030 .. +0.186, dia = 0.041m)
    add_tube(p, m['gunmetal'], 0.0205, 0.0205, 0.0062, 0.156, (0, 0.108, 0), axis='Y', verts=28, bevel=0.0014)
    add_cyl(p, m['bore_black'], 0.0060, 0.0060, 0.150, (0, 0.106, 0), axis='Y', verts=14, bevel=0.0)
    # Circumferential baffle weld / heat-wrap ribs + FDE tactical serial band
    add_cyl(p, m['fde_metal'], 0.0211, 0.0211, 0.034, (0, 0.072, 0), axis='Y', verts=28, bevel=0.0008)
    for ry in (0.044, 0.102, 0.126, 0.150, 0.172):
        add_torus_ring(p, m['steel'], 0.0206, 0.0012, (0, ry, 0), axis='Y', maj_seg=28, min_seg=8)
    # Front flash-hiding 6-flute endcap prongs
    for fi in range(6):
        ang = (fi / 6.0) * math.pi * 2.0
        add_box(p, m['steel'], (0.004, 0.005, 0.006), (math.cos(ang) * 0.014, 0.186, math.sin(ang) * 0.014), rot=(0, -ang, 0), bevel=0.0008)
    merge_parts_into_node("Part_1_3", p)


def build_foregrips(m):
    """Slot 2: Part_2_1 (AFG Angled), Part_2_2 (Knurled Vertical), Part_2_3 (Hera CQR Triangle).
    Mount clamp sits at (0,0,0) and extends downward into -Z_blender."""

    # --- Part_2_1: Magpul AFG-2 M-LOK Angled Foregrip ---
    p = []
    add_box(p, m['steel'], (0.026, 0.106, 0.010), (0, 0.0, -0.002), bevel=0.0016)
    for sy in (-0.034, 0.034):
        add_cyl(p, m['titanium'], 0.0036, 0.0036, 0.028, (0, sy, -0.002), axis='X', verts=10, bevel=0.0005)
    # Swept 36-deg angled ergonomic grip ramp + finger A-shelf + front barricade stop
    add_box(p, m['poly_black'], (0.031, 0.094, 0.024), (0, -0.002, -0.032), rot=(math.radians(28), 0, 0), bevel=0.0035, taper_top_x=0.88)
    add_box(p, m['fde_poly'], (0.033, 0.022, 0.012), (0, 0.002, -0.033), rot=(math.radians(28), 0, 0), bevel=0.002)  # Finger shelf
    add_box(p, m['poly_black'], (0.030, 0.016, 0.028), (0, 0.046, -0.016), rot=(math.radians(-14), 0, 0), bevel=0.0025)  # Front lip
    for ri in range(4):
        add_box(p, m['steel'], (0.0325, 0.005, 0.006), (0, -0.034 + ri * 0.014, -0.048 + ri * 0.0075), rot=(math.radians(28), 0, 0), bevel=0.0008)
    merge_parts_into_node("Part_2_1", p)

    # --- Part_2_2: Knurled Vertical Tactical Foregrip ---
    p = []
    add_box(p, m['gunmetal'], (0.030, 0.056, 0.014), (0, 0.0, -0.004), bevel=0.002)
    add_cyl(p, m['titanium'], 0.0048, 0.0048, 0.034, (0, 0.0, -0.004), axis='X', verts=12, bevel=0.0008)
    # Ergonomic tapered vertical grip column + 5 deep knurled grip bands + O-ring waterproof cap
    add_cyl(p, m['poly_black'], 0.0165, 0.0155, 0.092, (0, 0.0, -0.054), axis='Z', verts=22, bevel=0.002)
    for ki in range(5):
        kz = -0.026 - ki * 0.014
        add_torus_ring(p, m['steel'], 0.0163, 0.0014, (0, 0.0, kz), axis='Z', maj_seg=22, min_seg=8)
    add_cyl(p, m['gunmetal'], 0.0178, 0.0165, 0.014, (0, 0.0, -0.104), axis='Z', verts=22, bevel=0.0018)
    merge_parts_into_node("Part_2_2", p)

    # --- Part_2_3: Hera CQR Skeletonized Closed-Triangle Stability Foregrip ---
    p = []
    add_box(p, m['gunmetal'], (0.028, 0.118, 0.012), (0, 0.0, -0.003), bevel=0.0018)
    for sy in (-0.042, 0.042):
        add_cyl(p, m['bronze'], 0.0038, 0.0038, 0.030, (0, sy, -0.003), axis='X', verts=10, bevel=0.0006)
    # Closed triangular skeleton truss enclosing a crisp central thumbhole!
    # 1) Raked front grip beam
    add_box(p, m['poly_black'], (0.030, 0.028, 0.096), (0, 0.026, -0.050), rot=(math.radians(24), 0, 0), bevel=0.0032)
    add_box(p, m['fde_poly'], (0.032, 0.018, 0.058), (0, 0.029, -0.052), rot=(math.radians(24), 0, 0), bevel=0.002)
    # 2) Swept rear buttress strut
    add_box(p, m['gunmetal'], (0.026, 0.022, 0.094), (0, -0.028, -0.048), rot=(math.radians(-26), 0, 0), bevel=0.0028)
    # 3) Bottom horizontal heel bridge closing the CQR triangle
    add_box(p, m['poly_black'], (0.031, 0.042, 0.018), (0, 0.0, -0.092), bevel=0.0028)
    # 4) Front hand-stop spur
    add_box(p, m['gunmetal'], (0.028, 0.016, 0.024), (0, 0.052, -0.016), rot=(math.radians(-16), 0, 0), bevel=0.002)
    merge_parts_into_node("Part_2_3", p)


def _add_mag_feed_tower(p, m):
    """Adds detailed STANAG magazine insertion neck, steel feed lips & visible top 5.56mm brass round!"""
    add_box(p, m['steel'], (0.023, 0.058, 0.026), (0, 0.0, 0.010), bevel=0.0016)
    for sx in (-1, 1):
        add_box(p, m['titanium'], (0.004, 0.046, 0.006), (sx * 0.009, 0.002, 0.024), bevel=0.0008)
    add_cartridge_556(p, m['brass'], m['copper'], (0, 0.003, 0.021), rot=(0, 0, 0), scale=0.95)


def build_magazines(m):
    """Slot 3: Part_3_0 (Windowed PMAG + Brass Rounds), Part_3_1 (Fast-Pull Ranger Loop),
    Part_3_2 (45rd Extended Quad-Stack), Part_3_3 (60rd Cylindrical Drum)."""

    # --- Part_3_0: 30rd PMAG Gen M3 with Translucent Windows & Visible Stacked Brass Cartridges! ---
    p = []
    _add_mag_feed_tower(p, m)
    # Upper & lower solid curved sections + front/rear spines framing a true recessed window cavity!
    add_box(p, m['poly_black'], (0.025, 0.062, 0.036), (0, 0.002, -0.018), rot=(math.radians(5), 0, 0), bevel=0.002)
    # Front spine & Rear spine around window zone (z = -0.035 .. -0.132) + recessed dark interior backing
    add_box(p, m['poly_black'], (0.025, 0.018, 0.102), (0, 0.030, -0.084), rot=(math.radians(11), 0, 0), bevel=0.002)
    add_box(p, m['poly_black'], (0.025, 0.018, 0.102), (0, -0.016, -0.084), rot=(math.radians(11), 0, 0), bevel=0.002)
    add_box(p, m['bore_black'], (0.011, 0.034, 0.096), (0, 0.007, -0.084), rot=(math.radians(11), 0, 0), bevel=0.0005)
    # 6 Gleaming 3D 5.56mm Brass Cartridges with Copper FMJ Tips stacked visibly inside the window!
    for ci in range(6):
        t = ci / 5.0
        cz = -0.046 - ci * 0.0145
        cy = 0.003 + ci * 0.0028
        cx = 0.0018 if (ci % 2 == 0) else -0.0018
        add_cartridge_556(p, m['brass'], m['copper'], (cx, cy, cz), rot=(math.radians(10 + t * 4), 0, 0), scale=0.92)
    # Smoked Translucent Polycarbonate MagLevel Windows on Left & Right + orange indicator coil
    add_box(p, m['orange_anod'], (0.016, 0.012, 0.008), (0, 0.016, -0.128), rot=(math.radians(13), 0, 0), bevel=0.001)
    for sx in (-1, 1):
        add_box(p, m['glass_window'], (0.0018, 0.030, 0.092), (sx * 0.0115, 0.007, -0.084), rot=(math.radians(11), 0, 0), bevel=0.0)
    # Lower curved PMAG waffle body + flared floorplate
    add_box(p, m['poly_black'], (0.0255, 0.063, 0.048), (0, 0.018, -0.152), rot=(math.radians(16), 0, 0), bevel=0.0022)
    for ri in range(3):
        add_box(p, m['steel'], (0.027, 0.052, 0.0045), (0, 0.016 + ri * 0.003, -0.138 - ri * 0.013), rot=(math.radians(16), 0, 0), bevel=0.0008)
    add_box(p, m['poly_black'], (0.0285, 0.068, 0.012), (0, 0.026, -0.176), rot=(math.radians(17), 0, 0), bevel=0.002)
    merge_parts_into_node("Part_3_0", p)

    # --- Part_3_1: Fast-Pull Brushed Steel STANAG Mag with FDE Coyote Band & Rubber Ranger Loop ---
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
                add_box(p, m['steel'], (0.0255, 0.005, 0.028), (0, sy + ry_off, sz), rot=(ang, 0, 0), bevel=0.0006)
    # FDE Rubber Magpul Ranger Base Sleeve + Sculpted U-Shaped Fast-Pull Finger Loop!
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
    # Upper double-stack throat flaring smoothly into muscular wide quad-stack lower body!
    add_box(p, m['gunmetal'], (0.025, 0.062, 0.036), (0, 0.002, -0.016), rot=(math.radians(4), 0, 0), bevel=0.002)
    add_box(p, m['gunmetal'], (0.039, 0.064, 0.034), (0, 0.005, -0.048), rot=(math.radians(7), 0, 0), bevel=0.0025, taper_top_x=0.64)
    for seg in range(4):
        ang = math.radians(9 + seg * 2.8)
        sy = 0.010 + seg * 0.0055
        sz = -0.082 - seg * 0.038
        add_box(p, m['poly_black'], (0.039, 0.065, 0.041), (0, sy, sz), rot=(ang, 0, 0), bevel=0.0026)
        add_box(p, m['gunmetal'], (0.041, 0.046, 0.006), (0, sy, sz), rot=(ang, 0, 0), bevel=0.001)
    # Heavy CNC Billet Baseplate Extension (Bronze / Gunmetal)
    add_box(p, m['bronze'], (0.042, 0.069, 0.020), (0, 0.032, -0.220), rot=(math.radians(18), 0, 0), bevel=0.0028)
    merge_parts_into_node("Part_3_2", p)

    # --- Part_3_3: Magpul PMAG D-60 60-Round Cylindrical Drum Magazine ---
    p = []
    _add_mag_feed_tower(p, m)
    add_box(p, m['poly_black'], (0.026, 0.060, 0.052), (0, 0.0, -0.024), bevel=0.0025)
    # Main High-Impact Cylindrical Drum Housing (axis='Y', center at z = -0.112, radius = 0.066m -> 13.2cm dia!)
    drum_z = -0.112
    add_cyl(p, m['poly_black'], 0.066, 0.066, 0.066, (0, 0.002, drum_z), axis='Y', verts=32, bevel=0.003)
    # Concentric Armored Front & Rear Faceplates + Perimeter Traction Ribs
    add_cyl(p, m['gunmetal'], 0.052, 0.052, 0.070, (0, 0.002, drum_z), axis='Y', verts=28, bevel=0.002)
    add_cyl(p, m['titanium'], 0.020, 0.020, 0.074, (0, 0.002, drum_z), axis='Y', verts=20, bevel=0.0015)
    # Front Folding Ratcheting Loading Lever
    add_box(p, m['bronze'], (0.014, 0.008, 0.048), (0.014, 0.038, drum_z + 0.014), rot=(0, math.radians(-28), 0), bevel=0.0015)
    for ri in range(10):
        ang = (ri / 10.0) * math.pi * 2.0
        rx = math.cos(ang) * 0.0655
        rz = drum_z + math.sin(ang) * 0.0655
        add_box(p, m['steel'], (0.007, 0.054, 0.007), (rx, 0.002, rz), rot=(0, -ang, 0), bevel=0.001)
    # Rear Witness Window showing radial brass cartridges inside the drum!
    add_box(p, m['bore_black'], (0.016, 0.006, 0.036), (0.028, -0.030, drum_z), bevel=0.0005)
    for bi in range(-1, 2):
        add_cyl(p, m['brass'], 0.0042, 0.0042, 0.010, (0.028, -0.029, drum_z + bi * 0.010), axis='X', verts=10, bevel=0.0004)
    add_box(p, m['glass_window'], (0.016, 0.002, 0.036), (0.028, -0.034, drum_z), bevel=0.0)
    merge_parts_into_node("Part_3_3", p)


def build_stocks(m):
    """Slot 4: Part_4_0 (SOPMOD Crane), Part_4_1 (Skeletonized Aluminum), Part_4_2 (CTR Recoil Buffer),
    Part_4_3 (PRS Adjustable Marksman). Mount collar sits at (0,0,0) extending rearward toward -Y_blender."""

    # --- Part_4_0: B5 / LMT SOPMOD Crane Cheek-Weld Buttstock ---
    p = []
    add_cyl(p, m['gunmetal'], 0.0185, 0.0185, 0.016, (0, -0.006, 0), axis='Y', verts=20, bevel=0.0012)  # Castle collar
    add_cyl(p, m['gunmetal'], 0.0152, 0.0152, 0.195, (0, -0.102, 0), axis='Y', verts=20, bevel=0.001)  # Buffer tube
    # Wide Sloped SOPMOD Saddle + Dual Left/Right Waterproof Battery Tubes!
    add_box(p, m['poly_black'], (0.038, 0.172, 0.044), (0, -0.132, 0.002), bevel=0.0035, taper_top_x=0.84)
    for sx in (-1, 1):
        add_cyl(p, m['fde_poly'], 0.0115, 0.0115, 0.155, (sx * 0.019, -0.136, -0.008), axis='Y', verts=16, bevel=0.0015)
    # Angled lower A-strut + latch lever + QD sling cup + thick rubber recoil pad
    add_box(p, m['poly_black'], (0.028, 0.135, 0.026), (0, -0.152, -0.046), rot=(math.radians(24), 0, 0), bevel=0.0025)
    add_box(p, m['steel'], (0.022, 0.068, 0.012), (0, -0.118, -0.030), rot=(math.radians(8), 0, 0), bevel=0.0012)
    add_tube(p, m['titanium'], 0.008, 0.008, 0.0048, 0.034, (0, -0.192, -0.026), axis='X', verts=14, bevel=0.0006)
    add_box(p, m['poly_black'], (0.044, 0.024, 0.122), (0, -0.212, -0.036), bevel=0.003)
    add_box(p, m['rubber'], (0.045, 0.014, 0.124), (0, -0.228, -0.036), bevel=0.0028)
    merge_parts_into_node("Part_4_0", p)

    # --- Part_4_1: JMac / SIG MCX Skeletonized Minimalist Folding Billet Aluminum Stock ---
    p = []
    # Side-folding 1913 knuckle hinge + anodized orange locking pivot pin
    add_box(p, m['steel'], (0.032, 0.024, 0.046), (0, -0.010, -0.004), bevel=0.0022)
    add_cyl(p, m['titanium'], 0.009, 0.009, 0.048, (-0.016, -0.014, -0.004), axis='Z', verts=16, bevel=0.001)
    add_cyl(p, m['orange_anod'], 0.0055, 0.0055, 0.052, (-0.016, -0.014, -0.004), axis='Z', verts=12, bevel=0.0005)
    # Open CNC-Machined Triangular Truss Struts (Upper Cheek Beam + Angled Lower Beam + 2 Internal Truss Ribs!)
    add_box(p, m['titanium'], (0.016, 0.168, 0.014), (0, -0.104, 0.010), bevel=0.002)
    add_box(p, m['titanium'], (0.015, 0.176, 0.013), (0, -0.104, -0.038), rot=(math.radians(17), 0, 0), bevel=0.002)
    add_box(p, m['gunmetal'], (0.013, 0.011, 0.044), (0, -0.082, -0.008), rot=(math.radians(-22), 0, 0), bevel=0.0014)
    add_box(p, m['gunmetal'], (0.013, 0.011, 0.068), (0, -0.142, -0.022), rot=(math.radians(18), 0, 0), bevel=0.0014)
    # Minimalist Skeletonized Vertical Buttplate + Serrated Rubber Pad
    add_box(p, m['gunmetal'], (0.028, 0.016, 0.108), (0, -0.190, -0.032), bevel=0.0022)
    add_box(p, m['rubber'], (0.030, 0.011, 0.110), (0, -0.201, -0.032), bevel=0.002)
    merge_parts_into_node("Part_4_1", p)

    # --- Part_4_2: Magpul CTR Friction-Lock Padded Recoil-Buffer Stock ---
    p = []
    add_cyl(p, m['steel'], 0.0185, 0.0185, 0.016, (0, -0.006, 0), axis='Y', verts=20, bevel=0.0012)
    add_cyl(p, m['gunmetal'], 0.0155, 0.0155, 0.205, (0, -0.106, 0), axis='Y', verts=20, bevel=0.001)
    # Open A-Frame CTR Cheek Sleeve + Angled Lower Spar + Rear Pillar (leaving crisp open center triangle!)
    add_box(p, m['poly_black'], (0.038, 0.175, 0.038), (0, -0.132, 0.004), bevel=0.0032, taper_top_x=0.84)
    add_box(p, m['poly_black'], (0.026, 0.165, 0.018), (0, -0.142, -0.052), rot=(math.radians(26), 0, 0), bevel=0.0025)
    add_box(p, m['poly_black'], (0.040, 0.028, 0.126), (0, -0.214, -0.038), bevel=0.0028)
    # Bronze Hydraulic Recoil-Damper Cylinder + Friction-Lock Lever inside the open A-frame!
    add_cyl(p, m['bronze'], 0.0085, 0.0085, 0.082, (0, -0.138, -0.024), axis='Y', verts=16, bevel=0.001)
    add_box(p, m['fde_poly'], (0.022, 0.048, 0.012), (0, -0.106, -0.028), bevel=0.0015)
    # Extra-thick Vented Sorbothane Recoil Pad
    add_box(p, m['rubber'], (0.042, 0.022, 0.128), (0, -0.236, -0.038), bevel=0.003)
    for vz in (-0.068, -0.038, -0.008):
        add_box(p, m['bore_black'], (0.044, 0.008, 0.010), (0, -0.235, vz), axis='X' if False else (0, 0, 0) or None if False else None or 0 if False else 0, bevel=0.0005) if False else add_box(p, m['bore_black'], (0.044, 0.008, 0.009), (0, -0.235, vz), bevel=0.0005)
    merge_parts_into_node("Part_4_2", p)

    # --- Part_4_3: Magpul PRS Gen3 Precision Adjustable Marksman Stock (FDE & Black + Cheek Riser + Dials) ---
    p = []
    add_cyl(p, m['steel'], 0.019, 0.019, 0.020, (0, -0.008, 0), axis='Y', verts=20, bevel=0.0012)
    # Full-length FDE Polymer Marksman Stock Frame with Central Thumbwheel Cutout Window!
    add_box(p, m['fde_poly'], (0.040, 0.225, 0.040), (0, -0.122, 0.002), bevel=0.0035, taper_top_x=0.86)
    add_box(p, m['fde_poly'], (0.034, 0.205, 0.024), (0, -0.132, -0.068), rot=(math.radians(14), 0, 0), bevel=0.003)
    add_box(p, m['fde_poly'], (0.040, 0.042, 0.072), (0, -0.038, -0.030), bevel=0.0028)
    add_box(p, m['fde_poly'], (0.042, 0.045, 0.118), (0, -0.218, -0.040), bevel=0.003)
    # Two Knurled Anodized Adjustment Thumbwheel Dials suspended on Chrome Guide Rods inside the cutout!
    for dy in (-0.105, -0.162):
        add_cyl(p, m['chrome'], 0.0042, 0.0042, 0.068, (0, dy, -0.036), axis='Z', verts=12, bevel=0.0)
        add_cyl(p, m['gunmetal'], 0.0185, 0.0185, 0.014, (0, dy, -0.036), axis='Z', verts=22, bevel=0.0015)
    # Elevated Black Adjustable Cheek Riser Saddle on Dual Chrome Posts!
    for py in (-0.100, -0.170):
        add_cyl(p, m['chrome'], 0.0048, 0.0048, 0.024, (0, py, 0.022), axis='Z', verts=12, bevel=0.0)
    add_box(p, m['poly_black'], (0.044, 0.128, 0.018), (0, -0.135, 0.032), bevel=0.0035, taper_top_x=0.82)
    # Bottom Monopod Picatinny Cover + Adjustable Guide-Rod Cant Buttplate
    add_box(p, m['gunmetal'], (0.024, 0.075, 0.010), (0, -0.175, -0.085), rot=(math.radians(14), 0, 0), bevel=0.0015)
    for pz in (-0.010, -0.070):
        add_cyl(p, m['chrome'], 0.0048, 0.0048, 0.022, (0, -0.240, pz), axis='Y', verts=12, bevel=0.0)
    add_box(p, m['gunmetal'], (0.042, 0.012, 0.130), (0, -0.248, -0.040), bevel=0.002)
    add_box(p, m['rubber'], (0.044, 0.018, 0.132), (0, -0.260, -0.040), bevel=0.003)
    merge_parts_into_node("Part_4_3", p)


# ==============================================================================
# 6. FIRST-PERSON TACTICAL GLOVED ARMS & 4 OPERATOR Q SKILL GADGETS
# ==============================================================================
def add_sculpted_tactical_arm(p, m, sleeve_mat, accent_mat, shoulder_pt, elbow_pt, wrist_pt, palm_pt,
                              is_left=True, with_watch=False, finger_pose="rifle_support"):
    """
    Sculpts a realistic First-Person ripstop combat sleeve with forearm folds, neoprene cuff,
    optional left-wrist glowing digital GPS tactical watch, carbon-fiber hard-knuckle tactical glove,
    and 5 articulated fingers!
    """
    sh = Vector(shoulder_pt)
    el = Vector(elbow_pt)
    wr = Vector(wrist_pt)
    pm = Vector(palm_pt)
    sx = -1.0 if is_left else 1.0

    # 1. Ripstop Combat Sleeve with natural cloth forearm taper & subtle wrinkle bulges
    p1 = sh.lerp(el, 0.5)
    p2 = el.lerp(wr, 0.35)
    p3 = el.lerp(wr, 0.72)
    p4 = el.lerp(wr, 0.92)
    add_loft_path(p, sleeve_mat, [
        (sh, 0.056, 0.054),
        (p1, 0.053, 0.051),
        (el, 0.051, 0.049),
        (p2, 0.048, 0.045),
        (p3, 0.045, 0.042),  # Forearm cloth fold swell
        (p4, 0.039, 0.036),
        (wr, 0.036, 0.033),
    ], segs=16, rect_power=0.82, uv_scale=3.8)

    # Rolled cuff collar + Velcro neoprene wrist strap + operator accent trim ring
    fore_dir = (pm - el).normalized()
    cuff_rot = Vector((0, 1, 0)).rotation_difference(fore_dir).to_euler('XYZ')
    cuff_pt = el.lerp(wr, 0.90)
    add_cyl(p, sleeve_mat, 0.041, 0.039, 0.026, tuple(cuff_pt), axis='Y', verts=16, rot=tuple(cuff_rot), bevel=0.002)
    add_cyl(p, m['rubber'], 0.036, 0.035, 0.028, tuple(wr), axis='Y', verts=16, rot=tuple(cuff_rot), bevel=0.0015)
    if accent_mat is not None:
        acc_pt = el.lerp(wr, 0.95)
        add_cyl(p, accent_mat, 0.0375, 0.0375, 0.007, tuple(acc_pt), axis='Y', verts=16, rot=tuple(cuff_rot), bevel=0.0008)

    # 2. Left-Wrist Digital GPS Tactical Field Watch (facing player camera -Y_b / +Z_b!)
    if with_watch and is_left:
        w_pos = wr + Vector((0.016, -0.006, 0.026))
        w_rot = (math.radians(-24), math.radians(26), math.radians(-14))
        add_cyl(p, m['rubber'], 0.037, 0.037, 0.018, tuple(wr), axis='Y', verts=16, rot=tuple(cuff_rot), bevel=0.001)
        add_cyl(p, m['titanium'], 0.019, 0.020, 0.011, tuple(w_pos), axis='Z', verts=20, rot=w_rot, bevel=0.0016)
        add_cyl(p, m['bore_black'], 0.0155, 0.0155, 0.012, tuple(w_pos), axis='Z', verts=20, rot=w_rot, bevel=0.0005)
        add_box(p, m['glow_cyan'], (0.018, 0.012, 0.002), tuple(w_pos + Vector((0.002, -0.002, 0.0055))), rot=w_rot, bevel=0.0004)

    # 3. Sculpted Tactical Glove Palm + 2x2 Twill Carbon-Fiber Hard-Knuckle Armor Shell!
    hand_dir = (pm - wr).normalized()
    h_rot = Vector((0, 1, 0)).rotation_difference(hand_dir).to_euler('XYZ')
    mid_hand = wr.lerp(pm, 0.62)
    add_box(p, m['rubber'], (0.044, 0.068, 0.028), tuple(mid_hand), rot=tuple(h_rot), bevel=0.005)
    add_box(p, m['carbon'], (0.046, 0.026, 0.012), tuple(pm + Vector((sx * 0.008, -0.004, 0.015))), rot=tuple(h_rot), bevel=0.003)

    # 4. 5 Articulated Gloved Fingers tailored per grip stance!
    if finger_pose == "rifle_trigger":
        # Right hand wrapping around pistol grip; index finger extended forward onto curved trigger!
        # Index trigger finger
        add_loft_path(p, m['poly_black'], [
            (pm + Vector((0.018, 0.010, 0.028)), 0.0068, 0.0068),
            (pm + Vector((0.016, 0.036, 0.036)), 0.0060, 0.0060),
            (pm + Vector((0.003, 0.048, 0.038)), 0.0052, 0.0052),
        ], segs=10)
        # Middle, Ring, Pinky fingers curled snugly around front finger grooves of pistol grip
        for fi, dz in enumerate((0.006, -0.012, -0.030)):
            add_loft_path(p, m['poly_black'], [
                (pm + Vector((0.018, 0.006 - fi * 0.004, dz)), 0.0070, 0.0068),
                (pm + Vector((0.004, 0.024 - fi * 0.004, dz + 0.002)), 0.0064, 0.0062),
                (pm + Vector((-0.014, 0.016 - fi * 0.004, dz + 0.001)), 0.0056, 0.0054),
            ], segs=10)
        # Thumb wrapping high around left backstrap
        add_loft_path(p, m['carbon'], [
            (pm + Vector((0.010, -0.014, 0.032)), 0.0080, 0.0075),
            (pm + Vector((-0.012, -0.010, 0.042)), 0.0070, 0.0068),
            (pm + Vector((-0.022, 0.008, 0.040)), 0.0060, 0.0058),
        ], segs=10)

    elif finger_pose == "rifle_support":
        # Left hand cradling underside & left flank of M-LOK handguard (stays below z_b = +0.032 so ADS is 100% clear!)
        for fi in range(4):
            fy = -0.024 + fi * 0.016
            add_loft_path(p, m['poly_black'], [
                (pm + Vector((-0.016, fy, -0.010)), 0.0068, 0.0066),
                (pm + Vector((0.004, fy + 0.004, -0.014)), 0.0063, 0.0062),
                (pm + Vector((0.022, fy + 0.004, -0.002)), 0.0056, 0.0055),
            ], segs=10)
        # Left thumb resting forward along left M-LOK rail cover
        add_loft_path(p, m['carbon'], [
            (pm + Vector((-0.020, -0.016, 0.012)), 0.0078, 0.0072),
            (pm + Vector((-0.024, 0.014, 0.028)), 0.0068, 0.0064),
            (pm + Vector((-0.023, 0.040, 0.032)), 0.0058, 0.0056),
        ], segs=10)

    elif finger_pose == "pistol_support":
        # Left support hand cupping right knuckles & forward frame in modern thumbs-forward combat grip
        for fi in range(4):
            dz = 0.016 - fi * 0.016
            add_loft_path(p, m['poly_black'], [
                (pm + Vector((-0.014, 0.004, dz)), 0.0068, 0.0065),
                (pm + Vector((0.006, 0.024, dz + 0.002)), 0.0062, 0.0060),
                (pm + Vector((0.020, 0.016, dz + 0.002)), 0.0055, 0.0054),
            ], segs=10)
        add_loft_path(p, m['carbon'], [
            (pm + Vector((-0.016, 0.004, 0.034)), 0.0076, 0.0072),
            (pm + Vector((-0.019, 0.036, 0.048)), 0.0066, 0.0062),
            (pm + Vector((-0.018, 0.064, 0.052)), 0.0056, 0.0054),
        ], segs=10)

    else:
        # Gadget-holding left fist (for Skill_0..3)
        for fi in range(4):
            dz = 0.022 - fi * 0.015
            add_loft_path(p, m['poly_black'], [
                (pm + Vector((-0.012, 0.010, dz)), 0.0068, 0.0066),
                (pm + Vector((0.014, 0.022, dz)), 0.0062, 0.0060),
                (pm + Vector((0.026, 0.002, dz)), 0.0056, 0.0054),
            ], segs=10)
        add_loft_path(p, m['carbon'], [
            (pm + Vector((-0.014, -0.006, 0.030)), 0.0078, 0.0072),
            (pm + Vector((0.008, 0.018, 0.038)), 0.0066, 0.0062),
        ], segs=10)


def build_fps_arms(m):
    """Builds FPS_Arms_Rifle and FPS_Arms_Pistol matched directly to Weapon_0..2 and Weapon_3!"""
    # --- 1. FPS_Arms_Rifle ---
    pr = []
    # Right arm gripping rifle pistol grip
    add_sculpted_tactical_arm(
        pr, m, m['ripstop'], m['titanium'],
        shoulder_pt=(0.26, -0.36, -0.50),
        elbow_pt=(0.15, -0.20, -0.29),
        wrist_pt=(0.058, -0.088, -0.145),
        palm_pt=(0.016, -0.024, -0.084),
        is_left=False, with_watch=False, finger_pose="rifle_trigger"
    )
    # Left arm with digital tactical watch cradling forward M-LOK handguard (y ~ +0.255 fits AR-17, VX-9 & LR-62!)
    add_sculpted_tactical_arm(
        pr, m, m['ripstop'], m['bronze'],
        shoulder_pt=(-0.34, -0.19, -0.49),
        elbow_pt=(-0.19, 0.04, -0.24),
        wrist_pt=(-0.068, 0.185, -0.082),
        palm_pt=(-0.014, 0.252, -0.028),
        is_left=True, with_watch=True, finger_pose="rifle_support"
    )
    merge_parts_into_node("FPS_Arms_Rifle", pr)

    # --- 2. FPS_Arms_Pistol ---
    pp = []
    # Right arm gripping P-12 pistol grip
    add_sculpted_tactical_arm(
        pp, m, m['ripstop'], m['titanium'],
        shoulder_pt=(0.24, -0.34, -0.47),
        elbow_pt=(0.13, -0.18, -0.25),
        wrist_pt=(0.048, -0.075, -0.095),
        palm_pt=(0.015, -0.016, -0.032),
        is_left=False, with_watch=False, finger_pose="rifle_trigger"
    )
    # Left support arm + tactical watch in two-handed thumbs-forward combat pistol grip
    add_sculpted_tactical_arm(
        pp, m, m['ripstop'], m['bronze'],
        shoulder_pt=(-0.30, -0.26, -0.47),
        elbow_pt=(-0.16, -0.12, -0.24),
        wrist_pt=(-0.062, -0.045, -0.088),
        palm_pt=(-0.018, 0.002, -0.034),
        is_left=True, with_watch=True, finger_pose="pistol_support"
    )
    merge_parts_into_node("FPS_Arms_Pistol", pp)


def _finalize_skill_gadget(root_name, child_base_name, tag, body_parts, anim_parts, anim_pivot_blender):
    """
    Creates top-level node <root_name> (the main arm+housing mesh at origin 0,0,0) with an animated
    child mesh node named '<child_base_name>__<tag>' (normalized to '<child_base_name>' in GLB JSON,
    matching models.js /holo|ring|radar|plunger|lever|cap|plate/i) pivoted at anim_pivot_blender!
    """
    root_obj = merge_parts_into_node(root_name, body_parts)
    if anim_parts:
        piv = Vector(anim_pivot_blender)
        for o in anim_parts:
            o.location = Vector(o.location) - piv
        bpy.context.view_layer.update()
        part_obj = merge_parts_into_node(f"{child_base_name}__{tag}", anim_parts)
        part_obj.parent = root_obj
        part_obj.matrix_parent_inverse = Matrix.Identity(4)
        part_obj.location = tuple(piv)
    return root_obj


def build_skill_gadgets(m):
    """
    Builds the 4 Operator Q Skill Gadgets in Blender coordinates matched to models.js / raid.js:
      Three (x_t, y_t, z_t) <-> Blender (x_b = x_t, y_b = -z_t, z_b = y_t)
    """
    # --- 1. Skill_0_Scanner (夜航: Recon Left Arm + Wrist Radar Computer + Spinning Holographic Radar 'Part') ---
    body, anim = [], []
    add_sculpted_tactical_arm(
        body, m, m['recon_sleeve'], m['glow_cyan'],
        shoulder_pt=(-0.44, -0.28, -0.48),
        elbow_pt=(-0.25, -0.13, -0.27),
        wrist_pt=(-0.10, -0.01, -0.08),
        palm_pt=(-0.05, 0.03, -0.04),
        is_left=True, with_watch=False, finger_pose="gadget"
    )
    # Ruggedized Wrist Radar Computer Terminal mounted on top of left forearm
    w_rot = (math.radians(-18), math.radians(-14), math.radians(16))
    add_box(body, m['gunmetal'], (0.135, 0.172, 0.042), (-0.038, 0.024, 0.028), rot=w_rot, bevel=0.004)
    add_box(body, m['titanium'], (0.118, 0.152, 0.014), (-0.036, 0.025, 0.048), rot=w_rot, bevel=0.0025)
    add_box(body, m['bore_black'], (0.098, 0.130, 0.006), (-0.035, 0.025, 0.054), rot=w_rot, bevel=0.001)
    for gi in range(-2, 3):
        add_box(
            body, m['glow_cyan'], (0.006, 0.096, 0.004),
            (-0.035 + gi * 0.016, 0.026, 0.058), rot=w_rot, bevel=0.0004
        )
    # Folding telemetry whip antenna + glowing cyan beacon tip
    add_cyl(body, m['steel'], 0.006, 0.004, 0.062, (-0.095, 0.082, 0.056), axis='Z', verts=12, bevel=0.0008)
    add_cyl(body, m['glow_cyan'], 0.0075, 0.0075, 0.014, (-0.095, 0.082, 0.090), axis='Z', verts=12, bevel=0.001)

    # Animated Holographic Radar Rotor ('Part' pivoted at (-0.032, 0.030, 0.096), spins around Three +Y = Blender +Z!)
    piv0 = (-0.032, 0.030, 0.096)
    add_torus_ring(anim, m['glow_cyan'], 0.068, 0.0048, piv0, axis='Z', maj_seg=32, min_seg=8)
    add_torus_ring(anim, m['glow_cyan'], 0.041, 0.0036, piv0, axis='Z', maj_seg=28, min_seg=8)
    for j in range(4):
        ang = j * math.pi * 0.5
        tx = piv0[0] + math.cos(ang) * 0.056
        ty = piv0[1] + math.sin(ang) * 0.056
        add_box(anim, m['glow_cyan'], (0.018, 0.005, 0.005), (tx, ty, piv0[2]), rot=(0, 0, ang), bevel=0.0005)
    add_cyl(anim, m['glow_cyan'], 0.012, 0.012, 0.016, piv0, axis='Z', verts=16, bevel=0.002)
    _finalize_skill_gadget("Skill_0_Scanner", "RadarHolo", "s0", body, anim, piv0)

    # --- 2. Skill_1_Injector (白汐: Medical Left Arm + Titanium/Emerald Glass Pneumatic Auto-Injector) ---
    body, anim = [], []
    add_sculpted_tactical_arm(
        body, m, m['med_sleeve'], m['glow_emerald'],
        shoulder_pt=(-0.42, -0.26, -0.46),
        elbow_pt=(-0.23, -0.13, -0.25),
        wrist_pt=(-0.09, -0.02, -0.07),
        palm_pt=(-0.03, 0.005, -0.015),
        is_left=True, with_watch=False, finger_pose="gadget"
    )
    # Pneumatic Medical Auto-Injector Chassis along Z_blender (centered at (-0.01, 0.01, 0.02))
    inj_c = (-0.01, 0.01, 0.02)
    add_cyl(body, m['titanium'], 0.031, 0.031, 0.036, (inj_c[0], inj_c[1], inj_c[2] + 0.092), axis='Z', verts=22, bevel=0.002)
    add_cyl(body, m['titanium'], 0.032, 0.032, 0.034, (inj_c[0], inj_c[1], inj_c[2] - 0.092), axis='Z', verts=22, bevel=0.002)
    # Two titanium protective side ribs + dosage graduation ticks
    for sx in (-1, 1):
        add_box(body, m['gunmetal'], (0.008, 0.016, 0.165), (inj_c[0] + sx * 0.027, inj_c[1], inj_c[2]), bevel=0.0015)
    # Glowing Internal Emerald Bio-Gel Core + Translucent Coated Emerald Glass Ampoule!
    add_cyl(body, m['glow_emerald'], 0.012, 0.012, 0.135, inj_c, axis='Z', verts=16, bevel=0.001)
    for hi in range(-2, 3):
        add_torus_ring(body, m['chrome'], 0.015, 0.0018, (inj_c[0], inj_c[1], inj_c[2] + hi * 0.024), axis='Z', maj_seg=18, min_seg=6)
    add_cyl(body, m['glass_emerald'], 0.024, 0.024, 0.148, inj_c, axis='Z', verts=24, bevel=0.0)
    # Bottom Shrouded Pneumatic Injector Nozzle & Glowing Sterile Seal Ring
    add_cyl(body, m['chrome'], 0.014, 0.011, 0.048, (inj_c[0], inj_c[1], inj_c[2] - 0.130), axis='Z', verts=18, bevel=0.0012)
    add_torus_ring(body, m['glow_emerald'], 0.016, 0.0025, (inj_c[0], inj_c[1], inj_c[2] - 0.152), axis='Z', maj_seg=20, min_seg=8)

    # Animated Top Pneumatic Thumb-Plunger ('Part' depresses along Three Y = Blender Z!)
    piv1 = (inj_c[0], inj_c[1], inj_c[2] + 0.135)
    add_cyl(anim, m['chrome'], 0.011, 0.011, 0.072, (piv1[0], piv1[1], piv1[2] + 0.010), axis='Z', verts=16, bevel=0.001)
    add_cyl(anim, m['gunmetal'], 0.027, 0.027, 0.018, (piv1[0], piv1[1], piv1[2] + 0.046), axis='Z', verts=22, bevel=0.002)
    add_cyl(anim, m['glow_emerald'], 0.020, 0.020, 0.006, (piv1[0], piv1[1], piv1[2] + 0.056), axis='Z', verts=20, bevel=0.001)
    _finalize_skill_gadget("Skill_1_Injector", "PlungerCap", "s1", body, anim, piv1)

    # --- 3. Skill_2_Throttle (掠风: Assault Left Arm + Orange Anodized Exo-Overdrive Throttle Unit) ---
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
    # Dual Left/Right Anodized Burnt-Orange High-Pressure Capacitors!
    for sx in (-1, 1):
        add_cyl(body, m['orange_anod'], 0.019, 0.019, 0.152, (pk[0] + sx * 0.054, pk[1] + 0.008, pk[2]), axis='Z', verts=20, bevel=0.002)
        for rz in (-0.05, 0.05):
            add_torus_ring(body, m['steel'], 0.0195, 0.0018, (pk[0] + sx * 0.054, pk[1] + 0.008, pk[2] + rz), axis='Z', maj_seg=20, min_seg=8)
    # Glowing Amber-Orange Plasma Overdrive Window + Warning Chevrons
    add_box(body, m['glow_orange'], (0.058, 0.012, 0.112), (pk[0], pk[1] + 0.046, pk[2] + 0.008), bevel=0.0015)
    for ci in (-1, 0, 1):
        add_box(
            body, m['orange_anod'], (0.064, 0.006, 0.010),
            (pk[0], pk[1] - 0.052, pk[2] - 0.036 + ci * 0.026), rot=(0, math.radians(16), 0), bevel=0.0008
        )

    # Animated Top Overdrive Slam-Switch Cap ('Part' at z_b = +0.116, matching raid.js part.position.y = .098 - slam*.034!)
    piv2 = (pk[0], pk[1], pk[2] + 0.098)
    add_box(anim, m['steel'], (0.084, 0.078, 0.032), (piv2[0], piv2[1], piv2[2] + 0.016), bevel=0.003)
    add_box(anim, m['glow_orange'], (0.058, 0.052, 0.014), (piv2[0], piv2[1], piv2[2] + 0.034), bevel=0.002)
    _finalize_skill_gadget("Skill_2_Throttle", "ThrottleCap", "s2", body, anim, piv2)

    # --- 4. Skill_3_Plate (铁锚: Engineer Left Arm + Curved Composite Shooter's-Cut SAPI Trauma Plate) ---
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
    # 3-Panel Thoracic-Curved Shooter's-Cut Composite SAPI Trauma Armor Plate (Carbon Weave + Gold Tactical Trim!)
    for side, ang_deg, x_off, y_off, pw in ((-1, 13, -0.076, -0.009, 0.095), (0, 0, 0.0, 0.0, 0.115), (1, -13, 0.076, -0.009, 0.095)):
        p_rot = (0, 0, math.radians(ang_deg))
        loc_p = (piv3[0] + x_off, piv3[1] + y_off, piv3[2])
        add_box(anim, m['carbon'], (pw, 0.032, 0.295), loc_p, rot=p_rot, bevel=0.005, taper_top_x=0.72 if side != 0 else 0.94)
        add_box(anim, m['gunmetal'], (pw * 0.86, 0.010, 0.255), (loc_p[0], loc_p[1] - 0.017, loc_p[2] + 0.006), rot=p_rot, bevel=0.002, taper_top_x=0.74 if side != 0 else 0.94)
        if side != 0:
            # Vertical Gold Tactical Armor Trim Bar + Shooter's-Cut Corner Bumper
            add_box(anim, m['gold_trim'], (0.015, 0.009, 0.205), (loc_p[0] + side * 0.012, loc_p[1] - 0.021, loc_p[2]), rot=p_rot, bevel=0.0015)
            add_box(anim, m['steel'], (0.044, 0.038, 0.056), (loc_p[0] + side * 0.028, loc_p[1], loc_p[2] + 0.115), rot=(0, math.radians(side * 34), math.radians(ang_deg)), bevel=0.0025)
    # Center Gold Ballistic Chevron Crest + Lower MOLLE trauma-pad retention clips
    add_box(anim, m['gold_trim'], (0.145, 0.009, 0.018), (piv3[0], piv3[1] - 0.022, piv3[2] + 0.104), bevel=0.0018)
    add_box(anim, m['gold_trim'], (0.115, 0.008, 0.010), (piv3[0], piv3[1] - 0.023, piv3[2] + 0.076), bevel=0.0012)
    add_box(anim, m['poly_black'], (0.135, 0.012, 0.082), (piv3[0], piv3[1] - 0.022, piv3[2] - 0.048), bevel=0.002)
    for mi in (-1, 0, 1):
        add_box(anim, m['titanium'], (0.022, 0.008, 0.056), (piv3[0] + mi * 0.040, piv3[1] - 0.028, piv3[2] - 0.048), bevel=0.0012)
    _finalize_skill_gadget("Skill_3_Plate", "ArmorPlate", "s3", body, anim, piv3)


# ==============================================================================
# 7. GLB EXPORT & EXACT SOCKET/CHILD NODE NAME NORMALIZATION
# ==============================================================================
def normalize_glb_child_socket_names(glb_path):
    """
    Rewrites temporary Blender-unique child names ('Socket_0__w0' -> 'Socket_0', 'Part__s0' -> 'Part')
    inside the binary glTF 2.0 JSON chunk so every Weapon_0..2 has exact 'Socket_0..4' & 'Socket_Flash'
    children and every Skill_0..3 has an exact 'Part' child!
    """
    with open(glb_path, "rb") as f:
        raw = f.read()

    magic, version, total_len = struct.unpack_from("<III", raw, 0)
    assert magic == 0x46546C67 and version == 2, "Invalid GLB header"
    json_len, json_type = struct.unpack_from("<II", raw, 12)
    assert json_type == 0x4E4F534A, "Missing JSON chunk"
    json_bytes = raw[20:20 + json_len]
    bin_rest = raw[20 + json_len:]

    gltf = json.loads(json_bytes.decode("utf-8"))
    renamed = 0
    for node in gltf.get("nodes", []):
        nm = node.get("name", "")
        if "__" in nm:
            clean = nm.split("__", 1)[0]
            node["name"] = clean
            renamed += 1

    new_json = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    pad = (4 - (len(new_json) % 4)) % 4
    if pad:
        new_json += b" " * pad

    new_total = 12 + 8 + len(new_json) + len(bin_rest)
    out = bytearray()
    out += struct.pack("<III", magic, version, new_total)
    out += struct.pack("<II", len(new_json), json_type)
    out += new_json
    out += bin_rest

    with open(glb_path, "wb") as f:
        f.write(out)
    return renamed, new_total


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    print("[riptide-weapons] Generating seamless procedural PBR PNG maps...")
    tex = generate_procedural_textures()
    mats = build_material_palette(tex)

    print("[riptide-weapons] Sculpting 6 base firearms (Weapon_0..5) + child sockets...")
    build_weapon_0_ar17(mats)
    build_weapon_1_vx9(mats)
    build_weapon_2_lr62(mats)
    build_weapon_3_p12(mats)
    build_weapon_4_sg12(mats)
    build_weapon_5_mg24(mats)

    print("[riptide-weapons] Sculpting 19 modular 5-slot attachments (Part_<slot>_<choice>)...")
    build_optics(mats)
    build_muzzles(mats)
    build_foregrips(mats)
    build_magazines(mats)
    build_stocks(mats)

    print("[riptide-weapons] Sculpting First-Person tactical arms & 4 Operator Q skill gadgets...")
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
    print(f"[riptide-weapons] SUCCESS in {dt:.2f}s! Normalized {renamed} socket/part child names. Size: {final_bytes / (1024 * 1024):.3f} MB ({final_bytes} bytes)")


if __name__ == "__main__":
    main()
