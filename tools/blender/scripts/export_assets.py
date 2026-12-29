# pyright: reportMissingModuleSource=false
"""
Validated headless Blender export pipeline for all KADI 3D arena assets.

Features:
  - Selective target export: `-- --only characters` or `-- --only signature`
    (choices: card, table, totems, props, seats, characters, signature, all)
  - Optional Blender side-by-side character preview GLB: `-- --preview-lineup`
  - Atomic export via `.tmp.glb` + binary glTF 2.0 header/JSON chunk validation
    (fresh export, required root nodes, required sub-nodes/anchors, zero unexpected roots,
    and per-asset file size budget) before replacing production GLBs.
  - Writes `apps/web/public/models/manifest.json` with SHA-256 hashes & asset metadata.

Run headless:
  blender --background --python tools/blender/scripts/export_assets.py
  blender --background --python tools/blender/scripts/export_assets.py -- --only signature
  blender --background --python tools/blender/scripts/export_assets.py -- --only characters --preview-lineup
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import struct
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import bpy

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import build_signature_character  # noqa: E402
import generate_bomb  # noqa: E402
import generate_card  # noqa: E402
import generate_characters  # noqa: E402
import generate_kadi_token  # noqa: E402
import generate_player_seats  # noqa: E402
import generate_table  # noqa: E402
import generate_totems  # noqa: E402

REPO_ROOT = SCRIPTS_DIR.parents[2]
MODELS_DIR = REPO_ROOT / "apps" / "web" / "public" / "models"
MANIFEST_PATH = MODELS_DIR / "manifest.json"

GLB_MAGIC = 0x46546C67  # "glTF"
GLB_JSON_CHUNK = 0x4E4F534A  # "JSON"

REQUIRED_CHARACTER_SUFFIXES = (
    "__TorsoPivot",
    "__Torso",
    "__HeadPivot",
    "__Head",
    "__Hair",
    "__Eyes",
    "__EyebrowsPivot",
    "__Eyebrows",
    "__Mouth",
    "__Accent",
    "__LeftArmPivot",
    "__LeftUpperArm",
    "__LeftElbowPivot",
    "__LeftForearm",
    "__LeftWristPivot",
    "__LeftHand",
    "__RightArmPivot",
    "__RightUpperArm",
    "__RightElbowPivot",
    "__RightForearm",
    "__RightWristPivot",
    "__RightHand",
    "__CardFanAnchor",
    "__ReactionAnchor",
    "__NameplateAnchor",
    "__SeatAnchor",
)

ASSET_SPECS: dict[str, dict[str, object]] = {
    "card": {
        "filename": "kadi_card.glb",
        "max_kb": 320,
        "required_nodes": ["KadiCard"],
        "expected_roots": ["KadiCard"],
    },
    "table": {
        "filename": "kadi_table.glb",
        "max_kb": 420,
        "required_nodes": [
            "TableFelt",
            "TableRim",
            "TablePedestal",
            "BrassInlayTrim",
            "BrassDiamondAccents",
            "DirectionRingChannel",
            "DrawPadFrame",
            "DiscardPadFrame",
            "DiscardEmitterBezel",
        ],
        "expected_roots": [
            "TableFelt",
            "TableRim",
            "TablePedestal",
            "BrassInlayTrim",
            "BrassDiamondAccents",
            "DirectionRingChannel",
            "DrawPadFrame",
            "DiscardPadFrame",
            "DiscardEmitterBezel",
        ],
    },
    "totems": {
        "filename": "suit_totems.glb",
        "max_kb": 160,
        "required_nodes": ["TotemHearts", "TotemDiamonds", "TotemClubs", "TotemSpades"],
        "expected_roots": ["TotemHearts", "TotemDiamonds", "TotemClubs", "TotemSpades"],
    },
    "props": {
        "filename": "kadi_props.glb",
        "max_kb": 240,
        "required_nodes": [
            "BombCore",
            "BombCage",
            "BombHaloRing",
            "KadiTokenBody",
            "KadiTokenRim",
            "KadiTokenCrest",
        ],
        "expected_roots": [
            "BombCore",
            "BombCage",
            "BombHaloRing",
            "KadiTokenBody",
            "KadiTokenRim",
            "KadiTokenCrest",
        ],
    },
    "seats": {
        "filename": "player_seats.glb",
        "max_kb": 80,
        "required_nodes": ["SeatPedestal", "SeatBrassTrim", "SeatGlowArc"],
        "expected_roots": ["SeatPedestal", "SeatBrassTrim", "SeatGlowArc"],
    },
    "characters": {
        "filename": "player_characters.glb",
        "max_kb": 360,
        "required_nodes": [
            f"Skin_{sid}" for sid in generate_characters.SKIN_IDS
        ]
        + [
            f"{sid}{suffix}"
            for sid in generate_characters.SKIN_IDS
            for suffix in REQUIRED_CHARACTER_SUFFIXES
        ],
        "expected_roots": [f"Skin_{sid}" for sid in generate_characters.SKIN_IDS],
    },
    "signature": {
        "filename": f"characters/{build_signature_character.SKIN_ID}.glb",
        "max_kb": 140,
        "required_nodes": [build_signature_character.ROOT_NAME]
        + [
            f"{build_signature_character.SKIN_ID}{suffix}"
            for suffix in REQUIRED_CHARACTER_SUFFIXES
        ],
        "expected_roots": [build_signature_character.ROOT_NAME],
    },
}


def validate_glb(
    path: Path,
    min_mtime: float,
    max_kb: float,
    expected_roots: list[str],
    required_nodes: list[str],
) -> dict[str, object]:
    if not path.exists():
        raise FileNotFoundError(f"Exported GLB missing: {path}")

    stat = path.stat()
    if stat.st_mtime < min_mtime - 0.5:
        raise RuntimeError(f"Stale GLB detected (not freshly written): {path}")

    size_bytes = stat.st_size
    size_kb = size_bytes / 1024.0
    if size_kb > max_kb:
        raise RuntimeError(
            f"{path.name} exceeded size budget: {size_kb:.1f} KB > {max_kb:.1f} KB"
        )

    raw = path.read_bytes()
    if len(raw) < 20:
        raise ValueError(f"{path.name} is truncated ({len(raw)} bytes)")

    magic, version, declared_len = struct.unpack_from("<III", raw, 0)
    if magic != GLB_MAGIC or version != 2 or declared_len != len(raw):
        raise ValueError(
            f"{path.name} invalid GLB header: magic={hex(magic)} version={version} len={declared_len}/{len(raw)}"
        )

    chunk_len, chunk_type = struct.unpack_from("<II", raw, 12)
    if chunk_type != GLB_JSON_CHUNK:
        raise ValueError(f"{path.name} missing initial JSON chunk")

    gltf_json = json.loads(raw[20 : 20 + chunk_len].decode("utf-8"))
    nodes = gltf_json.get("nodes", [])
    scenes = gltf_json.get("scenes", [])
    meshes = gltf_json.get("meshes", [])

    all_node_names = {n.get("name", "") for n in nodes}
    root_indices = scenes[0].get("nodes", []) if scenes else []
    root_names = {nodes[i].get("name", "") for i in root_indices if i < len(nodes)}

    missing_nodes = [name for name in required_nodes if name not in all_node_names]
    if missing_nodes:
        raise RuntimeError(
            f"{path.name} missing required nodes: {', '.join(missing_nodes[:10])}"
        )

    unexpected_roots = sorted(root_names - set(expected_roots))
    if unexpected_roots:
        raise RuntimeError(
            f"{path.name} exported unexpected root nodes: {', '.join(unexpected_roots)}"
        )

    sha256 = hashlib.sha256(raw).hexdigest()
    return {
        "filename": path.name,
        "bytes": size_bytes,
        "kb": round(size_kb, 1),
        "nodes": len(nodes),
        "meshes": len(meshes),
        "roots": sorted(root_names),
        "sha256": sha256[:16],
    }


def export_combined_props(output_path: Path) -> Path:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bomb_objs = generate_bomb.build_bomb_props()
    token_objs = generate_kadi_token.build_kadi_token_props()
    all_objs = bomb_objs + token_objs

    output_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(output_path),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )

    verts = sum(len(o.data.vertices) for o in all_objs)
    polys = sum(len(o.data.polygons) for o in all_objs)
    size_kb = output_path.stat().st_size / 1024.0
    print(
        f"Exported {output_path} ({size_kb:.1f} KB | {verts} verts | {polys} polys | {len(all_objs)} meshes)"
    )
    return output_path


def run_target(target: str, preview_lineup: bool) -> dict[str, object]:
    spec = ASSET_SPECS[target]
    rel_filename = str(spec["filename"])
    final_path = MODELS_DIR / rel_filename
    final_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = final_path.parent / f".{final_path.name}.tmp.glb"
    started_at = time.time()

    if tmp_path.exists():
        tmp_path.unlink()

    if target == "card":
        original = generate_card.OUTPUT_GLB
        generate_card.OUTPUT_GLB = tmp_path
        try:
            generate_card.main()
        finally:
            generate_card.OUTPUT_GLB = original
    elif target == "table":
        original = generate_table.OUTPUT_GLB
        generate_table.OUTPUT_GLB = tmp_path
        try:
            generate_table.main()
        finally:
            generate_table.OUTPUT_GLB = original
    elif target == "totems":
        generate_totems.export_totems(tmp_path)
    elif target == "props":
        export_combined_props(tmp_path)
    elif target == "seats":
        generate_player_seats.export_player_seats(tmp_path)
    elif target == "characters":
        generate_characters.export_characters(tmp_path, arrange_side_by_side=False)
        if preview_lineup:
            generate_characters.export_characters(
                generate_characters.PREVIEW_LINEUP_GLB,
                arrange_side_by_side=True,
            )
    elif target == "signature":
        build_signature_character.export_signature_character(output_path=tmp_path)
    else:
        raise ValueError(f"Unknown export target: {target}")

    meta = validate_glb(
        path=tmp_path,
        min_mtime=started_at,
        max_kb=float(spec["max_kb"]),
        expected_roots=list(spec["expected_roots"]),  # type: ignore[arg-type]
        required_nodes=list(spec["required_nodes"]),  # type: ignore[arg-type]
    )

    os.replace(tmp_path, final_path)
    meta["filename"] = rel_filename
    return meta


def parse_cli_args() -> argparse.Namespace:
    raw_args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description="KADI validated Blender GLB pipeline")
    parser.add_argument(
        "--only",
        nargs="+",
        choices=["all", *ASSET_SPECS.keys()],
        default=["all"],
        help="Subset of assets to regenerate (default: all)",
    )
    parser.add_argument(
        "--preview-lineup",
        action="store_true",
        help="Also export a side-by-side Blender preview lineup GLB for characters",
    )
    return parser.parse_args(raw_args)


def main() -> None:
    args = parse_cli_args()
    targets = list(ASSET_SPECS.keys()) if "all" in args.only else list(dict.fromkeys(args.only))

    print(f"\n=== KADI Validated Blender Pipeline ({', '.join(targets)}) ===")

    manifest_assets: dict[str, object] = {}
    if MANIFEST_PATH.exists():
        try:
            existing = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            if isinstance(existing.get("assets"), dict):
                manifest_assets = dict(existing["assets"])
        except Exception:
            manifest_assets = {}

    for target in targets:
        meta = run_target(target, preview_lineup=args.preview_lineup)
        manifest_assets[target] = meta

    manifest = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "blenderVersion": bpy.app.version_string,
        "characterTargetHeightMeters": generate_characters.CHARACTER_TARGET_HEIGHT,
        "characterSkins": [
            *generate_characters.SKIN_IDS,
            build_signature_character.SKIN_ID,
        ],
        "assets": manifest_assets,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    print("\n=== Validated Export Summary ===")
    total_kb = 0.0
    for target in targets:
        m = manifest_assets[target]
        kb = float(m["kb"])  # type: ignore[index]
        total_kb += kb
        print(
            f"  [VERIFIED] {m['filename']:<32} {kb:6.1f} KB | {m['nodes']:3d} nodes | {m['meshes']:2d} meshes | sha256:{m['sha256']}"  # type: ignore[index]
        )
    print(f"  EXPORTED SUBSET TOTAL: {total_kb:6.1f} KB")
    print(f"  MANIFEST WRITTEN:      {MANIFEST_PATH}\n")


if __name__ == "__main__":
    main()