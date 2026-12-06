# CardKit: cards in three independent layers

| Layer | Lives in | Answers | Change it to... |
|---|---|---|---|
| **Rules** | `cards.js` | What is this card? (name, text, action, counter, tag, Ministry id, Affiliation id) | add or rebalance a card |
| **Artwork** | `public/art/manifest.json` | Which picture does it use? | replace one card's art, in any skin |
| **Skin** | `public/cardkit/skins/*.js` + `.css` | How is it drawn? | add a new look (compact, large print, ...) |

A skin never reads card data or image paths. It receives a **view model** (`CardKit.describe(id)`), asks for pictures
with `K.img(vm, slot, cls)`, and wraps optional pieces in `K.f('<feature>', html)`.
`node public/cardkit/check.js` fails if rules contain art, a card lacks art, or a skin hard-codes a path.

## Replace one card's artwork (every skin picks it up)
Edit its entry in `public/art/manifest.json`:
```json
"Gift": { "src": "/art/my-new-gift.jpg", "focus": "50% 30%" }
```
`focus` is the crop point when a skin shows only part of the picture. Optional per-slot picture:
`"variants": { "thumb": "/art/Gift_small.jpg" }` (slots: `card`, `thumb`, ...).

**Artwork packs** replace art without touching the base files: put a partial manifest at
`public/art/packs/<name>/manifest.json` (see `packs/example`) and open `/?artpack=<name>`
(or `localStorage.mopc_artpack = '<name>'`). Cards the pack does not list keep their normal art.

## Add a skin
1. `public/cardkit/skins/<name>.js`: `CardKit.registerSkin('<name>', { label, slots: { card, tile, ... } })`.
   `card`/`mini`/`inspect` return the *inner* HTML of the card (the kit adds the root `div.card.skin-<name>`).
   `tile` (business/trap chip) and `thumb` (picture-only) return complete HTML. Missing slots come from `full`.
2. `public/cardkit/skins/<name>.css`: scope every rule to `.skin-<name>`.
3. Add the `<script>` and `<link>` to `public/index.html`. It appears in Modes & Settings > Card look.

## Features: colour, shape and friends
Features are display toggles any skin can honour, switchable by the player for every card at once:
`ministry` (colour), `affil` (shape), `tag`, `counter`, `faction`. Add one by listing it in `FEATURES` in
`cardkit.js` and wrapping its markup in `K.f('name', ...)` in the skins that show it. Colours and shapes themselves
are defined once, as `MINISTRIES` / `AFFILS` in `cards.js`; cards only reference their ids, so adding, removing or
restyling a colour or shape never touches a card.
