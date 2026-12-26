import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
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

const COLLECTION_NAME = "Nairobi Monarch";
const TEXTURE_VERSION = "monarch-1";
const EXPECTED_DECK_SIZE = 54;

// Exact 2x scale of 252x352 (63:88 poker ratio) -> sharp GPU textures for Three.js & Blender
const TEXTURE_WIDTH = 504;
const TEXTURE_HEIGHT = 704;
const EXPORT_CONCURRENCY = 6;

const DOUBLE_ENDED_RANKS = new Set(["J", "Q", "K", "JOKER"]);

interface SymmetryMetrics {
  readonly meanChannelDiff: number;
  readonly outlierPct: number;
  readonly passed: boolean;
}

interface SymmetryBudget {
  readonly pixelDiffThreshold: number;
  readonly maxMeanChannelDiff: number;
  readonly maxOutlierPct: number;
}

// Strict pixel symmetry for the 180-degree symmetric card back (allows only WebP/AA jitter)
const BACK_SYMMETRY_BUDGET: SymmetryBudget = {
  pixelDiffThreshold: 22,
  maxMeanChannelDiff: 3.5,
  maxOutlierPct: 1.0
};

// Court & Joker faces share 180-degree mirrored layouts over a gentle warm-ivory paper sheen
const DOUBLE_ENDED_FACE_BUDGET: SymmetryBudget = {
  pixelDiffThreshold: 40,
  maxMeanChannelDiff: 16.0,
  maxOutlierPct: 4.5
};

/**
 * librsvg (inside sharp) does not evaluate CSS `var(--...)` tokens in SVG `font-family`
 * attributes. Strip `var(...)` prefixes so it resolves `'Cinzel', 'Georgia', serif` cleanly.
 */
function sanitizeSvgForRasterizer(svg: string): string {
  return svg.replace(/var\([^)]+\)\s*,\s*/g, "");
}

async function rasterizeSvgToWebpBuffer(svg: string): Promise<Buffer> {
  const cleanSvg = sanitizeSvgForRasterizer(svg);
  return sharp(Buffer.from(cleanSvg, "utf8"), { density: 288 })
    .resize(TEXTURE_WIDTH, TEXTURE_HEIGHT, { fit: "fill" })
    .webp({ quality: 92, effort: 5 })
    .toBuffer();
}

async function verifyWebpBuffer(
  webpBuffer: Buffer,
  label: string
): Promise<void> {
  if (webpBuffer.byteLength === 0) {
    throw new Error(`Asset "${label}" produced an empty WebP buffer.`);
  }
  const meta = await sharp(webpBuffer).metadata();
  if (meta.width !== TEXTURE_WIDTH || meta.height !== TEXTURE_HEIGHT) {
    throw new Error(
      `Asset "${label}" has invalid dimensions ${String(meta.width)}x${String(meta.height)} (expected ${TEXTURE_WIDTH}x${TEXTURE_HEIGHT}).`
    );
  }
}

/**
 * Computes exact 180-degree rotational symmetry by comparing pixel (x, y) against
 * pixel (W - 1 - x, H - 1 - y) directly in raw RGBA space (zero resampling drift).
 */
async function measure180Symmetry(
  webpBuffer: Buffer,
  budget: SymmetryBudget
): Promise<SymmetryMetrics> {
  const { data, info } = await sharp(webpBuffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const totalPixels = info.width * info.height;
  const halfPixels = Math.floor(totalPixels / 2);
  let channelDiffSum = 0;
  let outlierPixels = 0;

  for (let i = 0; i < halfPixels; i += 1) {
    const a = i * 4;
    const b = (totalPixels - 1 - i) * 4;

    const dr = Math.abs((data[a] ?? 0) - (data[b] ?? 0));
    const dg = Math.abs((data[a + 1] ?? 0) - (data[b + 1] ?? 0));
    const db = Math.abs((data[a + 2] ?? 0) - (data[b + 2] ?? 0));
    const da = Math.abs((data[a + 3] ?? 0) - (data[b + 3] ?? 0));

    channelDiffSum += dr + dg + db + da;
    if (Math.max(dr, dg, db, da) > budget.pixelDiffThreshold) {
      outlierPixels += 1;
    }
  }

  const meanChannelDiff =
    Math.round((channelDiffSum / Math.max(1, halfPixels * 4)) * 100) / 100;
  const outlierPct =
    Math.round(((outlierPixels / Math.max(1, halfPixels)) * 100) * 100) / 100;

  const passed =
    meanChannelDiff <= budget.maxMeanChannelDiff &&
    outlierPct <= budget.maxOutlierPct;

  return { meanChannelDiff, outlierPct, passed };
}

async function runBatched<T>(
  items: readonly T[],
  batchSize: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    await Promise.all(slice.map((item) => worker(item)));
  }
}

function assertDeckIntegrity(
  faces: ReturnType<typeof generateAllCardFaceSvgs>
): void {
  if (faces.length !== EXPECTED_DECK_SIZE) {
    throw new Error(
      `Expected ${EXPECTED_DECK_SIZE} card faces, received ${faces.length}.`
    );
  }

  const seenIds = new Set<string>();
  const seenFiles = new Set<string>();
  for (const item of faces) {
    if (seenIds.has(item.card.id)) {
      throw new Error(`Duplicate card id "${item.card.id}" in face generator.`);
    }
    if (seenFiles.has(item.filenameBase)) {
      throw new Error(
        `Duplicate output filename "${item.filenameBase}" in face generator.`
      );
    }
    seenIds.add(item.card.id);
    seenFiles.add(item.filenameBase);
  }
}

async function validateExistingAssets(): Promise<void> {
  const faces = generateAllCardFaceSvgs();
  assertDeckIntegrity(faces);
  const back = generateCardBackSvg();

  const failures: string[] = [];

  // 1. Validate card back on disk + strict 180-degree symmetry
  const backPath = path.join(BACKS_DIR, `${back.filenameBase}.webp`);
  const backBuf = await readFile(backPath);
  await verifyWebpBuffer(backBuf, `${back.filenameBase}.webp`);
  const backSym = await measure180Symmetry(backBuf, BACK_SYMMETRY_BUDGET);
  if (!backSym.passed) {
    failures.push(
      `Card back symmetry failed (mean=${backSym.meanChannelDiff}, outliers=${backSym.outlierPct}%).`
    );
  }

  // 2. Validate all 54 faces on disk + 180-degree symmetry on courts & Jokers
  let checkedDoubleEnded = 0;
  await runBatched(faces, EXPORT_CONCURRENCY, async (item) => {
    const filename = `${item.filenameBase}.webp`;
    const filePath = path.join(FACES_DIR, filename);
    const buf = await readFile(filePath);
    await verifyWebpBuffer(buf, filename);

    if (DOUBLE_ENDED_RANKS.has(item.card.rank)) {
      const sym = await measure180Symmetry(buf, DOUBLE_ENDED_FACE_BUDGET);
      checkedDoubleEnded += 1;
      if (!sym.passed) {
        failures.push(
          `${item.card.id} 180° symmetry failed (mean=${sym.meanChannelDiff}, outliers=${sym.outlierPct}%).`
        );
      }
    }
  });

  // 3. Verify manifest exists
  const manifestInfo = await stat(MANIFEST_PATH);
  if (manifestInfo.size === 0) {
    failures.push("manifest.json is empty.");
  }

  if (failures.length > 0) {
    throw new Error(
      `Card asset validation failed:\n- ${failures.join("\n- ")}`
    );
  }

  console.log(
    `Validated ${faces.length} faces + 1 card back (${TEXTURE_WIDTH}x${TEXTURE_HEIGHT}). ` +
      `Back 180° symmetry: meanΔ=${backSym.meanChannelDiff}, outliers=${backSym.outlierPct}%. ` +
      `Double-ended cards verified: ${checkedDoubleEnded}.`
  );
}

async function exportAndValidateAssets(): Promise<void> {
  await mkdir(FACES_DIR, { recursive: true });
  await mkdir(BACKS_DIR, { recursive: true });

  const faces = generateAllCardFaceSvgs();
  assertDeckIntegrity(faces);

  const faceManifest: Record<string, string> = {};
  const doubleEndedSymmetry: Record<string, SymmetryMetrics> = {};
  const symmetryFailures: string[] = [];

  await runBatched(faces, EXPORT_CONCURRENCY, async (item) => {
    const filename = `${item.filenameBase}.webp`;
    const outputPath = path.join(FACES_DIR, filename);
    const webpBuffer = await rasterizeSvgToWebpBuffer(item.svg);

    await verifyWebpBuffer(webpBuffer, filename);
    await writeFile(outputPath, webpBuffer);
    faceManifest[item.card.id] = `/textures/cards/faces/${filename}`;

    if (DOUBLE_ENDED_RANKS.has(item.card.rank)) {
      const sym = await measure180Symmetry(webpBuffer, DOUBLE_ENDED_FACE_BUDGET);
      doubleEndedSymmetry[item.card.id] = sym;
      if (!sym.passed) {
        symmetryFailures.push(
          `${item.card.id} (meanΔ=${sym.meanChannelDiff}, outliers=${sym.outlierPct}%)`
        );
      }
    }
  });

  const back = generateCardBackSvg();
  const backFilename = `${back.filenameBase}.webp`;
  const backOutputPath = path.join(BACKS_DIR, backFilename);
  const backWebpBuffer = await rasterizeSvgToWebpBuffer(back.svg);

  await verifyWebpBuffer(backWebpBuffer, backFilename);
  await writeFile(backOutputPath, backWebpBuffer);

  const backSymmetry = await measure180Symmetry(
    backWebpBuffer,
    BACK_SYMMETRY_BUDGET
  );
  if (!backSymmetry.passed) {
    symmetryFailures.push(
      `CARD_BACK (meanΔ=${backSymmetry.meanChannelDiff}, outliers=${backSymmetry.outlierPct}%)`
    );
  }

  // Emit crisp PNG copies of the Sovereign Seal (A_SPADES) and card back for Blender material preview
  const benchmarkFace = faces.find((f) => f.card.id === "A_SPADES") ?? faces[0];
  if (benchmarkFace) {
    const cleanBenchSvg = sanitizeSvgForRasterizer(benchmarkFace.svg);
    await sharp(Buffer.from(cleanBenchSvg, "utf8"), { density: 288 })
      .resize(TEXTURE_WIDTH, TEXTURE_HEIGHT, { fit: "fill" })
      .png()
      .toFile(path.join(FACES_DIR, "benchmark_a_spades.png"));
  }

  const cleanBackSvg = sanitizeSvgForRasterizer(back.svg);
  await sharp(Buffer.from(cleanBackSvg, "utf8"), { density: 288 })
    .resize(TEXTURE_WIDTH, TEXTURE_HEIGHT, { fit: "fill" })
    .png()
    .toFile(path.join(BACKS_DIR, "kadi_back.png"));

  // Deterministic sorted manifest keys for clean Git diffs
  const orderedFaces: Record<string, string> = {};
  for (const key of Object.keys(faceManifest).sort()) {
    orderedFaces[key] = faceManifest[key]!;
  }

  const manifest = {
    version: 2,
    collection: COLLECTION_NAME,
    textureVersion: TEXTURE_VERSION,
    aspectRatio: "63:88",
    count: faces.length,
    dimensions: { width: TEXTURE_WIDTH, height: TEXTURE_HEIGHT },
    back: `/textures/cards/backs/${backFilename}`,
    symmetry: {
      back: backSymmetry,
      doubleEndedChecked: Object.keys(doubleEndedSymmetry).length
    },
    faces: orderedFaces
  };

  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  if (symmetryFailures.length > 0) {
    throw new Error(
      `Exported textures failed 180° symmetry audit:\n- ${symmetryFailures.join("\n- ")}`
    );
  }

  console.log(
    `Exported ${COLLECTION_NAME} (${TEXTURE_VERSION}): ${faces.length} faces + 1 symmetric card back + manifest.json (${TEXTURE_WIDTH}x${TEXTURE_HEIGHT}).`
  );
  console.log(
    `180° symmetry audit passed — Back: meanΔ=${backSymmetry.meanChannelDiff}, outliers=${backSymmetry.outlierPct}% | Double-ended courts & Jokers checked: ${Object.keys(doubleEndedSymmetry).length}.`
  );
}

async function main(): Promise<void> {
  const validateOnly = process.argv.includes("--validate-only");
  if (validateOnly) {
    await validateExistingAssets();
    return;
  }
  await exportAndValidateAssets();
}

main().catch((error: unknown) => {
  console.error("Card texture export failed:", error);
  process.exit(1);
});