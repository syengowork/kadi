# pyright: reportMissingModuleSource=false
"""
Procedural Blender generator for the reusable Kadi 3D playing card mesh.

Output:
  apps/web/public/models/kadi_card.glb

Conventions (after glTF Y-up export):
  - Origin: geometric center (0, 0, 0)
  - Dimensions: 0.063m (X width) x 0.088m (Y height) x 0.0011m (Z thickness)
  - Front face normal: +Z (Blender -Y) -> material slot 0: CardFront
  - Back face normal:  -Z (Blender +Y) -> material slot 1: CardBack
  - Beveled rim/edge:  metallic brass  -> material slot 2: CardEdge
  - UVs: exact 0..1 planar projection matching the 252x352 / 504x704 SVG textures
         (back face horizontally un-mirrored so viewing from behind reads cleanly)

Run headless:
  blender --background --python tools/blender/scripts/generate_card.py
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

# Dimensions (meters) — 63:88 poker ratio with game-readable beveled brass thickness
CARD_WIDTH = 0.063
CARD_HEIGHT = 0.088
CARD_THICKNESS = 0.0011
CORNER_RADIUS = 0.0042
CORNER_SEGMENTS = 10
BEVEL_OFFSET = 0.00024
BEVEL_SEGMENTS = 2

REPO_ROOT = Path(__file__).resolve().parents[3]
OUTPUT_GLB = REPO_ROOT / "apps" / "web" / "public" / "models" / "kadi_card.glb"
FRONT_TEX_PATH = (
    REPO_ROOT / "apps" / "web" / "public" / "textures" / "cards" / "faces" / "benchmark_a_spades.png"
)
BACK_TEX_PATH = (
    REPO_ROOT / "apps" / "web" / "public" / "textures" / "cards" / "backs" / "kadi_back.png"
)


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


def build_textured_card_material(
    name: str,
    image_path: Path,
    roughness: float,
    metallic: float,
    fallback_hex: str,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    output = nodes.new(type="ShaderNodeOutputMaterial")
    output.location = (320, 0)

    bsdf = nodes.new(type="ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)
    set_bsdf_input(bsdf, ("Roughness",), roughness)
    set_bsdf_input(bsdf, ("Metallic",), metallic)
    set_bsdf_input(bsdf, ("Specular IOR Level", "Specular"), 0.55)
    set_bsdf_input(bsdf, ("Coat Weight", "Clearcoat"), 0.12)
    set_bsdf_input(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.18)

    if image_path.exists():
        tex_node = nodes.new(type="ShaderNodeTexImage")
        tex_node.location = (-320, 0)
        image = bpy.data.images.load(str(image_path), check_existing=True)
        image.colorspace_settings.name = "sRGB"
        image.pack()
        tex_node.image = image
        tex_node.extension = "EXTEND"
        links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        set_bsdf_input(bsdf, ("Base Color",), hex_to_linear_rgba(fallback_hex))

    links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])
    return mat


def build_brass_edge_material() -> bpy.types.Material:
    mat = bpy.data.materials.new(name="CardEdge")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    output = nodes.new(type="ShaderNodeOutputMaterial")
    output.location = (280, 0)

    bsdf = nodes.new(type="ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)
    set_bsdf_input(bsdf, ("Base Color",), hex_to_linear_rgba("#C49A52"))
    set_bsdf_input(bsdf, ("Metallic",), 0.90)
    set_bsdf_input(bsdf, ("Roughness",), 0.26)
    set_bsdf_input(bsdf, ("Specular IOR Level", "Specular"), 0.65)

    links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])
    return mat


def generate_rounded_rect_points(
    width: float,
    height: float,
    radius: float,
    segments_per_corner: int,
) -> list[tuple[float, float]]:
    hx = width / 2.0
    hz = height / 2.0
    r = min(radius, hx * 0.45, hz * 0.45)

    corners = [
        (hx - r, hz - r, 0.0, math.pi * 0.5),
        (-hx + r, hz - r, math.pi * 0.5, math.pi),
        (-hx + r, -hz + r, math.pi, math.pi * 1.5),
        (hx - r, -hz + r, math.pi * 1.5, math.pi * 2.0),
    ]

    points: list[tuple[float, float]] = []
    for cx, cz, start_angle, end_angle in corners:
        for step in range(segments_per_corner):
            t = step / segments_per_corner
            angle = start_angle + (end_angle - start_angle) * t
            points.append((cx + r * math.cos(angle), cz + r * math.sin(angle)))
    return points


def create_card_mesh() -> bpy.types.Object:
    hx = CARD_WIDTH / 2.0
    hz = CARD_HEIGHT / 2.0
    ht = CARD_THICKNESS / 2.0

    outline = generate_rounded_rect_points(
        CARD_WIDTH, CARD_HEIGHT, CORNER_RADIUS, CORNER_SEGMENTS
    )
    count = len(outline)

    bm = bmesh.new()

    # Build front (-Y -> glTF +Z) and back (+Y -> glTF -Z) perimeter rings
    front_verts = [bm.verts.new(Vector((x, -ht, z))) for x, z in outline]
    back_verts = [bm.verts.new(Vector((x, ht, z))) for x, z in outline]
    bm.verts.ensure_lookup_table()

    # Front face, back face, and side rim quads
    bm.faces.new(front_verts)
    bm.faces.new(list(reversed(back_verts)))

    for i in range(count):
        nxt = (i + 1) % count
        bm.faces.new((front_verts[i], front_verts[nxt], back_verts[nxt], back_verts[i]))

    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # Select front & back rim loops and apply smooth specular edge bevels
    rim_edges = [
        edge
        for edge in bm.edges
        if abs(edge.verts[0].co.y - edge.verts[1].co.y) < 1e-6
    ]
    bmesh.ops.bevel(
        bm,
        geom=rim_edges,
        offset=BEVEL_OFFSET,
        offset_type="OFFSET",
        segments=BEVEL_SEGMENTS,
        profile=0.5,
        affect="EDGES",
        clamp_overlap=True,
    )

    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # Identify flat front/back faces and triangulate them cleanly for GPU rendering
    flat_front_back = [
        face for face in bm.faces if abs(face.normal.y) > 0.995
    ]
    bmesh.ops.triangulate(
        bm,
        faces=flat_front_back,
        quad_method="BEAUTY",
        ngon_method="BEAUTY",
    )

    bm.normal_update()
    uv_layer = bm.loops.layers.uv.verify()

    for face in bm.faces:
        if face.normal.y < -0.995:
            # Front face (glTF +Z): flat shading + direct 0..1 planar UV
            face.material_index = 0
            face.smooth = False
            for loop in face.loops:
                co = loop.vert.co
                u = (co.x + hx) / CARD_WIDTH
                v = (co.z + hz) / CARD_HEIGHT
                loop[uv_layer].uv = (u, v)
        elif face.normal.y > 0.995:
            # Back face (glTF -Z): flat shading + horizontally un-mirrored UV
            face.material_index = 1
            face.smooth = False
            for loop in face.loops:
                co = loop.vert.co
                u = 1.0 - ((co.x + hx) / CARD_WIDTH)
                v = (co.z + hz) / CARD_HEIGHT
                loop[uv_layer].uv = (u, v)
        else:
            # Beveled rim & thickness wall: smooth shading + brushed brass material
            face.material_index = 2
            face.smooth = True
            for loop in face.loops:
                co = loop.vert.co
                u = (co.x + hx) / CARD_WIDTH
                v = (co.y + ht) / CARD_THICKNESS
                loop[uv_layer].uv = (u, v)

    mesh = bpy.data.meshes.new("KadiCardMesh")
    bm.to_mesh(mesh)
    bm.free()

    mesh.materials.append(
        build_textured_card_material(
            name="CardFront",
            image_path=FRONT_TEX_PATH,
            roughness=0.30,
            metallic=0.14,
            fallback_hex="#112247",
        )
    )
    mesh.materials.append(
        build_textured_card_material(
            name="CardBack",
            image_path=BACK_TEX_PATH,
            roughness=0.36,
            metallic=0.16,
            fallback_hex="#123B32",
        )
    )
    mesh.materials.append(build_brass_edge_material())

    obj = bpy.data.objects.new("KadiCard", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (0.0, 0.0, 0.0)
    return obj


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    card_obj = create_card_mesh()

    OUTPUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )

    poly_count = len(card_obj.data.polygons)
    vert_count = len(card_obj.data.vertices)
    size_kb = OUTPUT_GLB.stat().st_size / 1024.0
    print(
        f"Exported {OUTPUT_GLB} ({size_kb:.1f} KB | {vert_count} verts | {poly_count} polys)"
    )


if __name__ == "__main__":
    main()