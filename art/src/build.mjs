// Procedural Drip SVG generator for all 32 cards (27 deck cards + 5 Crises).
// Run: node art/src/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  W, H, GROUND, SW, C, rng, hashStr, r1, p2,
  wrapSvg, bgFill, dotGrid, burstLines, pneumaticDuct, skylineBg, hazardBanner,
  catFigure, dogFigure,
  rubberStamp, stampImprint, briefcase, cage, megaphone, scales, bomb,
  building, bearTrap, scissors, vaultDoor, giftBox, cashBag, cardFan,
  shieldEmblem, picketSign, bubbleOrb, keyProp, tvTower, magnifyingGlass,
  spark, sweatDrop, flyingPaper, dustPuff, motionArc,
} from './kit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../../public/art');

const M = C.ministries;

function ministryBg(ministryKey, seed) {
  const th = M[ministryKey];
  const bg = bgFill(th.bg) + skylineBg(GROUND, th.accent + '22', seed);
  // Note: avoid alpha hex? Actually flat 6-digit hex is cleaner for Drip!
  // Let's use solid flat paper/tinted shapes only — no alpha hexes.
  return bgFill(th.bg);
}

// Helper for subtle flat architectural backdrop using pure 6-digit hexes
function flatBackdrop(ministryKey, seed, ductPts) {
  const th = M[ministryKey];
  const bg = bgFill(th.bg);
  let rhythm = dotGrid(22, 22, 5, 3, 18, th.accent, 2.2) + dotGrid(300, 170, 5, 3, 18, th.accent, 2.2);
  if (ductPts) {
    rhythm += pneumaticDuct(ductPts, 24, C.steel, C.ink);
  }
  return { bg, rhythm, accent: th.accent };
}

function crisisBackdrop(seed) {
  const bg = bgFill(C.crisis.bg, C.crisis.surface);
  const rhythm =
    burstLines(200, 136, 56, 178, 16, C.crisis.accent, SW.thin) +
    hazardBanner(0, 260, W, 22, C.crisis.accent, C.ink);
  return { bg, rhythm };
}

// ---- All 32 Card Scene Builders ----

const SCENES = {
  // === CATS: ACTIONS ===

  Gift() {
    const { bg, rhythm, accent } = flatBackdrop('love', 101, [[0, 54], [120, 54], [120, 0]]);
    const props =
      giftBox(200, GROUND - 10, 74, 62, accent, C.gold) +
      motionArc(144, 152, 198, 108, 250, 148, C.ink);
    const figures =
      catFigure({ id: 'cat-a', x: 96, y: GROUND, scale: 0.92, face: 1, fur: C.catGinger, expr: 'smug', hat: 'commissar', accent, pose: 'point' }) +
      dogFigure({ id: 'dog-a', x: 306, y: GROUND, scale: 0.92, face: -1, fur: C.dogCream, expr: 'panic', hat: 'bowler', accent: M.wealth.accent, pose: 'cower' });
    const fg =
      spark(200, 148, 12, C.gold) +
      sweatDrop(344, 104, 1.1) +
      sweatDrop(354, 124, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Redistribute() {
    const { bg, rhythm, accent } = flatBackdrop('education', 102, [[280, 0], [280, 58], [400, 58]]);
    const props =
      scales(210, GROUND, 1.15, -14, C.gold) +
      cardFan(118, 134, 3, accent, 0.82) +
      cardFan(302, 164, 2, M.peace.accent, 0.82) +
      motionArc(132, 92, 210, 44, 286, 114, C.ink);
    const figures =
      catFigure({ id: 'cat-a', x: 84, y: GROUND, scale: 0.88, face: 1, fur: C.catSlate, expr: 'gleeful', hat: 'beret', accent, pose: 'cheer' });
    const fg =
      flyingPaper(210, 62, 22, 0.9) +
      spark(294, 116, 11, C.gold);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Seize() {
    const { bg, rhythm, accent } = flatBackdrop('peace', 103, [[0, 46], [400, 46]]);
    const props =
      cashBag(202, GROUND - 20, 1.05, C.paper, M.wealth.accent) +
      cardFan(204, 126, 3, accent, 0.88) +
      burstLines(202, 152, 42, 76, 10, accent, SW.thin);
    const figures =
      catFigure({ id: 'cat-a', x: 102, y: GROUND, scale: 0.94, face: 1, fur: C.catSlate, expr: 'angry', hat: 'helmet', accent, pose: 'run', tail: 'whip' }) +
      dogFigure({ id: 'dog-a', x: 306, y: GROUND, scale: 0.9, face: -1, fur: C.dogTan, expr: 'shocked', hat: 'tophat', accent: M.wealth.accent, pose: 'cower' });
    const fg =
      dustPuff(64, GROUND - 8, 0.9) +
      sweatDrop(344, 108, 1.1) +
      flyingPaper(254, 92, 28, 0.8);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Jail() {
    const { bg, rhythm, accent } = flatBackdrop('peace', 104, [[0, 42], [110, 42], [110, 0]]);
    const props =
      `<path d="M236 0V66" stroke="${C.ink}" stroke-width="${SW.bold}"/>` +
      cage(236, GROUND, 138, 166, 6);
    const figures =
      dogFigure({ id: 'dog-a', x: 236, y: GROUND - 14, scale: 0.78, face: -1, fur: C.dogCream, expr: 'panic', hat: 'none', accent: M.wealth.accent, pose: 'cower' }) +
      catFigure({ id: 'cat-a', x: 86, y: GROUND, scale: 0.9, face: 1, fur: C.catGinger, expr: 'smug', hat: 'commissar', accent, pose: 'point' });
    const fg =
      sweatDrop(282, 122, 1.0) +
      spark(236, 174, 10, C.gold);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Purge() {
    const { bg, rhythm, accent } = flatBackdrop('love', 105, [[0, 52], [400, 52]]);
    const props =
      `<rect x="190" y="196" width="124" height="50" rx="6" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.bold}"/>` +
      stampImprint(252, 222, 92, 32, -5, accent) +
      rubberStamp(248, 178, 1.25, -10, accent) +
      burstLines(252, 198, 48, 86, 10, accent, SW.med);
    const figures =
      catFigure({ id: 'cat-a', x: 96, y: GROUND, scale: 0.96, face: 1, fur: C.catGinger, expr: 'gleeful', hat: 'commissar', accent, pose: 'cheer', tail: 'poof' });
    const fg =
      spark(188, 194, 14, C.gold) +
      spark(318, 190, 12, C.gold) +
      flyingPaper(334, 118, 30, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Nationalize() {
    const { bg, rhythm, accent } = flatBackdrop('education', 106, [[0, 74], [140, 74], [140, 130]]);
    const props =
      building(242, GROUND, 96, 170, C.steel, accent, false) +
      stampImprint(242, 152, 86, 34, -14, M.love.accent) +
      rubberStamp(328, 126, 0.95, 22, M.love.accent);
    const figures =
      catFigure({ id: 'cat-a', x: 96, y: GROUND, scale: 0.94, face: 1, fur: C.catSlate, expr: 'smug', hat: 'commissar', accent, pose: 'point' });
    const fg =
      spark(196, 124, 12, C.gold) +
      flyingPaper(160, 80, -20, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Strike() {
    const { bg, rhythm, accent } = flatBackdrop('peace', 107, [[290, 0], [290, 56], [400, 56]]);
    const props =
      building(286, GROUND, 90, 162, C.steel, C.steelDark, true) +
      `<path d="M244 108L328 228M328 108L244 228" stroke="${M.love.accent}" stroke-width="${SW.bold}" stroke-linecap="round"/>` +
      picketSign(148, 174, 96, 56, -8, M.love.accent);
    const figures =
      catFigure({ id: 'cat-a', x: 96, y: GROUND, scale: 0.92, face: 1, fur: C.catGinger, expr: 'angry', hat: 'beret', accent, pose: 'cheer', tail: 'whip' });
    const fg =
      spark(194, 110, 12, C.gold) +
      dustPuff(218, GROUND - 6, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Propaganda() {
    const { bg, rhythm, accent } = flatBackdrop('education', 108, [[0, 48], [160, 48], [160, 0]]);
    const props =
      megaphone(216, 146, 1.25, 1, accent) +
      cardFan(318, 134, 3, M.love.accent, 0.95) +
      burstLines(318, 134, 42, 74, 10, accent, SW.thin);
    const figures =
      catFigure({ id: 'cat-a', x: 102, y: GROUND, scale: 0.96, face: 1, fur: C.catGinger, expr: 'hypno', hat: 'commissar', accent, pose: 'point', tail: 'poof' });
    const fg =
      flyingPaper(290, 62, 16, 0.8) +
      spark(266, 106, 10, C.gold);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Dragnet() {
    const { bg, rhythm, accent } = flatBackdrop('peace', 109, [[0, 50], [400, 50]]);
    const props =
      bearTrap(210, GROUND, 0.9, false) +
      bearTrap(318, GROUND, 0.85, true) +
      magnifyingGlass(226, 152, 38, -28, accent);
    const figures =
      catFigure({ id: 'cat-a', x: 94, y: GROUND, scale: 0.94, face: 1, fur: C.catSlate, expr: 'angry', hat: 'helmet', accent, pose: 'point' });
    const fg =
      spark(318, 206, 13, C.gold) +
      spark(210, 212, 10, M.love.accent);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  // === CATS: REGULATIONS ===

  Antitrust() {
    const { bg, rhythm, accent } = flatBackdrop('education', 110, [[0, 44], [120, 44], [120, 0]]);
    const props =
      building(238, GROUND, 88, 168, C.steel, M.wealth.accent, true) +
      scissors(178, 142, 1.25, -18, accent);
    const figures =
      catFigure({ id: 'cat-a', x: 86, y: GROUND, scale: 0.9, face: 1, fur: C.catGinger, expr: 'gleeful', hat: 'commissar', accent, pose: 'cheer' });
    const fg =
      spark(242, 132, 14, C.gold) +
      flyingPaper(316, 104, 24, 0.9) +
      flyingPaper(334, 152, -16, 0.8);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  WealthTax() {
    const { bg, rhythm, accent } = flatBackdrop('love', 111, [[260, 0], [260, 54], [400, 54]]);
    const props =
      scales(214, GROUND, 1.15, 16, C.gold) +
      building(126, 178, 42, 74, C.steel, M.wealth.accent, false) +
      cashBag(302, 224, 0.88, C.paper, accent) +
      stampImprint(214, 70, 88, 30, -4, accent);
    const figures =
      catFigure({ id: 'cat-a', x: 76, y: GROUND, scale: 0.84, face: 1, fur: C.catSlate, expr: 'smug', hat: 'commissar', accent, pose: 'point' });
    const fg =
      spark(302, 154, 12, C.gold) +
      flyingPaper(340, 108, 18, 0.8);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Curfew() {
    // Dramatic dusk searchlight scene in Peace palette
    const accent = M.peace.accent;
    const bg = bgFill(C.steelDark) + `<rect x="0" y="0" width="${W}" height="18" fill="${accent}"/>`;
    const rhythm =
      // Searchlight beam cone from top-left guard tower
      `<path d="M56 32L218 ${GROUND}H370L106 32Z" fill="${M.education.bg}"/>` +
      pneumaticDuct([[0, 52], [116, 52], [116, 0]], 22, C.steel, C.ink);
    const props =
      `<circle cx="76" cy="40" r="22" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.bold}"/>` +
      shieldEmblem(156, 194, 58, 68, accent, C.steel) +
      `<path d="M126 162L186 226M186 162L126 226" stroke="${M.love.accent}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    const figures =
      dogFigure({ id: 'dog-a', x: 288, y: GROUND, scale: 0.94, face: -1, fur: C.dogTan, expr: 'panic', hat: 'tophat', accent: M.wealth.accent, pose: 'cower' });
    const fg =
      sweatDrop(334, 108, 1.1) +
      sweatDrop(242, 118, 0.9);
    return wrapSvg({ bg, rhythm, props, figures, fg, groundColor: C.ink });
  },

  Censorship() {
    const { bg, rhythm, accent } = flatBackdrop('wealth', 113, [[0, 48], [400, 48]]);
    const props =
      `<rect x="176" y="72" width="144" height="174" rx="6" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.bold}"/>` +
      `<rect x="192" y="96" width="112" height="18" fill="${C.ink}"/>` +
      `<rect x="192" y="128" width="96" height="18" fill="${C.ink}"/>` +
      `<rect x="192" y="160" width="112" height="18" fill="${C.ink}"/>` +
      `<rect x="192" y="192" width="84" height="18" fill="${C.ink}"/>` +
      stampImprint(248, 152, 104, 38, -14, M.love.accent) +
      rubberStamp(334, 184, 0.95, 16, M.love.accent);
    const figures =
      catFigure({ id: 'cat-a', x: 92, y: GROUND, scale: 0.94, face: 1, fur: C.catSlate, expr: 'deadpan', hat: 'commissar', accent, pose: 'point' });
    const fg =
      spark(174, 154, 10, C.gold) +
      flyingPaper(348, 90, 24, 0.8);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  // === DOGS: BUSINESSES ===

  ShieldCo() {
    const { bg, rhythm, accent } = flatBackdrop('peace', 201, [[270, 0], [270, 56], [400, 56]]);
    const props =
      shieldEmblem(238, 162, 114, 134, accent, C.gold) +
      burstLines(238, 162, 72, 98, 10, accent, SW.thin);
    const figures =
      dogFigure({ id: 'dog-a', x: 108, y: GROUND, scale: 0.94, face: 1, fur: C.dogTan, expr: 'smug', hat: 'tophat', accent, pose: 'point' });
    const fg =
      spark(294, 116, 13, C.gold) +
      spark(184, 212, 10, C.gold);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  MediaCo() {
    const { bg, rhythm, accent } = flatBackdrop('education', 202, [[0, 48], [130, 48], [130, 0]]);
    const props =
      tvTower(268, GROUND, 168, accent) +
      giftBox(346, 138, 42, 36, M.love.accent, C.gold);
    const figures =
      dogFigure({ id: 'dog-a', x: 106, y: GROUND, scale: 0.94, face: 1, fur: C.dogCream, expr: 'gleeful', hat: 'bowler', accent, pose: 'cheer' });
    const fg =
      spark(268, 78, 12, C.gold) +
      motionArc(320, 108, 336, 72, 366, 86, C.ink);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Franchise() {
    const { bg, rhythm, accent } = flatBackdrop('wealth', 203, [[0, 44], [400, 44]]);
    const props =
      building(188, GROUND, 54, 114, C.steel, accent, false) +
      building(256, GROUND, 54, 136, C.steel, accent, false) +
      building(324, GROUND, 54, 158, C.steel, accent, false);
    const figures =
      dogFigure({ id: 'dog-a', x: 92, y: GROUND, scale: 0.92, face: 1, fur: C.dogTan, expr: 'greedy', hat: 'tophat', accent, pose: 'cheer' });
    const fg =
      spark(188, 106, 10, C.gold) +
      spark(256, 84, 11, C.gold) +
      spark(324, 62, 13, C.gold);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Holding() {
    const { bg, rhythm, accent } = flatBackdrop('wealth', 204, [[90, 148], [200, 148], [310, 148]]);
    const props =
      building(86, GROUND, 60, 116, C.steelDark, accent, false) +
      building(314, GROUND, 60, 116, C.steelDark, accent, false) +
      building(200, GROUND, 86, 178, C.steel, C.gold, false);
    const figures =
      dogFigure({ id: 'dog-a', x: 200, y: GROUND, scale: 0.82, face: 1, fur: C.dogCream, expr: 'smug', hat: 'crown', accent, pose: 'cheer' });
    const fg =
      spark(144, 148, 10, C.gold) +
      spark(256, 148, 10, C.gold);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Hedge() {
    const { bg, rhythm, accent } = flatBackdrop('peace', 205, [[280, 0], [280, 56], [400, 56]]);
    const props =
      bomb(256, GROUND - 50, 50, false, C.crisis.accent) +
      scissors(288, 118, 1.05, -35, C.gold);
    const figures =
      dogFigure({ id: 'dog-a', x: 104, y: GROUND, scale: 0.94, face: 1, fur: C.dogTan, expr: 'smug', hat: 'hardhat', accent, pose: 'point' });
    const fg =
      spark(294, 114, 13, C.gold) +
      sweatDrop(148, 106, 0.9);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Lobbyists() {
    const { bg, rhythm, accent } = flatBackdrop('education', 206, [[0, 48], [160, 48], [160, 0]]);
    const props =
      briefcase(200, GROUND - 26, 84, 54, C.steelDark, C.gold, true);
    const figures =
      dogFigure({ id: 'dog-a', x: 98, y: GROUND, scale: 0.92, face: 1, fur: C.dogTan, expr: 'smug', hat: 'bowler', accent, pose: 'point' }) +
      dogFigure({ id: 'dog-b', x: 302, y: GROUND, scale: 0.92, face: -1, fur: C.dogCream, expr: 'greedy', hat: 'tophat', accent: M.wealth.accent, pose: 'point' });
    const fg =
      spark(200, 174, 12, C.gold) +
      flyingPaper(200, 110, -14, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Vault() {
    const { bg, rhythm, accent } = flatBackdrop('wealth', 207, [[0, 48], [400, 48]]);
    const props =
      vaultDoor(258, 158, 82, accent) +
      bearTrap(164, GROUND, 0.78, false);
    const figures =
      dogFigure({ id: 'dog-a', x: 96, y: GROUND, scale: 0.92, face: 1, fur: C.dogTan, expr: 'greedy', hat: 'tophat', accent, pose: 'stand' });
    const fg =
      spark(258, 158, 12, C.gold) +
      spark(328, 104, 10, C.gold);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  // === DOGS: ACTIONS ===

  Buyout() {
    const { bg, rhythm, accent } = flatBackdrop('wealth', 208, [[0, 46], [140, 46], [140, 0]]);
    const props =
      building(282, GROUND - 10, 82, 152, C.steel, accent, false) +
      cashBag(184, GROUND - 16, 1.0, C.paper, accent) +
      motionArc(220, 108, 250, 72, 294, 88, C.ink);
    const figures =
      dogFigure({ id: 'dog-a', x: 94, y: GROUND, scale: 0.94, face: 1, fur: C.dogTan, expr: 'greedy', hat: 'tophat', accent, pose: 'run' });
    const fg =
      dustPuff(252, GROUND - 4, 0.95) +
      spark(184, 148, 12, C.gold) +
      flyingPaper(224, 96, 20, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Layoff() {
    const { bg, rhythm, accent } = flatBackdrop('wealth', 209, [[260, 0], [260, 56], [400, 56]]);
    const props =
      cardFan(292, 134, 1, M.love.accent, 1.15) +
      motionArc(156, 166, 224, 108, 274, 132, C.ink) +
      burstLines(292, 134, 38, 66, 8, C.ink, SW.thin);
    const figures =
      dogFigure({ id: 'dog-a', x: 108, y: GROUND, scale: 0.96, face: 1, fur: C.dogCream, expr: 'deadpan', hat: 'bowler', accent, pose: 'point' });
    const fg =
      dustPuff(186, GROUND - 8, 1.0) +
      flyingPaper(334, 96, 32, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Bail() {
    const { bg, rhythm, accent } = flatBackdrop('love', 210, [[0, 44], [120, 44], [120, 0]]);
    const props =
      cage(274, GROUND, 122, 152, 5) +
      keyProp(168, 154, 1.15, -24, C.gold) +
      cardFan(274, 72, 2, accent, 0.85);
    const figures =
      dogFigure({ id: 'dog-a', x: 96, y: GROUND, scale: 0.92, face: 1, fur: C.dogTan, expr: 'gleeful', hat: 'bowler', accent, pose: 'cheer' });
    const fg =
      spark(274, 174, 14, C.gold) +
      spark(274, 58, 10, C.gold);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Bribe() {
    const { bg, rhythm, accent } = flatBackdrop('love', 211, [[0, 48], [400, 48]]);
    const props =
      briefcase(200, GROUND - 26, 78, 50, C.steelDark, C.gold, true) +
      cardFan(200, 114, 2, accent, 0.86) +
      motionArc(142, 132, 200, 82, 258, 132, C.ink);
    const figures =
      dogFigure({ id: 'dog-a', x: 96, y: GROUND, scale: 0.9, face: 1, fur: C.dogTan, expr: 'smug', hat: 'tophat', accent, pose: 'point' }) +
      catFigure({ id: 'cat-a', x: 306, y: GROUND, scale: 0.9, face: -1, fur: C.catGinger, expr: 'wide', hat: 'commissar', accent: M.peace.accent, pose: 'stand' });
    const fg =
      spark(200, 176, 12, C.gold) +
      sweatDrop(342, 112, 0.9);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Lobby() {
    const { bg, rhythm, accent } = flatBackdrop('education', 212, [[240, 0], [240, 88], [320, 88]]);
    const props =
      megaphone(196, 152, 1.1, 1, accent) +
      cardFan(308, 148, 3, M.wealth.accent, 0.95);
    const figures =
      dogFigure({ id: 'dog-a', x: 96, y: GROUND, scale: 0.94, face: 1, fur: C.dogCream, expr: 'smug', hat: 'bowler', accent, pose: 'cheer' });
    const fg =
      spark(308, 96, 12, C.gold) +
      flyingPaper(254, 112, -16, 0.8);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  IPO() {
    const { bg, rhythm, accent } = flatBackdrop('wealth', 213, [[0, 48], [130, 48], [130, 0]]);
    const props =
      // Giant upward stock rocket arrow
      `<path d="M160 226L238 152L272 178L334 74L296 74L344 50L356 102L326 84L276 206L238 178L178 238Z" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>` +
      building(236, GROUND, 66, 122, C.steel, accent, false);
    const figures =
      dogFigure({ id: 'dog-a', x: 98, y: GROUND, scale: 0.94, face: 1, fur: C.dogTan, expr: 'gleeful', hat: 'tophat', accent, pose: 'cheer' });
    const fg =
      spark(344, 52, 15, C.gold) +
      spark(292, 116, 11, C.paper) +
      dustPuff(180, GROUND - 4, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  Takeover() {
    const { bg, rhythm, accent } = flatBackdrop('wealth', 214, [[0, 44], [400, 44]]);
    const props =
      cardFan(198, 108, 3, accent, 0.9) +
      cardFan(202, 188, 3, M.love.accent, 0.9) +
      motionArc(132, 134, 200, 56, 268, 134, C.ink) +
      motionArc(268, 176, 200, 232, 132, 176, C.ink);
    const figures =
      dogFigure({ id: 'dog-a', x: 92, y: GROUND, scale: 0.9, face: 1, fur: C.dogTan, expr: 'greedy', hat: 'tophat', accent, pose: 'run' }) +
      catFigure({ id: 'cat-a', x: 308, y: GROUND, scale: 0.9, face: -1, fur: C.catSlate, expr: 'panic', hat: 'commissar', accent: M.peace.accent, pose: 'cower' });
    const fg =
      spark(200, 148, 13, C.gold) +
      flyingPaper(148, 76, -24, 0.8) +
      flyingPaper(254, 76, 24, 0.8);
    return wrapSvg({ bg, rhythm, props, figures, fg });
  },

  // === CRISES (5) ===

  CRISIS_austerity() {
    const { bg, rhythm } = crisisBackdrop(301);
    const props =
      bomb(200, 154, 56, true, C.crisis.accent);
    const figures =
      catFigure({ id: 'cat-a', x: 84, y: GROUND, scale: 0.84, face: -1, fur: C.catGinger, expr: 'panic', hat: 'commissar', accent: M.love.accent, pose: 'run', tail: 'poof' }) +
      dogFigure({ id: 'dog-a', x: 318, y: GROUND, scale: 0.84, face: 1, fur: C.dogTan, expr: 'panic', hat: 'tophat', accent: M.wealth.accent, pose: 'run' });
    const fg =
      spark(242, 82, 18, C.crisis.alert) +
      sweatDrop(52, 114, 1.0) +
      sweatDrop(354, 114, 1.0);
    return wrapSvg({ bg, rhythm, props, figures, fg, groundColor: C.crisis.alert });
  },

  CRISIS_revolution() {
    const { bg, rhythm } = crisisBackdrop(302);
    const props =
      picketSign(200, 172, 108, 60, -6, C.crisis.accent) +
      cardFan(114, 100, 2, C.crisis.alert, 0.82) +
      cardFan(286, 100, 2, C.crisis.accent, 0.82) +
      motionArc(132, 74, 200, 34, 268, 74, C.crisis.alert);
    const figures =
      catFigure({ id: 'cat-a', x: 96, y: GROUND, scale: 0.88, face: 1, fur: C.catGinger, expr: 'angry', hat: 'beret', accent: M.love.accent, pose: 'cheer', tail: 'whip' }) +
      dogFigure({ id: 'dog-a', x: 306, y: GROUND, scale: 0.88, face: -1, fur: C.dogCream, expr: 'shocked', hat: 'tophat', accent: M.wealth.accent, pose: 'run' });
    const fg =
      spark(200, 78, 15, C.crisis.alert) +
      flyingPaper(154, 134, -22, 0.8) +
      flyingPaper(254, 134, 22, 0.8);
    return wrapSvg({ bg, rhythm, props, figures, fg, groundColor: C.crisis.alert });
  },

  CRISIS_leveling() {
    const { bg, rhythm } = crisisBackdrop(303);
    const props =
      scales(200, GROUND, 1.16, 0, C.crisis.alert) +
      cardFan(114, 142, 4, C.crisis.accent, 0.85) +
      cardFan(286, 142, 1, C.paper, 0.85) +
      motionArc(130, 92, 200, 48, 270, 92, C.crisis.alert);
    const figures =
      dogFigure({ id: 'dog-a', x: 74, y: GROUND, scale: 0.78, face: 1, fur: C.dogTan, expr: 'panic', hat: 'tophat', accent: M.wealth.accent, pose: 'cower' }) +
      catFigure({ id: 'cat-a', x: 326, y: GROUND, scale: 0.78, face: -1, fur: C.catSlate, expr: 'gleeful', hat: 'commissar', accent: M.peace.accent, pose: 'cheer' });
    const fg =
      spark(200, 140, 14, C.crisis.alert) +
      flyingPaper(200, 68, 16, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg, groundColor: C.crisis.alert });
  },

  CRISIS_bubble() {
    const { bg, rhythm } = crisisBackdrop(304);
    const props =
      bubbleOrb(200, 138, 86, M.peace.bg, true) +
      building(200, 212, 66, 126, C.steel, C.crisis.accent, true);
    const figures =
      dogFigure({ id: 'dog-a', x: 92, y: GROUND, scale: 0.84, face: 1, fur: C.dogCream, expr: 'panic', hat: 'bowler', accent: M.wealth.accent, pose: 'cower' }) +
      catFigure({ id: 'cat-a', x: 312, y: GROUND, scale: 0.84, face: -1, fur: C.catGinger, expr: 'gleeful', hat: 'commissar', accent: M.love.accent, pose: 'point' });
    const fg =
      spark(274, 78, 15, C.crisis.alert) +
      spark(124, 92, 12, C.crisis.accent) +
      flyingPaper(296, 120, 28, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg, groundColor: C.crisis.alert });
  },

  CRISIS_boom() {
    const { bg, rhythm } = crisisBackdrop(305);
    const props =
      `<path d="M56 232L148 164L194 192L292 78L254 78L318 46L328 110L298 92L204 222L152 192L74 242Z" fill="${C.crisis.alert}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>` +
      cardFan(196, 108, 3, C.crisis.accent, 0.92);
    const figures =
      catFigure({ id: 'cat-a', x: 96, y: GROUND, scale: 0.84, face: 1, fur: C.catGinger, expr: 'gleeful', hat: 'commissar', accent: M.education.accent, pose: 'cheer' }) +
      dogFigure({ id: 'dog-a', x: 314, y: GROUND, scale: 0.84, face: -1, fur: C.dogTan, expr: 'greedy', hat: 'tophat', accent: M.wealth.accent, pose: 'cheer' });
    const fg =
      spark(318, 48, 16, C.crisis.alert) +
      spark(152, 84, 12, C.crisis.accent) +
      flyingPaper(254, 134, 18, 0.85);
    return wrapSvg({ bg, rhythm, props, figures, fg, groundColor: C.crisis.alert });
  },
};

// ---- Build all 32 SVGs ----

fs.mkdirSync(OUT_DIR, { recursive: true });
const names = Object.keys(SCENES);
for (const name of names) {
  const svg = SCENES[name]();
  const outPath = path.join(OUT_DIR, `${name}.svg`);
  fs.writeFileSync(outPath, svg, 'utf8');
}
console.log(`Generated ${names.length} Drip SVG card illustrations into ${OUT_DIR}`);
