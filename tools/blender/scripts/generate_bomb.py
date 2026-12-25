# pyright: reportMissingModuleSource=false
"""
Procedural Blender builder for the Kadi 3D Bomb Core prop.

Used by export_assets.py to assemble `apps/web/public/models/kadi_props.glb`
(and can also be executed standalone to preview `kadi_bomb.glb`).

Named objects (centered at origin (0, 0, 0), ~0.056m outer diameter):
  * BombCore     (faceted crimson/orange glowing energy icosphere)
  * BombCage     (dark obsidian-gunmetal containment bands + perimeter studs)
  * BombHaloRing (tilted brushed-brass orbital gyro ring)

Run standalone:
  blender --background --python tools/blender/scripts/generate_bomb.py
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
STANDALONE_GLB = REPO_ROOT / "apps" / "web" / "public" / "models" / "kadi_bomb.glb"


def srgb_to_linear(channel: float) -> float:
    if channel <= 0.04045:
        return channel / 12.92
    return ((channel + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(hex_color: str) -> tuple[float, float, float, float]:
    clean = hex_color.lstrip("#")
    r = srgb_to_linear(int(clean[0:2], 16) / 255.0)
    g = srgb_to_linear(int(clean[2:4], 16) / 255.0)
    b = srgb_to_linear(int(clean[4:6], 16) / 255.0)
    return (r, g, b, 1.0)


def set_bsdf_input(bsdf: bpy.types.Node, names: tuple[str, ...], value: object) -> None:
    for name in names:
        if name in bsdf.inputs:
            bsdf.inputs[name].default_value = value
            return


def make_material(
    name: str,
    hex_color: str,
    roughness: float,
    metallic: float,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None:
        mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new(type="ShaderNodeOutputMaterial")
    out.location = (280, 0)

    bsdf = nodes.new(type="ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)
    set_bsdf_input(bsdf, ("Base Color",), hex_to_linear_rgba(hex_color))
    set_bsdf_input(bsdf, ("Roughness",), roughness)
    set_bsdf_input(bsdf, ("Metallic",), metallic)
    if emission_hex is not None and emission_strength > 0.0:
        set_bsdf_input(bsdf, ("Emission Color", "Emission"), hex_to_linear_rgba(emission_hex))
        set_bsdf_input(bsdf, ("Emission Strength",), emission_strength)

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def link_object(
    name: str,
    bm: bmesh.types.BMesh,
    material: bpy.types.Material,
    smooth: bool = True,
) -> bpy.types.Object:
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for face in bm.faces:
        face.smooth = smooth

    mesh = bpy.data.meshes.new(f"{name}Mesh")
    bm.to_mesh(mesh)
    bm.free()

    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_torus_to_bmesh(
    bm: bmesh.types.BMesh,
    major_radius: float,
    minor_radius: float,
    major_segments: int = 44,
    minor_segments: int = 14,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    rot_mat = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    rings: list[list[bmesh.types.BMVert]] = []

    for i in range(major_segments):
        u = 2.0 * math.pi * i / float(major_segments)
        cu, su = math.cos(u), math.sin(u)
        ring: list[bmesh.types.BMVert] = []
        for j in range(minor_segments):
            v = 2.0 * math.pi * j / float(minor_segments)
            cv, sv = math.cos(v), math.sin(v)
            r = major_radius + minor_radius * cv
            pt = Vector((r * cu, r * su, minor_radius * sv))
            ring.append(bm.verts.new(rot_mat @ pt))
        rings.append(ring)

    for i in range(major_segments):
        ni = (i + 1) % major_segments
        for j in range(minor_segments):
            nj = (j + 1) % minor_segments
            bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))


def build_bomb_props() -> list[bpy.types.Object]:
    # 1. Faceted glowing crimson-orange energy core
    bm_core = bmesh.new()
    bmesh.ops.create_icosphere(bm_core, subdivisions=2, radius=0.0175)
    mat_core = make_material(
        "BombCoreMat",
        hex_color="#FF3B6B",
        roughness=0.18,
        metallic=0.25,
        emission_hex="#FF4824",
        emission_strength=2.2,
    )
    obj_core = link_object("BombCore", bm_core, mat_core, smooth=False)

    # 2. Dark obsidian-gunmetal containment cage (equator + twin meridians + 6 charge nodes)
    bm_cage = bmesh.new()
    add_torus_to_bmesh(bm_cage, major_radius=0.0195, minor_radius=0.0024, major_segments=36, minor_segments=10)
    add_torus_to_bmesh(
        bm_cage,
        major_radius=0.0195,
        minor_radius=0.0020,
        major_segments=36,
        minor_segments=10,
        rot_euler=(math.pi * 0.5, 0.0, 0.0),
    )
    add_torus_to_bmesh(
        bm_cage,
        major_radius=0.0195,
        minor_radius=0.0020,
        major_segments=36,
        minor_segments=10,
        rot_euler=(math.pi * 0.5, 0.0, math.pi * 0.5),
    )

    # 6 metallic containment studs at cardinal poles
    stud_dirs = [
        (1, 0, 0), (-1, 0, 0),
        (0, 1, 0), (0, -1, 0),
        (0, 0, 1), (0, 0, -1),
    ]
    for dx, dy, dz in stud_dirs:
        stud = bmesh.ops.create_icosphere(bm_cage, subdivisions=1, radius=0.0038)
        bmesh.ops.translate(
            bm_cage,
            vec=Vector((dx * 0.0205, dy * 0.0205, dz * 0.0205)),
            verts=stud["verts"],
        )

    mat_cage = make_material(
        "BombCageMat",
        hex_color="#181C23",
        roughness=0.30,
        metallic=0.86,
    )
    obj_cage = link_object("BombCage", bm_cage, mat_cage, smooth=True)

    # 3. Outer brushed-brass gyroscopic halo ring with 4 diamond nodes
    bm_halo = bmesh.new()
    add_torus_to_bmesh(
        bm_halo,
        major_radius=0.0275,
        minor_radius=0.0017,
        major_segments=48,
        minor_segments=12,
        rot_euler=(0.38, -0.22, 0.0),
    )
    halo_rot = Euler((0.38, -0.22, 0.0), "XYZ").to_matrix().to_4x4()
    for idx in range(4):
        ang = idx * math.pi * 0.5
        node_pos = halo_rot @ Vector((math.cos(ang) * 0.0275, math.sin(ang) * 0.0275, 0.0))
        gem = bmesh.ops.create_icosphere(bm_halo, subdivisions=1, radius=0.0030)
        bmesh.ops.translate(bm_halo, vec=node_pos, verts=gem["verts"])

    mat_halo = make_material(
        "BombHaloBrassMat",
        hex_color="#C49A52",
        roughness=0.24,
        metallic=0.92,
        emission_hex="#E6C987",
        emission_strength=0.35,
    )
    obj_halo = link_object("BombHaloRing", bm_halo, mat_halo, smooth=True)

    return [obj_core, obj_cage, obj_halo]


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = build_bomb_props()
    STANDALONE_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(STANDALONE_GLB),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )
    print(f"Exported standalone bomb prop to {STANDALONE_GLB} ({len(objs)} meshes)")


if __name__ == "__main__":
    main()