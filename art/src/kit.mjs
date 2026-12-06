// Shared Drip art kit for the Cats vs. Dogs satirical dystopian card game.
// Every shape is computed from numbers; zero recalled path data, zero gradients/filters/text.

export const W = 400;
export const H = 300;
export const GROUND = 246;

// Strictly 3 stroke widths across the entire set (Drip rule).
export const SW = {
  bold: 4,
  med: 2.5,
  thin: 1.5,
};

export const PALETTE = {
  ink: '#1a1917',
  paper: '#faf6ee',
  white: '#ffffff',
  steel: '#8a929a',
  steelDark: '#50575e',
  gold: '#f5b82e',
  catGinger: '#e89643',
  catSlate: '#a49da8',
  dogTan: '#c98849',
  dogCream: '#e6c69c',
  ministries: {
    peace:     { accent: '#1b6b7a', bg: '#d6eff3' },
    education: { accent: '#b57400', bg: '#fdf1cc' },
    love:      { accent: '#b82442', bg: '#fcd9e0' },
    wealth:    { accent: '#1c7c4a', bg: '#d5f2e1' },
  },
  crisis: {
    bg: '#2a1715',
    accent: '#ff7b29',
    alert: '#ffd15c',
    surface: '#442622',
  },
};

export const C = PALETTE;

// Deterministic mulberry32 PRNG
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const r1 = (n) => Math.round(n * 10) / 10;
export const p2 = (pt) => `${r1(pt[0])} ${r1(pt[1])}`;
export const pick = (rand, list) => list[Math.floor(rand() * list.length)];

// Standard SVG document with Drip's exact 6 named layers in z-order.
export function wrapSvg({ bg = '', rhythm = '', ground = '', props = '', figures = '', fg = '', groundColor = C.ink, hideGround = false }) {
  const groundLine = hideGround
    ? ground
    : `<path d="M18 ${GROUND}H${W - 18}" fill="none" stroke="${groundColor}" stroke-width="${SW.bold}" stroke-linecap="round"/>${ground}`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<g id="bg">${bg}</g>` +
    `<g id="rhythm">${rhythm}</g>` +
    `<g id="ground">${groundLine}</g>` +
    `<g id="props">${props}</g>` +
    `<g id="figures">${figures}</g>` +
    `<g id="fg">${fg}</g>` +
    `</svg>\n`
  );
}

// ---- Background & Rhythm (Brazil Bureaucracy Atmosphere) ----

export function bgFill(fill, stripeColor = null) {
  let s = `<rect x="0" y="0" width="${W}" height="${H}" fill="${fill}"/>`;
  if (stripeColor) {
    s += `<rect x="0" y="${GROUND}" width="${W}" height="${H - GROUND}" fill="${stripeColor}"/>`;
  }
  return s;
}

export function dotGrid(x, y, cols, rows, gap, color, r = 2.4) {
  let s = '';
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      s += `<circle cx="${r1(x + i * gap)}" cy="${r1(y + j * gap)}" r="${r1(r)}" fill="${color}"/>`;
    }
  }
  return s;
}

export function burstLines(cx, cy, rIn, rOut, count, color, sw = SW.thin) {
  let s = '';
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const len = i % 2 === 0 ? rOut : rIn + (rOut - rIn) * 0.65;
    const x1 = cx + Math.cos(a) * rIn;
    const y1 = cy + Math.sin(a) * rIn;
    const x2 = cx + Math.cos(a) * len;
    const y2 = cy + Math.sin(a) * len;
    s += `<path d="M${p2([x1, y1])}L${p2([x2, y2])}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`;
  }
  return s;
}

export function pneumaticDuct(pts, width = 26, fill = C.steel, ribColor = C.ink) {
  if (pts.length < 2) return '';
  let d = `M${p2(pts[0])}`;
  for (let i = 1; i < pts.length; i++) d += `L${p2(pts[i])}`;
  // Draw outer ink casing, inner metal fill, and rib ticks along segments
  let s = '';
  // Build thick stroked duct as filled ribbon + ink outline via offset polygon per segment
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = (-dy / len) * (width / 2);
    const ny = (dx / len) * (width / 2);
    const poly = [
      [x1 + nx, y1 + ny],
      [x2 + nx, y2 + ny],
      [x2 - nx, y2 - ny],
      [x1 - nx, y1 - ny],
    ];
    s += `<path d="M${poly.map(p2).join('L')}Z" fill="${fill}" stroke="${ribColor}" stroke-width="${SW.med}" stroke-linejoin="round"/>`;
    // Rib lines every 16px
    const steps = Math.max(1, Math.floor(len / 16));
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const mx = x1 + dx * t;
      const my = y1 + dy * t;
      s += `<path d="M${p2([mx + nx * 0.92, my + ny * 0.92])}L${p2([mx - nx * 0.92, my - ny * 0.92])}" fill="none" stroke="${ribColor}" stroke-width="${SW.thin}"/>`;
    }
  }
  // Elbow joints at interior vertices
  for (let i = 1; i < pts.length - 1; i++) {
    const [jx, jy] = pts[i];
    s += `<circle cx="${r1(jx)}" cy="${r1(jy)}" r="${r1(width * 0.56)}" fill="${C.steelDark}" stroke="${ribColor}" stroke-width="${SW.med}"/>`;
    s += `<circle cx="${r1(jx)}" cy="${r1(jy)}" r="${r1(width * 0.2)}" fill="${fill}" stroke="${ribColor}" stroke-width="${SW.thin}"/>`;
  }
  return s;
}

export function skylineBg(baseY, fill, seed = 1) {
  const rand = rng(seed);
  let s = '';
  let x = 10;
  while (x < W - 20) {
    const bw = 26 + Math.floor(rand() * 34);
    const bh = 40 + Math.floor(rand() * 88);
    s += `<rect x="${r1(x)}" y="${r1(baseY - bh)}" width="${r1(bw)}" height="${r1(bh)}" fill="${fill}"/>`;
    x += bw + 6 + Math.floor(rand() * 14);
  }
  return s;
}

export function hazardBanner(x, y, w, h, colorA = C.crisis.accent, colorB = C.ink) {
  let s = `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${colorA}" stroke="${colorB}" stroke-width="${SW.med}"/>`;
  const step = 22;
  for (let sx = x - h; sx < x + w; sx += step) {
    const x1 = Math.max(x, sx);
    const x2 = Math.min(x + w, sx + step * 0.5);
    const x3 = Math.min(x + w, sx + h + step * 0.5);
    const x4 = Math.max(x, sx + h);
    if (x2 > x1 && x3 > x4) {
      const pts = [[x1, y], [x2, y], [x3, y + h], [x4, y + h]];
      s += `<path d="M${pts.map(p2).join('L')}Z" fill="${colorB}"/>`;
    }
  }
  return s;
}

// ---- Expressive Oatmeal / Exploding Kittens Cartoon Eyes & Mouths ----

function cartoonFace(cx, cy, face, expr, isDog = false) {
  let s = '';
  const dir = face >= 0 ? 1 : -1;
  const eyeY = cy - (isDog ? 4 : 3);
  const e1x = cx + dir * 2 - 9;
  const e2x = cx + dir * 2 + 9;
  const r1e = expr === 'panic' || expr === 'wide' ? 8.5 : 7.2;
  const r2e = expr === 'panic' ? 6.5 : expr === 'smug' ? 6.5 : 7.2;

  // Sclera
  s += `<circle cx="${r1(e1x)}" cy="${r1(eyeY)}" r="${r1(r1e)}" fill="${C.white}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  s += `<circle cx="${r1(e2x)}" cy="${r1(eyeY)}" r="${r1(r2e)}" fill="${C.white}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;

  // Pupils (slightly manic/asymmetric for Oatmeal charm)
  if (expr === 'hypno') {
    s += `<circle cx="${r1(e1x)}" cy="${r1(eyeY)}" r="4.2" fill="none" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
    s += `<circle cx="${r1(e2x)}" cy="${r1(eyeY)}" r="4.2" fill="none" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
    s += `<circle cx="${r1(e1x)}" cy="${r1(eyeY)}" r="1.6" fill="${C.ink}"/>`;
    s += `<circle cx="${r1(e2x)}" cy="${r1(eyeY)}" r="1.6" fill="${C.ink}"/>`;
  } else if (expr === 'deadpan') {
    s += `<circle cx="${r1(e1x + dir * 1.5)}" cy="${r1(eyeY + 1)}" r="2.2" fill="${C.ink}"/>`;
    s += `<circle cx="${r1(e2x + dir * 1.5)}" cy="${r1(eyeY + 1)}" r="2.2" fill="${C.ink}"/>`;
    s += `<path d="M${p2([e1x - 8, eyeY - 2])}H${r1(e1x + 8)}M${p2([e2x - 8, eyeY - 2])}H${r1(e2x + 8)}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  } else {
    const pOffY = expr === 'panic' ? -1 : 0.5;
    s += `<circle cx="${r1(e1x + dir * 2.2)}" cy="${r1(eyeY + pOffY)}" r="${expr === 'panic' ? 1.8 : 2.6}" fill="${C.ink}"/>`;
    s += `<circle cx="${r1(e2x + dir * 1.6)}" cy="${r1(eyeY - pOffY)}" r="${expr === 'panic' ? 1.8 : 2.6}" fill="${C.ink}"/>`;
  }

  // Eyebrows
  if (expr === 'angry' || expr === 'greedy') {
    s += `<path d="M${p2([e1x - 7, eyeY - 10])}L${p2([e1x + 7, eyeY - 5])}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
    s += `<path d="M${p2([e2x + 7, eyeY - 10])}L${p2([e2x - 7, eyeY - 5])}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  } else if (expr === 'smug') {
    s += `<path d="M${p2([e1x - 7, eyeY - 8])}L${p2([e1x + 6, eyeY - 6])}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
    s += `<path d="M${p2([e2x - 6, eyeY - 9])}Q${p2([e2x, eyeY - 13])} ${p2([e2x + 7, eyeY - 8])}" fill="none" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  } else if (expr === 'panic' || expr === 'shocked') {
    s += `<path d="M${p2([e1x - 6, eyeY - 12])}Q${p2([e1x, eyeY - 16])} ${p2([e1x + 5, eyeY - 11])}" fill="none" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
    s += `<path d="M${p2([e2x - 5, eyeY - 11])}Q${p2([e2x, eyeY - 16])} ${p2([e2x + 6, eyeY - 12])}" fill="none" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  }

  // Nose & Mouth
  const my = cy + 9;
  const mx = cx + dir * 2;
  if (isDog) {
    // Dog snout bump + big glossy black nose
    s += `<ellipse cx="${r1(mx + dir * 5)}" cy="${r1(my - 1)}" rx="12" ry="8" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
    s += `<ellipse cx="${r1(mx + dir * 11)}" cy="${r1(my - 4)}" rx="5.5" ry="4" fill="${C.ink}"/>`;
    s += `<circle cx="${r1(mx + dir * 12.5)}" cy="${r1(my - 5.2)}" r="1.4" fill="${C.white}"/>`;
  } else {
    // Tiny pink/ink triangle cat nose
    s += `<path d="M${p2([mx - 3, my - 4])}L${p2([mx + 3, my - 4])}L${p2([mx, my])}Z" fill="${C.ink}"/>`;
    // Cat whiskers
    for (const wy of [-2, 2]) {
      s += `<path d="M${p2([mx - 12, my + wy])}L${p2([mx - 25, my + wy * 2 - 1])}" stroke="${C.ink}" stroke-width="${SW.thin}" stroke-linecap="round"/>`;
      s += `<path d="M${p2([mx + 12, my + wy])}L${p2([mx + 25, my + wy * 2 - 1])}" stroke="${C.ink}" stroke-width="${SW.thin}" stroke-linecap="round"/>`;
    }
  }

  // Mouth shapes
  if (expr === 'panic' || expr === 'shocked') {
    s += `<ellipse cx="${r1(mx)}" cy="${r1(my + 6)}" rx="7" ry="8" fill="${C.ministries.love.accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  } else if (expr === 'gleeful' || expr === 'greedy') {
    s += `<path d="M${p2([mx - 9, my + 2])}Q${p2([mx, my + 14])} ${p2([mx + 9, my + 2])}Z" fill="${C.ministries.love.accent}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linejoin="round"/>`;
  } else if (expr === 'angry') {
    s += `<path d="M${p2([mx - 8, my + 7])}Q${p2([mx, my + 1])} ${p2([mx + 8, my + 7])}" fill="none" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  } else if (expr === 'smug') {
    s += `<path d="M${p2([mx - 7, my + 4])}Q${p2([mx + 2, my + 8])} ${p2([mx + 9, my + 1])}" fill="none" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  } else {
    // Classic cat ":3" / cartoon smile
    s += `<path d="M${p2([mx - 7, my + 3])}Q${p2([mx - 3, my + 8])} ${p2([mx, my + 3])}Q${p2([mx + 3, my + 8])} ${p2([mx + 7, my + 3])}" fill="none" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  }

  return s;
}

// ---- Tiny Bureaucratic & Corporate Hats ----

function drawHat(cx, topY, hat, accent, face = 1) {
  const dir = face >= 0 ? 1 : -1;
  if (!hat || hat === 'none') return '';
  if (hat === 'commissar') {
    // Peaked bureaucratic cap with gold star
    return (
      `<path d="M${p2([cx - 22, topY + 2])}L${p2([cx - 26, topY - 14])}Q${p2([cx, topY - 22])} ${p2([cx + 26, topY - 14])}L${p2([cx + 22, topY + 2])}Z" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linejoin="round"/>` +
      `<path d="M${p2([cx - 22, topY + 2])}H${r1(cx + 22 + dir * 9)}L${p2([cx + 18 + dir * 6, topY + 7])}H${r1(cx - 18)}Z" fill="${C.ink}"/>` +
      `<circle cx="${r1(cx)}" cy="${r1(topY - 7)}" r="4.5" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`
    );
  }
  if (hat === 'tophat') {
    return (
      `<rect x="${r1(cx - 15)}" y="${r1(topY - 28)}" width="30" height="28" rx="3" fill="${C.ink}" stroke="${C.ink}" stroke-width="${SW.med}"/>` +
      `<rect x="${r1(cx - 15)}" y="${r1(topY - 8)}" width="30" height="6" fill="${accent}"/>` +
      `<path d="M${p2([cx - 24, topY + 1])}H${r1(cx + 24)}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`
    );
  }
  if (hat === 'bowler') {
    return (
      `<path d="M${p2([cx - 19, topY + 2])}A19 18 0 0 1 ${p2([cx + 19, topY + 2])}Z" fill="${C.ink}" stroke="${C.ink}" stroke-width="${SW.med}"/>` +
      `<rect x="${r1(cx - 18)}" y="${r1(topY - 4)}" width="36" height="5" fill="${accent}"/>` +
      `<path d="M${p2([cx - 25, topY + 2])}H${r1(cx + 25)}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`
    );
  }
  if (hat === 'helmet') {
    return (
      `<path d="M${p2([cx - 23, topY + 3])}A23 20 0 0 1 ${p2([cx + 23, topY + 3])}Z" fill="${C.steel}" stroke="${C.ink}" stroke-width="${SW.med}"/>` +
      `<path d="M${p2([cx - 26, topY + 3])}H${r1(cx + 26)}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>` +
      `<circle cx="${r1(cx)}" cy="${r1(topY - 8)}" r="4" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`
    );
  }
  if (hat === 'hardhat') {
    return (
      `<path d="M${p2([cx - 22, topY + 2])}A22 19 0 0 1 ${p2([cx + 22, topY + 2])}Z" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.med}"/>` +
      `<rect x="${r1(cx - 4)}" y="${r1(topY - 19)}" width="8" height="14" rx="2" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.thin}"/>` +
      `<path d="M${p2([cx - 25, topY + 2])}H${r1(cx + 25)}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`
    );
  }
  if (hat === 'crown') {
    return `<path d="M${p2([cx - 18, topY + 2])}L${p2([cx - 20, topY - 15])}L${p2([cx - 7, topY - 5])}L${p2([cx, topY - 20])}L${p2([cx + 7, topY - 5])}L${p2([cx + 20, topY - 15])}L${p2([cx + 18, topY + 2])}Z" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linejoin="round"/>`;
  }
  if (hat === 'beret') {
    return (
      `<ellipse cx="${r1(cx - dir * 3)}" cy="${r1(topY - 5)}" rx="22" ry="9" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>` +
      `<path d="M${p2([cx, topY - 14])}L${p2([cx + dir * 3, topY - 19])}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`
    );
  }
  return '';
}

// ---- Expressive Cartoon Cat Builder (State / Bureaucrats) ----

export function catFigure({
  id = 'cat',
  x = 200,
  y = GROUND,
  scale = 1,
  face = 1,
  fur = C.catGinger,
  expr = 'smug',
  hat = 'commissar',
  accent = C.ministries.peace.accent,
  pose = 'stand', // stand | cheer | point | carry | run | cower
  tail = 'curl',  // curl | poof | whip
  coat = true,
}) {
  const dir = face >= 0 ? 1 : -1;
  let g = '';

  // Tail behind body
  if (tail === 'poof') {
    g += `<path d="M${p2([-dir * 26, -42])}Q${p2([-dir * 52, -72])} ${p2([-dir * 38, -98])}" fill="none" stroke="${fur}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    g += `<circle cx="${r1(-dir * 38)}" cy="${r1(-98)}" r="10" fill="${fur}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  } else if (tail === 'whip') {
    g += `<path d="M${p2([-dir * 26, -38])}Q${p2([-dir * 58, -50])} ${p2([-dir * 46, -86])}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else {
    g += `<path d="M${p2([-dir * 26, -38])}C${p2([-dir * 56, -42])} ${p2([-dir * 58, -86])} ${p2([-dir * 36, -82])}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  }

  // Legs
  if (pose === 'run') {
    g += `<path d="M-12 -24L-28 -4L-18 -2" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round" stroke-linejoin="round"/>`;
    g += `<path d="M12 -24L26 -8L34 -12" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (pose === 'cower') {
    g += `<path d="M-14 -16L-18 -2M14 -16L18 -2" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else {
    g += `<path d="M-14 -24L-16 -2M14 -24L16 -2" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  }

  // Chubby Oatmeal bean body
  const bodyY = pose === 'cower' ? -52 : -62;
  g += `<ellipse cx="0" cy="${bodyY}" rx="34" ry="42" fill="${fur}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;

  // Belly patch or Ministry bureaucratic coat/sash
  if (coat) {
    g += `<path d="M-28 ${bodyY + 4}Q0 ${bodyY - 4} 28 ${bodyY + 4}L24 ${bodyY + 34}Q0 ${bodyY + 42} -24 ${bodyY + 34}Z" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linejoin="round"/>`;
    // Gold buttons
    g += `<circle cx="0" cy="${bodyY + 12}" r="2.8" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
    g += `<circle cx="0" cy="${bodyY + 24}" r="2.8" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
  } else {
    g += `<ellipse cx="${dir * 2}" cy="${bodyY + 12}" rx="18" ry="20" fill="${C.paper}"/>`;
  }

  // Pointy Cat Ears
  const headY = bodyY - 46;
  g += `<path d="M-26 ${headY - 10}L-32 ${headY - 42}L-6 ${headY - 24}Z" fill="${fur}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  g += `<path d="M26 ${headY - 10}L32 ${headY - 42}L6 ${headY - 24}Z" fill="${fur}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  g += `<path d="M-22 ${headY - 14}L-27 ${headY - 33}L-11 ${headY - 22}Z" fill="${C.ministries.love.bg}"/>`;
  g += `<path d="M22 ${headY - 14}L27 ${headY - 33}L11 ${headY - 22}Z" fill="${C.ministries.love.bg}"/>`;

  // Round Cat Head
  g += `<ellipse cx="0" cy="${headY}" rx="31" ry="27" fill="${fur}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;

  // Face
  g += cartoonFace(0, headY, face, expr, false);

  // Hat
  g += drawHat(0, headY - 24, hat, accent, face);

  // Expressive Arms
  if (pose === 'cheer') {
    g += `<path d="M-28 ${bodyY - 4}Q-48 ${bodyY - 28} -42 ${bodyY - 52}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    g += `<path d="M28 ${bodyY - 4}Q48 ${bodyY - 28} 42 ${bodyY - 52}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else if (pose === 'point') {
    g += `<path d="M${-dir * 28} ${bodyY - 2}Q${-dir * 42} ${bodyY + 10} ${-dir * 30} ${bodyY + 20}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    g += `<path d="M${dir * 28} ${bodyY - 6}L${dir * 58} ${bodyY - 20}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else if (pose === 'carry') {
    g += `<path d="M-28 ${bodyY}Q-36 ${bodyY - 18} -20 ${bodyY - 28}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    g += `<path d="M28 ${bodyY}Q36 ${bodyY - 18} 20 ${bodyY - 28}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else if (pose === 'cower') {
    g += `<path d="M-28 ${bodyY - 6}L-14 ${headY + 6}M28 ${bodyY - 6}L14 ${headY + 6}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else {
    g += `<path d="M-28 ${bodyY - 2}Q-42 ${bodyY + 12} -32 ${bodyY + 24}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    g += `<path d="M28 ${bodyY - 2}Q42 ${bodyY + 12} 32 ${bodyY + 24}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  }

  return `<g id="${id}" transform="translate(${r1(x)} ${r1(y)}) scale(${r1(scale)})">${g}</g>`;
}

// ---- Expressive Cartoon Dog Builder (Capitalists / Oligarchs) ----

export function dogFigure({
  id = 'dog',
  x = 200,
  y = GROUND,
  scale = 1,
  face = 1,
  fur = C.dogTan,
  expr = 'greedy',
  hat = 'tophat',
  accent = C.ministries.wealth.accent,
  pose = 'stand', // stand | cheer | point | carry | run | cower
  suit = true,
}) {
  const dir = face >= 0 ? 1 : -1;
  let g = '';

  // Wagging tail
  g += `<path d="M${p2([-dir * 28, -36])}Q${p2([-dir * 52, -52])} ${p2([-dir * 46, -70])}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;

  // Legs
  if (pose === 'run') {
    g += `<path d="M-12 -22L-28 -4L-18 -2" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round" stroke-linejoin="round"/>`;
    g += `<path d="M12 -22L28 -10L36 -14" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else {
    g += `<path d="M-14 -24L-16 -2M14 -24L16 -2" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  }

  // Barrel chest dog body
  const bodyY = pose === 'cower' ? -52 : -62;
  g += `<rect x="-34" y="${bodyY - 38}" width="68" height="78" rx="28" fill="${suit ? C.steelDark : fur}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;

  if (suit) {
    // White shirt V + Power Tie
    g += `<path d="M-14 ${bodyY - 34}L0 ${bodyY + 2}L14 ${bodyY - 34}Z" fill="${C.white}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linejoin="round"/>`;
    g += `<path d="M-5 ${bodyY - 30}L5 ${bodyY - 30}L7 ${bodyY + 12}L0 ${bodyY + 22}L-7 ${bodyY + 12}Z" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linejoin="round"/>`;
  }

  // Floppy Dog Ears (behind head sides)
  const headY = bodyY - 48;
  g += `<ellipse cx="-30" cy="${headY + 8}" rx="11" ry="22" transform="rotate(14 -30 ${headY + 8})" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  g += `<ellipse cx="30" cy="${headY + 8}" rx="11" ry="22" transform="rotate(-14 30 ${headY + 8})" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;

  // Boxy-round Dog Head
  g += `<rect x="-29" y="${headY - 26}" width="58" height="52" rx="20" fill="${fur}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;

  // Face (with snout & shiny nose)
  g += cartoonFace(0, headY, face, expr, true);

  // Hat
  g += drawHat(0, headY - 24, hat, accent, face);

  // Arms
  if (pose === 'cheer') {
    g += `<path d="M-32 ${bodyY - 8}Q-52 ${bodyY - 30} -44 ${bodyY - 54}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    g += `<path d="M32 ${bodyY - 8}Q52 ${bodyY - 30} 44 ${bodyY - 54}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else if (pose === 'point') {
    g += `<path d="M${-dir * 32} ${bodyY - 4}Q${-dir * 44} ${bodyY + 12} ${-dir * 32} ${bodyY + 22}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    g += `<path d="M${dir * 32} ${bodyY - 8}L${dir * 60} ${bodyY - 22}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else if (pose === 'carry') {
    g += `<path d="M-32 ${bodyY - 4}Q-40 ${bodyY - 18} -20 ${bodyY - 28}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    g += `<path d="M32 ${bodyY - 4}Q40 ${bodyY - 18} 20 ${bodyY - 28}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else if (pose === 'cower') {
    g += `<path d="M-30 ${bodyY - 8}L-14 ${headY + 6}M30 ${bodyY - 8}L14 ${headY + 6}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  } else {
    g += `<path d="M-32 ${bodyY - 4}Q-44 ${bodyY + 12} -34 ${bodyY + 24}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
    g += `<path d="M32 ${bodyY - 4}Q44 ${bodyY + 12} 34 ${bodyY + 24}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  }

  return `<g id="${id}" transform="translate(${r1(x)} ${r1(y)}) scale(${r1(scale)})">${g}</g>`;
}

// ---- Brazil Bureaucratic & Dystopian Props ----

export function rubberStamp(x, y, scale = 1, angle = -12, color = C.ministries.love.accent) {
  let g = '';
  // Wooden handle
  g += `<path d="M-12 -54C-20 -78 20 -78 12 -54L8 -20H-8Z" fill="${C.dogTan}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  // Stamp base
  g += `<rect x="-38" y="-20" width="76" height="16" rx="4" fill="${color}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Rubber pad
  g += `<rect x="-34" y="-4" width="68" height="8" rx="2" fill="${C.ink}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(angle)}) scale(${r1(scale)})">${g}</g>`;
}

export function stampImprint(x, y, w = 88, h = 34, angle = -8, color = C.ministries.love.accent) {
  let g = `<rect x="${r1(-w / 2)}" y="${r1(-h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="4" fill="none" stroke="${color}" stroke-width="${SW.bold}"/>`;
  g += `<rect x="${r1(-w / 2 + 5)}" y="${r1(-h / 2 + 5)}" width="${r1(w - 10)}" height="${r1(h - 10)}" rx="2" fill="none" stroke="${color}" stroke-width="${SW.thin}"/>`;
  // Bold graphic bars inside stamp (no <text>!)
  g += `<path d="M${r1(-w / 2 + 14)} -4H${r1(w / 2 - 14)}M${r1(-w / 2 + 20)} 5H${r1(w / 2 - 20)}" stroke="${color}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(angle)})">${g}</g>`;
}

export function briefcase(x, y, w = 74, h = 50, fill = C.steelDark, accent = C.gold, open = false) {
  let g = '';
  // Handle
  g += `<path d="M-14 ${r1(-h / 2)}V${r1(-h / 2 - 12)}H14V${r1(-h / 2)}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  // Body
  g += `<rect x="${r1(-w / 2)}" y="${r1(-h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="6" fill="${fill}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  if (open) {
    // Bursting bills inside
    g += `<rect x="${r1(-w / 2 + 8)}" y="${r1(-h / 2 - 14)}" width="24" height="16" rx="2" fill="${C.ministries.wealth.accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
    g += `<rect x="${r1(-6)}" y="${r1(-h / 2 - 18)}" width="26" height="18" rx="2" fill="${C.ministries.wealth.bg}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  }
  // Mid seam & clasps
  g += `<path d="M${r1(-w / 2)} -4H${r1(w / 2)}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<rect x="${r1(-w / 4 - 5)}" y="-9" width="10" height="12" rx="2" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<rect x="${r1(w / 4 - 5)}" y="-9" width="10" height="12" rx="2" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)})">${g}</g>`;
}

export function cage(x, y, w = 136, h = 156, barCount = 6) {
  let g = '';
  // Top hanging ring
  g += `<circle cx="0" cy="${r1(-h - 14)}" r="10" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Top & bottom plates
  g += `<rect x="${r1(-w / 2 - 6)}" y="${r1(-h)}" width="${r1(w + 12)}" height="14" rx="4" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  g += `<rect x="${r1(-w / 2 - 6)}" y="-14" width="${r1(w + 12)}" height="14" rx="4" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Vertical iron bars
  for (let i = 0; i < barCount; i++) {
    const bx = -w / 2 + (w * i) / (barCount - 1);
    g += `<path d="M${r1(bx)} ${r1(-h + 14)}V-14" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  }
  // Heavy padlock
  g += `<rect x="-12" y="${r1(-h * 0.45)}" width="24" height="22" rx="3" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<circle cx="0" cy="${r1(-h * 0.45 + 11)}" r="3.5" fill="${C.ink}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)})">${g}</g>`;
}

export function megaphone(x, y, scale = 1, dir = 1, color = C.ministries.education.accent) {
  let g = '';
  // Handle
  g += `<path d="M-14 8L-22 30H-10L-4 10Z" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linejoin="round"/>`;
  // Cone
  g += `<path d="M-28 -10L34 -32V32L-28 10Z" fill="${color}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  // Mouth rim
  g += `<ellipse cx="34" cy="0" rx="8" ry="32" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Sound waves
  g += `<path d="M48 -14Q58 0 48 14M60 -24Q74 0 60 24" fill="none" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(dir * scale)} ${r1(scale)})">${g}</g>`;
}

export function scales(x, y, scale = 1, tilt = 12, accent = C.gold) {
  const rad = (tilt * Math.PI) / 180;
  const arm = 76;
  const lx = -Math.cos(rad) * arm;
  const ly = -90 - Math.sin(rad) * arm;
  const rx = Math.cos(rad) * arm;
  const ry = -90 + Math.sin(rad) * arm;
  let g = '';
  // Base & pillar
  g += `<path d="M-36 0L-24 -16H24L36 0Z" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  g += `<rect x="-6" y="-96" width="12" height="82" fill="${C.steel}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Crossbeam
  g += `<path d="M${p2([lx, ly])}L${p2([rx, ry])}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  g += `<circle cx="0" cy="-90" r="8" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  // Left pan
  g += `<path d="M${p2([lx, ly])}L${p2([lx - 22, ly + 42])}M${p2([lx, ly])}L${p2([lx + 22, ly + 42])}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
  g += `<path d="M${p2([lx - 28, ly + 42])}A28 14 0 0 0 ${p2([lx + 28, ly + 42])}Z" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  // Right pan
  g += `<path d="M${p2([rx, ry])}L${p2([rx - 22, ry + 42])}M${p2([rx, ry])}L${p2([rx + 22, ry + 42])}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
  g += `<path d="M${p2([rx - 28, ry + 42])}A28 14 0 0 0 ${p2([rx + 28, ry + 42])}Z" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(scale)})">${g}</g>`;
}

export function bomb(x, y, r = 46, fuseLit = true, accent = C.crisis.accent) {
  let g = '';
  // Fuse
  g += `<path d="M0 ${r1(-r - 8)}C6 ${r1(-r - 36)} 32 ${r1(-r - 34)} 40 ${r1(-r - 18)}" fill="none" stroke="${C.paper}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  // Cap
  g += `<rect x="-14" y="${r1(-r - 10)}" width="28" height="14" rx="3" fill="${C.steel}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Body
  g += `<circle cx="0" cy="0" r="${r1(r)}" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Highlight crescent
  g += `<path d="M${r1(-r * 0.55)} ${r1(-r * 0.25)}A${r1(r * 0.6)} ${r1(r * 0.6)} 0 0 1 ${r1(-r * 0.15)} ${r1(-r * 0.62)}" fill="none" stroke="${C.paper}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  // Warning hazard triangle on belly
  g += `<path d="M0 ${r1(-r * 0.34)}L${r1(r * 0.36)} ${r1(r * 0.3)}H${r1(-r * 0.36)}Z" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linejoin="round"/>`;
  g += `<path d="M0 ${r1(-r * 0.14)}V${r1(r * 0.08)}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  g += `<circle cx="0" cy="${r1(r * 0.2)}" r="2.2" fill="${C.ink}"/>`;
  if (fuseLit) {
    g += spark(42, -r - 18, 16, C.crisis.alert);
    g += spark(42, -r - 18, 8, accent);
  }
  return `<g transform="translate(${r1(x)} ${r1(y)})">${g}</g>`;
}

export function building(x, y, w = 84, h = 152, fill = C.steel, accent = C.ministries.wealth.accent, cracked = false) {
  let g = '';
  // Antenna
  g += `<path d="M0 ${r1(-h)}V${r1(-h - 24)}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  g += `<circle cx="0" cy="${r1(-h - 26)}" r="4" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
  // Tower body
  g += `<rect x="${r1(-w / 2)}" y="${r1(-h)}" width="${r1(w)}" height="${r1(h)}" fill="${fill}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Roof parapet
  g += `<rect x="${r1(-w / 2 - 4)}" y="${r1(-h - 8)}" width="${r1(w + 8)}" height="10" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  // Grid windows
  const cols = 3;
  const rows = Math.max(3, Math.floor((h - 30) / 24));
  const ww = (w - 24) / cols - 4;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = -w / 2 + 12 + c * (ww + 6);
      const wy = -h + 14 + r * 22;
      g += `<rect x="${r1(wx)}" y="${r1(wy)}" width="${r1(ww)}" height="13" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
    }
  }
  // Door
  g += `<rect x="-11" y="-26" width="22" height="26" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  if (cracked) {
    g += `<path d="M${r1(-w / 2 + 8)} ${r1(-h * 0.72)}L-4 ${r1(-h * 0.56)}L10 ${r1(-h * 0.45)}L-6 ${r1(-h * 0.25)}" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  }
  return `<g transform="translate(${r1(x)} ${r1(y)})">${g}</g>`;
}

export function bearTrap(x, y, scale = 1, snapped = false) {
  let g = '';
  if (snapped) {
    g += `<path d="M-42 0L-34 -34L-22 -18L-10 -38L0 -20L10 -38L22 -18L34 -34L42 0Z" fill="${C.steel}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  } else {
    // Open toothed jaws
    g += `<ellipse cx="0" cy="-4" rx="54" ry="18" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
    g += `<circle cx="0" cy="-4" r="14" fill="${C.ministries.love.accent}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
    for (let i = -3; i <= 3; i++) {
      const tx = i * 14;
      g += `<path d="M${r1(tx - 5)} -18L${r1(tx)} -30L${r1(tx + 5)} -18Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
    }
  }
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(scale)})">${g}</g>`;
}

export function scissors(x, y, scale = 1, angle = -25, handleColor = C.ministries.education.accent) {
  let g = '';
  // Upper & lower blades
  g += `<path d="M-6 0L66 -26L58 -10L-6 8Z" fill="${C.steel}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  g += `<path d="M-6 0L66 26L58 10L-6 -8Z" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  // Pivot screw
  g += `<circle cx="4" cy="0" r="5" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  // Handles
  g += `<circle cx="-26" cy="-16" r="14" fill="none" stroke="${handleColor}" stroke-width="${SW.bold}"/>`;
  g += `<circle cx="-26" cy="-16" r="14" fill="none" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
  g += `<circle cx="-26" cy="16" r="14" fill="none" stroke="${handleColor}" stroke-width="${SW.bold}"/>`;
  g += `<circle cx="-26" cy="16" r="14" fill="none" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(angle)}) scale(${r1(scale)})">${g}</g>`;
}

export function vaultDoor(x, y, r = 74, accent = C.ministries.wealth.accent) {
  let g = '';
  // Outer steel frame
  g += `<circle cx="0" cy="0" r="${r1(r)}" fill="${C.steelDark}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  g += `<circle cx="0" cy="0" r="${r1(r - 12)}" fill="${C.steel}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  // Locking bolts around rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bx = Math.cos(a) * (r - 6);
    const by = Math.sin(a) * (r - 6);
    g += `<circle cx="${r1(bx)}" cy="${r1(by)}" r="4" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
  }
  // Spoked wheel
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    const dx = Math.cos(a) * (r * 0.45);
    const dy = Math.sin(a) * (r * 0.45);
    g += `<path d="M${p2([-dx, -dy])}L${p2([dx, dy])}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  }
  g += `<circle cx="0" cy="0" r="${r1(r * 0.45)}" fill="none" stroke="${accent}" stroke-width="${SW.bold}"/>`;
  g += `<circle cx="0" cy="0" r="12" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)})">${g}</g>`;
}

export function giftBox(x, y, w = 68, h = 60, boxColor = C.ministries.love.accent, ribbonColor = C.gold) {
  let g = '';
  // Box body
  g += `<rect x="${r1(-w / 2)}" y="${r1(-h)}" width="${r1(w)}" height="${r1(h)}" rx="4" fill="${boxColor}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Lid
  g += `<rect x="${r1(-w / 2 - 5)}" y="${r1(-h - 10)}" width="${r1(w + 10)}" height="16" rx="3" fill="${boxColor}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Vertical & horizontal ribbons
  g += `<rect x="-8" y="${r1(-h - 10)}" width="16" height="${r1(h + 10)}" fill="${ribbonColor}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  // Bow loops
  g += `<ellipse cx="-14" cy="${r1(-h - 18)}" rx="14" ry="8" transform="rotate(-18 -14 ${r1(-h - 18)})" fill="${ribbonColor}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<ellipse cx="14" cy="${r1(-h - 18)}" rx="14" ry="8" transform="rotate(18 14 ${r1(-h - 18)})" fill="${ribbonColor}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<circle cx="0" cy="${r1(-h - 14)}" r="6" fill="${ribbonColor}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)})">${g}</g>`;
}

export function cashBag(x, y, scale = 1, fill = C.paper, tieColor = C.ministries.wealth.accent) {
  let g = '';
  g += `<path d="M-12 -58L-18 -74L0 -68L18 -74L12 -58Z" fill="${fill}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  g += `<path d="M-14 -56C-44 -40 -44 0 0 0C44 0 44 -40 14 -56Z" fill="${fill}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  g += `<rect x="-16" y="-60" width="32" height="8" rx="3" fill="${tieColor}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  // Emblem ring inside bag (no text $)
  g += `<circle cx="0" cy="-26" r="13" fill="${C.gold}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<path d="M0 -34V-18M-6 -26H6" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(scale)})">${g}</g>`;
}

export function cardFan(x, y, count = 3, accent = C.ministries.education.accent, scale = 1) {
  let g = '';
  for (let i = 0; i < count; i++) {
    const a = (i - (count - 1) / 2) * 18;
    const fill = i === count - 1 ? accent : C.paper;
    g += `<g transform="rotate(${r1(a)} 0 24)">`;
    g += `<rect x="-20" y="-34" width="40" height="56" rx="5" fill="${fill}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
    g += `<rect x="-12" y="-24" width="24" height="16" rx="2" fill="${i === count - 1 ? C.paper : accent}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
    g += `<path d="M-10 4H10M-10 12H6" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
    g += `</g>`;
  }
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(scale)})">${g}</g>`;
}

export function shieldEmblem(x, y, w = 88, h = 104, fill = C.ministries.peace.accent, accent = C.gold) {
  let g = '';
  g += `<path d="M0 ${r1(-h / 2)}L${r1(w / 2)} ${r1(-h * 0.34)}V${r1(h * 0.08)}C${r1(w / 2)} ${r1(h * 0.34)} 0 ${r1(h / 2)} 0 ${r1(h / 2)}C0 ${r1(h / 2)} ${r1(-w / 2)} ${r1(h * 0.34)} ${r1(-w / 2)} ${r1(h * 0.08)}V${r1(-h * 0.34)}Z" fill="${fill}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  g += `<path d="M0 ${r1(-h * 0.24)}L${r1(w * 0.16)} ${r1(h * 0.16)}L${r1(-w * 0.24)} ${r1(-h * 0.06)}H${r1(w * 0.24)}L${r1(-w * 0.16)} ${r1(h * 0.16)}Z" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linejoin="round"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)})">${g}</g>`;
}

export function picketSign(x, y, w = 90, h = 58, angle = -6, accent = C.ministries.peace.accent) {
  let g = '';
  g += `<rect x="-5" y="0" width="10" height="72" fill="${C.dogTan}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  g += `<rect x="${r1(-w / 2)}" y="${r1(-h)}" width="${r1(w)}" height="${r1(h)}" rx="4" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Bold red/accent strike-through slash + fist/bar graphic
  g += `<path d="M${r1(-w / 2 + 12)} ${r1(-h + 18)}H${r1(w / 2 - 12)}M${r1(-w / 2 + 12)} ${r1(-h + 34)}H${r1(w / 2 - 22)}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  g += `<path d="M${r1(-w / 2 + 8)} ${r1(-8)}L${r1(w / 2 - 8)} ${r1(-h + 8)}" stroke="${accent}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(angle)})">${g}</g>`;
}

export function bubbleOrb(x, y, r = 52, fill = C.ministries.peace.bg, popping = false) {
  let g = '';
  g += `<circle cx="0" cy="0" r="${r1(r)}" fill="${fill}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Specular crescent
  g += `<path d="M${r1(-r * 0.56)} ${r1(-r * 0.16)}A${r1(r * 0.58)} ${r1(r * 0.58)} 0 0 1 ${r1(-r * 0.1)} ${r1(-r * 0.58)}" fill="none" stroke="${C.white}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  g += `<circle cx="${r1(r * 0.36)}" cy="${r1(-r * 0.36)}" r="${r1(r * 0.1)}" fill="${C.white}"/>`;
  if (popping) {
    g += burstLines(0, 0, r + 6, r + 22, 8, C.crisis.alert, SW.med);
  }
  return `<g transform="translate(${r1(x)} ${r1(y)})">${g}</g>`;
}

export function keyProp(x, y, scale = 1, angle = -20, color = C.gold) {
  let g = '';
  g += `<circle cx="-30" cy="0" r="16" fill="${color}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  g += `<circle cx="-30" cy="0" r="6" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<path d="M-14 0H42V14H32V6H22V16H12V0" fill="${color}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(angle)}) scale(${r1(scale)})">${g}</g>`;
}

export function tvTower(x, y, h = 156, accent = C.ministries.education.accent) {
  let g = '';
  g += `<path d="M-32 0L0 ${r1(-h)}L32 0" fill="none" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linejoin="round"/>`;
  g += `<path d="M-22 -44H22M-14 -88H14M-22 -44L14 -88M22 -44L-14 -88" fill="none" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<circle cx="0" cy="${r1(-h)}" r="10" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  // Broadcast rings
  g += `<path d="M-24 ${r1(-h - 14)}A28 28 0 0 0 -24 ${r1(-h + 14)}M24 ${r1(-h - 14)}A28 28 0 0 1 24 ${r1(-h + 14)}" fill="none" stroke="${accent}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  g += `<path d="M-38 ${r1(-h - 24)}A46 46 0 0 0 -38 ${r1(-h + 24)}M38 ${r1(-h - 24)}A46 46 0 0 1 38 ${r1(-h + 24)}" fill="none" stroke="${C.ink}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)})">${g}</g>`;
}

export function magnifyingGlass(x, y, r = 34, angle = -30, accent = C.ministries.peace.accent) {
  let g = '';
  g += `<path d="M0 ${r1(r)}V${r1(r + 44)}" stroke="${C.ink}" stroke-width="${SW.bold}" stroke-linecap="round"/>`;
  g += `<circle cx="0" cy="0" r="${r1(r)}" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.bold}"/>`;
  g += `<circle cx="0" cy="0" r="${r1(r - 7)}" fill="${accent}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
  g += `<path d="M${r1(-r * 0.45)} ${r1(-r * 0.2)}A${r1(r * 0.5)} ${r1(r * 0.5)} 0 0 1 ${r1(-r * 0.1)} ${r1(-r * 0.48)}" fill="none" stroke="${C.white}" stroke-width="${SW.med}" stroke-linecap="round"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(angle)})">${g}</g>`;
}

// ---- Foreground Comic FX ----

export function spark(x, y, r = 12, color = C.gold) {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.36;
    pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad]);
  }
  return `<path d="M${pts.map(p2).join('L')}Z" fill="${color}" stroke="${C.ink}" stroke-width="${SW.thin}" stroke-linejoin="round"/>`;
}

export function sweatDrop(x, y, scale = 1) {
  return `<path d="M${r1(x)} ${r1(y - 10 * scale)}Q${r1(x + 8 * scale)} ${r1(y + 4 * scale)} ${r1(x)} ${r1(y + 8 * scale)}Q${r1(x - 8 * scale)} ${r1(y + 4 * scale)} ${r1(x)} ${r1(y - 10 * scale)}Z" fill="${C.ministries.peace.bg}" stroke="${C.ink}" stroke-width="${SW.thin}"/>`;
}

export function flyingPaper(x, y, angle = 18, scale = 1) {
  let g = `<rect x="-14" y="-18" width="28" height="36" rx="2" fill="${C.paper}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<path d="M-8 -8H8M-8 0H8M-8 8H2" stroke="${C.ink}" stroke-width="${SW.thin}" stroke-linecap="round"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(angle)}) scale(${r1(scale)})">${g}</g>`;
}

export function dustPuff(x, y, scale = 1, color = C.paper) {
  let g = '';
  g += `<circle cx="-12" cy="0" r="10" fill="${color}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<circle cx="4" cy="-6" r="13" fill="${color}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  g += `<circle cx="16" cy="2" r="9" fill="${color}" stroke="${C.ink}" stroke-width="${SW.med}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(scale)})">${g}</g>`;
}

export function motionArc(x1, y1, cx, cy, x2, y2, color = C.ink) {
  return `<path d="M${p2([x1, y1])}Q${p2([cx, cy])} ${p2([x2, y2])}" fill="none" stroke="${color}" stroke-width="${SW.med}" stroke-linecap="round" stroke-dasharray="6 6"/>`;
}
