#!/usr/bin/env node
// Guards the three-layer split. Run from the repo root:  node public/cardkit/check.js
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const { CARDS, CRISES } = require(path.join(root, 'cards.js'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/art/manifest.json'), 'utf8'));
let bad = 0;
const fail = m => { console.error('FAIL:', m); bad++; };

// 1. Rules data carries no artwork.
const rules = fs.readFileSync(path.join(root, 'cards.js'), 'utf8');
if (/\bart\s*:/.test(rules)) fail('cards.js must not contain art fields (artwork lives in public/art/manifest.json)');

// 2. Every card and crisis has a manifest entry pointing at a real file; no orphans.
const ids = [...Object.keys(CARDS), ...Object.keys(CRISES).map(k => 'CRISIS:' + k)];
for (const id of ids) {
  const e = manifest.cards[id];
  if (!e) { fail(`manifest has no art entry for ${id}`); continue; }
  if (!fs.existsSync(path.join(root, 'public', e.src))) fail(`${id}: missing file ${e.src}`);
}
for (const id of Object.keys(manifest.cards)) if (!ids.includes(id)) fail(`manifest entry ${id} matches no card`);
for (const pack of fs.existsSync(path.join(root, 'public/art/packs')) ? fs.readdirSync(path.join(root, 'public/art/packs')) : []) {
  const pm = JSON.parse(fs.readFileSync(path.join(root, 'public/art/packs', pack, 'manifest.json'), 'utf8'));
  for (const [id, e] of Object.entries(pm.cards || {})) {
    if (!ids.includes(id)) fail(`pack ${pack}: ${id} matches no card`);
    if (e.src && !fs.existsSync(path.join(root, 'public', e.src))) fail(`pack ${pack}: ${id}: missing file ${e.src}`);
  }
}

// 3. Skins and app code never hard-code image paths or read card art.
const skinDir = path.join(root, 'public/cardkit/skins');
for (const f of fs.readdirSync(skinDir).filter(f => f.endsWith('.js'))) {
  const src = fs.readFileSync(path.join(skinDir, f), 'utf8');
  if (/\/art\//.test(src) || /\.art\b/.test(src)) fail(`skin ${f} must get pictures from K.img()/K.art(), not paths`);
  if (/CARD_DATA|CARDS\[/.test(src)) fail(`skin ${f} must use the view model, not raw card data`);
}
const app = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
if (/<img(?![^>]*player-avatar)[^>]*(src="\$\{|\/art\/)/.test(app) || /\.art\b/.test(app.replace(/CardKit\.art\(/g, ''))) fail('app.js builds <img> tags or reads .art directly; use CardKit');

console.log(bad ? `${bad} problem(s)` : `ok: ${ids.length} cards/crises, art separate from rules, skins decoupled`);
process.exit(bad ? 1 : 0);
