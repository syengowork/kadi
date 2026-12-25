# pyright: reportMissingModuleSource=false
"""
Procedural Blender generator for the upgraded KADI Nairobi Midnight Lounge 3D table.

Output:
  apps/web/public/models/kadi_table.glb

Conventions (after glTF Y-up export):
  - Origin: table felt center (0, 0, 0)
  - Playing felt surface plane: exact Y = 0.0
  - Outer rim footprint: ~0.96m (X) x 0.70m (Z), rim height Y = +0.025m
  - Sculpted architectural pedestal extends cleanly down to floor at Y = -0.68m
  - Hero-scaled card pads (1.38x card scale -> 87x121mm cards):
      * Draw pad center:    X = -0.125, Z = +0.012
      * Discard pad center: X = +0.095, Z = +0.012
  - Named meshes for runtime Three.js control:
      * TableRim              (obsidian walnut hardwood)
      * TablePedestal         (sculpted obsidian & brass base reaching floor)
      * TableFelt             (deep emerald velvet)
      * BrassInlayTrim        (brushed brass inner & outer architectural bands)
      * BrassDiamondAccents   (Kenyan geometric brass rail medallions)
      * DirectionRingChannel  (sleek inlaid channel for GLSL directional pulse)
      * DrawPadFrame          (recessed brass frame for hero Draw stack)
      * DiscardPadFrame       (recessed brass frame for hero Discard stack)
      * DiscardEmitterBezel   (inner holographic emitter ring around Discard pad)

Run headless:
  blender --background --python tools/blender/scripts/generate_table.py
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
OUTPUT_GLB = REPO_ROOT / "apps" / "web" / "public" / "models" / "kadi_table.glb"

OUTER_HX = 0.48
OUTER_HY = 0.35
INNER_HX = 0.405
INNER_HY = 0.278
CHAMFER_RATIO = 0.34
CORNER_SUBDIVS = 6

RIM_TOP_Z = 0.025
RIM_BOTTOM_Z = -0.062
FLOOR_Z = -0.68
FELT_Z = 0.0

# Blender Y corresponds to -glTF Z; so Z = +0.012 in glTF -> Y = -0.012 in Blender
DRAW_PAD_CENTER = (-0.125, -0.012)
DISCARD_PAD_CENTER = (0.095, -0.012)
# Sized cleanly around 1.38x hero-scaled cards (0.087m x 0.121m)
PAD_W = 0.098
PAD_H = 0.132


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
    coat: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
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
    set_bsdf_input(bsdf, ("Coat Weight", "Clearcoat"), coat)
    set_bsdf_input(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.20)

    if emission_hex is not None and emission_strength > 0.0:
        set_bsdf_input(bsdf, ("Emission Color", "Emission"), hex_to_linear_rgba(emission_hex))
        set_bsdf_input(bsdf, ("Emission Strength",), emission_strength)

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def generate_rounded_octagon(
    hx: float,
    hy: float,
    chamfer_ratio: float = CHAMFER_RATIO,
    corner_subdivs: int = CORNER_SUBDIVS,
) -> list[tuple[float, float]]:
    cx = hx * chamfer_ratio
    cy = hy * chamfer_ratio

    raw = [
        Vector((hx - cx, -hy)),
        Vector((hx, -hy + cy)),
        Vector((hx, hy - cy)),
        Vector((hx - cx, hy)),
        Vector((-hx + cx, hy)),
        Vector((-hx, hy - cy)),
        Vector((-hx, -hy + cy)),
        Vector((-hx + cx, -hy)),
    ]

    count = len(raw)
    points: list[tuple[float, float]] = []

    for i in range(count):
        p_prev = raw[(i - 1) % count]
        p_curr = raw[i]
        p_next = raw[(i + 1) % count]

        v_prev = p_prev - p_curr
        v_next = p_next - p_curr
        d = min(v_prev.length, v_next.length) * 0.24

        a = p_curr + v_prev.normalized() * d
        b = p_curr + v_next.normalized() * d

        for s in range(corner_subdivs):
            t = s / float(corner_subdivs)
            omt = 1.0 - t
            pt = (omt * omt) * a + (2.0 * omt * t) * p_curr + (t * t) * b
            points.append((pt.x, pt.y))

    return points


def generate_rounded_rect(
    cx: float,
    cy: float,
    width: float,
    height: float,
    radius: float,
    segs_per_corner: int = 6,
) -> list[tuple[float, float]]:
    hx = width / 2.0
    hy = height / 2.0
    r = min(radius, hx * 0.4, hy * 0.4)

    corners = [
        (cx + hx - r, cy + hy - r, 0.0, math.pi * 0.5),
        (cx - hx + r, cy + hy - r, math.pi * 0.5, math.pi),
        (cx - hx + r, cy - hy + r, math.pi, math.pi * 1.5),
        (cx + hx - r, cy - hy + r, math.pi * 1.5, math.pi * 2.0),
    ]

    pts: list[tuple[float, float]] = []
    for ox, oy, a0, a1 in corners:
        for s in range(segs_per_corner):
            t = s / float(segs_per_corner)
            ang = a0 + (a1 - a0) * t
            pts.append((ox + r * math.cos(ang), oy + r * math.sin(ang)))
    return pts


def link_bmesh_object(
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


def build_ring_solid(
    outer_pts: list[tuple[float, float]],
    inner_pts: list[tuple[float, float]],
    z_bottom: float,
    z_top: float,
    bevel_top: float = 0.0,
) -> bmesh.types.BMesh:
    assert len(outer_pts) == len(inner_pts)
    n = len(outer_pts)
    bm = bmesh.new()

    o_top = [bm.verts.new(Vector((x, y, z_top))) for x, y in outer_pts]
    i_top = [bm.verts.new(Vector((x, y, z_top))) for x, y in inner_pts]
    i_bot = [bm.verts.new(Vector((x, y, z_bottom))) for x, y in inner_pts]
    o_bot = [bm.verts.new(Vector((x, y, z_bottom))) for x, y in outer_pts]
    bm.verts.ensure_lookup_table()

    for idx in range(n):
        nxt = (idx + 1) % n
        bm.faces.new((o_top[idx], o_top[nxt], i_top[nxt], i_top[idx]))
        bm.faces.new((o_bot[idx], o_bot[nxt], o_top[nxt], o_top[idx]))
        bm.faces.new((i_top[idx], i_top[nxt], i_bot[nxt], i_bot[idx]))
        bm.faces.new((i_bot[idx], i_bot[nxt], o_bot[nxt], o_bot[idx]))

    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    if bevel_top > 0.0:
        top_edges = [
            e
            for e in bm.edges
            if abs(e.verts[0].co.z - z_top) < 1e-5 and abs(e.verts[1].co.z - z_top) < 1e-5
        ]
        bmesh.ops.bevel(
            bm,
            geom=top_edges,
            offset=bevel_top,
            offset_type="OFFSET",
            segments=3,
            profile=0.55,
            affect="EDGES",
            clamp_overlap=True,
        )

    return bm


def create_table_felt(mat: bpy.types.Material) -> bpy.types.Object:
    bm = bmesh.new()
    scales = (0.22, 0.50, 0.78, 1.005)
    base_loop = generate_rounded_octagon(INNER_HX, INNER_HY)
    n = len(base_loop)

    center_vert = bm.verts.new(Vector((0.0, 0.0, FELT_Z)))
    rings: list[list[bmesh.types.BMVert]] = []
    for s in scales:
        rings.append([bm.verts.new(Vector((x * s, y * s, FELT_Z))) for x, y in base_loop])

    inner_ring = rings[0]
    for i in range(n):
        nxt = (i + 1) % n
        bm.faces.new((center_vert, inner_ring[i], inner_ring[nxt]))

    for r_idx in range(len(rings) - 1):
        r0 = rings[r_idx]
        r1 = rings[r_idx + 1]
        for i in range(n):
            nxt = (i + 1) % n
            bm.faces.new((r0[i], r1[i], r1[nxt], r0[nxt]))

    under_ring = [bm.verts.new(Vector((x * 1.005, y * 1.005, RIM_BOTTOM_Z + 0.008))) for x, y in base_loop]
    bm.faces.new(list(reversed(under_ring)))

    return link_bmesh_object("TableFelt", bm, mat, smooth=False)


def create_table_rim(mat: bpy.types.Material) -> bpy.types.Object:
    outer_pts = generate_rounded_octagon(OUTER_HX, OUTER_HY)
    inner_pts = generate_rounded_octagon(INNER_HX, INNER_HY)
    bm = build_ring_solid(
        outer_pts=outer_pts,
        inner_pts=inner_pts,
        z_bottom=RIM_BOTTOM_Z,
        z_top=RIM_TOP_Z,
        bevel_top=0.0085,
    )
    return link_bmesh_object("TableRim", bm, mat, smooth=True)


def create_table_pedestal(mat: bpy.types.Material) -> bpy.types.Object:
    """Sculpted tapered octagonal pedestal grounding the table onto the lounge floor."""
    bm = bmesh.new()
    profiles = [
        (0.32, 0.22, RIM_BOTTOM_Z + 0.005),
        (0.16, 0.115, RIM_BOTTOM_Z - 0.14),
        (0.14, 0.10, FLOOR_Z + 0.06),
        (0.28, 0.20, FLOOR_Z + 0.02),
        (0.29, 0.21, FLOOR_Z),
    ]

    rings: list[list[bmesh.types.BMVert]] = []
    for hx, hy, z in profiles:
        loop = generate_rounded_octagon(hx, hy, chamfer_ratio=0.34, corner_subdivs=3)
        rings.append([bm.verts.new(Vector((x, y, z))) for x, y in loop])

    n = len(rings[0])
    for r_idx in range(len(rings) - 1):
        r0 = rings[r_idx]
        r1 = rings[r_idx + 1]
        for i in range(n):
            nxt = (i + 1) % n
            bm.faces.new((r0[i], r0[nxt], r1[nxt], r1[i]))

    bm.faces.new(list(reversed(rings[-1])))
    return link_bmesh_object("TablePedestal", bm, mat, smooth=True)


def create_brass_inlay_trim(mat: bpy.types.Material) -> bpy.types.Object:
    bm = build_ring_solid(
        outer_pts=generate_rounded_octagon(INNER_HX - 0.006, INNER_HY - 0.006),
        inner_pts=generate_rounded_octagon(INNER_HX - 0.011, INNER_HY - 0.011),
        z_bottom=FELT_Z - 0.0002,
        z_top=FELT_Z + 0.0008,
        bevel_top=0.00025,
    )

    mid_hx = (OUTER_HX + INNER_HX) * 0.5
    mid_hy = (OUTER_HY + INNER_HY) * 0.5
    bm_top = build_ring_solid(
        outer_pts=generate_rounded_octagon(mid_hx + 0.0026, mid_hy + 0.0026),
        inner_pts=generate_rounded_octagon(mid_hx - 0.0026, mid_hy - 0.0026),
        z_bottom=RIM_TOP_Z - 0.0005,
        z_top=RIM_TOP_Z + 0.0008,
        bevel_top=0.0002,
    )

    temp_mesh = bpy.data.meshes.new("_tmp_brass_band")
    bm_top.to_mesh(temp_mesh)
    bm_top.free()
    bm.from_mesh(temp_mesh)
    bpy.data.meshes.remove(temp_mesh)

    return link_bmesh_object("BrassInlayTrim", bm, mat, smooth=True)


def create_brass_diamond_accents(mat: bpy.types.Material) -> bpy.types.Object:
    bm = bmesh.new()
    mid_hx = (OUTER_HX + INNER_HX) * 0.5
    mid_hy = (OUTER_HY + INNER_HY) * 0.5
    cx = mid_hx * CHAMFER_RATIO
    cy = mid_hy * CHAMFER_RATIO

    anchors = [
        (0.0, -mid_hy, 0.0),
        (0.0, mid_hy, 0.0),
        (mid_hx, 0.0, math.pi * 0.5),
        (-mid_hx, 0.0, math.pi * 0.5),
        (mid_hx - cx * 0.5, -mid_hy + cy * 0.5, math.atan2(cy, cx)),
        (mid_hx - cx * 0.5, mid_hy - cy * 0.5, -math.atan2(cy, cx)),
        (-mid_hx + cx * 0.5, mid_hy - cy * 0.5, math.atan2(cy, cx)),
        (-mid_hx + cx * 0.5, -mid_hy + cy * 0.5, -math.atan2(cy, cx)),
    ]

    z_bot = RIM_TOP_Z - 0.0002
    z_top = RIM_TOP_Z + 0.0014
    half_len = 0.017
    half_wid = 0.0075

    for ax, ay, angle in anchors:
        cos_a = math.cos(angle)
        sin_a = math.sin(angle)
        local_pts = [
            (half_len, 0.0),
            (0.0, half_wid),
            (-half_len, 0.0),
            (0.0, -half_wid),
        ]
        world_pts = [
            (ax + lx * cos_a - ly * sin_a, ay + lx * sin_a + ly * cos_a)
            for lx, ly in local_pts
        ]
        top_v = [bm.verts.new(Vector((x, y, z_top))) for x, y in world_pts]
        bot_v = [bm.verts.new(Vector((x, y, z_bot))) for x, y in world_pts]
        bm.faces.new(top_v)
        bm.faces.new(list(reversed(bot_v)))
        for i in range(4):
            nxt = (i + 1) % 4
            bm.faces.new((bot_v[i], bot_v[nxt], top_v[nxt], top_v[i]))

    return link_bmesh_object("BrassDiamondAccents", bm, mat, smooth=False)


def create_direction_ring(mat: bpy.types.Material) -> bpy.types.Object:
    """Sleek recessed brass/emissive channel framing the expanded hero center arena."""
    segs = 84
    rx_out, ry_out = 0.278, 0.178
    rx_in, ry_in = 0.273, 0.173

    outer_pts = [
        (rx_out * math.cos(2.0 * math.pi * i / segs), ry_out * math.sin(2.0 * math.pi * i / segs))
        for i in range(segs)
    ]
    inner_pts = [
        (rx_in * math.cos(2.0 * math.pi * i / segs), ry_in * math.sin(2.0 * math.pi * i / segs))
        for i in range(segs)
    ]

    bm = build_ring_solid(
        outer_pts=outer_pts,
        inner_pts=inner_pts,
        z_bottom=FELT_Z - 0.0002,
        z_top=FELT_Z + 0.0007,
        bevel_top=0.0002,
    )
    return link_bmesh_object("DirectionRingChannel", bm, mat, smooth=True)


def create_card_pad_frame(
    name: str,
    center: tuple[float, float],
    width: float,
    height: float,
    stroke: float,
    z_top: float,
    mat: bpy.types.Material,
) -> bpy.types.Object:
    cx, cy = center
    outer_pts = generate_rounded_rect(cx, cy, width, height, radius=0.0085)
    inner_pts = generate_rounded_rect(cx, cy, width - stroke * 2.0, height - stroke * 2.0, radius=0.0055)
    bm = build_ring_solid(
        outer_pts=outer_pts,
        inner_pts=inner_pts,
        z_bottom=FELT_Z - 0.0002,
        z_top=z_top,
        bevel_top=0.0002,
    )
    return link_bmesh_object(name, bm, mat, smooth=True)


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)

    mat_walnut = make_material(
        name="ObsidianWalnut",
        hex_color="#17191C",
        roughness=0.34,
        metallic=0.08,
        coat=0.24,
    )
    mat_pedestal = make_material(
        name="PedestalObsidian",
        hex_color="#111317",
        roughness=0.42,
        metallic=0.14,
    )
    mat_felt = make_material(
        name="EmeraldVelvet",
        hex_color="#0D2E27",
        roughness=0.94,
        metallic=0.02,
    )
    mat_brass = make_material(
        name="BrushedBrass",
        hex_color="#C49A52",
        roughness=0.25,
        metallic=0.92,
    )
    mat_direction_ring = make_material(
        name="DirectionRingChannelMat",
        hex_color="#2A2419",
        roughness=0.32,
        metallic=0.78,
    )
    mat_pad_brass = make_material(
        name="PadBrass",
        hex_color="#A88240",
        roughness=0.30,
        metallic=0.88,
    )
    mat_emitter = make_material(
        name="DiscardEmitterMat",
        hex_color="#38BDF8",
        roughness=0.18,
        metallic=0.50,
        emission_hex="#38BDF8",
        emission_strength=1.2,
    )

    objs = [
        create_table_felt(mat_felt),
        create_table_rim(mat_walnut),
        create_table_pedestal(mat_pedestal),
        create_brass_inlay_trim(mat_brass),
        create_brass_diamond_accents(mat_brass),
        create_direction_ring(mat_direction_ring),
        create_card_pad_frame(
            "DrawPadFrame", DRAW_PAD_CENTER, PAD_W, PAD_H, 0.0032, FELT_Z + 0.0009, mat_pad_brass
        ),
        create_card_pad_frame(
            "DiscardPadFrame", DISCARD_PAD_CENTER, PAD_W + 0.008, PAD_H + 0.008, 0.0038, FELT_Z + 0.0011, mat_brass
        ),
        create_card_pad_frame(
            "DiscardEmitterBezel", DISCARD_PAD_CENTER, PAD_W - 0.001, PAD_H - 0.001, 0.0022, FELT_Z + 0.0014, mat_emitter
        ),
    ]

    OUTPUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )

    total_polys = sum(len(o.data.polygons) for o in objs)
    total_verts = sum(len(o.data.vertices) for o in objs)
    size_kb = OUTPUT_GLB.stat().st_size / 1024.0
    print(
        f"Exported {OUTPUT_GLB} ({size_kb:.1f} KB | {total_verts} verts | {total_polys} polys | {len(objs)} meshes)"
    )


if __name__ == "__main__":
    main()