#!/usr/bin/env python3
r"""
Downloads and caches strictly verified CC0-1.0 Public Domain 3D weapon, optic,
watch, and ammo-box meshes into scripts/_cc0_cache/ for Riptide v3.0.

Every asset downloaded here is 100% CC0 1.0 Universal (Public Domain):
  1. Poly Haven (https://polyhaven.com/license - CC0 1.0):
     - service_pistol (Mateusz Sadek)
     - digital_wrist_watch (Adrian C)
     - ammo_box (DanKit)
  2. zees-games/fc-weapons CC0-1.0 Own-Work Attachments (MIT repo + explicit CC0 1.0 in CREDITS.md):
     - holo.glb, prism_3x.glb, scope_6x.glb, suppressor.glb, compensator.glb,
       angled_grip.glb, vertical_grip.glb, stock_skeleton.glb, stock_precision.glb
"""

import os
import sys
import json
import urllib.request

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
CACHE_DIR = os.path.join(SCRIPT_DIR, "_cc0_cache")
os.makedirs(CACHE_DIR, exist_ok=True)

POLYHAVEN_ASSETS = [
    ("service_pistol", "Mateusz Sadek", "https://polyhaven.com/a/service_pistol"),
    ("digital_wrist_watch", "Adrian C", "https://polyhaven.com/a/digital_wrist_watch"),
    ("ammo_box", "DanKit", "https://polyhaven.com/a/ammo_box"),
]

FC_CC0_ATTACHMENTS = [
    "holo.glb",
    "prism_3x.glb",
    "scope_6x.glb",
    "suppressor.glb",
    "compensator.glb",
    "angled_grip.glb",
    "vertical_grip.glb",
    "stock_skeleton.glb",
    "stock_precision.glb",
]


def fetch_bytes(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": "Riptide-CC0-Builder/3.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def download_file(url, dest_path, timeout=20):
    if os.path.exists(dest_path) and os.path.getsize(dest_path) > 64:
        return True
    os.makedirs(os.path.dirname(dest_path), exist_ok=True)
    data = fetch_bytes(url, timeout=timeout)
    tmp = dest_path + ".tmp"
    with open(tmp, "wb") as f:
        f.write(data)
    os.replace(tmp, dest_path)
    return True


def sync_polyhaven_geometry(asset_id):
    """Downloads the CC0 .gltf + .bin geometry from Poly Haven API (we apply our baked 512px COD PBR atlas in Blender)."""
    out_dir = os.path.join(CACHE_DIR, "polyhaven", asset_id)
    gltf_dest = os.path.join(out_dir, f"{asset_id}_1k.gltf")
    if os.path.exists(gltf_dest) and os.path.getsize(gltf_dest) > 128:
        return gltf_dest

    api_url = f"https://api.polyhaven.com/files/{asset_id}"
    meta = json.loads(fetch_bytes(api_url, timeout=12).decode("utf-8"))
    g_entry = meta["gltf"]["1k"]["gltf"]
    os.makedirs(out_dir, exist_ok=True)

    # Download .bin buffer(s) first; strip texture references or download small placeholders only if needed by glTF importer
    inc = g_entry.get("include", {})
    for rel_path, info in inc.items():
        if rel_path.endswith(".bin"):
            download_file(info["url"], os.path.join(out_dir, rel_path), timeout=25)

    # Download .gltf JSON and sanitize external 1k jpg texture URIs if not downloaded so Blender imports clean geometry+UVs instantaneously
    raw_gltf = json.loads(fetch_bytes(g_entry["url"], timeout=15).decode("utf-8"))
    raw_gltf.pop("textures", None)
    raw_gltf.pop("images", None)
    raw_gltf.pop("samplers", None)
    for mat in raw_gltf.get("materials", []):
        pbr = mat.get("pbrMetallicRoughness", {})
        pbr.pop("baseColorTexture", None)
        pbr.pop("metallicRoughnessTexture", None)
        mat.pop("normalTexture", None)
        mat.pop("occlusionTexture", None)
        mat.pop("emissiveTexture", None)

    with open(gltf_dest, "w", encoding="utf-8") as f:
        json.dump(raw_gltf, f)
    return gltf_dest


def sync_fc_cc0_attachments():
    base = "https://raw.githubusercontent.com/zees-games/fc-weapons/HEAD/addons/fc_weapons/assets/attachments"
    out_dir = os.path.join(CACHE_DIR, "fc_cc0")
    os.makedirs(out_dir, exist_ok=True)
    fetched = []
    for fname in FC_CC0_ATTACHMENTS:
        dest = os.path.join(out_dir, fname)
        try:
            download_file(f"{base}/{fname}", dest, timeout=20)
            fetched.append(dest)
        except Exception as exc:
            print(f"[cc0-source] warning skipping {fname}: {exc}")
    return fetched


def ensure_cc0_cache():
    manifest = {"polyhaven": {}, "fc_cc0": {}}
    for aid, author, page in POLYHAVEN_ASSETS:
        try:
            path = sync_polyhaven_geometry(aid)
            manifest["polyhaven"][aid] = {"path": path, "author": author, "url": page, "license": "CC0-1.0"}
            print(f"[cc0-source] Ready PolyHaven CC0: {aid} -> {path}")
        except Exception as exc:
            print(f"[cc0-source] Warning PolyHaven {aid} unavailable: {exc}")

    for path in sync_fc_cc0_attachments():
        nm = os.path.basename(path)
        manifest["fc_cc0"][nm] = {
            "path": path,
            "author": "TMC / Christian Deacon (fc-weapons own work)",
            "url": "https://github.com/zees-games/fc-weapons",
            "license": "CC0-1.0",
        }
        print(f"[cc0-source] Ready fc-weapons CC0: {nm} ({os.path.getsize(path)} bytes)")

    manifest_path = os.path.join(CACHE_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    return manifest


if __name__ == "__main__":
    ensure_cc0_cache()
