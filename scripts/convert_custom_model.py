"""
convert_custom_model.py
=======================
Standalone headless Blender 5.3 CLI converter for 《断潮行动 · RIPTIDE》 v3.0.
Converts arbitrary external Sketchfab / Mixamo / CC0 `.glb`, `.gltf`, `.fbx`, `.obj`
weapon or character models into Riptide-ready PBR `.glb` assets in a single command:
  - Decimates high-poly meshes while preserving UVs and skinning weights
  - Downscales & packs 512px / 1024px embedded PNG PBR textures
  - Normalizes real-world metric scale (1.82m characters w/ boots at y=0, ~0.72m weapons)
  - Aligns forward orientation to Three.js `-Z` (Blender `+Y` with glTF +Y-up export)
  - Injects `Socket_0..4` & `Socket_Flash` attachment nodes automatically

Usage:
  E:\\ai\\blender.exe --background --python scripts/convert_custom_model.py -- ^
      --input <file.fbx|glb|gltf|obj> --kind weapon|character --out <out.glb> ^
      [--tex-size 512|1024] [--max-tris 16000] [--target-size 1.82] [--yaw 0]
"""

import os
import sys
import math
import argparse
import bpy
from mathutils import Vector, Matrix, Euler


def parse_cli_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Convert external 3D model to Riptide PBR .glb")
    parser.add_argument("--input", "-i", required=True, help="Input .glb/.gltf/.fbx/.obj/.dae/.stl/.ply file")
    parser.add_argument("--kind", "-k", default="auto", choices=["weapon", "character", "auto"], help="Target asset kind")
    parser.add_argument("--out", "-o", required=True, help="Output .glb path")
    parser.add_argument("--tex-size", type=int, default=0, help="Max packed texture resolution (default: 512 character, 1024 weapon)")
    parser.add_argument("--max-tris", type=int, default=0, help="Triangle budget for high-poly decimation")
    parser.add_argument("--target-size", type=float, default=0.0, help="Target height (character, default 1.82m) or length (weapon, default 0.72m)")
    parser.add_argument("--yaw", type=float, default=0.0, help="Extra yaw rotation in degrees around vertical axis")
    return parser.parse_args(argv)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_any_model(filepath):
    ext = os.path.splitext(filepath)[1].lower()
    if not os.path.isfile(filepath):
        raise FileNotFoundError(f"Input model not found: {filepath}")
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=filepath)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=filepath, automatic_bone_orientation=True)
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=filepath)
    elif ext == ".dae":
        bpy.ops.wm.collada_import(filepath=filepath)
    elif ext == ".stl":
        bpy.ops.wm.stl_import(filepath=filepath)
    elif ext == ".ply":
        bpy.ops.wm.ply_import(filepath=filepath)
    elif ext == ".blend":
        bpy.ops.wm.open_mainfile(filepath=filepath)
    else:
        raise ValueError(f"Unsupported input 3D format '{ext}' (use .glb, .gltf, .fbx, .obj, .dae, .stl, .ply)")


def strip_non_subject_objects():
    # Remove cameras and lights
    for obj in list(bpy.data.objects):
        if obj.type in {'CAMERA', 'LIGHT', 'LIGHT_PROBE', 'SPEAKER'}:
            bpy.data.objects.remove(obj, do_unlink=True)

    bpy.context.view_layer.update()
    meshes = [o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.vertices) > 0]
    if len(meshes) <= 1:
        return

    spans = []
    for o in meshes:
        pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
        sx = max(p.x for p in pts) - min(p.x for p in pts)
        sy = max(p.y for p in pts) - min(p.y for p in pts)
        sz = max(p.z for p in pts) - min(p.z for p in pts)
        spans.append((o, sx, sy, sz, max(sx, sy, sz)))

    spans.sort(key=lambda item: item[4])
    median_span = spans[len(spans) // 2][4]
    if median_span <= 1e-5:
        return
    # Strip gigantic flat studio floor planes often bundled in Sketchfab exports
    for (o, sx, sy, sz, mspan) in spans:
        horiz = max(sx, sy)
        if horiz > median_span * 8.0 and sz < horiz * 0.04 and len(meshes) > 1:
            print(f"[clean] Stripping studio backdrop plane '{o.name}' ({sx:.2f}x{sy:.2f}x{sz:.2f})")
            bpy.data.objects.remove(o, do_unlink=True)
            meshes.remove(o)


def compute_world_bounds(mesh_objs):
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    min_v = Vector((1e18, 1e18, 1e18))
    max_v = Vector((-1e18, -1e18, -1e18))
    found = False
    for obj in mesh_objs:
        ev = obj.evaluated_get(deps)
        tm = bpy.data.meshes.new_from_object(ev)
        mw = obj.matrix_world
        for v in tm.vertices:
            p = mw @ v.co
            if p.x < min_v.x: min_v.x = p.x
            if p.y < min_v.y: min_v.y = p.y
            if p.z < min_v.z: min_v.z = p.z
            if p.x > max_v.x: max_v.x = p.x
            if p.y > max_v.y: max_v.y = p.y
            if p.z > max_v.z: max_v.z = p.z
            found = True
        bpy.data.meshes.remove(tm)
    if not found:
        return Vector((-0.2, -0.2, 0.0)), Vector((0.2, 0.2, 1.0))
    return min_v, max_v


def detect_asset_kind(mesh_objs):
    for o in bpy.data.objects:
        if o.type == 'ARMATURE':
            bnames = " ".join(b.name.lower() for b in o.data.bones)
            if any(k in bnames for k in ("hips", "pelvis", "spine", "head", "thigh", "upperleg", "mixamorig")):
                return "character"
    min_v, max_v = compute_world_bounds(mesh_objs)
    sz = max_v - min_v
    horiz = max(sz.x, sz.y, 1e-4)
    if sz.z > horiz * 1.35:
        return "character"
    return "weapon"


def decimate_if_needed(mesh_objs, max_tris):
    def count_tris(objs):
        total = 0
        for o in objs:
            o.data.calc_loop_triangles()
            total += len(o.data.loop_triangles)
        return total

    before = count_tris(mesh_objs)
    if before <= max_tris:
        print(f"[mesh] Triangle count {before:,} <= budget {max_tris:,} (no decimation needed)")
        return before, before

    ratio = max(0.06, min(0.95, max_tris / float(before)))
    print(f"[mesh] Decimating {before:,} tris -> target {max_tris:,} (ratio={ratio:.3f})...")
    for obj in mesh_objs:
        obj.data.calc_loop_triangles()
        n_tri = len(obj.data.loop_triangles)
        if n_tri < 350:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        mod = obj.modifiers.new(name="RiptideDecimate", type='DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        # Move above Armature modifier if present so weights & UVs remain bound
        while obj.modifiers.find(mod.name) > 0:
            bpy.ops.object.modifier_move_up(modifier=mod.name)
        try:
            bpy.ops.object.modifier_apply(modifier=mod.name)
        except RuntimeError as exc:
            print(f"[mesh] Kept live decimate modifier on '{obj.name}': {exc}")

    after = count_tris(mesh_objs)
    print(f"[mesh] Decimation complete: {before:,} -> {after:,} tris")
    return before, after


def ensure_mesh_uvs():
    for obj in bpy.data.objects:
        if obj.type != 'MESH' or not obj.data.polygons:
            continue
        mesh = obj.data
        if mesh.uv_layers:
            continue
        mesh.uv_layers.new(name="UVMap")
        uv_layer = mesh.uv_layers.active.data
        for poly in mesh.polygons:
            n = poly.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for li in poly.loop_indices:
                v = mesh.vertices[mesh.loops[li].vertex_index].co
                if ax >= ay and ax >= az:
                    u, w = v.y * 2.4, v.z * 2.4
                elif ay >= ax and ay >= az:
                    u, w = v.x * 2.4, v.z * 2.4
                else:
                    u, w = v.x * 2.4, v.y * 2.4
                uv_layer[li].uv = (u, w)


def build_fallback_512_pbr_maps():
    import numpy as np
    W = 512
    ys, xs = np.mgrid[0:W, 0:W].astype(np.float32)
    u, v = xs / W, ys / W
    grain = 0.5 + 0.3 * np.sin(u * math.pi * 24.0) * np.cos(v * math.pi * 24.0) + 0.2 * (((xs.astype(np.int32) ^ ys.astype(np.int32)) & 3) / 3.0)
    dx = (np.roll(grain, -1, axis=1) - np.roll(grain, 1, axis=1)) * 1.4
    dy = (np.roll(grain, -1, axis=0) - np.roll(grain, 1, axis=0)) * 1.4
    inv = 1.0 / np.sqrt(dx * dx + dy * dy + 1.0)
    nm = np.ones((W, W, 4), dtype=np.float32)
    nm[:, :, 0] = -dx * inv * 0.5 + 0.5
    nm[:, :, 1] = -dy * inv * 0.5 + 0.5
    nm[:, :, 2] = inv * 0.5 + 0.5
    nm_img = bpy.data.images.new("tex_custom_pbr_nm_512", width=W, height=W, alpha=False)
    nm_img.pixels.foreach_set(nm.ravel())
    nm_img.file_format = 'PNG'
    nm_img.colorspace_settings.name = 'Non-Color'
    nm_img.pack()

    orm = np.ones((W, W, 4), dtype=np.float32)
    orm[:, :, 0] = np.clip(0.86 + 0.14 * grain, 0.72, 1.0)
    orm[:, :, 1] = np.clip(0.56 - 0.14 * grain, 0.32, 0.70)
    orm[:, :, 2] = 0.35
    orm_img = bpy.data.images.new("tex_custom_pbr_orm_512", width=W, height=W, alpha=False)
    orm_img.pixels.foreach_set(orm.ravel())
    orm_img.file_format = 'PNG'
    orm_img.colorspace_settings.name = 'Non-Color'
    orm_img.pack()
    return nm_img, orm_img


def pack_and_clamp_pbr_textures(max_res):
    ensure_mesh_uvs()
    fallback_mat = None
    for obj in bpy.data.objects:
        if obj.type != 'MESH':
            continue
        if len(obj.data.materials) == 0:
            if fallback_mat is None:
                fallback_mat = bpy.data.materials.new(name="MAT_CUSTOM_GUNMETAL")
                nt = fallback_mat.node_tree
                bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
                if bsdf:
                    bsdf.inputs['Base Color'].default_value = (0.34, 0.37, 0.40, 1.0)
                    bsdf.inputs['Metallic'].default_value = 0.72
                    bsdf.inputs['Roughness'].default_value = 0.38
            obj.data.materials.append(fallback_mat)

    packed_count = 0
    for img in list(bpy.data.images):
        if img.name in ("Render Result", "Viewer Node"):
            continue
        w, h = img.size[0], img.size[1]
        if w <= 0 or h <= 0:
            continue
        if w > max_res or h > max_res:
            scale = max_res / float(max(w, h))
            nw = max(4, int(round(w * scale)))
            nh = max(4, int(round(h * scale)))
            img.scale(nw, nh)
            print(f"[tex] Downscaled '{img.name}': {w}x{h} -> {nw}x{nh}")
        img.file_format = 'PNG'
        if not img.packed_file:
            try:
                img.pack()
            except RuntimeError:
                pass
        packed_count += 1

    if packed_count == 0:
        nm_img, orm_img = build_fallback_512_pbr_maps()
        occ_grp = bpy.data.node_groups.get("glTF Material Output")
        if occ_grp is None:
            occ_grp = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
            occ_grp.interface.new_socket("Occlusion", in_out='INPUT', socket_type='NodeSocketFloat')
        for mat in bpy.data.materials:
            if not mat.node_tree:
                continue
            nt = mat.node_tree
            bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not bsdf:
                continue
            if not bsdf.inputs['Normal'].is_linked:
                tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nm_img
                nm_node = nt.nodes.new('ShaderNodeNormalMap'); nm_node.inputs['Strength'].default_value = 0.45
                nt.links.new(tn.outputs['Color'], nm_node.inputs['Color'])
                nt.links.new(nm_node.outputs['Normal'], bsdf.inputs['Normal'])
            if not bsdf.inputs['Roughness'].is_linked:
                to = nt.nodes.new('ShaderNodeTexImage'); to.image = orm_img
                sep = nt.nodes.new('ShaderNodeSeparateColor')
                nt.links.new(to.outputs['Color'], sep.inputs['Color'])
                nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
                gn = nt.nodes.new('ShaderNodeGroup'); gn.node_tree = occ_grp
                nt.links.new(sep.outputs['Red'], gn.inputs['Occlusion'])
        packed_count = 2
        print("[tex] Synthesized & packed fallback 512x512 PBR Normal + ORM maps for untextured model")
    print(f"[tex] Verified & packed {packed_count} PBR textures (cap={max_res}px)")


def detect_character_yaw_fix():
    """Ensures humanoid toes/face point toward Blender +Y (which glTF +Y-up exports as Three.js -Z)."""
    toe_y = []
    ankle_y = []
    for arm in [o for o in bpy.data.objects if o.type == 'ARMATURE']:
        mw = arm.matrix_world
        for b in arm.data.bones:
            nm = b.name.lower()
            p = mw @ b.head_local
            if ("toe" in nm or "foot" in nm) and not any(k in nm for k in ("leg", "calf", "shin")):
                toe_y.append((mw @ b.tail_local).y)
            if any(k in nm for k in ("lowerleg", "calf", "shin", "ankle")):
                ankle_y.append(p.y)
    if toe_y and ankle_y:
        avg_toe = sum(toe_y) / len(toe_y)
        avg_ank = sum(ankle_y) / len(ankle_y)
        if avg_toe < avg_ank - 0.015:
            return math.pi  # Facing -Y in Blender (+Z in Three.js) -> flip 180 deg to +Y (-Z in Three.js)
    return 0.0


def normalize_and_inject_sockets(kind, target_size, extra_yaw_deg):
    roots = [o for o in bpy.context.scene.objects if o.parent is None]
    norm_root = bpy.data.objects.new(
        "Char_Custom_Root" if kind == "character" else "Weapon_0",
        None
    )
    bpy.context.collection.objects.link(norm_root)
    for r in roots:
        if r == norm_root:
            continue
        mw = r.matrix_world.copy()
        r.parent = norm_root
        r.matrix_parent_inverse = Matrix.Identity(4)
        r.matrix_basis = mw

    mesh_objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    min_v, max_v = compute_world_bounds(mesh_objs)
    span = max_v - min_v

    yaw_rad = math.radians(extra_yaw_deg)
    if kind == "character":
        yaw_rad += detect_character_yaw_fix()
    else:
        # Align weapon's longest horizontal axis along Blender +Y (Three.js -Z forward)
        if span.x > span.y * 1.15:
            yaw_rad -= math.pi * 0.5

    norm_root.rotation_euler = Euler((0.0, 0.0, yaw_rad), 'XYZ')
    bpy.context.view_layer.update()

    min_v, max_v = compute_world_bounds(mesh_objs)
    span = max_v - min_v
    center = (min_v + max_v) * 0.5

    if kind == "character":
        goal_h = target_size if target_size > 0 else 1.82
        raw_h = span.z if span.z > 1e-4 else max(span.x, span.y, 1.0)
        s = goal_h / raw_h
        norm_root.scale = (s, s, s)
        bpy.context.view_layer.update()
        min_v, max_v = compute_world_bounds(mesh_objs)
        center = (min_v + max_v) * 0.5
        # Boots flush at z = 0.000m (Three.js y = 0), centered X/Y
        norm_root.location += Vector((-center.x, -center.y, -min_v.z))
    else:
        goal_l = target_size if target_size > 0 else 0.72
        raw_l = span.y if span.y > 1e-4 else max(span.x, span.z, 1.0)
        s = goal_l / raw_l
        norm_root.scale = (s, s, s)
        bpy.context.view_layer.update()
        min_v, max_v = compute_world_bounds(mesh_objs)
        center = (min_v + max_v) * 0.5
        norm_root.location += Vector((-center.x, -center.y, -center.z))

    bpy.context.view_layer.update()
    min_v, max_v = compute_world_bounds(mesh_objs)
    span = max_v - min_v

    norm_root["riptideKind"] = kind
    norm_root["riptideForward"] = "-Z"

    # Inject Socket_0..4 & Socket_Flash if missing so converted models support full Riptide attachments & VFX
    existing_names = {o.name for o in bpy.data.objects}
    inv_root = norm_root.matrix_world.inverted()

    if kind == "weapon":
        barrel_z = min_v.z + span.z * 0.68
        top_z = max_v.z - span.z * 0.03
        mid_y = (min_v.y + max_v.y) * 0.5
        socket_world = {
            "Socket_0": Vector((0.0, mid_y - span.y * 0.06, top_z)),              # Optic rail
            "Socket_1": Vector((0.0, max_v.y - span.y * 0.01, barrel_z)),         # Muzzle attachment
            "Socket_2": Vector((0.0, mid_y + span.y * 0.20, barrel_z - span.z * 0.16)),  # Foregrip
            "Socket_3": Vector((0.0, mid_y + span.y * 0.03, min_v.z + span.z * 0.28)),   # Magazine
            "Socket_4": Vector((0.0, min_v.y + span.y * 0.06, barrel_z - span.z * 0.06)),# Buttstock
            "Socket_Flash": Vector((0.0, max_v.y + 0.025, barrel_z)),             # Muzzle flash tip
        }
    else:
        # Character tactical sockets (chest, head/optic, waist, right hand muzzle reference)
        socket_world = {
            "Socket_0": Vector((0.0, max_v.y * 0.6, min_v.z + span.z * 0.92)),
            "Socket_1": Vector((0.10, max_v.y + 0.25, min_v.z + span.z * 0.66)),
            "Socket_2": Vector((0.06, max_v.y + 0.08, min_v.z + span.z * 0.65)),
            "Socket_3": Vector((0.0, max_v.y * 0.7, min_v.z + span.z * 0.62)),
            "Socket_4": Vector((0.0, min_v.y * 0.8, min_v.z + span.z * 0.68)),
            "Socket_Flash": Vector((0.10, max_v.y + 0.35, min_v.z + span.z * 0.66)),
        }

    injected = []
    for sname, wpos in socket_world.items():
        if sname in existing_names:
            continue
        emp = bpy.data.objects.new(sname, None)
        emp.empty_display_size = 0.04
        bpy.context.collection.objects.link(emp)
        emp.parent = norm_root
        emp.location = inv_root @ wpos
        injected.append(sname)

    print(
        f"[norm] Kind={kind} | Final bounds X=[{min_v.x:.3f},{max_v.x:.3f}] "
        f"Y=[{min_v.y:.3f},{max_v.y:.3f}] Z=[{min_v.z:.3f},{max_v.z:.3f}] | "
        f"Injected sockets: {', '.join(injected) if injected else 'already present'}"
    )


def main():
    args = parse_cli_args()
    in_path = os.path.abspath(args.input)
    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)

    print(f"[1/5] Importing '{in_path}'...")
    reset_scene()
    import_any_model(in_path)
    strip_non_subject_objects()

    mesh_objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not mesh_objs:
        raise RuntimeError("No valid polygon meshes found in input model.")

    kind = args.kind if args.kind != "auto" else detect_asset_kind(mesh_objs)
    tex_cap = args.tex_size if args.tex_size > 0 else (512 if kind == "character" else 1024)
    tri_cap = args.max_tris if args.max_tris > 0 else (16000 if kind == "character" else 12000)

    print(f"[2/5] Optimizing polygon budget for kind='{kind}' (max_tris={tri_cap})...")
    decimate_if_needed(mesh_objs, tri_cap)

    print(f"[3/5] Packing & clamping PBR textures (max_res={tex_cap}px)...")
    pack_and_clamp_pbr_textures(tex_cap)

    print("[4/5] Normalizing metric scale, -Z forward orientation & injecting Socket_0..4 / Socket_Flash...")
    normalize_and_inject_sockets(kind, args.target_size, args.yaw)

    print(f"[5/5] Exporting glTF 2.0 binary -> '{out_path}'...")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
        export_extras=True,
        export_skins=True,
        export_animations=True,
        export_draco_mesh_compression_enable=False,
    )
    sz = os.path.getsize(out_path)
    print(f"SUCCESS: Converted '{os.path.basename(in_path)}' -> '{out_path}' ({sz:,} bytes / {sz / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
