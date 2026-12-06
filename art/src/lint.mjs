// Drip SVG linter for all 32 card illustrations.
// Run: node art/src/lint.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { CARDS, CRISES } = require('../../cards.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ART_DIR = path.resolve(__dirname, '../../public/art');

const EXPECTED = [
  ...Object.keys(CARDS),
  ...Object.keys(CRISES).map((id) => `CRISIS_${id}`),
];

const FORBIDDEN_TAGS = [
  'text',
  'image',
  'mask',
  'clipPath',
  'filter',
  'linearGradient',
  'radialGradient',
  'style',
];

const REQUIRED_LAYERS = ['bg', 'rhythm', 'ground', 'props', 'figures', 'fg'];

function checkXmlBalance(xml) {
  const stack = [];
  const tagRe = /<\/?([a-zA-Z][\w:-]*)(?:\s[^>]*)?>/g;
  let m;
  while ((m = tagRe.exec(xml)) !== null) {
    const [full, tag] = m;
    if (full.startsWith('</')) {
      const top = stack.pop();
      if (top !== tag) return `Mismatched closing tag </${tag}> (expected </${top || 'EOF'}>)`;
    } else if (!full.endsWith('/>')) {
      stack.push(tag);
    }
  }
  if (stack.length > 0) return `Unclosed tag(s): ${stack.join(', ')}`;
  return null;
}

const globalStrokeWidths = new Set();
let errors = 0;

for (const name of EXPECTED) {
  const filePath = path.join(ART_DIR, `${name}.svg`);
  const fileErrors = [];

  if (!fs.existsSync(filePath)) {
    console.error(`FAIL ${name}: missing file ${filePath}`);
    errors++;
    continue;
  }

  const svg = fs.readFileSync(filePath, 'utf8');

  if (!svg.startsWith('<svg ')) fileErrors.push('Must start with <svg');
  if (!svg.includes('viewBox="0 0 400 300"')) fileErrors.push('Missing or wrong viewBox="0 0 400 300"');

  const xmlErr = checkXmlBalance(svg);
  if (xmlErr) fileErrors.push(`XML error: ${xmlErr}`);

  if (/\b(NaN|undefined|null)\b/.test(svg)) fileErrors.push('Contains NaN/undefined/null');

  for (const tag of FORBIDDEN_TAGS) {
    if (new RegExp(`<${tag}[\\s>]`, 'i').test(svg)) {
      fileErrors.push(`Forbidden tag <${tag}>`);
    }
  }

  if (/style\s*=\s*"[^"]*stroke-width/i.test(svg)) {
    fileErrors.push('Forbidden CSS stroke-width');
  }

  // Check stroke-width count (<= 3)
  const swSet = new Set();
  for (const m of svg.matchAll(/stroke-width="([^"]+)"/g)) {
    swSet.add(m[1]);
    globalStrokeWidths.add(m[1]);
  }
  if (swSet.size > 3) {
    fileErrors.push(`Too many stroke widths (${swSet.size}): ${[...swSet].join(', ')}`);
  }

  // Check unique ids
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) fileErrors.push(`Duplicate id="${id}"`);
    seen.add(id);
  }

  // Check exact 6 layer groups in Drip z-order
  let lastIdx = -1;
  for (const layer of REQUIRED_LAYERS) {
    const idx = svg.indexOf(`<g id="${layer}">`);
    if (idx === -1) {
      fileErrors.push(`Missing layer <g id="${layer}">`);
    } else if (idx < lastIdx) {
      fileErrors.push(`Layer <g id="${layer}"> out of order`);
    } else {
      lastIdx = idx;
    }
  }

  if (fileErrors.length > 0) {
    console.error(`FAIL ${name}.svg:\n  - ${fileErrors.join('\n  - ')}`);
    errors += fileErrors.length;
  }
}

if (globalStrokeWidths.size > 3) {
  console.error(`FAIL global stroke-width budget exceeded (${globalStrokeWidths.size}): ${[...globalStrokeWidths].join(', ')}`);
  errors++;
}

if (errors > 0) {
  console.error(`\nDrip lint FAILED with ${errors} error(s).`);
  process.exit(1);
}

console.log(`PASS: All ${EXPECTED.length}/${EXPECTED.length} SVGs passed Drip lint!`);
console.log(`  Global stroke-widths (${globalStrokeWidths.size}/3): ${[...globalStrokeWidths].sort((a, b) => Number(a) - Number(b)).join(', ')}`);
console.log(`  Layers verified in order: ${REQUIRED_LAYERS.join(' -> ')}`);
