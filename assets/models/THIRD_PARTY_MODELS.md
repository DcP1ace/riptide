# Third-Party & Open-Source 3D Models (`riptide_weapons.glb`)

All external 3D geometry integrated into `assets/models/riptide_weapons.glb` (cached via `scripts/source_cc0_models.py` and processed/baked in Blender 5.3 via `scripts/build_weapons_glb.py`) is strictly licensed under **CC0 1.0 Universal (Public Domain Dedication)**.

## 1. Poly Haven CC0 3D Assets (`CC0 1.0 Universal`)
License URL: https://polyhaven.com/license (`CC0 1.0`)

| Asset ID | Original Author | Source URL | License | Integration in `riptide_weapons.glb` |
| --- | --- | --- | --- | --- |
| `service_pistol` | **Mateusz Sadek** | https://polyhaven.com/a/service_pistol | `CC0-1.0` | Integrated into **`Weapon_3` (`P-12` Custom Tactical Pistol)**: decimated lower frame, match barrel, trigger & hammer (`Weapon_3`), CNC-milled reciprocating upper slide core (`Anim_Bolt`), and detachable steel double-stack magazine + top 9mm cartridge (`Anim_Mag`), remapped to Riptide's `512×512` weathered COD PBR material suite. |
| `digital_wrist_watch` | **Adrian C** | https://polyhaven.com/a/digital_wrist_watch | `CC0-1.0` | Integrated into **`FPS_Arms_Rifle -> Arm_L`** and **`FPS_Arms_Pistol -> Arm_L`**: tactical field wrist-watch housing & bezel mounted on the left support wrist with an emissive cyan GPS telemetry display. |
| `ammo_box` | **DanKit** | https://polyhaven.com/a/ammo_box | `CC0-1.0` | Integrated into **`Weapon_5` (`MG-24` Belt-Fed LMG) -> `Anim_Mag`**: scaled/decimated detachable 100-round steel assault belt box, latch & D-rings feeding the sculpted 8-round linked brass M13 cartridge belt. |

## 2. `fc-weapons` CC0-1.0 Own-Work Attachment Sub-Meshes (`CC0 1.0 Universal` / `MIT`)
Repository: https://github.com/zees-games/fc-weapons (`LICENSE`: MIT; attachment geometry explicitly dedicated under **`CC0 1.0`** in `CREDITS.md` as repository own-work built in Blender).

| Asset File | Author | Source URL | License | Integration in `riptide_weapons.glb` |
| --- | --- | --- | --- | --- |
| `holo.glb` | **TMC / Christian Deacon** | https://github.com/zees-games/fc-weapons | `CC0-1.0` | Clamp cross-bolts & windage adjustment dial integrated into **`Part_0_1`** (1× EOTech EXPS3 Holographic Sight with open see-through window, `MAT_Optic_Glass`, and `Reticle_3D`). |
| `prism_3x.glb` | **TMC / Christian Deacon** | https://github.com/zees-games/fc-weapons | `CC0-1.0` | Prism housing seam rings & objective lip integrated into **`Part_0_2`** (2× Combat Prism Scope). |
| `compensator.glb` | **TMC / Christian Deacon** | https://github.com/zees-games/fc-weapons | `CC0-1.0` | Ported compensator expansion collar & top gas ports integrated into **`Part_1_2`** (Precision Muzzle Brake). |
| `angled_grip.glb` | **TMC / Christian Deacon** | https://github.com/zees-games/fc-weapons | `CC0-1.0` | Angled ergonomic rail clamp & grip ramp contour integrated into **`Part_2_1`** (AFG Angled Foregrip). |
| `stock_skeleton.glb` | **TMC / Christian Deacon** | https://github.com/zees-games/fc-weapons | `CC0-1.0` | Skeletonized billet upper strut, cheek sleeve & ribbed recoil buttpad integrated into **`Part_4_1`** (Minimalist Skeleton Stock). |
| `stock_precision.glb` | **TMC / Christian Deacon** | https://github.com/zees-games/fc-weapons | `CC0-1.0` | Precision thumbwheel dial & dual guide-post hardware integrated into **`Part_4_3`** (PRS Adjustable Marksman Stock). |

## 3. Procedural 512×512 Military Weathered PBR Textures & High-Detail CNC Meshes
All `512×512` weathered Type-III anodized gunmetal, parkerized ordnance steel, metallic edge-wear, cavity oil/carbon grime, laser-etched NATO rail/caliber markings, diamond-knurled stippled polymer, FDE Cerakote, Multicam/slate ripstop cloth stitching, goatskin tactical glove leather, and 2×2 twill carbon-fiber PBR maps (`baseColor`, `metallicRoughness`, `normal`), along with `Weapon_0..Weapon_5` CNC M-LOK/Picatinny assemblies and `Skill_0..Skill_3` operator gadgets, are generated deterministically by `scripts/build_weapons_glb.py`.
