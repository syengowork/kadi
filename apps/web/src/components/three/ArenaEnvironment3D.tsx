"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const FLOOR_Y = -0.68;

/**
 * Rich smoked-oak parquet floor with warm architectural tones that read cleanly
 * in the upper & side camera periphery around the Kadi table.
 */
function createLoungeFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#1B1E26";
    ctx.fillRect(0, 0, 512, 512);

    const plankW = 64;
    const plankH = 128;

    for (let x = 0; x < 512; x += plankW) {
      const colOffset = (x / plankW) % 2 === 0 ? 0 : plankH / 2;
      for (let y = -plankH; y < 512 + plankH; y += plankH) {
        const hash = ((x * 73 + (y + 256) * 37) % 19) - 9;
        const base = 32 + Math.floor(hash * 0.7);
        ctx.fillStyle = `rgb(${base + 11}, ${base + 6}, ${base + 2})`;
        ctx.fillRect(x + 1, y + colOffset + 1, plankW - 2, plankH - 2);

        ctx.strokeStyle = "rgba(8, 10, 14, 0.28)";
        ctx.lineWidth = 1;
        for (let g = 8; g < plankW - 4; g += 11) {
          ctx.beginPath();
          ctx.moveTo(x + g, y + colOffset + 2);
          ctx.lineTo(x + g, y + colOffset + plankH - 2);
          ctx.stroke();
        }
      }
    }

    ctx.strokeStyle = "rgba(196, 154, 82, 0.16)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(512, 256);
    ctx.lineTo(256, 512);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Circular Kenyan geometric woven lounge carpet sitting beneath the table pedestal.
 */
function createLoungeRugTexture(): THREE.CanvasTexture {
  const size = 1024;
  const half = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(half, half, 40, half, half, half);
    grad.addColorStop(0, "#102B25");
    grad.addColorStop(0.62, "#0E1D1C");
    grad.addColorStop(0.88, "#161B22");
    grad.addColorStop(1, "rgba(14, 17, 22, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(half, half, half - 4, 0, Math.PI * 2);
    ctx.fill();

    const ringRadii = [235, 345, 435, 468];
    ringRadii.forEach((r, idx) => {
      ctx.strokeStyle = idx === 2 ? "rgba(230, 201, 135, 0.55)" : "rgba(196, 154, 82, 0.34)";
      ctx.lineWidth = idx === 2 ? 4 : 2;
      ctx.beginPath();
      ctx.arc(half, half, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    const count = 24;
    ctx.strokeStyle = "rgba(230, 201, 135, 0.42)";
    ctx.fillStyle = "rgba(196, 154, 82, 0.22)";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < count; i += 1) {
      const ang = (i * Math.PI * 2) / count;
      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -425);
      ctx.lineTo(18, -390);
      ctx.lineTo(0, -355);
      ctx.lineTo(-18, -390);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Nairobi Midnight Rooftop skyline texture positioned so the lit towers & warm golden
 * horizon glow sit right inside the upper viewport behind the lounge glass rail.
 */
function createNairobiSkylineTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 512;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0.0, "#080E1C");
    sky.addColorStop(0.32, "#101E36");
    sky.addColorStop(0.58, "#1E2D45");
    sky.addColorStop(0.76, "#342823");
    sky.addColorStop(0.9, "#1A1617");
    sky.addColorStop(1.0, "#0E1015");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const horizonGlow = ctx.createLinearGradient(0, 250, 0, 445);
    horizonGlow.addColorStop(0, "rgba(196, 154, 82, 0)");
    horizonGlow.addColorStop(0.5, "rgba(232, 169, 75, 0.28)");
    horizonGlow.addColorStop(1, "rgba(18, 59, 50, 0.2)");
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 250, width, 195);

    let rng = 2026;
    const rand = () => {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      return rng / 0xffffffff;
    };

    for (let i = 0; i < 140; i += 1) {
      ctx.fillStyle = `rgba(238, 232, 218, ${(0.18 + rand() * 0.4).toFixed(2)})`;
      ctx.fillRect(rand() * width, rand() * 195, 1.5, 1.5);
    }

    ctx.fillStyle = "#0F1624";
    ctx.beginPath();
    ctx.moveTo(0, 420);
    for (let x = 0; x <= width; x += 24) {
      const hill =
        Math.sin(x * 0.0062) * 18 +
        Math.sin(x * 0.015 + 0.9) * 10 +
        Math.cos(x * 0.0028) * 14;
      ctx.lineTo(x, 365 - hill);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    let bx = 0;
    while (bx < width) {
      const bw = 24 + Math.floor(rand() * 44);
      const bh = 62 + Math.floor(rand() * 124);
      const by = 418 - bh;

      ctx.fillStyle = "#0A0F1A";
      ctx.fillRect(bx, by, bw - 2, bh + 120);

      ctx.fillStyle = "rgba(230, 201, 135, 0.35)";
      ctx.fillRect(bx, by, bw - 2, 1.8);

      const cols = Math.max(2, Math.floor((bw - 8) / 7));
      const rows = Math.max(2, Math.floor((bh - 12) / 9));
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (rand() < 0.32) {
            const warm = rand() < 0.78;
            ctx.fillStyle = warm
              ? `rgba(248, 210, 138, ${(0.28 + rand() * 0.52).toFixed(2)})`
              : `rgba(74, 218, 194, ${(0.22 + rand() * 0.38).toFixed(2)})`;
            ctx.fillRect(bx + 4 + c * 7, by + 6 + r * 9, 3.5, 4.5);
          }
        }
      }

      if (bh > 130) {
        ctx.fillStyle = "rgba(255, 86, 110, 0.9)";
        ctx.fillRect(bx + bw * 0.5 - 1, by - 10, 2, 10);
        ctx.beginPath();
        ctx.arc(bx + bw * 0.5, by - 11, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      bx += bw + Math.floor(rand() * 7);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSoftCircleMoteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    grad.addColorStop(0, "rgba(255, 232, 178, 1)");
    grad.addColorStop(0.35, "rgba(230, 190, 110, 0.55)");
    grad.addColorStop(1, "rgba(230, 190, 110, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function AmbientGoldMotes({ reducedMotion }: { readonly reducedMotion: boolean }) {
  const pointsRef = useRef<THREE.Points | null>(null);
  const moteTexture = useMemo(() => createSoftCircleMoteTexture(), []);

  const geometry = useMemo(() => {
    const count = 28;
    const positions = new Float32Array(count * 3);
    let seed = 4242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    for (let i = 0; i < count; i += 1) {
      const ang = rand() * Math.PI * 2;
      const rad = 0.25 + rand() * 0.85;
      positions[i * 3] = Math.cos(ang) * rad;
      positions[i * 3 + 1] = 0.04 + rand() * 0.42;
      positions[i * 3 + 2] = Math.sin(ang) * rad * 0.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      moteTexture.dispose();
    };
  }, [geometry, moteTexture]);

  useFrame((_, delta) => {
    if (!pointsRef.current || reducedMotion) return;
    pointsRef.current.rotation.y += Math.min(delta, 0.05) * 0.045;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        map={moteTexture}
        size={0.022}
        transparent
        opacity={0.45}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

const LOUNGE_SCONCE_TABLES: readonly { x: number; z: number }[] = [
  { x: -0.92, z: -0.78 },
  { x: 0.92, z: -0.78 },
  { x: -1.16, z: 0.08 },
  { x: 1.16, z: 0.08 }
];

const LOUNGE_BOOTHS: readonly { x: number; z: number; yaw: number }[] = [
  { x: -0.66, z: -1.12, yaw: 0.48 },
  { x: 0.66, z: -1.12, yaw: -0.48 },
  { x: 0.0, z: -1.28, yaw: 0 }
];

const PILLAR_ANGLES = [
  -Math.PI * 0.82,
  -Math.PI * 0.56,
  -Math.PI * 0.3,
  Math.PI * 0.12,
  Math.PI * 0.5,
  Math.PI * 0.84
];

export interface ArenaEnvironment3DProps {
  readonly accentColor: string;
  readonly highQuality: boolean;
  readonly reducedMotion: boolean;
}

/**
 * Nairobi Midnight Rooftop Lounge environment using shared memoized geometries
 * and materials (zero duplicate prop allocations, zero expensive fill pointLights).
 */
export function ArenaEnvironment3D({
  accentColor,
  highQuality,
  reducedMotion
}: ArenaEnvironment3DProps) {
  const floorTexture = useMemo(() => createLoungeFloorTexture(), []);
  const rugTexture = useMemo(() => createLoungeRugTexture(), []);
  const skylineTexture = useMemo(() => createNairobiSkylineTexture(), []);

  // Shared geometries & materials across repeated booths, cocktail tables, and columns
  const shared = useMemo(() => {
    const geos = {
      boothPlinth: new THREE.BoxGeometry(0.56, 0.16, 0.24),
      boothSeat: new THREE.BoxGeometry(0.54, 0.11, 0.22),
      boothBack: new THREE.BoxGeometry(0.56, 0.26, 0.07),
      boothRail: new THREE.BoxGeometry(0.57, 0.014, 0.078),
      tablePedestal: new THREE.CylinderGeometry(0.02, 0.09, 0.4, 14),
      tableTop: new THREE.CylinderGeometry(0.145, 0.145, 0.022, 20),
      tableCollar: new THREE.TorusGeometry(0.146, 0.005, 8, 24),
      lanternGlow: new THREE.CylinderGeometry(0.032, 0.038, 0.11, 14),
      lanternCap: new THREE.CylinderGeometry(0.044, 0.044, 0.012, 14),
      pillarBody: new THREE.BoxGeometry(0.14, 2.0, 0.16),
      pillarSconce: new THREE.BoxGeometry(0.007, 1.35, 0.018)
    };

    const mats = {
      obsidianWood: new THREE.MeshStandardMaterial({
        color: "#171B22",
        roughness: 0.45,
        metalness: 0.15
      }),
      emeraldVelvet: new THREE.MeshStandardMaterial({
        color: "#12302A",
        roughness: 0.88,
        metalness: 0.04
      }),
      velvetBack: new THREE.MeshStandardMaterial({
        color: "#15242A",
        roughness: 0.84,
        metalness: 0.08
      }),
      brass: new THREE.MeshStandardMaterial({
        color: "#C49A52",
        roughness: 0.26,
        metalness: 0.9
      }),
      pedestalMetal: new THREE.MeshStandardMaterial({
        color: "#181C23",
        roughness: 0.4,
        metalness: 0.5
      }),
      marbleTop: new THREE.MeshStandardMaterial({
        color: "#1B2029",
        roughness: 0.32,
        metalness: 0.25
      }),
      lanternAmber: new THREE.MeshStandardMaterial({
        color: "#FFE2A8",
        emissive: "#F2A944",
        emissiveIntensity: 1.75,
        toneMapped: false,
        roughness: 0.2
      }),
      sconceGlow: new THREE.MeshStandardMaterial({
        color: "#E6C987",
        emissive: "#E8A94B",
        emissiveIntensity: 1.3,
        toneMapped: false,
        roughness: 0.25
      })
    };

    return { geos, mats };
  }, []);

  useEffect(() => {
    return () => {
      floorTexture.dispose();
      rugTexture.dispose();
      skylineTexture.dispose();
      Object.values(shared.geos).forEach((g) => g.dispose());
      Object.values(shared.mats).forEach((m) => m.dispose());
    };
  }, [floorTexture, rugTexture, skylineTexture, shared]);

  return (
    <group>
      {/* 1. Lit Smoked-Oak Parquet Lounge Floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, FLOOR_Y, 0]}
        receiveShadow
      >
        <circleGeometry args={[3.6, 48]} />
        <meshStandardMaterial
          map={floorTexture}
          roughness={0.52}
          metalness={0.14}
          color="#E2DBD0"
        />
      </mesh>

      {/* 2. Kenyan Geometric Circular Lounge Carpet beneath the Table */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, FLOOR_Y + 0.002, 0]}
        receiveShadow
      >
        <circleGeometry args={[1.18, 48]} />
        <meshStandardMaterial
          map={rugTexture}
          transparent
          roughness={0.92}
          metalness={0.05}
        />
      </mesh>

      {/* Subtle Reactive Under-Table Floor Pool */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y + 0.004, 0]}>
        <circleGeometry args={[0.78, 36]} />
        <meshBasicMaterial
          color={accentColor}
          transparent
          opacity={0.1}
          depthWrite={false}
        />
      </mesh>

      {/* 3. Midnight-Velvet Rooftop Lounge Banquettes (Shared Geos + Mats) */}
      {LOUNGE_BOOTHS.map((booth, idx) => (
        <group
          key={`booth-${idx}`}
          position={[booth.x, FLOOR_Y, booth.z]}
          rotation={[0, booth.yaw, 0]}
        >
          <mesh
            position={[0, 0.08, 0]}
            geometry={shared.geos.boothPlinth}
            material={shared.mats.obsidianWood}
          />
          <mesh
            position={[0, 0.2, 0.01]}
            geometry={shared.geos.boothSeat}
            material={shared.mats.emeraldVelvet}
          />
          <mesh
            position={[0, 0.34, -0.09]}
            geometry={shared.geos.boothBack}
            material={shared.mats.velvetBack}
          />
          <mesh
            position={[0, 0.475, -0.09]}
            geometry={shared.geos.boothRail}
            material={shared.mats.brass}
          />
        </group>
      ))}

      {/* Cocktail Tables with Glowing Amber Brass Lanterns (Shared Geos + Mats) */}
      {LOUNGE_SCONCE_TABLES.map((t, idx) => (
        <group key={`lamp-table-${idx}`} position={[t.x, FLOOR_Y, t.z]}>
          <mesh
            position={[0, 0.2, 0]}
            geometry={shared.geos.tablePedestal}
            material={shared.mats.pedestalMetal}
          />
          <mesh
            position={[0, 0.405, 0]}
            geometry={shared.geos.tableTop}
            material={shared.mats.marbleTop}
          />
          <mesh
            position={[0, 0.408, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            geometry={shared.geos.tableCollar}
            material={shared.mats.brass}
          />
          <mesh
            position={[0, 0.475, 0]}
            geometry={shared.geos.lanternGlow}
            material={shared.mats.lanternAmber}
          />
          <mesh
            position={[0, 0.535, 0]}
            geometry={shared.geos.lanternCap}
            material={shared.mats.brass}
          />
        </group>
      ))}

      {/* 4. Panoramic Midnight Nairobi Skyline */}
      <mesh position={[0, -0.18, 0]}>
        <cylinderGeometry args={[2.55, 2.55, 1.95, 48, 1, true]} />
        <meshBasicMaterial
          map={skylineTexture}
          side={THREE.BackSide}
          fog={false}
        />
      </mesh>

      {/* 5. Rooftop Glass Terrace Brass Balustrade */}
      <mesh position={[0, FLOOR_Y + 0.42, 0]} material={shared.mats.brass}>
        <torusGeometry args={[1.92, 0.014, 10, 56]} />
      </mesh>
      <mesh position={[0, FLOOR_Y + 0.21, 0]}>
        <cylinderGeometry args={[1.92, 1.92, 0.41, 48, 1, true]} />
        <meshStandardMaterial
          color="#1D324A"
          transparent
          opacity={0.18}
          roughness={0.12}
          metalness={0.4}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 6. Architectural Lounge Perimeter Columns with Warm Brass Sconces */}
      {PILLAR_ANGLES.map((angle, idx) => {
        const radius = 1.96;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        return (
          <group key={idx} position={[x, 0.22, z]} rotation={[0, -angle, 0]}>
            <mesh
              geometry={shared.geos.pillarBody}
              material={shared.mats.obsidianWood}
            />
            <mesh
              position={[-0.072, 0.04, 0]}
              geometry={shared.geos.pillarSconce}
              material={shared.mats.sconceGlow}
            />
          </group>
        );
      })}

      {/* 7. Overhead Pendant Brass Chandelier Halo */}
      <group position={[0, 1.48, 0.06]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.38, 0.012, 12, 48]} />
          <meshStandardMaterial
            color="#E6C987"
            emissive="#FFD89B"
            emissiveIntensity={1.45}
            toneMapped={false}
            roughness={0.2}
            metalness={0.85}
          />
        </mesh>
      </group>

      {/* 8. Soft Circular Floating Golden Dust Motes */}
      {highQuality && <AmbientGoldMotes reducedMotion={reducedMotion} />}
    </group>
  );
}