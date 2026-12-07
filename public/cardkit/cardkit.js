/*
 * CardKit: renders cards from three independent layers.
 *
 *   RULES     cards.js              what a card IS (name, text, action, counter, ministry id, affiliation id)
 *   ARTWORK   art/manifest.json     which picture a card uses (+ optional per-skin variants, packs)
 *   SKINS     cardkit/skins/*.js    how a card is DRAWN (full poster, compact, ...), built from FEATURES
 *
 * Skins never read card data or image paths directly. They get a view model (describe()), ask for pictures with
 * K.img(), and wrap optional pieces in K.f('<feature>', html) so a feature (Ministry colour, Affiliation shape,
 * tag, counter line, faction label) can be switched off for every card without touching any card.
 *
 * Slots a skin may implement. Missing slots fall back to the 'full' skin.
 *   card     inner HTML of a hand-size card          (kit supplies the root <div class="card skin-x slot-card">)
 *   mini     inner HTML of a small card (regulations) (falls back to the skin's own 'card')
 *   inspect  inner HTML of the big detail view        (falls back to the 'full' skin)
 *   tile     complete HTML of a business / trap chip  (skin supplies its own root)
 *   thumb    complete HTML of a picture-only thumbnail
 */
(function (root) {
  'use strict';
  const DATA = root.CARD_DATA;
  const STORE = 'mopc_cardkit_v1';

  const FEATURES = {
    ministry: { label: 'Colour (Ministry)' },
    affil:    { label: 'Shape (Affiliation)' },
    tag:      { label: 'Tag and combo bolt' },
    counter:  { label: 'Counter line' },
    faction:  { label: 'Cat / Dog label' },
  };
  const DEFAULT_PREFS = () => ({ skin: 'full', features: Object.fromEntries(Object.keys(FEATURES).map(k => [k, true])) });

  const skins = {};
  const listeners = [];
  let prefs = loadPrefs();
  let manifest = { default: '/art/{file}.jpg', fallback: '/art/Propaganda.jpg', cards: {} };
  let pack = { name: null, cards: {} };

  function loadPrefs() {
    const d = DEFAULT_PREFS();
    try {
      const p = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (p) { d.skin = p.skin || d.skin; Object.assign(d.features, p.features || {}); }
    } catch (e) { /* ignore a corrupt value */ }
    return d;
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch (e) { /* private mode */ } }
  function changed() { document.body && (document.body.dataset.skin = prefs.skin); listeners.forEach(fn => fn()); }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- View model: the only card shape a skin ever sees ---------------------------------------------------
  function describe(id) {
    if (typeof id !== 'string') return null;
    if (id.startsWith('CRISIS:')) {
      const c = DATA.CRISES[id.slice(7)];
      if (!c) return null;
      return { id, isCrisis: true, cardType: 'crisis', isLeader: false, isIndustry: false, isTakedown: false,
        name: c.name, desc: c.desc, kind: 'crisis', kindLabel: 'CRISIS', faction: null,
        factionLabel: 'CRISIS', ministry: null, affil: null, tag: null, combo: false, takedown: null,
        counterText: '💣 Internal Clock Event', counterShort: 'Internal Clock Event', power: null,
        accent: '#d94a2b', bg: '#2a1715' };
    }
    const c = DATA.CARDS[id] || (DATA.setCard && DATA.setCard(id));
    if (!c) return null;
    const m = DATA.MINISTRIES[c.ministry] || null;
    const a = DATA.AFFILS[c.affil] || null;
    const isTakedown = !!(c.takedown || c.act === 'takedown');
    const isIndustry = c.kind === 'biz';
    const isReg = c.kind === 'reg';
    const isLeader = !isTakedown && !isIndustry && !isReg;
    const cardType = isTakedown ? 'takedown' : isIndustry ? 'industry' : isReg ? 'reg' : 'leader';
    const kindLabel = isTakedown ? 'TAKEDOWN' : isIndustry ? 'INDUSTRY' : isReg ? 'REGULATION' : 'LEADER';
    return { id, isCrisis: false, cardType, isLeader, isIndustry, isTakedown,
      name: c.name, desc: c.desc, kind: c.kind, kindLabel, takedown: c.takedown || null,
      faction: c.fac, factionLabel: c.fac === 'C' ? '🐱 CAT' : '🐶 DOG',
      ministry: m, affil: a, tag: c.tag, combo: !!c.combo,
      counterText: '🛡 ' + DATA.CTR_DESC[c.ctr], counterShort: DATA.CTR_DESC[c.ctr], power: c.power,
      accent: m ? m.color : '#444', bg: m ? m.bg : '#1d2023' };
  }

  // ---- Artwork lookup: pack override > manifest entry > naming convention ----------------------------------
  function art(id, slot) {
    const aid = String(id).startsWith('SET:') ? ({ peace: 'ShieldCo', education: 'MediaCo', love: 'Lobbyists', wealth: 'Franchise' })[String(id).split(':')[1]] : id;
    const e = (pack.cards || {})[aid] || (manifest.cards || {})[aid] || {};
    const IND = { peace: 'ShieldCo', education: 'MediaCo', love: 'Lobbyists', wealth: 'Franchise' };
    const file = String(id).startsWith('SET:') ? IND[String(id).split(':')[1]] : String(id).replace(':', '_');
    const src = (e.variants && e.variants[slot]) || e.src || (pack.default || manifest.default).replace('{file}', file);
    return { src, focus: e.focus || '50% 50%' };
  }
  function artFail(img) {                                   // broken image -> the manifest's fallback picture
    if (img.dataset.fb) return;
    img.dataset.fb = '1';
    img.src = pack.fallback || manifest.fallback;
  }
  const on = f => prefs.features[f] !== false;

  // Helpers handed to every skin template.
  const K = {
    esc, on,
    f: (feature, html) => (on(feature) ? html : ''),        // include html only while the feature is enabled
    art,
    img(vm, slot, cls, attrs) {
      const a = art(vm.id, slot);
      return `<img class="${cls || ''}" src="${esc(a.src)}" style="object-position:${esc(a.focus)}" alt="${esc(vm.name)}" loading="lazy" onerror="CardKit.artFail(this)" ${attrs || ''}>`;
    },
    accent: vm => (on('ministry') ? vm.accent : '#4a4f55'),  // colour feature off -> neutral grey everywhere
  };

  // ---- Skins ------------------------------------------------------------------------------------------------
  function registerSkin(id, def) { skins[id] = { id, label: def.label || id, slots: def.slots || {} }; }
  // A skin's own template wins. 'mini' may reuse the skin's 'card'. Anything else it lacks (inspect, thumb, tile)
  // comes from the 'full' skin, so a small skin still gets a big readable detail view.
  function pick(slot) {
    const own = skins[prefs.skin], full = skins.full;
    if (own && own.slots[slot]) return { skin: own.id, fn: own.slots[slot] };
    if (slot === 'mini' && own && own.slots.card) return { skin: own.id, fn: own.slots.card };
    if (full && full.slots[slot]) return { skin: 'full', fn: full.slots[slot] };
    if ((slot === 'mini' || slot === 'inspect') && full && full.slots.card) return { skin: 'full', fn: full.slots.card };
    return null;
  }
  function html(id, slot, ctx) {
    const vm = describe(id), p = pick(slot);
    return vm && p ? p.fn(vm, ctx || {}, K) : '';
  }
  // A hand/mini/inspect card as a DOM element carrying the shared state classes.
  function card(id, ctx) {
    ctx = ctx || {};
    const slot = ctx.slot || (ctx.mini ? 'mini' : 'card');
    const vm = describe(id), p = pick(slot);
    if (!vm || !p) return document.createElement('div');
    const el = document.createElement('div');
    el.className = ['card', 'skin-' + p.skin, 'slot-' + slot, 'type-' + vm.cardType,
      vm.faction && ('fac-' + (vm.faction === 'C' ? 'cat' : 'dog')),
      ctx.selected && 'selected', ctx.freeCombo && 'free-combo', ctx.matchHint && 'match-hint', ctx.dimmed && 'dimmed']
      .filter(Boolean).join(' ');
    el.style.setProperty('--accent', K.accent(vm));
    el.style.setProperty('--card-bg', vm.bg);
    el.dataset.card = id;
    el.dataset.type = vm.cardType;
    el.innerHTML = p.fn(vm, ctx, K);
    return el;
  }

  // ---- Preferences + the control panel -----------------------------------------------------------------------
  function setSkin(id) { if (skins[id] && id !== prefs.skin) { prefs.skin = id; save(); changed(); } }
  function setFeature(name, v) { if (name in FEATURES && on(name) !== !!v) { prefs.features[name] = !!v; save(); changed(); } }

  function mountPicker(el) {
    el.innerHTML = '';
    const skinRow = document.createElement('div');
    skinRow.className = 'ck-row';
    for (const s of Object.values(skins)) {
      const b = document.createElement('button');
      b.className = 'btn btn-sm' + (prefs.skin === s.id ? ' active' : '');
      b.textContent = s.label;
      b.onclick = () => { setSkin(s.id); mountPicker(el); };
      skinRow.appendChild(b);
    }
    el.appendChild(skinRow);
    const feats = document.createElement('div');
    feats.className = 'ck-feats';
    for (const [k, v] of Object.entries(FEATURES)) {
      const lab = document.createElement('label');
      lab.innerHTML = `<input type="checkbox" ${on(k) ? 'checked' : ''}> ${esc(v.label)}`;
      lab.firstChild.onchange = e => setFeature(k, e.target.checked);
      feats.appendChild(lab);
    }
    el.appendChild(feats);
    if (pack.name) {
      const p = document.createElement('div');
      p.className = 'ck-pack';
      p.textContent = `Artwork pack: ${pack.name}`;
      el.appendChild(p);
    }
  }

  // ---- Loading ----------------------------------------------------------------------------------------------
  async function getJson(url) { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(url); return r.json(); }
  const packName = (new URLSearchParams(location.search).get('artpack') || localStorage.getItem('mopc_artpack') || '').replace(/[^\w-]/g, '');
  const ready = (async () => {
    try { manifest = Object.assign(manifest, await getJson('/art/manifest.json')); } catch (e) { console.warn('art manifest missing; using naming convention'); }
    if (packName) {
      try { pack = Object.assign({ name: packName, cards: {} }, await getJson(`/art/packs/${packName}/manifest.json`), { name: packName }); }
      catch (e) { console.warn('artwork pack not found:', packName); }
    }
    document.body && (document.body.dataset.skin = prefs.skin);
  })();

  root.CardKit = {
    ready, describe, art, artFail, html, card, registerSkin, setSkin, setFeature, mountPicker,
    skin: () => prefs.skin, skins: () => Object.values(skins), features: () => ({ ...prefs.features }),
    onChange: fn => listeners.push(fn),
  };
})(window);
