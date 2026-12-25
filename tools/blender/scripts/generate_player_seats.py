# pyright: reportMissingModuleSource=false
"""
Procedural Blender generator for the reusable Kadi 3D Opponent Seat Pedestal.

Output:
  apps/web/public/models/player_seats.glb

Conventions (after glTF Y-up export):
  - Origin: geometric center of pedestal footprint, bottom flush at Y = 0.0
  - Front light-bar faces +Z (toward table center)
  - Dimensions: ~0.16m wide (X) x 0.044m deep (Z) x 0.011m tall (Y)
  - Named objects:
      * SeatPedestal  (chamfered curved obsidian-walnut card rest)
      * SeatBrassTrim (fine brushed-brass accent inlays)
      * SeatGlowArc   (emissive front status light strip controlled per player in Three.js)

Run standalone:
  blender --background --python tools/blender/scripts/generate_player_seats.py
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
OUTPUT_GLB = REPO_ROOT / "apps" / "web" / "public" / "models" / "player_seats.glb"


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


def build_curved_arc_strip(
    inner_r: float,
    outer_r: float,
    arc_span: float,
    segments: int,
    z0: float,
    z1: float,
    y_center_offset: float,
    bevel: float = 0.0,
) -> bmesh.types.BMesh:
    """
    Builds a curved arc solid centered around the origin in XY with front facing -Y (-> glTF +Z).
    """
    bm = bmesh.new()
    start_ang = -math.pi * 0.5 - arc_span * 0.5
    end_ang = -math.pi * 0.5 + arc_span * 0.5

    inner_bot: list[bmesh.types.BMVert] = []
    outer_bot: list[bmesh.types.BMVert] = []
    inner_top: list[bmesh.types.BMVert] = []
    outer_top: list[bmesh.types.BMVert] = []

    for i in range(segments + 1):
        t = i / float(segments)
        ang = start_ang + (end_ang - start_ang) * t
        ca, sa = math.cos(ang), math.sin(ang)

        ix, iy = inner_r * ca, inner_r * sa + y_center_offset
        ox, oy = outer_r * ca, outer_r * sa + y_center_offset

        inner_bot.append(bm.verts.new(Vector((ix, iy, z0))))
        outer_bot.append(bm.verts.new(Vector((ox, oy, z0))))
        inner_top.append(bm.verts.new(Vector((ix, iy, z1))))
        outer_top.append(bm.verts.new(Vector((ox, oy, z1))))

    for i in range(segments):
        nxt = i + 1
        # Top cap
        bm.faces.new((inner_top[i], outer_top[i], outer_top[nxt], inner_top[nxt]))
        # Bottom cap
        bm.faces.new((outer_bot[i], inner_bot[i], inner_bot[nxt], outer_bot[nxt]))
        # Inner curved wall (facing back)
        bm.faces.new((inner_bot[i], inner_top[i], inner_top[nxt], inner_bot[nxt]))
        # Outer curved wall (facing front)
        bm.faces.new((outer_top[i], outer_bot[i], outer_bot[nxt], outer_top[nxt]))

    # End caps
    bm.faces.new((inner_bot[0], outer_bot[0], outer_top[0], inner_top[0]))
    bm.faces.new((outer_bot[-1], inner_bot[-1], inner_top[-1], outer_top[-1]))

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


def build_player_seat_objects() -> list[bpy.types.Object]:
    # Gentle curvature matching the table perimeter; centered nicely at Y=0
    y_offset = 0.36

    bm_base = build_curved_arc_strip(
        inner_r=0.335,
        outer_r=0.382,
        arc_span=0.44,
        segments=20,
        z0=0.0,
        z1=0.010,
        y_center_offset=y_offset,
        bevel=0.0022,
    )
    mat_base = make_material("SeatObsidianMat", "#161A21", roughness=0.34, metallic=0.14)
    obj_base = link_object("SeatPedestal", bm_base, mat_base, smooth=True)

    # Brushed-brass architectural trim strip along upper rim
    bm_trim = build_curved_arc_strip(
        inner_r=0.342,
        outer_r=0.347,
        arc_span=0.41,
        segments=20,
        z0=0.0085,
        z1=0.0110,
        y_center_offset=y_offset,
        bevel=0.0004,
    )
    mat_trim = make_material("SeatBrassTrimMat", "#C49A52", roughness=0.25, metallic=0.92)
    obj_trim = link_object("SeatBrassTrim", bm_trim, mat_trim, smooth=True)

    # Luminous front status light bar (tinted dynamically per seat in Three.js)
    bm_glow = build_curved_arc_strip(
        inner_r=0.376,
        outer_r=0.3845,
        arc_span=0.36,
        segments=20,
        z0=0.0022,
        z1=0.0072,
        y_center_offset=y_offset,
        bevel=0.0005,
    )
    mat_glow = make_material(
        "SeatGlowArcMat",
        hex_color="#E6C987",
        roughness=0.20,
        metallic=0.40,
        emission_hex="#C49A52",
        emission_strength=1.4,
    )
    obj_glow = link_object("SeatGlowArc", bm_glow, mat_glow, smooth=True)

    return [obj_base, obj_trim, obj_glow]


def export_player_seats(output_path: Path = OUTPUT_GLB) -> Path:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = build_player_seat_objects()

    output_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(output_path),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )

    verts = sum(len(o.data.vertices) for o in objs)
    polys = sum(len(o.data.polygons) for o in objs)
    size_kb = output_path.stat().st_size / 1024.0
    print(f"Exported {output_path} ({size_kb:.1f} KB | {verts} verts | {polys} polys | {len(objs)} meshes)")
    return output_path


if __name__ == "__main__":
    export_player_seats()