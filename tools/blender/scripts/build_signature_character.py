# pyright: reportMissingModuleSource=false
"""
KADI Signature Character Builder V3 (`Skin_custom_signature`)
-------------------------------------------------------------
Reuses the exact flat-shaded low-poly chassis, articulated 3-segment arms,
0.205m height normalization, and 27-node rig contract from `generate_characters.py`
so `Signature Monarch` belongs seamlessly to the Nairobi Lounge roster while
preserving likeness details from `profile2.png`:
  - Tall open forehead with subtle vertical forehead scar facet
  - Solid watertight faceted Afro-crop hair (high curved hairline, tapered sides, full back nape)
  - Calm lidded almond eyes & natural low-arched eyebrows
  - Integrated faceted nose, full cheeks, rounded jaw & warm two-tone closed smile
  - Subtle mustache & solid close-cropped chin beard hugging the lower jaw
  - Tailored midnight-navy blazer, open white dress shirt with skin V & collar wings,
    white sleeve cuffs, notched lapels & circular brushed-brass lapel pin

Standalone run (with optional reference & .blend save):
  blender -b --python tools/blender/scripts/build_signature_character.py -- ^
    --ref tools/blender/references/profile2.png ^
    --save-blend tools/blender/custom_signature.blend

Validated pipeline run:
  blender -b --python tools/blender/scripts/export_assets.py -- --only signature
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path
from typing import Iterable

import bmesh
import bpy
from mathutils import Euler, Vector

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import generate_characters as gc  # noqa: E402

SKIN_ID = "custom_signature"
ROOT_NAME = f"Skin_{SKIN_ID}"
REPO_ROOT = SCRIPTS_DIR.parents[2]
DEFAULT_OUTPUT_GLB = (
    REPO_ROOT / "apps" / "web" / "public" / "models" / "characters" / f"{SKIN_ID}.glb"
)

# Shared cranium proportions (local to HeadPivot at Z = 0.104m)
HEAD_CENTER = Vector((0.0, -0.002, 0.0445))
HEAD_RADIUS = 0.0310
HEAD_RX = HEAD_RADIUS * 0.94
HEAD_RY = HEAD_RADIUS * 0.96
HEAD_RZ = HEAD_RADIUS * 1.11


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description="Build KADI signature character GLB (V3)")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUTPUT_GLB, help="Output GLB filepath")
    parser.add_argument(
        "--ref",
        type=Path,
        default=None,
        help="Optional front portrait reference image (placed on non-exported helper empty)",
    )
    parser.add_argument(
        "--save-blend",
        type=Path,
        default=None,
        help="Optional .blend filepath to save for manual Blender inspection/sculpting",
    )
    return parser.parse_args(argv)


def shape_cranium_point(nx: float, ny: float, nz: float) -> Vector:
    """
    Maps unit-sphere direction (nx, ny, nz) onto the signature character's
    faceted cranium contour (tall broad forehead, full cheeks, rounded jaw).
    """
    x = nx * HEAD_RX
    y = ny * HEAD_RY
    z = nz * HEAD_RZ

    # Broad, tall open forehead without narrowing early
    if nz > 0.14:
        fh_t = min(1.0, (nz - 0.14) / 0.60)
        x *= 1.0 + 0.045 * math.sin(fh_t * math.pi)
        if ny < -0.20:
            y += 0.0010 * fh_t * abs(ny)

    # Full natural cheeks in mid-lower face
    if -0.46 < nz < 0.06 and ny < 0.15:
        cheek_t = math.exp(-(((nz + 0.20) / 0.28) ** 2))
        x *= 1.0 + 0.068 * cheek_t * min(1.0, abs(nx) / 0.55)
        if ny < -0.25:
            y -= 0.0014 * cheek_t * abs(nx)

    # Gentle rounded jaw & chin (keeps warm rounded portrait contour)
    if nz < -0.26:
        jaw_t = min(1.0, (-0.26 - nz) / 0.74)
        x *= 1.0 - 0.11 * (jaw_t ** 1.55)
        if ny < 0.0:
            chin_center = max(0.0, 1.0 - (abs(nx) / 0.55) ** 2)
            y -= 0.0014 * jaw_t * chin_center

    # Subtle cranium depth at back
    if ny > 0.20 and nz > -0.10:
        y *= 1.05

    return Vector((x, y, z)) + HEAD_CENTER


def hairline_min_nz(dx: float, dy: float) -> float:
    """
    Smooth hairline latitude around the head (dy = -1 is front forehead,
    dy = +1 is back nape, |dx| = 1 are temples/ears).
    """
    # High gently curved forehead hairline exposing tall open forehead
    if dy <= -0.35:
        return 0.44 - 0.11 * (dx * dx)

    # Clean tapered side-temple fade ahead of ears
    if dy <= 0.12:
        t = (dy + 0.35) / 0.47
        front_edge = 0.44 - 0.11 * (dx * dx)
        ear_edge = 0.06
        return front_edge * (1.0 - t) + ear_edge * t

    # Smooth continuous descent from behind ears down to the back nape
    t_back = min(1.0, (dy - 0.12) / 0.88)
    return 0.06 * (1.0 - t_back) + (-0.34) * t_back


def build_signature_torso(
    torso_pivot: bpy.types.Object,
    mat_jacket: bpy.types.Material,
    mat_shirt: bpy.types.Material,
    mat_lapel: bpy.types.Material,
    mat_skin: bpy.types.Material,
    mat_brass: bpy.types.Material,
    mat_pin_inner: bpy.types.Material,
) -> bpy.types.Object:
    """
    Tailored midnight-navy blazer built on the exact `generate_characters.py`
    trapezoidal torso footprint so shoulder line, waist seat, and chest plane
    align cleanly with all other skins with zero clipping.
    """
    bm = bmesh.new()

    # 1. Core blazer torso (exact shared KADI torso geometry)
    gc.add_prism(
        bm,
        size_xyz=(0.092, 0.056, 0.102),
        center_xyz=(0.0, 0.0, 0.051),
        taper_top_xy=(1.28, 1.12),
        mat_index=0,
    )

    # 2. Crisp white dress shirt front (cleanly proud of blazer front plane, zero Z-fighting)
    gc.add_prism(
        bm,
        size_xyz=(0.036, 0.012, 0.078),
        center_xyz=(0.0, -0.0295, 0.063),
        taper_top_xy=(1.18, 1.0),
        mat_index=1,
    )

    # 3. Open-collar upper-chest skin V (matches relaxed open top button in portrait)
    v_verts = [
        bm.verts.new(Vector((-0.0135, -0.0342, 0.1025))),
        bm.verts.new(Vector((0.0135, -0.0342, 0.1025))),
        bm.verts.new(Vector((0.0, -0.0362, 0.0785))),
        bm.verts.new(Vector((-0.0135, -0.0305, 0.1025))),
        bm.verts.new(Vector((0.0135, -0.0305, 0.1025))),
        bm.verts.new(Vector((0.0, -0.0315, 0.0785))),
    ]
    v_faces = [
        bm.faces.new((v_verts[0], v_verts[1], v_verts[2])),
        bm.faces.new((v_verts[5], v_verts[4], v_verts[3])),
        bm.faces.new((v_verts[0], v_verts[3], v_verts[4], v_verts[1])),
        bm.faces.new((v_verts[1], v_verts[4], v_verts[5], v_verts[2])),
        bm.faces.new((v_verts[2], v_verts[5], v_verts[3], v_verts[0])),
    ]
    for f in v_faces:
        f.material_index = 3

    # 4. Outward-draped crisp white dress shirt collar wings
    for side in (-1.0, 1.0):
        gc.add_prism(
            bm,
            size_xyz=(0.0175, 0.0052, 0.0165),
            center_xyz=(side * 0.0195, -0.0348, 0.0955),
            rot_xyz=(0.14, side * 0.44, side * -0.14),
            taper_top_xy=(0.82, 0.90),
            mat_index=1,
        )

    # 5. Seamless tailored notched navy blazer lapels framing the shirt V
    for side in (-1.0, 1.0):
        # Main lower lapel sweeping down toward waist center
        gc.add_prism(
            bm,
            size_xyz=(0.0185, 0.010, 0.074),
            center_xyz=(side * 0.0245, -0.0332, 0.062),
            rot_xyz=(0.0, side * -0.155, 0.0),
            taper_top_xy=(1.08, 1.0),
            mat_index=2,
        )
        # Upper collar lapel notch accent
        gc.add_prism(
            bm,
            size_xyz=(0.0145, 0.009, 0.019),
            center_xyz=(side * 0.0295, -0.0324, 0.091),
            rot_xyz=(0.0, side * -0.26, 0.0),
            mat_index=2,
        )

    # 6. Circular brushed-brass & navy signature lapel pin (wearer's left lapel = +X)
    pin_x, pin_y, pin_z = 0.0285, -0.0388, 0.068
    gc.add_cylinder(
        bm,
        radius_bottom=0.0052,
        radius_top=0.0052,
        depth=0.0020,
        segments=14,
        center_xyz=(pin_x, pin_y, pin_z),
        rot_xyz=(math.pi * 0.5, 0.0, 0.0),
        mat_index=4,
    )
    gc.add_cylinder(
        bm,
        radius_bottom=0.0036,
        radius_top=0.0036,
        depth=0.0012,
        segments=12,
        center_xyz=(pin_x, pin_y - 0.0007, pin_z),
        rot_xyz=(math.pi * 0.5, 0.0, 0.0),
        mat_index=5,
    )
    gc.add_prism(
        bm,
        size_xyz=(0.0044, 0.0012, 0.0020),
        center_xyz=(pin_x, pin_y - 0.0013, pin_z),
        mat_index=4,
    )

    return gc.link_bmesh(
        f"{SKIN_ID}__Torso",
        bm,
        [mat_jacket, mat_shirt, mat_lapel, mat_skin, mat_brass, mat_pin_inner],
        parent=torso_pivot,
        smooth=False,
    )


def build_signature_head_and_face(
    head_pivot: bpy.types.Object,
    mat_skin: bpy.types.Material,
    mat_scar: bpy.types.Material,
    mat_eyelid: bpy.types.Material,
    mat_brow: bpy.types.Material,
    mat_upper_lip: bpy.types.Material,
    mat_lower_lip: bpy.types.Material,
    mat_mustache: bpy.types.Material,
) -> None:
    """
    Crisp faceted low-poly head, calm lidded almond eyes, low-arched eyebrows,
    subtle vertical forehead scar, fuller sculpted nose, and warm closed smile.
    """
    # 1. Head (__Head): neck + sculpted faceted cranium + nose + ears + subtle forehead scar
    bm_head = bmesh.new()

    # Shared KADI neck proportions (short, grounded, never giraffe-long)
    gc.add_cylinder(
        bm_head,
        radius_bottom=0.0160,
        radius_top=0.0142,
        depth=0.024,
        segments=8,
        center_xyz=(0.0, 0.0, 0.008),
        mat_index=0,
    )

    # Faceted cranium (subdivisions=2 icosphere contoured to portrait proportions)
    cranium_res = bmesh.ops.create_icosphere(bm_head, subdivisions=2, radius=1.0)
    cranium_verts = cranium_res["verts"]
    for v in cranium_verts:
        n = v.co.normalized()
        v.co = shape_cranium_point(n.x, n.y, n.z)
    cranium_set = set(cranium_verts)
    for f in bm_head.faces:
        if all(v in cranium_set for v in f.verts):
            f.material_index = 0

    # Integrated faceted nose (smooth bridge + fuller rounded tip & soft nostril wings)
    gc.add_prism(
        bm_head,
        size_xyz=(0.0064, 0.0068, 0.0105),
        center_xyz=(0.0, -0.0308, 0.0412),
        taper_top_xy=(0.68, 0.56),
        mat_index=0,
    )
    gc.add_prism(
        bm_head,
        size_xyz=(0.0106, 0.0056, 0.0048),
        center_xyz=(0.0, -0.0314, 0.0372),
        taper_top_xy=(0.76, 0.80),
        mat_index=0,
    )

    # Mid-set sculpted ears
    for side in (-1.0, 1.0):
        gc.add_prism(
            bm_head,
            size_xyz=(0.0058, 0.0092, 0.0128),
            center_xyz=(side * 0.0294, 0.001, 0.0425),
            rot_xyz=(0.0, side * 0.08, side * -0.12),
            mat_index=0,
        )

    # Subtle vertical forehead scar facet (viewer's left of center = -X)
    gc.add_prism(
        bm_head,
        size_xyz=(0.0014, 0.0010, 0.0076),
        center_xyz=(-0.0044, -0.0298, 0.0568),
        rot_xyz=(-0.18, 0.0, 0.06),
        mat_index=1,
    )

    gc.link_bmesh(
        f"{SKIN_ID}__Head",
        bm_head,
        [mat_skin, mat_scar],
        parent=head_pivot,
        smooth=False,
    )

    # 2. Calm Lidded Almond Eyes (__Eyes)
    mat_sclera = gc.make_material("Shared_EyeScleraMat", "#EFECE4", roughness=0.25, metallic=0.0)
    mat_pupil = gc.make_material("Shared_EyePupilMat", "#121318", roughness=0.14, metallic=0.08)
    mat_spec = gc.make_material(
        "Shared_EyeHighlightMat",
        "#FFFFFF",
        roughness=0.10,
        metallic=0.0,
        emission_hex="#FFFFFF",
        emission_strength=0.45,
    )

    bm_eyes = bmesh.new()
    eye_z = 0.0442  # Slightly lower than default 0.0472 to highlight the tall open forehead
    for sx in (-0.0108, 0.0108):
        # Sclera almond prism
        gc.add_prism(
            bm_eyes,
            size_xyz=(0.0098, 0.0026, 0.0050),
            center_xyz=(sx, -0.0300, eye_z),
            rot_xyz=(0.0, 0.0, sx * 6.5),
            taper_top_xy=(0.90, 1.0),
            mat_index=0,
        )
        # Larger warm dark iris (calm gaze, not startled)
        gc.add_prism(
            bm_eyes,
            size_xyz=(0.0054, 0.0022, 0.0046),
            center_xyz=(sx * 0.97, -0.0310, eye_z - 0.0001),
            rot_xyz=(0.0, 0.0, sx * 6.5),
            mat_index=1,
        )
        # Crisp bright catchlight dot
        gc.add_prism(
            bm_eyes,
            size_xyz=(0.0015, 0.0012, 0.0015),
            center_xyz=(sx * 0.97 - 0.0012, -0.0319, eye_z + 0.0010),
            mat_index=2,
        )
        # Faceted upper eyelid hood resting cleanly across top of iris
        gc.add_prism(
            bm_eyes,
            size_xyz=(0.0110, 0.0034, 0.0022),
            center_xyz=(sx, -0.0309, eye_z + 0.0023),
            rot_xyz=(0.12, 0.0, sx * 7.5),
            taper_top_xy=(0.88, 0.85),
            mat_index=3,
        )
        # Soft lower eyelid rim
        gc.add_prism(
            bm_eyes,
            size_xyz=(0.0098, 0.0024, 0.0013),
            center_xyz=(sx, -0.0305, eye_z - 0.0026),
            rot_xyz=(0.0, 0.0, sx * 5.5),
            mat_index=3,
        )

    gc.link_bmesh(
        f"{SKIN_ID}__Eyes",
        bm_eyes,
        [mat_sclera, mat_pupil, mat_spec, mat_eyelid],
        parent=head_pivot,
        smooth=False,
    )

    # 3. Articulated Eyebrows (__EyebrowsPivot + __Eyebrows)
    brows_pivot = gc.create_empty(
        f"{SKIN_ID}__EyebrowsPivot",
        location=(0.0, -0.0310, 0.0512),
        parent=head_pivot,
    )
    bm_brows = bmesh.new()
    for side in (-1.0, 1.0):
        gc.add_prism(
            bm_brows,
            size_xyz=(0.0114, 0.0024, 0.0022),
            center_xyz=(side * 0.0110, 0.0, 0.0),
            rot_xyz=(0.0, side * 0.05, side * 0.12),
            taper_top_xy=(0.92, 1.0),
            mat_index=0,
        )
    gc.link_bmesh(
        f"{SKIN_ID}__Eyebrows",
        bm_brows,
        [mat_brow],
        parent=brows_pivot,
        smooth=False,
    )

    # 4. Wide Warm Closed-Mouth Smile + Subtle Mustache (__Mouth)
    bm_mouth = bmesh.new()
    # Darker espresso upper lip
    gc.add_prism(
        bm_mouth,
        size_xyz=(0.0148, 0.0024, 0.0021),
        center_xyz=(0.0, -0.0304, 0.0298),
        taper_top_xy=(0.88, 1.0),
        mat_index=0,
    )
    # Fuller warm mauve-brown lower lip
    gc.add_prism(
        bm_mouth,
        size_xyz=(0.0138, 0.0030, 0.0027),
        center_xyz=(0.0, -0.0305, 0.0274),
        taper_top_xy=(1.04, 1.0),
        mat_index=1,
    )
    # Gently lifted smile corners
    for side in (-1.0, 1.0):
        gc.add_prism(
            bm_mouth,
            size_xyz=(0.0044, 0.0020, 0.0018),
            center_xyz=(side * 0.0082, -0.0295, 0.0296),
            rot_xyz=(0.0, -side * 0.24, side * 0.26),
            mat_index=0,
        )
    # Subtle natural upper-lip mustache contour
    gc.add_prism(
        bm_mouth,
        size_xyz=(0.0156, 0.0016, 0.0016),
        center_xyz=(0.0, -0.0301, 0.0318),
        taper_top_xy=(0.90, 1.0),
        mat_index=2,
    )

    gc.link_bmesh(
        f"{SKIN_ID}__Mouth",
        bm_mouth,
        [mat_upper_lip, mat_lower_lip, mat_mustache],
        parent=head_pivot,
        smooth=False,
    )


def build_watertight_afro_hair(
    head_pivot: bpy.types.Object,
    mat_hair: bpy.types.Material,
) -> bpy.types.Object:
    """
    Single watertight, flat-shaded low-poly Afro-crop hair volume hugging the
    exact cranium surface: high curved forehead hairline, clean tapered side
    fades, full continuous back-of-head coverage down to the nape (zero gaps
    or dots), and subtle faceted crown texture.
    """
    bm = bmesh.new()
    u_segs = 20
    v_levels = (0.0, 0.08, 0.24, 0.44, 0.65, 0.84)

    rings: list[list[bmesh.types.BMVert]] = []
    for v_idx, t in enumerate(v_levels):
        ring: list[bmesh.types.BMVert] = []
        for u in range(u_segs):
            theta = 2.0 * math.pi * u / float(u_segs)
            dx = math.cos(theta)
            dy = math.sin(theta)

            min_nz = hairline_min_nz(dx, dy)
            # Smooth rise from hairline up toward crown pole (nz -> 0.96)
            nz = min_nz + (0.955 - min_nz) * t
            horiz = math.sqrt(max(0.0, 1.0 - nz * nz))
            nx = dx * horiz
            ny = dy * horiz

            base_pt = shape_cranium_point(nx, ny, nz)
            out_dir = (base_pt - HEAD_CENTER).normalized()

            if v_idx == 0:
                # Tuck hairline base slightly inside the cranium so zero gap ever shows
                offset = -0.0012
            else:
                # Close-cropped fade on sides & nape; fuller rounded Afro volume on crown
                crown_weight = max(0.0, min(1.0, (nz - 0.36) / 0.56))
                base_thickness = 0.0020 + 0.0056 * (crown_weight ** 0.85)
                if v_idx == 1:
                    base_thickness *= 0.82

                # Deterministic subtle low-poly Afro coil texture across crown (zero gaps)
                coil_bump = (
                    math.sin(u * 2.7 + v_idx * 1.9) * math.cos(u * 1.5 - v_idx * 2.3)
                    * (0.00095 if crown_weight > 0.2 else 0.00025)
                )
                offset = base_thickness + coil_bump

            pt = base_pt + out_dir * offset
            # Extra crown lift at the top silhouette matching portrait hair height
            if v_idx >= 3 and nz > 0.45:
                pt.z += 0.0026 * ((nz - 0.45) / 0.55)
            ring.append(bm.verts.new(pt))
        rings.append(ring)

    # Connect quad strips from hairline up to top ring
    for v_idx in range(len(rings) - 1):
        r0 = rings[v_idx]
        r1 = rings[v_idx + 1]
        for u in range(u_segs):
            u_nxt = (u + 1) % u_segs
            bm.faces.new((r0[u], r0[u_nxt], r1[u_nxt], r1[u]))

    # Close crown apex smoothly
    top_pt = shape_cranium_point(0.0, 0.0, 1.0) + Vector((0.0, 0.0, 0.0098))
    top_pole = bm.verts.new(top_pt)
    top_ring = rings[-1]
    for u in range(u_segs):
        u_nxt = (u + 1) % u_segs
        bm.faces.new((top_ring[u], top_ring[u_nxt], top_pole))

    # Close bottom opening inside head so mesh is 100% manifold & outward normals are exact
    inner_anchor = bm.verts.new(HEAD_CENTER + Vector((0.0, 0.002, 0.0)))
    bot_ring = rings[0]
    for u in range(u_segs):
        u_nxt = (u + 1) % u_segs
        bm.faces.new((bot_ring[u_nxt], bot_ring[u], inner_anchor))

    return gc.link_bmesh(
        f"{SKIN_ID}__Hair",
        bm,
        [mat_hair],
        parent=head_pivot,
        smooth=False,
    )


def build_sculpted_chin_beard(
    head_pivot: bpy.types.Object,
    mat_beard: bpy.types.Material,
) -> bpy.types.Object:
    """
    Clean, watertight, close-cropped faceted chin beard hugging the lower jaw
    rim (exported as `<id>__Accent` under HeadPivot to satisfy the exact
    27-node KADI character contract).
    """
    bm = bmesh.new()
    u_steps = 11
    nz_rows = (-0.95, -0.84, -0.73)

    outer_grid: list[list[bmesh.types.BMVert]] = []
    inner_grid: list[list[bmesh.types.BMVert]] = []

    for row_idx, nz in enumerate(nz_rows):
        outer_row: list[bmesh.types.BMVert] = []
        inner_row: list[bmesh.types.BMVert] = []
        horiz_r = math.sqrt(max(0.02, 1.0 - nz * nz))
        # Taper horizontal span slightly at very bottom of chin
        max_angle = 0.88 if row_idx == 1 else (0.76 if row_idx == 2 else 0.62)

        for u in range(u_steps):
            frac = (u / float(u_steps - 1)) * 2.0 - 1.0  # -1..+1
            ang = -math.pi * 0.5 + frac * max_angle
            nx = math.cos(ang) * horiz_r
            ny = math.sin(ang) * horiz_r

            base_pt = shape_cranium_point(nx, ny, nz)
            out_dir = (base_pt - HEAD_CENTER).normalized()

            # Taper beard thickness smoothly toward the cheek edges
            edge_taper = max(0.25, 1.0 - (frac * frac) * 0.72)
            protrusion = (0.0018 if row_idx == 1 else 0.0012) * edge_taper
            outer_row.append(bm.verts.new(base_pt + out_dir * protrusion))
            inner_row.append(bm.verts.new(base_pt - out_dir * 0.0014))

        outer_grid.append(outer_row)
        inner_grid.append(inner_row)

    # Outer & inner faces
    for r in range(len(nz_rows) - 1):
        for u in range(u_steps - 1):
            bm.faces.new(
                (outer_grid[r][u], outer_grid[r][u + 1], outer_grid[r + 1][u + 1], outer_grid[r + 1][u])
            )
            bm.faces.new(
                (inner_grid[r][u + 1], inner_grid[r][u], inner_grid[r + 1][u], inner_grid[r + 1][u + 1])
            )

    # Cap top & bottom rims
    for u in range(u_steps - 1):
        bm.faces.new(
            (outer_grid[-1][u], outer_grid[-1][u + 1], inner_grid[-1][u + 1], inner_grid[-1][u])
        )
        bm.faces.new(
            (inner_grid[0][u], inner_grid[0][u + 1], outer_grid[0][u + 1], outer_grid[0][u])
        )

    # Cap left & right ends
    for r in range(len(nz_rows) - 1):
        bm.faces.new(
            (inner_grid[r][0], outer_grid[r][0], outer_grid[r + 1][0], inner_grid[r + 1][0])
        )
        bm.faces.new(
            (outer_grid[r][-1], inner_grid[r][-1], inner_grid[r + 1][-1], outer_grid[r + 1][-1])
        )

    return gc.link_bmesh(
        f"{SKIN_ID}__Accent",
        bm,
        [mat_beard],
        parent=head_pivot,
        smooth=False,
    )


def build_signature_skin() -> bpy.types.Object:
    """Constructs the complete normalized `Skin_custom_signature` hierarchy in the active scene."""
    mat_skin = gc.make_material(f"{SKIN_ID}_SkinMat", "#5B3623", roughness=0.66, metallic=0.02)
    mat_scar = gc.make_material(f"{SKIN_ID}_ScarMat", "#6D442E", roughness=0.64, metallic=0.02)
    mat_eyelid = gc.make_material(f"{SKIN_ID}_EyelidMat", "#492A1B", roughness=0.68, metallic=0.02)
    mat_hair = gc.make_material(f"{SKIN_ID}_HairMat", "#141317", roughness=0.84, metallic=0.04)
    mat_brow = gc.make_material(f"{SKIN_ID}_BrowMat", "#1A1513", roughness=0.82, metallic=0.03)
    mat_beard = gc.make_material(f"{SKIN_ID}_BeardMat", "#181412", roughness=0.86, metallic=0.03)
    mat_upper_lip = gc.make_material(f"{SKIN_ID}_UpperLipMat", "#442619", roughness=0.58, metallic=0.02)
    mat_lower_lip = gc.make_material(f"{SKIN_ID}_LowerLipMat", "#7E5544", roughness=0.52, metallic=0.02)
    mat_mustache = gc.make_material(f"{SKIN_ID}_MustacheMat", "#221814", roughness=0.82, metallic=0.02)

    mat_jacket = gc.make_material(f"{SKIN_ID}_JacketMat", "#152039", roughness=0.54, metallic=0.10)
    mat_lapel = gc.make_material(f"{SKIN_ID}_LapelMat", "#1E2E52", roughness=0.46, metallic=0.14)
    mat_shirt = gc.make_material(f"{SKIN_ID}_ShirtMat", "#F4F1EA", roughness=0.68, metallic=0.04)
    mat_brass = gc.make_material(f"{SKIN_ID}_BrassPinMat", "#E6C987", roughness=0.22, metallic=0.94)
    mat_pin_inner = gc.make_material(f"{SKIN_ID}_PinInnerMat", "#101726", roughness=0.34, metallic=0.35)

    # Exact shared KADI pivot hierarchy (identical to generate_characters.py)
    root = gc.create_empty(ROOT_NAME, (0.0, 0.0, 0.0))
    torso_pivot = gc.create_empty(f"{SKIN_ID}__TorsoPivot", (0.0, 0.0, 0.0), parent=root)
    head_pivot = gc.create_empty(f"{SKIN_ID}__HeadPivot", (0.0, 0.0, 0.104), parent=torso_pivot)
    left_arm_pivot = gc.create_empty(f"{SKIN_ID}__LeftArmPivot", (-0.062, 0.0, 0.090), parent=torso_pivot)
    right_arm_pivot = gc.create_empty(f"{SKIN_ID}__RightArmPivot", (0.062, 0.0, 0.090), parent=torso_pivot)

    # 1. Tailored Midnight-Navy Suit Torso
    build_signature_torso(
        torso_pivot,
        mat_jacket,
        mat_shirt,
        mat_lapel,
        mat_skin,
        mat_brass,
        mat_pin_inner,
    )

    # 2. Exact Shared 3-Segment Articulated Arms (crisp white shirt cuffs!)
    gc.build_articulated_arm(SKIN_ID, "Left", left_arm_pivot, mat_jacket, mat_skin, mat_shirt)
    gc.build_articulated_arm(SKIN_ID, "Right", right_arm_pivot, mat_jacket, mat_skin, mat_shirt)

    # 3. Likeness Head, Lidded Eyes, Brows, Warm Smile, Watertight Hair & Chin Beard
    build_signature_head_and_face(
        head_pivot,
        mat_skin,
        mat_scar,
        mat_eyelid,
        mat_brow,
        mat_upper_lip,
        mat_lower_lip,
        mat_mustache,
    )
    build_watertight_afro_hair(head_pivot, mat_hair)
    build_sculpted_chin_beard(head_pivot, mat_beard)

    # 4. Bake exact 0.205m height & flush waist base BEFORE placing anchors
    gc.normalize_skin_height(root, gc.CHARACTER_TARGET_HEIGHT)

    # 5. Standardized KADI Interaction Anchors (exact match to generate_characters.py)
    gc.create_empty(f"{SKIN_ID}__SeatAnchor", (0.0, 0.0, 0.0), parent=root)
    gc.create_empty(f"{SKIN_ID}__CardFanAnchor", (0.0, -0.088, 0.072), parent=root)
    gc.create_empty(
        f"{SKIN_ID}__ReactionAnchor",
        (0.068, -0.015, gc.CHARACTER_TARGET_HEIGHT + 0.018),
        parent=root,
    )
    gc.create_empty(
        f"{SKIN_ID}__NameplateAnchor",
        (0.0, 0.0, gc.CHARACTER_TARGET_HEIGHT + 0.032),
        parent=root,
    )

    return root


def attach_reference_image(ref_path: Path) -> None:
    if not ref_path.exists():
        print(f"[warn] Reference image not found: {ref_path}")
        return
    ref_col = bpy.data.collections.new("_Reference")
    bpy.context.scene.collection.children.link(ref_col)

    img = bpy.data.images.load(str(ref_path.resolve()))
    empty = bpy.data.objects.new("FrontPortraitRef", None)
    empty.empty_display_type = "IMAGE"
    empty.data = img
    empty.empty_display_size = 0.23
    empty.location = (0.0, 0.09, 0.115)
    empty.rotation_euler = Euler((math.radians(90.0), 0.0, 0.0), "XYZ")
    empty.use_empty_image_alpha = True
    empty.color = (1.0, 1.0, 1.0, 0.45)
    ref_col.objects.link(empty)


def select_hierarchy(root: bpy.types.Object) -> Iterable[bpy.types.Object]:
    bpy.ops.object.select_all(action="DESELECT")
    selected: list[bpy.types.Object] = []

    def walk(obj: bpy.types.Object) -> None:
        obj.select_set(True)
        selected.append(obj)
        for child in obj.children:
            walk(child)

    walk(root)
    bpy.context.view_layer.objects.active = root
    return selected


def export_signature_character(
    output_path: Path = DEFAULT_OUTPUT_GLB,
    ref_path: Path | None = None,
    save_blend_path: Path | None = None,
) -> Path:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    skin_root = build_signature_skin()

    if ref_path is not None:
        attach_reference_image(ref_path)

    if save_blend_path is not None:
        save_blend_path.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(save_blend_path.resolve()))
        print(f"[KADI] Saved editable Blender project: {save_blend_path}")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    select_hierarchy(skin_root)

    bpy.ops.export_scene.gltf(
        filepath=str(output_path.resolve()),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_texcoords=False,
        export_normals=True,
        export_cameras=False,
        export_lights=False,
    )

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    verts = sum(len(o.data.vertices) for o in meshes)
    polys = sum(len(o.data.polygons) for o in meshes)
    size_kb = output_path.stat().st_size / 1024.0
    print(
        f"[KADI] Exported {output_path} ({size_kb:.1f} KB | {verts} verts | {polys} polys | height={gc.CHARACTER_TARGET_HEIGHT:.3f}m)"
    )
    return output_path


def main() -> None:
    args = parse_args()
    export_signature_character(
        output_path=args.out,
        ref_path=args.ref,
        save_blend_path=args.save_blend,
    )


if __name__ == "__main__":
    main()