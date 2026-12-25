import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as React from "react";
import sharp from "sharp";
import { generateCardBackSvg } from "./generate-card-backs";
import { generateAllCardFaceSvgs } from "./generate-card-faces";

// Provide React for classic JSX output when tsx imports Next.js components
// compiled under apps/web/tsconfig.json ("jsx": "preserve").
(globalThis as { React?: typeof React }).React = React;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../..");

const FACES_DIR = path.join(REPO_ROOT, "apps/web/public/textures/cards/faces");
const BACKS_DIR = path.join(REPO_ROOT, "apps/web/public/textures/cards/backs");
const MANIFEST_PATH = path.join(
  REPO_ROOT,
  "apps/web/public/textures/cards/manifest.json"
);

// Exact 2x scale of 252x352 (63:88 poker ratio) -> sharp GPU textures for Three.js & Blender
const TEXTURE_WIDTH = 504;
const TEXTURE_HEIGHT = 704;

async function rasterizeSvgToWebp(svg: string, outputPath: string): Promise<void> {
  await sharp(Buffer.from(svg, "utf8"), { density: 288 })
    .resize(TEXTURE_WIDTH, TEXTURE_HEIGHT, { fit: "fill" })
    .webp({ quality: 92, effort: 5 })
    .toFile(outputPath);
}

async function main(): Promise<void> {
  await mkdir(FACES_DIR, { recursive: true });
  await mkdir(BACKS_DIR, { recursive: true });

  const faces = generateAllCardFaceSvgs();
  const faceManifest: Record<string, string> = {};

  for (const item of faces) {
    const filename = `${item.filenameBase}.webp`;
    const outputPath = path.join(FACES_DIR, filename);
    await rasterizeSvgToWebp(item.svg, outputPath);
    faceManifest[item.card.id] = `/textures/cards/faces/${filename}`;
  }

  const back = generateCardBackSvg();
  const backFilename = `${back.filenameBase}.webp`;
  const backOutputPath = path.join(BACKS_DIR, backFilename);
  await rasterizeSvgToWebp(back.svg, backOutputPath);

  // Also emit crisp PNG copies of the benchmark face (A_SPADES) and back for Blender material preview
  const benchmarkFace = faces.find((f) => f.card.id === "A_SPADES") ?? faces[0];
  if (benchmarkFace) {
    await sharp(Buffer.from(benchmarkFace.svg, "utf8"), { density: 288 })
      .resize(TEXTURE_WIDTH, TEXTURE_HEIGHT, { fit: "fill" })
      .png()
      .toFile(path.join(FACES_DIR, "benchmark_a_spades.png"));
  }
  await sharp(Buffer.from(back.svg, "utf8"), { density: 288 })
    .resize(TEXTURE_WIDTH, TEXTURE_HEIGHT, { fit: "fill" })
    .png()
    .toFile(path.join(BACKS_DIR, "kadi_back.png"));

  const manifest = {
    version: 1,
    aspectRatio: "63:88",
    dimensions: { width: TEXTURE_WIDTH, height: TEXTURE_HEIGHT },
    back: `/textures/cards/backs/${backFilename}`,
    faces: faceManifest
  };

  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  console.log(
    `Exported ${faces.length} card face WebP textures + 1 symmetric card back + manifest.json (${TEXTURE_WIDTH}x${TEXTURE_HEIGHT}).`
  );
}

main().catch((error: unknown) => {
  console.error("Card texture export failed:", error);
  process.exit(1);
});