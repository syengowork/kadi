# pyright: reportMissingModuleSource=false
"""
Procedural Blender generator for the 4 sculpted 3D Kadi Suit Totems.

Output:
  apps/web/public/models/suit_totems.glb

Conventions (after glTF Y-up export):
  - All 4 totems are exported at origin (0, 0, 0), standing upright (+Y up, +Z front),
    ~0.048m–0.052m tall so Three.js can position, orbit, and tint each totem independently
    during CHOOSING_SUIT or as an active-suit floating crest.
  - Named objects:
      * TotemHearts   (Electric Crimson metallic sculpted heart)
      * TotemDiamonds (Savanna Amber faceted 3D gem diamond)
      * TotemClubs    (Emerald Mint sculpted trefoil + beveled stem)
      * TotemSpades   (Obsidian Cyan sculpted spade + beveled stem)

Run standalone:
  blender --background --python tools/blender/scripts/generate_totems.py
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
OUTPUT_GLB = REPO_ROOT / "apps" / "web" / "public" / "models" / "suit_totems.glb"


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


def make_totem_material(name: str, base_hex: str, emission_hex: str) -> bpy.types.Material:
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
    set_bsdf_input(bsdf, ("Base Color",), hex_to_linear_rgba(base_hex))
    set_bsdf_input(bsdf, ("Metallic",), 0.86)
    set_bsdf_input(bsdf, ("Roughness",), 0.22)
    set_bsdf_input(bsdf, ("Coat Weight", "Clearcoat"), 0.35)
    set_bsdf_input(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.14)
    set_bsdf_input(bsdf, ("Emission Color", "Emission"), hex_to_linear_rgba(emission_hex))
    set_bsdf_input(bsdf, ("Emission Strength",), 0.55)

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


def extrude_beveled_profile(
    points_xz: list[tuple[float, float]],
    thickness: float,
    bevel_offset: float,
    bevel_segments: int = 3,
) -> bmesh.types.BMesh:
    """Extrudes a closed 2D XZ silhouette along Y (front = -Y -> glTF +Z) with smooth edge bevels."""
    ht = thickness * 0.5
    n = len(points_xz)
    bm = bmesh.new()

    front = [bm.verts.new(Vector((x, -ht, z))) for x, z in points_xz]
    back = [bm.verts.new(Vector((x, ht, z))) for x, z in points_xz]
    bm.verts.ensure_lookup_table()

    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(n):
        nxt = (i + 1) % n
        bm.faces.new((front[i], front[nxt], back[nxt], back[i]))

    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    rim_edges = [
        e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-6
    ]
    bmesh.ops.bevel(
        bm,
        geom=rim_edges,
        offset=bevel_offset,
        offset_type="OFFSET",
        segments=bevel_segments,
        profile=0.55,
        affect="EDGES",
        clamp_overlap=True,
    )

    bm.normal_update()
    caps = [f for f in bm.faces if abs(f.normal.y) > 0.99]
    bmesh.ops.triangulate(bm, faces=caps, quad_method="BEAUTY", ngon_method="BEAUTY")
    return bm


def sample_heart_profile(scale: float = 0.00145, samples: int = 40) -> list[tuple[float, float]]:
    pts: list[tuple[float, float]] = []
    for i in range(samples):
        # Reverse parameter direction for clean CCW orientation
        t = 2.0 * math.pi * (1.0 - i / float(samples))
        x = 16.0 * (math.sin(t) ** 3) * scale
        z = (
            13.0 * math.cos(t)
            - 5.0 * math.cos(2.0 * t)
            - 2.0 * math.cos(3.0 * t)
            - math.cos(4.0 * t)
        ) * scale
        pts.append((x, z + 0.0032))
    return pts


def build_heart_totem() -> bpy.types.Object:
    pts = sample_heart_profile(scale=0.00148, samples=44)
    bm = extrude_beveled_profile(pts, thickness=0.012, bevel_offset=0.0032, bevel_segments=3)
    mat = make_totem_material("TotemHeartsMat", "#FF3B6B", "#FF3B6B")
    return link_object("TotemHearts", bm, mat, smooth=True)


def build_diamond_totem() -> bpy.types.Object:
    """True faceted 3D jewel diamond with beveled rhombus girdle and raised front/back apexes."""
    bm = bmesh.new()
    rx = 0.0205
    rz = 0.0265
    girdle_y = 0.0024
    apex_y = 0.0105

    girdle_pts = [(0.0, rz), (-rx, 0.0), (0.0, -rz), (rx, 0.0)]
    front_ring = [bm.verts.new(Vector((x, -girdle_y, z))) for x, z in girdle_pts]
    back_ring = [bm.verts.new(Vector((x, girdle_y, z))) for x, z in girdle_pts]

    # Small flat crown table on front and back for jewel-cut specular highlights
    t_scale = 0.42
    front_table = [bm.verts.new(Vector((x * t_scale, -apex_y, z * t_scale))) for x, z in girdle_pts]
    back_table = [bm.verts.new(Vector((x * t_scale, apex_y, z * t_scale))) for x, z in girdle_pts]

    bm.faces.new(front_table)
    bm.faces.new(list(reversed(back_table)))

    for i in range(4):
        nxt = (i + 1) % 4
        bm.faces.new((front_ring[i], front_ring[nxt], front_table[nxt], front_table[i]))
        bm.faces.new((back_table[i], back_table[nxt], back_ring[nxt], back_ring[i]))
        bm.faces.new((front_ring[i], back_ring[i], back_ring[nxt], front_ring[nxt]))

    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(
        bm,
        geom=list(bm.edges),
        offset=0.0012,
        offset_type="OFFSET",
        segments=2,
        profile=0.5,
        affect="EDGES",
        clamp_overlap=True,
    )

    mat = make_totem_material("TotemDiamondsMat", "#FFB020", "#FFB020")
    return link_object("TotemDiamonds", bm, mat, smooth=False)


def build_club_totem() -> bpy.types.Object:
    """Sculpted 3D metallic trefoil club (three oblate lobes + core hub + tapered stem)."""
    bm = bmesh.new()

    lobes = [
        (0.0, 0.0125, 0.0108),
        (-0.0112, -0.0015, 0.0104),
        (0.0112, -0.0015, 0.0104),
        (0.0, 0.0022, 0.0072),
    ]

    for lx, lz, radius in lobes:
        res = bmesh.ops.create_uvsphere(bm, u_segments=22, v_segments=14, radius=radius)
        bmesh.ops.scale(bm, vec=Vector((1.0, 0.62, 1.0)), verts=res["verts"])
        bmesh.ops.translate(bm, vec=Vector((lx, 0.0, lz)), verts=res["verts"])

    # Tapered sculptural pedestal stem
    stem = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=20,
        radius1=0.0115,
        radius2=0.0042,
        depth=0.020,
    )
    bmesh.ops.scale(bm, vec=Vector((1.0, 0.56, 1.0)), verts=stem["verts"])
    bmesh.ops.translate(bm, vec=Vector((0.0, 0.0, -0.0145)), verts=stem["verts"])

    mat = make_totem_material("TotemClubsMat", "#1AD196", "#1AD196")
    return link_object("TotemClubs", bm, mat, smooth=True)


def build_spade_totem() -> bpy.types.Object:
    """Inverted sculpted heart spade blade + tapered metallic stem."""
    raw = sample_heart_profile(scale=0.00138, samples=44)
    # Invert Z and shift slightly upward to leave clean room for the stem
    inverted = [(x, -z + 0.0052) for x, z in reversed(raw)]
    bm = extrude_beveled_profile(inverted, thickness=0.0115, bevel_offset=0.0030, bevel_segments=3)

    stem = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=20,
        radius1=0.0112,
        radius2=0.0040,
        depth=0.019,
    )
    bmesh.ops.scale(bm, vec=Vector((1.0, 0.56, 1.0)), verts=stem["verts"])
    bmesh.ops.translate(bm, vec=Vector((0.0, 0.0, -0.015)), verts=stem["verts"])

    mat = make_totem_material("TotemSpadesMat", "#38BDF8", "#38BDF8")
    return link_object("TotemSpades", bm, mat, smooth=True)


def build_all_totems() -> list[bpy.types.Object]:
    return [
        build_heart_totem(),
        build_diamond_totem(),
        build_club_totem(),
        build_spade_totem(),
    ]


def export_totems(output_path: Path = OUTPUT_GLB) -> Path:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = build_all_totems()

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
    export_totems()