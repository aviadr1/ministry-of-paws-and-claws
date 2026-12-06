# Card Art System (`ART.md`)

Procedural SVG card illustrations for the **Cats vs. Dogs** satirical dystopian card game, built in code following the Drip `drip-art` methodology.

## Style Direction

**Comic-Dystopia Editorial (Oatmeal / Exploding Kittens × Terry Gilliam's *Brazil*)**

- **Line & Fill:** Flat saturated fills bounded by bold, consistent black ink outlines (`#1a1917`), round caps and joins, zero gradients, zero filters, zero blur.
- **Cast:**
  - **Cats (State / Bureaucrats):** Bean-shaped chubby bodies, sharp triangular ears, tiny twitchy whiskers, wide unhinged cartoon eyes with off-center pupils, curled/spiky tails, bureaucratic headgear (peaked commissar caps, helmets, berets, visors).
  - **Dogs (Capitalists / Oligarchs):** Boxy-snouted cartoon hounds with floppy ears, glossy black noses, manic grins, wagging tails, corporate headgear (top hats, bowler hats, monocles, ties, hard hats).
- **World Props (*Brazil* Bureaucracy):** Riveted pneumatic air ducts curving through the background, oversized rubber stamps, steel gulag cages, megaphones, briefcases, bank vault doors, giant scissors, bear traps, ticking bombs, corporate towers, scales, spotlights, chains, and spools of red tape.
- **One Idea Per Card:** Each illustration stages one unmistakable visual gag that reads cleanly as a silhouette even at 25% scale (`100×75` px).

## Canvas & Layers

- **Format:** `viewBox="0 0 400 300"`, `width="400"`, `height="300"` (4:3 card art window).
- **Ground Line:** Fixed at `y = 246` (leaves the bottom ~54 units clear for the card's affiliation ribbon overlay).
- **Layer Order (strictly enforced in every SVG):**
  1. `<g id="bg">` — Ministry or Crisis flat ground fill + optional subtle architectural backdrop silhouette.
  2. `<g id="rhythm">` — Background bureaucratic atmosphere: riveted pneumatic ducts, halftone dot grids, or radial action bursts.
  3. `<g id="ground">` — Single horizontal ink ground line (`y = 246`) with round caps.
  4. `<g id="props">` — Large focal props (vaults, cages, towers, stamps, bombs, scales, traps).
  5. `<g id="figures">` — Expressive Cat and/or Dog characters interacting directly with the props.
  6. `<g id="fg">` — Foreground comic energy: sparks, ink speed lines, flying papers, dust puffs, sweat drops.

## Fixed Palette

| Role | Hex | Usage |
|---|---|---|
| Ink | `#1a1917` | All outlines, pupils, noses, ground line, silhouettes |
| Paper | `#faf6ee` | Eyes, papers, shirts, highlights, bright accents |
| White | `#ffffff` | Eye sclera, specular dots, crisp contrast badges |
| Steel | `#8a929a` | Pneumatic ducts, vault doors, cages, scissors, chains |
| Steel Dark | `#50575e` | Duct shadows, bomb casings, prison bars, briefcases |
| Gold | `#f5b82e` | Coins, crowns, badges, sirens, star emblems |
| Cat Fur (Ginger) | `#e89643` | Primary Cat coat |
| Cat Fur (Slate) | `#a49da8` | Secondary Cat coat |
| Dog Fur (Tan) | `#c98849` | Primary Dog coat |
| Dog Fur (Cream) | `#e6c69c` | Secondary Dog coat |

### Ministry & Crisis Themes

| Theme | Primary Accent | Background Tint |
|---|---|---|
| Ministry of Peace | `#1b6b7a` | `#d6eff3` |
| Ministry of Education | `#b57400` | `#fdf1cc` |
| Ministry of Love | `#b82442` | `#fcd9e0` |
| Ministry of Wealth | `#1c7c4a` | `#d5f2e1` |
| Crisis Hazard | `#ff7b29` | `#2a1715` (highlight `#ffd15c`) |

## Stroke Width Budget (Max 3)

Every `stroke-width` across all 32 SVGs is restricted to exactly three values:

- `4` — Bold outlines: character bodies, major props, ground line, vault/cage frames.
- `2.5` — Medium detail: limbs, ears, hats, eyes, mouths, duct ribs, stamp handles.
- `1.5` — Fine rhythm: whiskers, motion lines, halftone accents, duct rivets, paper creases.

## Drip Lint Rules

All 32 generated SVGs must pass `art/src/lint.mjs` with zero errors:

1. Valid XML and valid `viewBox="0 0 400 300"`.
2. Zero forbidden tags: no `<text>`, `<image>`, `<mask>`, `<clipPath>`, `<filter>`, `<linearGradient>`, `<radialGradient>`.
3. At most 3 distinct `stroke-width` values (`1.5`, `2.5`, `4`), no CSS `stroke-width`.
4. Exact 6 named layer groups in z-order: `bg`, `rhythm`, `ground`, `props`, `figures`, `fg`.
5. All `id` attributes unique within each SVG.
6. All 32 cards (27 deck cards + 5 Crisis cards) present in `public/art/<Name>.svg`.


## How the art is used in the game
The game never hard-codes these files. `public/art/manifest.json` maps each card to a picture and `public/cardkit/` draws cards from it; see `public/cardkit/README.md` to replace one card's art or add a skin.
