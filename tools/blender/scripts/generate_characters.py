# pyright: reportMissingModuleSource=false
"""
Procedural Blender generator for the 4 stylized low-poly KADI Nairobi Lounge character skins.

Output:
  apps/web/public/models/player_characters.glb
  (Optional side-by-side inspection file via `-- --preview-lineup`:
   tools/blender/previews/characters_lineup.glb)

Standardized Hierarchy (per skin `<id>`, after glTF Y-up export):
  - Orientation: standing upright (+Y up), facing local +Z (inward toward Kadi table)
  - Root origin: waist / seat contact plane at (0, 0, 0)
  - Normalized height: exact CHARACTER_TARGET_HEIGHT = 0.205m baked at unit scale (1, 1, 1)
  - Shared node contract:
      Skin_<id>
        ├── <id>__TorsoPivot
        │     ├── <id>__Torso
        │     ├── <id>__HeadPivot
        │     │     ├── <id>__Head
        │     │     ├── <id>__Hair
        │     │     ├── <id>__Eyes
        │     │     ├── <id>__EyebrowsPivot
        │     │     │     └── <id>__Eyebrows
        │     │     ├── <id>__Mouth
        │     │     └── <id>__Accent
        │     ├── <id>__LeftArmPivot
        │     │     ├── <id>__LeftUpperArm
        │     │     └── <id>__LeftElbowPivot
        │     │           ├── <id>__LeftForearm
        │     │           └── <id>__LeftWristPivot
        │     │                 └── <id>__LeftHand
        │     └── <id>__RightArmPivot
        │           ├── <id>__RightUpperArm
        │           └── <id>__RightElbowPivot
        │                 ├── <id>__RightForearm
        │                 └── <id>__RightWristPivot
        │                       └── <id>__RightHand
        ├── <id>__CardFanAnchor
        ├── <id>__ReactionAnchor
        ├── <id>__NameplateAnchor
        └── <id>__SeatAnchor

Run standalone:
  blender --background --python tools/blender/scripts/generate_characters.py
  blender --background --python tools/blender/scripts/generate_characters.py -- --preview-lineup
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
OUTPUT_GLB = REPO_ROOT / "apps" / "web" / "public" / "models" / "player_characters.glb"
PREVIEW_LINEUP_GLB = REPO_ROOT / "tools" / "blender" / "previews" / "characters_lineup.glb"

CHARACTER_TARGET_HEIGHT = 0.205
SKIN_IDS = ("nairobi_gold", "kitenge_crown", "westlands_neon", "savanna_brass")


def srgb_to_linear(channel: float) -> float:
    if channel <= 0.04045:
        return channel / 12.92
    return ((channel + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(hex_color: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    clean = hex_color.lstrip("#")
    r = srgb_to_linear(int(clean[0:2], 16) / 255.0)
    g = srgb_to_linear(int(clean[2:4], 16) / 255.0)
    b = srgb_to_linear(int(clean[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def set_bsdf_input(
    bsdf: bpy.types.Node,
    names: tuple[str, ...],
    value: object,
    required: bool = True,
) -> None:
    for name in names:
        if name in bsdf.inputs:
            bsdf.inputs[name].default_value = value
            return
    if required:
        available = ", ".join(inp.name for inp in bsdf.inputs)
        raise KeyError(
            f"Principled BSDF missing required input {names}. Available inputs: {available}"
        )


def make_material(
    name: str,
    hex_color: str,
    roughness: float,
    metallic: float,
    alpha: float = 1.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    existing = bpy.data.materials.get(name)
    if existing is not None:
        return existing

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
    set_bsdf_input(bsdf, ("Base Color",), hex_to_linear_rgba(hex_color, 1.0))
    set_bsdf_input(bsdf, ("Roughness",), roughness)
    set_bsdf_input(bsdf, ("Metallic",), metallic)

    if alpha < 0.999:
        set_bsdf_input(bsdf, ("Alpha",), alpha)
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"

    if emission_hex is not None and emission_strength > 0.0:
        set_bsdf_input(bsdf, ("Emission Color", "Emission"), hex_to_linear_rgba(emission_hex))
        set_bsdf_input(bsdf, ("Emission Strength",), emission_strength)

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_empty(
    name: str,
    location: tuple[float, float, float] = (0.0, 0.0, 0.0),
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.014
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    if parent is not None:
        obj.parent = parent
    return obj


def link_bmesh(
    name: str,
    bm: bmesh.types.BMesh,
    materials: list[bpy.types.Material],
    parent: bpy.types.Object,
    smooth: bool = False,
) -> bpy.types.Object:
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for face in bm.faces:
        face.smooth = smooth

    mesh = bpy.data.meshes.new(f"{name}Mesh")
    bm.to_mesh(mesh)
    bm.free()

    for mat in materials:
        mesh.materials.append(mat)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent
    return obj


def add_prism(
    bm: bmesh.types.BMesh,
    size_xyz: tuple[float, float, float],
    center_xyz: tuple[float, float, float],
    rot_xyz: tuple[float, float, float] = (0.0, 0.0, 0.0),
    taper_top_xy: tuple[float, float] = (1.0, 1.0),
    mat_index: int = 0,
) -> None:
    sx, sy, sz = size_xyz
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]

    for v in verts:
        if v.co.z > 0.0:
            v.co.x *= sx * taper_top_xy[0]
            v.co.y *= sy * taper_top_xy[1]
        else:
            v.co.x *= sx
            v.co.y *= sy
        v.co.z *= sz

    rot_mat = Euler(rot_xyz, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=rot_mat, verts=verts)
    bmesh.ops.translate(bm, vec=Vector(center_xyz), verts=verts)

    vert_set = set(verts)
    for f in bm.faces:
        if all(v in vert_set for v in f.verts):
            f.material_index = mat_index


def add_cylinder(
    bm: bmesh.types.BMesh,
    radius_bottom: float,
    radius_top: float,
    depth: float,
    segments: int,
    center_xyz: tuple[float, float, float],
    rot_xyz: tuple[float, float, float] = (0.0, 0.0, 0.0),
    scale_xyz: tuple[float, float, float] = (1.0, 1.0, 1.0),
    mat_index: int = 0,
) -> None:
    res = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=depth,
    )
    verts = res["verts"]
    bmesh.ops.scale(bm, vec=Vector(scale_xyz), verts=verts)
    rot_mat = Euler(rot_xyz, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=rot_mat, verts=verts)
    bmesh.ops.translate(bm, vec=Vector(center_xyz), verts=verts)

    vert_set = set(verts)
    for f in bm.faces:
        if all(v in vert_set for v in f.verts):
            f.material_index = mat_index


def add_faceted_sphere(
    bm: bmesh.types.BMesh,
    radius: float,
    subdivisions: int,
    center_xyz: tuple[float, float, float],
    scale_xyz: tuple[float, float, float] = (1.0, 1.0, 1.0),
    mat_index: int = 0,
) -> None:
    res = bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    verts = res["verts"]
    bmesh.ops.scale(bm, vec=Vector(scale_xyz), verts=verts)
    bmesh.ops.translate(bm, vec=Vector(center_xyz), verts=verts)

    vert_set = set(verts)
    for f in bm.faces:
        if all(v in vert_set for v in f.verts):
            f.material_index = mat_index


def add_hollow_lens_frame(
    bm: bmesh.types.BMesh,
    outer_pts_xz: list[tuple[float, float]],
    inner_scale: float,
    center_xyz: tuple[float, float, float],
    depth_y: float,
    frame_mat_index: int,
    lens_mat_index: int,
    rot_xyz: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    """
    Builds a crisp hollow polygonal eyeglass rim in the XZ plane (depth along Y)
    with a thin recessed tinted lens pane inside the inner opening.
    """
    n = len(outer_pts_xz)
    hy = depth_y * 0.5
    inner_pts = [(x * inner_scale, z * inner_scale) for x, z in outer_pts_xz]

    of = [bm.verts.new(Vector((x, -hy, z))) for x, z in outer_pts_xz]
    if_v = [bm.verts.new(Vector((x, -hy, z))) for x, z in inner_pts]
    ob = [bm.verts.new(Vector((x, hy, z))) for x, z in outer_pts_xz]
    ib = [bm.verts.new(Vector((x, hy, z))) for x, z in inner_pts]

    frame_faces: list[bmesh.types.BMFace] = []
    for i in range(n):
        nxt = (i + 1) % n
        frame_faces.append(bm.faces.new((of[i], of[nxt], if_v[nxt], if_v[i])))
        frame_faces.append(bm.faces.new((ib[i], ib[nxt], ob[nxt], ob[i])))
        frame_faces.append(bm.faces.new((ob[i], ob[nxt], of[nxt], of[i])))
        frame_faces.append(bm.faces.new((if_v[i], if_v[nxt], ib[nxt], ib[i])))

    for face in frame_faces:
        face.material_index = frame_mat_index

    # Thin tinted lens pane centered inside the hollow opening
    ly = depth_y * 0.16
    lf = [bm.verts.new(Vector((x, -ly, z))) for x, z in inner_pts]
    lb = [bm.verts.new(Vector((x, ly, z))) for x, z in inner_pts]
    lens_front = bm.faces.new(lf)
    lens_back = bm.faces.new(list(reversed(lb)))
    lens_front.material_index = lens_mat_index
    lens_back.material_index = lens_mat_index

    all_verts = of + if_v + ob + ib + lf + lb
    rot_mat = Euler(rot_xyz, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=rot_mat, verts=all_verts)
    bmesh.ops.translate(bm, vec=Vector(center_xyz), verts=all_verts)


def build_articulated_arm(
    skin_id: str,
    side: str,
    shoulder_pivot: bpy.types.Object,
    jacket_mat: bpy.types.Material,
    skin_mat: bpy.types.Material,
    trim_mat: bpy.types.Material,
) -> None:
    """
    Articulated 3-segment rigid low-poly arm:
      <id>__<Side>ArmPivot
        ├── <id>__<Side>UpperArm
        └── <id>__<Side>ElbowPivot
              ├── <id>__<Side>Forearm
              └── <id>__<Side>WristPivot
                    └── <id>__<Side>Hand
    """
    sign = -1.0 if side == "Left" else 1.0

    # 1. Upper arm (shoulder cap + upper sleeve descending to elbow)
    bm_upper = bmesh.new()
    add_faceted_sphere(
        bm_upper,
        radius=0.0165,
        subdivisions=1,
        center_xyz=(0.0, 0.0, -0.002),
        mat_index=0,
    )
    add_cylinder(
        bm_upper,
        radius_bottom=0.013,
        radius_top=0.0155,
        depth=0.044,
        segments=8,
        center_xyz=(sign * 0.004, -0.009, -0.023),
        rot_xyz=(-0.34, sign * 0.14, 0.0),
        mat_index=0,
    )
    link_bmesh(
        f"{skin_id}__{side}UpperArm",
        bm_upper,
        [jacket_mat],
        parent=shoulder_pivot,
        smooth=False,
    )

    # 2. Elbow pivot + Forearm + Brass Cuff
    elbow_pivot = create_empty(
        f"{skin_id}__{side}ElbowPivot",
        location=(sign * 0.008, -0.017, -0.044),
        parent=shoulder_pivot,
    )
    bm_forearm = bmesh.new()
    add_faceted_sphere(
        bm_forearm,
        radius=0.0128,
        subdivisions=1,
        center_xyz=(0.0, 0.0, 0.0),
        mat_index=0,
    )
    add_cylinder(
        bm_forearm,
        radius_bottom=0.0112,
        radius_top=0.0128,
        depth=0.044,
        segments=8,
        center_xyz=(-sign * 0.008, -0.020, -0.006),
        rot_xyz=(-1.28, -sign * 0.36, 0.0),
        mat_index=0,
    )
    add_cylinder(
        bm_forearm,
        radius_bottom=0.0124,
        radius_top=0.0124,
        depth=0.006,
        segments=8,
        center_xyz=(-sign * 0.015, -0.037, -0.011),
        rot_xyz=(-1.28, -sign * 0.36, 0.0),
        mat_index=1,
    )
    link_bmesh(
        f"{skin_id}__{side}Forearm",
        bm_forearm,
        [jacket_mat, trim_mat],
        parent=elbow_pivot,
        smooth=False,
    )

    # 3. Wrist pivot + Stylized Hand (palm + thumb/finger wedge)
    wrist_pivot = create_empty(
        f"{skin_id}__{side}WristPivot",
        location=(-sign * 0.018, -0.043, -0.013),
        parent=elbow_pivot,
    )
    bm_hand = bmesh.new()
    add_prism(
        bm_hand,
        size_xyz=(0.014, 0.020, 0.011),
        center_xyz=(-sign * 0.004, -0.010, -0.001),
        rot_xyz=(0.12, 0.0, -sign * 0.32),
        taper_top_xy=(0.92, 0.88),
        mat_index=0,
    )
    add_prism(
        bm_hand,
        size_xyz=(0.006, 0.011, 0.006),
        center_xyz=(-sign * 0.010, -0.008, 0.005),
        rot_xyz=(-0.35, sign * 0.3, -sign * 0.45),
        mat_index=0,
    )
    link_bmesh(
        f"{skin_id}__{side}Hand",
        bm_hand,
        [skin_mat],
        parent=wrist_pivot,
        smooth=False,
    )


def build_shared_head_and_face(
    skin_id: str,
    head_pivot: bpy.types.Object,
    skin_mat: bpy.types.Material,
    hair_mat: bpy.types.Material,
    brow_tilt: float,
    mouth_smile: float,
) -> None:
    """
    Builds stylized faceted head + distinct Eyes, articulated EyebrowsPivot/Eyebrows,
    and geometric Mouth facing -Y (glTF +Z).
    """
    # 1. Neck + Cranium + Nose + Ears
    bm_head = bmesh.new()
    add_cylinder(
        bm_head,
        radius_bottom=0.0155,
        radius_top=0.0138,
        depth=0.024,
        segments=8,
        center_xyz=(0.0, 0.0, 0.008),
        mat_index=0,
    )
    add_faceted_sphere(
        bm_head,
        radius=0.0305,
        subdivisions=2,
        center_xyz=(0.0, -0.002, 0.044),
        scale_xyz=(0.90, 0.96, 1.08),
        mat_index=0,
    )
    add_prism(
        bm_head,
        size_xyz=(0.0062, 0.0075, 0.012),
        center_xyz=(0.0, -0.0315, 0.0415),
        taper_top_xy=(0.62, 0.58),
        mat_index=0,
    )
    for side_x in (-0.0278, 0.0278):
        add_prism(
            bm_head,
            size_xyz=(0.0058, 0.009, 0.0125),
            center_xyz=(side_x, 0.001, 0.043),
            mat_index=0,
        )
    link_bmesh(f"{skin_id}__Head", bm_head, [skin_mat], parent=head_pivot, smooth=False)

    # 2. Stylized Eyes (sclera + dark pupil + crisp specular highlight)
    mat_sclera = make_material("Shared_EyeScleraMat", "#EFECE4", roughness=0.25, metallic=0.0)
    mat_pupil = make_material("Shared_EyePupilMat", "#121318", roughness=0.14, metallic=0.08)
    mat_spec = make_material(
        "Shared_EyeHighlightMat",
        "#FFFFFF",
        roughness=0.10,
        metallic=0.0,
        emission_hex="#FFFFFF",
        emission_strength=0.45,
    )

    bm_eyes = bmesh.new()
    for sx in (-0.0108, 0.0108):
        # Sclera almond prism
        add_prism(
            bm_eyes,
            size_xyz=(0.0096, 0.0028, 0.0056),
            center_xyz=(sx, -0.0297, 0.0472),
            rot_xyz=(0.0, 0.0, sx * 7.5),
            taper_top_xy=(0.92, 1.0),
            mat_index=0,
        )
        # Dark iris / pupil
        add_prism(
            bm_eyes,
            size_xyz=(0.0048, 0.0022, 0.0046),
            center_xyz=(sx * 0.96, -0.0308, 0.0472),
            rot_xyz=(0.0, 0.0, sx * 7.5),
            mat_index=1,
        )
        # Tiny bright eye catchlight
        add_prism(
            bm_eyes,
            size_xyz=(0.0017, 0.0012, 0.0017),
            center_xyz=(sx * 0.96 + 0.0014, -0.0316, 0.0484),
            mat_index=2,
        )
    link_bmesh(
        f"{skin_id}__Eyes",
        bm_eyes,
        [mat_sclera, mat_pupil, mat_spec],
        parent=head_pivot,
        smooth=False,
    )

    # 3. Articulated Eyebrows Pivot + Geometric Eyebrows
    brows_pivot = create_empty(
        f"{skin_id}__EyebrowsPivot",
        location=(0.0, -0.0306, 0.0548),
        parent=head_pivot,
    )
    bm_brows = bmesh.new()
    for side_sign in (-1.0, 1.0):
        add_prism(
            bm_brows,
            size_xyz=(0.0112, 0.0028, 0.0028),
            center_xyz=(side_sign * 0.011, 0.0, 0.0),
            rot_xyz=(0.0, side_sign * brow_tilt, side_sign * 0.08),
            taper_top_xy=(0.94, 1.0),
            mat_index=0,
        )
    link_bmesh(f"{skin_id}__Eyebrows", bm_brows, [hair_mat], parent=brows_pivot, smooth=False)

    # 4. Stylized Geometric Mouth
    mat_mouth = make_material("Shared_MouthMat", "#3E2119", roughness=0.58, metallic=0.02)
    bm_mouth = bmesh.new()
    # Central lip bar
    add_prism(
        bm_mouth,
        size_xyz=(0.0115, 0.0024, 0.0026),
        center_xyz=(0.0, -0.0304, 0.0305),
        mat_index=0,
    )
    # Angled corner accents for subtle confident grin
    for side_sign in (-1.0, 1.0):
        add_prism(
            bm_mouth,
            size_xyz=(0.0046, 0.0020, 0.0020),
            center_xyz=(side_sign * 0.0068, -0.0298, 0.0309 + mouth_smile * 0.0012),
            rot_xyz=(0.0, -side_sign * (0.28 * mouth_smile), side_sign * 0.14),
            mat_index=0,
        )
    link_bmesh(f"{skin_id}__Mouth", bm_mouth, [mat_mouth], parent=head_pivot, smooth=False)


def normalize_skin_height(root: bpy.types.Object, target_height: float = CHARACTER_TARGET_HEIGHT) -> float:
    """
    Measures the exact world-space vertical bounds of all descendant meshes under `root`,
    shifts the base flush to Z = 0.0 if needed, and bakes uniform scaling into every
    descendant's local location + vertex coordinates so the exported GLB has clean (1, 1, 1)
    scale and exact `target_height` across all skins.
    """
    bpy.context.view_layer.update()

    descendants: list[bpy.types.Object] = []

    def collect(obj: bpy.types.Object) -> None:
        for child in obj.children:
            descendants.append(child)
            collect(child)

    collect(root)

    min_z = float("inf")
    max_z = float("-inf")
    for obj in descendants:
        if obj.type != "MESH":
            continue
        for corner in obj.bound_box:
            world_pt = obj.matrix_world @ Vector(corner)
            min_z = min(min_z, world_pt.z)
            max_z = max(max_z, world_pt.z)

    raw_height = max_z - min_z
    if raw_height <= 1e-6:
        return 1.0

    # Shift direct children so waist base rests cleanly at Z = 0.0
    if abs(min_z) > 1e-5:
        for child in root.children:
            child.location.z -= min_z

    scale = target_height / raw_height

    # Bake uniform scale cleanly into all descendant local offsets and mesh vertices
    for obj in descendants:
        obj.location *= scale
        if obj.type == "MESH":
            for v in obj.data.vertices:
                v.co *= scale
            obj.data.update()

    bpy.context.view_layer.update()
    return scale


def build_skin(
    skin_id: str,
    skin_hex: str,
    jacket_hex: str,
    shirt_hex: str,
    trim_hex: str,
    accent_hex: str,
    accent_emission_hex: str,
    accent_emission_strength: float,
    style: str,
) -> bpy.types.Object:
    mat_skin = make_material(f"{skin_id}_SkinMat", skin_hex, roughness=0.68, metallic=0.02)
    mat_jacket = make_material(f"{skin_id}_JacketMat", jacket_hex, roughness=0.52, metallic=0.14)
    mat_shirt = make_material(f"{skin_id}_ShirtMat", shirt_hex, roughness=0.62, metallic=0.08)
    mat_trim = make_material(f"{skin_id}_TrimMat", trim_hex, roughness=0.24, metallic=0.92)
    mat_accent = make_material(
        f"{skin_id}_AccentMat",
        accent_hex,
        roughness=0.18,
        metallic=0.72,
        emission_hex=accent_emission_hex,
        emission_strength=accent_emission_strength,
    )
    mat_lens_dark = make_material(
        f"{skin_id}_LensMat",
        "#121A24" if style == "strategist" else "#6E4312",
        roughness=0.10,
        metallic=0.25,
        alpha=0.62,
    )
    mat_hair = make_material(
        f"{skin_id}_HairMat",
        "#111318" if style != "crown" else "#0F4538",
        roughness=0.72 if style != "crown" else 0.56,
        metallic=0.06 if style != "crown" else 0.14,
    )

    root = create_empty(f"Skin_{skin_id}", (0.0, 0.0, 0.0))
    torso_pivot = create_empty(f"{skin_id}__TorsoPivot", (0.0, 0.0, 0.0), parent=root)
    head_pivot = create_empty(f"{skin_id}__HeadPivot", (0.0, 0.0, 0.104), parent=torso_pivot)
    left_arm_pivot = create_empty(f"{skin_id}__LeftArmPivot", (-0.062, 0.0, 0.090), parent=torso_pivot)
    right_arm_pivot = create_empty(f"{skin_id}__RightArmPivot", (0.062, 0.0, 0.090), parent=torso_pivot)

    # 1. Sculpted Torso & Clothing Details
    bm_torso = bmesh.new()
    add_prism(
        bm_torso,
        size_xyz=(0.092, 0.056, 0.102),
        center_xyz=(0.0, 0.0, 0.051),
        taper_top_xy=(1.28, 1.12),
        mat_index=0,
    )
    add_prism(
        bm_torso,
        size_xyz=(0.036, 0.012, 0.064),
        center_xyz=(0.0, -0.029, 0.068),
        taper_top_xy=(1.15, 1.0),
        mat_index=1,
    )

    if style == "strategist":
        add_cylinder(
            bm_torso,
            radius_bottom=0.024,
            radius_top=0.023,
            depth=0.020,
            segments=8,
            center_xyz=(0.0, 0.0, 0.103),
            mat_index=0,
        )
        # Geometric gold V-chain + center diamond pendant
        add_prism(
            bm_torso,
            size_xyz=(0.036, 0.005, 0.0045),
            center_xyz=(-0.014, -0.035, 0.075),
            rot_xyz=(0.0, 0.62, 0.0),
            mat_index=2,
        )
        add_prism(
            bm_torso,
            size_xyz=(0.036, 0.005, 0.0045),
            center_xyz=(0.014, -0.035, 0.075),
            rot_xyz=(0.0, -0.62, 0.0),
            mat_index=2,
        )
        add_faceted_sphere(bm_torso, radius=0.0052, subdivisions=1, center_xyz=(0.0, -0.037, 0.061), mat_index=2)
    elif style == "crown":
        for side_x in (-0.024, 0.024):
            add_prism(
                bm_torso,
                size_xyz=(0.016, 0.010, 0.068),
                center_xyz=(side_x, -0.031, 0.070),
                rot_xyz=(0.0, -side_x * 6.5, 0.0),
                mat_index=2,
            )
        # Sculpted Kenyan brass collar necklace + diamond brooch
        add_cylinder(
            bm_torso,
            radius_bottom=0.023,
            radius_top=0.021,
            depth=0.006,
            segments=8,
            center_xyz=(0.0, -0.006, 0.098),
            mat_index=2,
        )
        add_faceted_sphere(bm_torso, radius=0.0068, subdivisions=1, center_xyz=(0.0, -0.036, 0.062), mat_index=2)
    elif style == "neon":
        add_cylinder(
            bm_torso,
            radius_bottom=0.032,
            radius_top=0.036,
            depth=0.024,
            segments=8,
            center_xyz=(0.0, 0.004, 0.104),
            mat_index=0,
        )
        for side_x in (-0.048, 0.048):
            add_prism(
                bm_torso,
                size_xyz=(0.026, 0.014, 0.006),
                center_xyz=(side_x, -0.004, 0.104),
                mat_index=3,
            )
        # Glowing chest telemetry bar
        add_prism(
            bm_torso,
            size_xyz=(0.026, 0.004, 0.004),
            center_xyz=(0.0, -0.0355, 0.078),
            mat_index=3,
        )
    else:  # savanna
        for side_x in (-0.025, 0.025):
            add_prism(
                bm_torso,
                size_xyz=(0.018, 0.010, 0.068),
                center_xyz=(side_x, -0.031, 0.069),
                rot_xyz=(0.0, -side_x * 6.0, 0.0),
                mat_index=0,
            )
        # Crisp warm necktie + brass pocket square
        add_prism(
            bm_torso,
            size_xyz=(0.009, 0.005, 0.044),
            center_xyz=(0.0, -0.035, 0.070),
            taper_top_xy=(0.75, 1.0),
            mat_index=2,
        )
        add_prism(
            bm_torso,
            size_xyz=(0.014, 0.006, 0.009),
            center_xyz=(0.032, -0.033, 0.066),
            mat_index=2,
        )

    link_bmesh(
        f"{skin_id}__Torso",
        bm_torso,
        [mat_jacket, mat_shirt, mat_trim, mat_accent],
        parent=torso_pivot,
        smooth=False,
    )

    # 2. Articulated 3-Segment Arms (UpperArm -> ElbowPivot -> Forearm -> WristPivot -> Hand)
    build_articulated_arm(skin_id, "Left", left_arm_pivot, mat_jacket, mat_skin, mat_trim)
    build_articulated_arm(skin_id, "Right", right_arm_pivot, mat_jacket, mat_skin, mat_trim)

    # 3. Head + Stylized Facial Features
    brow_tilt = {"strategist": -0.08, "crown": 0.06, "neon": -0.14, "savanna": 0.04}[style]
    mouth_smile = {"strategist": 0.5, "crown": 1.0, "neon": 0.3, "savanna": 1.0}[style]
    build_shared_head_and_face(skin_id, head_pivot, mat_skin, mat_hair, brow_tilt, mouth_smile)

    # 4. Signature Hair / Headwear + Upgraded Hollow Eyewear / Accessories
    bm_hair = bmesh.new()
    bm_accent = bmesh.new()
    accent_materials: list[bpy.types.Material] = [mat_accent, mat_lens_dark, mat_trim]

    if style == "strategist":
        # Angular geometric high-top fade with side-fade bevel
        add_prism(
            bm_hair,
            size_xyz=(0.056, 0.060, 0.028),
            center_xyz=(0.0, 0.003, 0.075),
            taper_top_xy=(1.08, 1.04),
            mat_index=0,
        )
        # Oversized hollow brass aviator frames + dark translucent lenses + bridge + side temples
        aviator_outline = [
            (-0.0115, 0.0068),
            (0.0115, 0.0068),
            (0.0125, -0.0010),
            (0.0072, -0.0085),
            (-0.0055, -0.0085),
            (-0.0120, -0.0010),
        ]
        add_hollow_lens_frame(
            bm_accent,
            outer_pts_xz=aviator_outline,
            inner_scale=0.78,
            center_xyz=(-0.0135, -0.0342, 0.0468),
            depth_y=0.0034,
            frame_mat_index=0,
            lens_mat_index=1,
            rot_xyz=(0.0, 0.0, -0.08),
        )
        add_hollow_lens_frame(
            bm_accent,
            outer_pts_xz=[(-x, z) for x, z in reversed(aviator_outline)],
            inner_scale=0.78,
            center_xyz=(0.0135, -0.0342, 0.0468),
            depth_y=0.0034,
            frame_mat_index=0,
            lens_mat_index=1,
            rot_xyz=(0.0, 0.0, 0.08),
        )
        # Double aviator bridge
        add_prism(bm_accent, size_xyz=(0.012, 0.0028, 0.0022), center_xyz=(0.0, -0.0345, 0.0518), mat_index=0)
        add_prism(bm_accent, size_xyz=(0.009, 0.0024, 0.0020), center_xyz=(0.0, -0.0342, 0.0484), mat_index=0)
        # Side temples extending cleanly back to the ears
        for sx in (-0.0258, 0.0258):
            add_prism(
                bm_accent,
                size_xyz=(0.0024, 0.036, 0.0026),
                center_xyz=(sx, -0.0165, 0.0492),
                mat_index=0,
            )

    elif style == "crown":
        # Sculpted multi-tiered Kenyan geometric headwrap / crown
        add_cylinder(
            bm_hair,
            radius_bottom=0.032,
            radius_top=0.0365,
            depth=0.030,
            segments=8,
            center_xyz=(0.0, 0.004, 0.072),
            rot_xyz=(0.14, 0.0, 0.0),
            mat_index=0,
        )
        add_faceted_sphere(
            bm_hair,
            radius=0.025,
            subdivisions=1,
            center_xyz=(0.0, 0.013, 0.087),
            scale_xyz=(1.22, 0.96, 0.78),
            mat_index=0,
        )
        # Sculpted side wrap pleats
        for sx in (-0.024, 0.024):
            add_prism(
                bm_hair,
                size_xyz=(0.012, 0.038, 0.014),
                center_xyz=(sx, 0.005, 0.074),
                rot_xyz=(0.12, sx * 6.0, 0.0),
                mat_index=0,
            )
        # Golden geometric headband crest + diamond drop earrings
        add_cylinder(
            bm_accent,
            radius_bottom=0.0338,
            radius_top=0.0344,
            depth=0.0068,
            segments=8,
            center_xyz=(0.0, 0.001, 0.062),
            rot_xyz=(0.12, 0.0, 0.0),
            mat_index=0,
        )
        add_faceted_sphere(bm_accent, radius=0.0072, subdivisions=1, center_xyz=(0.0, -0.0335, 0.063), mat_index=0)
        for sx in (-0.0315, 0.0315):
            add_faceted_sphere(
                bm_accent,
                radius=0.0062,
                subdivisions=1,
                center_xyz=(sx, 0.0, 0.030),
                scale_xyz=(0.75, 0.75, 1.35),
                mat_index=0,
            )

    elif style == "neon":
        # Swept low-poly locks silhouette
        add_faceted_sphere(
            bm_hair,
            radius=0.032,
            subdivisions=1,
            center_xyz=(0.0, 0.006, 0.065),
            scale_xyz=(1.04, 1.12, 0.82),
            mat_index=0,
        )
        for sx in (-0.022, -0.008, 0.008, 0.022):
            add_prism(
                bm_hair,
                size_xyz=(0.011, 0.014, 0.038),
                center_xyz=(sx, 0.024, 0.044),
                rot_xyz=(0.25, 0.0, 0.0),
                mat_index=0,
            )
        # Sleek wraparound cyber visor (dark housing frame + glowing reactive center strip + side arms)
        add_prism(
            bm_accent,
            size_xyz=(0.056, 0.009, 0.0135),
            center_xyz=(0.0, -0.0325, 0.0478),
            taper_top_xy=(0.94, 0.9),
            mat_index=0,
        )
        for sx in (-0.0285, 0.0285):
            add_prism(
                bm_accent,
                size_xyz=(0.004, 0.034, 0.006),
                center_xyz=(sx, -0.0155, 0.0480),
                mat_index=2,
            )

    else:  # savanna
        # Tilted low-poly trilby hat (shaped brim + pinched crown)
        add_cylinder(
            bm_hair,
            radius_bottom=0.052,
            radius_top=0.050,
            depth=0.0048,
            segments=10,
            center_xyz=(0.003, 0.002, 0.067),
            rot_xyz=(0.08, -0.10, 0.0),
            scale_xyz=(1.02, 1.12, 1.0),
            mat_index=0,
        )
        add_cylinder(
            bm_hair,
            radius_bottom=0.031,
            radius_top=0.023,
            depth=0.030,
            segments=8,
            center_xyz=(0.004, 0.004, 0.082),
            rot_xyz=(0.08, -0.10, 0.0),
            mat_index=0,
        )
        # Brass hatband
        add_cylinder(
            bm_accent,
            radius_bottom=0.0322,
            radius_top=0.0312,
            depth=0.0055,
            segments=8,
            center_xyz=(0.0035, 0.003, 0.071),
            rot_xyz=(0.08, -0.10, 0.0),
            mat_index=0,
        )
        # Hollow 10-sided round brass eyeglasses + warm amber translucent lenses + bridge + temples
        round_pts = [
            (0.0102 * math.cos(2.0 * math.pi * i / 10.0), 0.0102 * math.sin(2.0 * math.pi * i / 10.0))
            for i in range(10)
        ]
        for sx in (-0.0128, 0.0128):
            add_hollow_lens_frame(
                bm_accent,
                outer_pts_xz=round_pts,
                inner_scale=0.76,
                center_xyz=(sx, -0.0340, 0.0472),
                depth_y=0.0032,
                frame_mat_index=0,
                lens_mat_index=1,
            )
        add_prism(bm_accent, size_xyz=(0.007, 0.0026, 0.0024), center_xyz=(0.0, -0.0342, 0.0480), mat_index=0)
        for sx in (-0.0245, 0.0245):
            add_prism(
                bm_accent,
                size_xyz=(0.0024, 0.035, 0.0024),
                center_xyz=(sx, -0.0165, 0.0480),
                mat_index=0,
            )

    link_bmesh(f"{skin_id}__Hair", bm_hair, [mat_hair], parent=head_pivot, smooth=False)
    link_bmesh(f"{skin_id}__Accent", bm_accent, accent_materials, parent=head_pivot, smooth=False)

    # 5. Bake exact normalized height (0.205m) BEFORE placing final standardized anchors
    normalize_skin_height(root, CHARACTER_TARGET_HEIGHT)

    # 6. Standardized Interaction Attachment Anchors (in Blender Z-up; Y=-front -> glTF +Z)
    create_empty(f"{skin_id}__SeatAnchor", (0.0, 0.0, 0.0), parent=root)
    create_empty(f"{skin_id}__CardFanAnchor", (0.0, -0.088, 0.072), parent=root)
    create_empty(f"{skin_id}__ReactionAnchor", (0.068, -0.015, CHARACTER_TARGET_HEIGHT + 0.018), parent=root)
    create_empty(f"{skin_id}__NameplateAnchor", (0.0, 0.0, CHARACTER_TARGET_HEIGHT + 0.032), parent=root)

    return root


def build_all_characters(arrange_side_by_side: bool = False) -> list[bpy.types.Object]:
    roots = [
        build_skin(
            skin_id="nairobi_gold",
            skin_hex="#7A4F34",
            jacket_hex="#151820",
            shirt_hex="#232933",
            trim_hex="#C49A52",
            accent_hex="#E6C987",
            accent_emission_hex="#E6C987",
            accent_emission_strength=0.45,
            style="strategist",
        ),
        build_skin(
            skin_id="kitenge_crown",
            skin_hex="#694029",
            jacket_hex="#123B32",
            shirt_hex="#1B1F26",
            trim_hex="#D4A95B",
            accent_hex="#F5C451",
            accent_emission_hex="#E6C987",
            accent_emission_strength=0.55,
            style="crown",
        ),
        build_skin(
            skin_id="westlands_neon",
            skin_hex="#87593C",
            jacket_hex="#141923",
            shirt_hex="#1F2937",
            trim_hex="#38BDF8",
            accent_hex="#38BDF8",
            accent_emission_hex="#38BDF8",
            accent_emission_strength=1.55,
            style="neon",
        ),
        build_skin(
            skin_id="savanna_brass",
            skin_hex="#5E3924",
            jacket_hex="#2D2018",
            shirt_hex="#E2D5BE",
            trim_hex="#C49A52",
            accent_hex="#FFB020",
            accent_emission_hex="#FFB020",
            accent_emission_strength=0.50,
            style="savanna",
        ),
    ]

    if arrange_side_by_side:
        spacing = 0.24
        offset = -spacing * (len(roots) - 1) * 0.5
        for idx, root in enumerate(roots):
            root.location = (offset + idx * spacing, 0.0, 0.0)

    return roots


def export_characters(
    output_path: Path = OUTPUT_GLB,
    arrange_side_by_side: bool = False,
) -> Path:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    roots = build_all_characters(arrange_side_by_side=arrange_side_by_side)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(output_path),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=False,
        export_normals=True,
    )

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    verts = sum(len(o.data.vertices) for o in meshes)
    polys = sum(len(o.data.polygons) for o in meshes)
    size_kb = output_path.stat().st_size / 1024.0
    print(
        f"Exported {output_path} ({size_kb:.1f} KB | {verts} verts | {polys} polys | {len(roots)} skins | height={CHARACTER_TARGET_HEIGHT:.3f}m)"
    )
    return output_path


def main() -> None:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    export_characters(OUTPUT_GLB, arrange_side_by_side=False)
    if "--preview-lineup" in args:
        export_characters(PREVIEW_LINEUP_GLB, arrange_side_by_side=True)


if __name__ == "__main__":
    main()