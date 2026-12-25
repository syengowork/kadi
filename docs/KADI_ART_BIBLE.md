# KADI — The Nairobi Card Arena · Art Bible

## 1. Brand & Visual Identity
- **Title:** KADI — The Nairobi Card Arena
- **Visual Direction:** **Nairobi Midnight Lounge × Neo-Arcade**
  - **Environment, Table & Chrome (Midnight Lounge):** Pitch-dark obsidian hardwood, deep emerald velvet felt, brushed brass geometric inlays, warm pendant lighting, and calm negative space.
  - **Cards, Special Moves & Celebrations (Neo-Arcade):** Crisp jewel-toned suit identities, punchy holographic foils, luminous particle bursts, and rapid tactile feedback.
- **Cultural Craft Principle:** Incorporate subtle, modern Kenyan geometric motifs (interlocking diamond bands, chevron trim, and shield symmetry inspired by Kitenge and Maasai beadwork geometry) in the table rim, brass inlays, and card back. Keep every detail crisp, intentional, and uncluttered.
- **Playability Baseline:** The entire game must remain fast, readable, and satisfying even with `reducedMotion` or low-effects mode enabled. 3D lighting, particles, and sound amplify gameplay; they never obscure card rank, suit, or turn state.

---

## 2. Color System & Design Tokens

### Environment & Table Palette
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `obsidian-950` | `#0B0D10` | Deep arena backdrop & outer vignette |
| `obsidian-900` | `#17191C` | Table outer walnut/obsidian rim & HUD glass cards |
| `emerald-900` | `#123B32` | Primary velvet playing surface |
| `emerald-800` | `#184F43` | Center spotlight pool on table felt |
| `brass-500` | `#C49A52` | Table inlays, card trim, direction ring, Kadi token |
| `brass-300` | `#E6C987` | Specular gold highlights & winning glow |
| `ivory-100` | `#E8E0D1` | High-contrast numerals, card titles, primary text |

### Suit Identity System (Colorblind-Safe: Always Paired with Distinct Suit Geometry)
| Suit | Primary Surface | Glow / Accent | Highlight Trim | Symbol |
| :--- | :--- | :--- | :--- | :--- |
| **Hearts** | `#3B0D18` → `#1B0910` | `#FF3B6B` (Electric Crimson) | `#F4A6B8` (Rose Gold) | `♥` |
| **Diamonds** | `#3B240A` → `#1C1208` | `#FFB020` (Savanna Amber) | `#F7D78C` (Metallic Gold) | `♦` |
| **Clubs** | `#0A3327` → `#071A15` | `#1AD196` (Emerald Mint) | `#99F6D8` (Mint Highlight) | `♣` |
| **Spades** | `#0E1D3D` → `#080F20` | `#38BDF8` (Obsidian Cyan) | `#BAE6FD` (Ice Cyan) | `♠` |
| **Red Joker** | `#3D0F2E` → `#180814` | `#FF4D8D` + `#F59E0B` | `#FDE68A` (Fire Foil) | `★` |
| **Black Joker** | `#1B1633` → `#0B0A16` | `#A855F7` + `#22D3EE` | `#E2E8F0` (Shadow Foil) | `★` |

---

## 3. Card Geometry & Layout Spec (Shared by SVG + Blender `.glb`)
- **Physical Dimensions (Blender):** `63mm × 88mm × 0.45mm` (`0.063m × 0.088m × 0.00045m`), corner radius `4.2mm`, edge bevel `0.2mm`.
- **UV / SVG Canvas:** `252 × 352` (`4px per mm`, exact `63:88` aspect ratio) so 2.5D hand cards and 3D table textures share one identical coordinate system.
- **Corner Safe Zone:** `14px` outer margin, bold `34px` rank numeral + `22px` suit pip at top-left and rotated 180° at bottom-right so fanned cards in a mobile hand remain readable when overlapping by 55–65%.
- **Visual Hierarchy (0.2-Second Scan Rule):**
  - **Plain Cards (`4, 5, 6, 7, 9, 10`):** Uncluttered matte-satin surface, fine hairline brass border, clean centered suit pip arrangement. Immediately distinguishable from power cards.
  - **Special Cards (`2, 3, Q, 8, J, K, A`):** Double-line geometric frame, corner diamond rivets, luminous radial core, and bespoke center emblem + micro-role tag.
  - **Jokers (`JOKER_RED`, `JOKER_BLACK`):** Iridescent foil border, geometric sunburst crest, `+5` bomb badge, and subtle holographic shimmer sheen.

### Special-Card Iconography
| Rank | Role | Center Emblem | Micro-Tag |
| :--- | :--- | :--- | :--- |
| `2` | Bomb (+2) | Twin crimson energy flare / shock rings | `PICK +2` |
| `3` | Bomb (+3) | Triple supernova amber-orange detonation star | `PICK +3` |
| `Q` | Question | Ornate crowned interrogation emblem (`?`) | `QUESTION` |
| `8` | Question | Glowing dual-loop / radiant `?` medallion | `QUESTION` |
| `J` | Jump | Twin kinetic lightning skip arrows | `JUMP` |
| `K` | Kickback | Embossed metallic crown inside opposing rotation arcs | `KICKBACK` |
| `A` | Ace | Radiant faceted metallic shield with inner suit crest | `SHIELD · WILD` |
| `JOKER` | Bomb (+5) | Kenyan geometric star-shield sunburst (`FIRE` / `SHADOW`) | `BOMB +5` |

---

## 4. Card Back Design
- **Field:** Deep Obsidian `#17191C` outer border enclosing an Emerald `#123B32` recessed field.
- **Pattern:** Crisp brushed-brass `#C49A52` symmetric interlocking diamond lattice with subtle inner chevron ticks.
- **Center Medallion:** Octagonal obsidian-and-brass crest bearing a clean geometric `K` diamond emblem and `KADI` micro-wordmark.

---

## 5. 3D Arena & Blender Material Spec
- **Table (`kadi_table.glb`):** Rounded octagonal tabletop (`~2.4m × 1.65m`), dark walnut/obsidian beveled rim (`roughness: 0.35`, `metallic: 0.05`), recessed emerald velvet mat (`roughness: 0.92`, subtle sheen), inlaid brushed-brass geometric trim (`metallic: 0.88`, `roughness: 0.28`), recessed Direction Ring light channel, and subtly recessed Draw and Discard pads.
- **Camera:** Overhead three-quarter framing (`fov: 38`, tilted ~48° from horizontal) so the table, 3D stack thickness, opponent card backs, and floating totems show real depth without distorting card legibility.
- **Lighting:** Warm overhead pendant spotlight (`#FFE8C2`, soft penumbra) focused on the central discard pad, cool slate-blue rim fill (`#60A5FA`, low intensity) catching the brass bevels, and subtle emissive table accents driven by game state (`activeSuit`, `pendingBomb`, `KADI_DECLARED`).
- **Props (`suit_totems.glb`, `kadi_props.glb`):**
  - Sculpted metallic 3D suit totems for `CHOOSING_SUIT` and active-suit aura.
  - Faceted Bomb Core orb that scales and pulses faster as `pendingBomb.drawCount` climbs.
  - Heavy brushed-brass Kadi Token that slams down on `KADI_DECLARED`.
  - Discrete height tiers for the 3D Draw Pile (e.g., Full / High / Mid / Low / Empty) instead of rebuilding geometry every single card draw.

---

## 6. Motion & Audio Principles
- **Single Animation Owner:**
  - **Framer Motion** owns the 2.5D player hand, card selection lift, HUD badges, overlays, and social reactions.
  - **React Three Fiber / GSAP** owns the 3D arena camera, flying 3D card arcs, direction ring spin, bomb core pulse, and WebGL particle bursts.
  - Never animate the same element with both libraries.
- **Pacing:** Normal card plays resolve briskly (`220–280ms`). Multi-card combos stagger at `80ms` with escalating impact. Reserve full-table drama (dimmed spotlight, shockwaves, camera shake) for **Bombs**, **Ace Blocks**, **Niko Kadi!**, and **Round Victory**.
- **State Authority:** `@kadi/game-engine` commits every move before the Animation Director and Audio Director present the resulting `DomainEvent[]`. Animations are always interruptible and never block valid gameplay input.