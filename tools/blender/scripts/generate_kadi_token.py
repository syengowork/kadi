# pyright: reportMissingModuleSource=false
"""
Procedural Blender builder for the Kadi 3D "Niko Kadi!" Declaration Token.

Used by export_assets.py to assemble `apps/web/public/models/kadi_props.glb`
(and can also run standalone to preview `kadi_token.glb`).

Conventions (after glTF Y-up export):
  - Bottom face rests flush at Y = 0.0, top crest faces +Y
  - Outer diameter: ~0.064m, height: ~0.011m
  - Named objects:
      * KadiTokenBody  (deep emerald-obsidian beveled octagonal medallion core)
      * KadiTokenRim   (heavy brushed-brass octagonal collar)
      * KadiTokenCrest (raised golden Kenyan geometric star & radiant ring)

Run standalone:
  blender --background --python tools/blender/scripts/generate_kadi_token.py
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
STANDALONE_GLB = REPO_ROOT / "apps" / "web" / "public" / "models" / "kadi_token.glb"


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


def regular_polygon_pts(sides: int, radius: float, phase: float = 0.0) -> list[tuple[float, float]]:
    return [
        (
            radius * math.cos(phase + 2.0 * math.pi * i / float(sides)),
            radius * math.sin(phase + 2.0 * math.pi * i / float(sides)),
        )
        for i in range(sides)
    ]


def build_extruded_ring(
    outer_pts: list[tuple[float, float]],
    inner_pts: list[tuple[float, float]],
    z0: float,
    z1: float,
    bevel: float = 0.0,
) -> bmesh.types.BMesh:
    n = len(outer_pts)
    bm = bmesh.new()
    o_top = [bm.verts.new(Vector((x, y, z1))) for x, y in outer_pts]
    i_top = [bm.verts.new(Vector((x, y, z1))) for x, y in inner_pts]
    i_bot = [bm.verts.new(Vector((x, y, z0))) for x, y in inner_pts]
    o_bot = [bm.verts.new(Vector((x, y, z0))) for x, y in outer_pts]

    for i in range(n):
        nxt = (i + 1) % n
        bm.faces.new((o_top[i], o_top[nxt], i_top[nxt], i_top[i]))
        bm.faces.new((o_bot[i], o_bot[nxt], o_top[nxt], o_top[i]))
        bm.faces.new((i_top[i], i_top[nxt], i_bot[nxt], i_bot[i]))
        bm.faces.new((i_bot[i], i_bot[nxt], o_bot[nxt], o_bot[i]))

    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    if bevel > 0.0:
        top_edges = [
            e for e in bm.edges if abs(e.verts[0].co.z - z1) < 1e-5 and abs(e.verts[1].co.z - z1) < 1e-5
        ]
        bmesh.ops.bevel(
            bm,
            geom=top_edges,
            offset=bevel,
            offset_type="OFFSET",
            segments=2,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    return bm


def build_kadi_token_props() -> list[bpy.types.Object]:
    phase = math.pi / 8.0

    # 1. Beveled octagonal obsidian-emerald coin body (Z from 0.0 to 0.0085m)
    bm_body = bmesh.new()
    pts_body = regular_polygon_pts(8, 0.0275, phase)
    bot = [bm_body.verts.new(Vector((x, y, 0.0))) for x, y in pts_body]
    top = [bm_body.verts.new(Vector((x, y, 0.0085))) for x, y in pts_body]
    bm_body.faces.new(top)
    bm_body.faces.new(list(reversed(bot)))
    for i in range(8):
        nxt = (i + 1) % 8
        bm_body.faces.new((bot[i], bot[nxt], top[nxt], top[i]))

    mat_body = make_material("KadiTokenBodyMat", "#122621", roughness=0.35, metallic=0.22)
    obj_body = link_object("KadiTokenBody", bm_body, mat_body, smooth=False)

    # 2. Heavy brushed-brass octagonal collar rim (Z from 0.0 to 0.0108m)
    bm_rim = build_extruded_ring(
        outer_pts=regular_polygon_pts(8, 0.0325, phase),
        inner_pts=regular_polygon_pts(8, 0.0258, phase),
        z0=0.0,
        z1=0.0108,
        bevel=0.0014,
    )
    mat_rim = make_material("KadiTokenRimMat", "#C49A52", roughness=0.22, metallic=0.94)
    obj_rim = link_object("KadiTokenRim", bm_rim, mat_rim, smooth=False)

    # 3. Raised glowing Kenyan geometric 8-point sunburst crest on top face
    bm_crest = bmesh.new()
    star_pts: list[tuple[float, float]] = []
    for i in range(16):
        r = 0.0185 if i % 2 == 0 else 0.0082
        ang = i * math.pi / 8.0
        star_pts.append((r * math.cos(ang), r * math.sin(ang)))

    s_bot = [bm_crest.verts.new(Vector((x, y, 0.0083))) for x, y in star_pts]
    s_top = [bm_crest.verts.new(Vector((x * 0.88, y * 0.88, 0.0114))) for x, y in star_pts]
    center_apex = bm_crest.verts.new(Vector((0.0, 0.0, 0.0128)))
    bm_crest.faces.new(list(reversed(s_bot)))

    for i in range(16):
        nxt = (i + 1) % 16
        bm_crest.faces.new((s_bot[i], s_bot[nxt], s_top[nxt], s_top[i]))
        bm_crest.faces.new((s_top[i], s_top[nxt], center_apex))

    # Inner glowing circular inlay band around the star
    bm_ring = build_extruded_ring(
        outer_pts=regular_polygon_pts(32, 0.0225, 0.0),
        inner_pts=regular_polygon_pts(32, 0.0205, 0.0),
        z0=0.0083,
        z1=0.0098,
        bevel=0.0003,
    )
    tmp_mesh = bpy.data.meshes.new("_tmp_kadi_ring")
    bm_ring.to_mesh(tmp_mesh)
    bm_ring.free()
    bm_crest.from_mesh(tmp_mesh)
    bpy.data.meshes.remove(tmp_mesh)

    mat_crest = make_material(
        "KadiTokenCrestMat",
        hex_color="#E6C987",
        roughness=0.18,
        metallic=0.90,
        emission_hex="#F5C451",
        emission_strength=1.5,
    )
    obj_crest = link_object("KadiTokenCrest", bm_crest, mat_crest, smooth=False)

    return [obj_body, obj_rim, obj_crest]


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = build_kadi_token_props()
    STANDALONE_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(STANDALONE_GLB),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )
    print(f"Exported standalone Kadi token to {STANDALONE_GLB} ({len(objs)} meshes)")


if __name__ == "__main__":
    main()