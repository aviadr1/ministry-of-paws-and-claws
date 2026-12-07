(() => {
  const { MINISTRIES, AFFILS, CTR_DESC, CARDS, CRISES } = window.CARD_DATA;

  let pid = localStorage.getItem('mopc_pid');
  if (!pid) {
    pid = 'p_' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem('mopc_pid', pid);
  }
  const savedName = localStorage.getItem('mopc_name') || '';

  let state = null;
  let stage3d = null;
  let selectedIndices = []; // indices in my hand
  let pickMode = null; // { type: 'rival'|'handCard', prompt, excludeIdx, filterFn, onPick }
  let lastDismissedEvent = null;
  let lastAnimSeq = null;
  let lastTurnNotified = -1;
  let seenBuildId = null;
  let sfxEnabled = localStorage.getItem('mopc_sfx') === '1'; // OFF by default!

  // ---- Vintage Cinema, Propaganda, Jingle & Wilhelm Scream SFX Engine ----
  let audioCtx = null;
  function getAudio() {
    if (!sfxEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  const SFX_FILES = {
    wilhelm:    '/sfx/wilhelm.mp3',     // Genuine 1951 Hollywood Wilhelm Scream!
    kaching:    '/sfx/kaching.mp3',     // Vintage cash register cha-ching (Oligarchs/Capitalism)
    march:      '/sfx/march.mp3',       // 1984 Soviet Anthem brass (Communism/Propaganda)
    fanfare:    '/sfx/fanfare.mp3',     // Authoritarian presidential brass fanfare (Start / Victory)
    explosion:  '/sfx/explosion.mp3',   // Old-movie bomb explosion
    siren:      '/sfx/siren.mp3',       // Cold-War civil defense air-raid siren
    trombone:   '/sfx/trombone.mp3',    // Classic sad trombone (NOPE'd / Skipped)
    horn:       '/sfx/horn.mp3',        // Old-timey klaxon honk (NOPE! interrupt)
    typewriter: '/sfx/typewriter.mp3',  // Bureaucratic Form 27B/6 typewriter
    bell:       '/sfx/bell.mp3',        // Bureaucratic desk / carriage-return ding
    geiger:     '/sfx/geiger.mp3',      // Fallout-style Geiger counter clicks when bomb odds climb!
    duckcover:  '/sfx/duckcover.mp3',   // 1951 "Duck and Cover!" cheerful atomic-age civil defense jingle!
    swing:      '/sfx/swing_sting.mp3', // 1940s/50s upbeat big-band swing sting!
  };
  const sfxPool = {};
  Object.entries(SFX_FILES).forEach(([k, url]) => {
    const a = new Audio(url);
    a.preload = 'auto';
    sfxPool[k] = a;
  });

  // 1950s Fallout-style AM Radio ("Ministry Radio" — cheerful big-band swing over dystopian chaos!)
  const radioAudio = new Audio('/sfx/radio_loop.mp3');
  radioAudio.loop = true;
  radioAudio.volume = 0.24;
  let radioOn = false;
  function toggleRadio() {
    radioOn = !radioOn;
    const btn = $('radioBtn');
    if (btn) {
      btn.textContent = radioOn ? '📻 Radio ON' : '📻 Radio';
      btn.classList.toggle('btn-primary', radioOn);
    }
    if (radioOn) {
      radioAudio.play().catch(() => {});
    } else {
      radioAudio.pause();
    }
  }

  const activeAudio = new Set();
  function stopAllSfx() {
    for (const a of activeAudio) { try { a.pause(); a.currentTime = 0; } catch {} }
    activeAudio.clear();
  }
  function playClip(name, { vol = 0.65, maxMs = 0, delay = 0 } = {}) {
    if (!sfxEnabled || !SFX_FILES[name]) return;
    const go = () => {
      if (!sfxEnabled) return;
      try {
        const base = sfxPool[name];
        const a = base ? base.cloneNode(true) : new Audio(SFX_FILES[name]);
        a.volume = Math.max(0, Math.min(1, vol));
        activeAudio.add(a);
        const cleanup = () => activeAudio.delete(a);
        a.onended = cleanup;
        const p = a.play();
        if (p && p.catch) p.catch(cleanup);
        if (maxMs > 0) {
          setTimeout(() => {
            try { a.pause(); } catch {}
            cleanup();
          }, maxMs);
        }
      } catch {}
    };
    if (delay > 0) setTimeout(go, delay);
    else go();
  }

  const CAPITALIST_CARDS = new Set([
    'Bribe', 'Buyout', 'Takeover', 'Bailout', 'Layoff', 'Bank', 'MediaCo', 'MegaCorp', 'Hedge', 'Offshore', 'Cartel', 'Lobby'
  ]);
  const COMMUNIST_CARDS = new Set([
    'Nationalize', 'Redistribute', 'Gulag', 'Purge', 'Union', 'Censorship', 'Curfew', 'Antitrust', 'WealthTax', 'Seize', 'Jail'
  ]);

  const sfx = {
    whoosh() {
      const ctx = getAudio(); if (!ctx) return;
      // Crisp vintage paper-flick whoosh
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(260, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(580, ctx.currentTime + 0.09);
      g.gain.setValueAtTime(0.06, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.12);
    },
    slap() {
      // Heavy bureaucratic rubber-stamp thump
      const ctx = getAudio(); if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(150, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 0.09);
      g.gain.setValueAtTime(0.14, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.12);
    },
    wilhelm() { playClip('wilhelm', { vol: 0.78 }); },
    explosion() { playClip('explosion', { vol: 0.75 }); },
    fanfare() { playClip('fanfare', { vol: 0.55, maxMs: 2600 }); },
    siren() { playClip('siren', { vol: 0.45, maxMs: 1800 }); },
    trombone() { playClip('trombone', { vol: 0.65 }); },
    nope() {
      playClip('horn', { vol: 0.65, maxMs: 950 });
      playClip('trombone', { vol: 0.5, delay: 260, maxMs: 2200 });
    },
    bell() { playClip('bell', { vol: 0.55 }); },
    geiger() { playClip('geiger', { vol: 0.52, maxMs: 1400 }); },
    // 1950s NBC / Vault-Tec warm 3-note vibraphone chime (G4 -> E5 -> C5)
    chime() {
      const ctx = getAudio(); if (!ctx) return;
      [392, 659.25, 523.25].forEach((freq, i) => {
        const t = ctx.currentTime + i * 0.14;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
        o.connect(g).connect(ctx.destination);
        o.start(t); o.stop(t + 0.5);
      });
    },
    // Crisp Fallout Pip-Boy / 1950s Bakelite relay switch click
    pipClick() {
      const ctx = getAudio(); if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(1400, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.025);
      g.gain.setValueAtTime(0.055, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.035);
    },
    emote(id) {
      if (id === 'cry') playClip('trombone', { vol: 0.55, maxMs: 1800 });
      else if (id === 'cool') playClip('swing', { vol: 0.55, maxMs: 1600 });
      else if (id === 'sweat') playClip('geiger', { vol: 0.5, maxMs: 1400 });
      else playClip('bell', { vol: 0.55 });
    },
    cardPlay(cardName, kind) {
      if (kind === 'counter') { this.nope(); return; }
      if (cardName === 'Purge') {
        playClip('march', { vol: 0.55, maxMs: 2200 });
        playClip('wilhelm', { vol: 0.75, delay: 220 });
        return;
      }
      if (cardName === 'Gift' || cardName === 'Bailout' || cardName === 'Lobby') {
        playClip('swing', { vol: 0.55, maxMs: 1800 });
      } else if (CAPITALIST_CARDS.has(cardName)) {
        playClip('kaching', { vol: 0.65, maxMs: 1600 });
      } else if (COMMUNIST_CARDS.has(cardName) || kind === 'reg') {
        playClip('march', { vol: 0.55, maxMs: 2200 });
      } else {
        playClip('typewriter', { vol: 0.55, maxMs: 750 });
        playClip('bell', { vol: 0.45, delay: 260 });
      }
    },
    crisis(reinsert) {
      if (reinsert) {
        playClip('duckcover', { vol: 0.68, maxMs: 3600 });
      } else {
        playClip('explosion', { vol: 0.78 });
        playClip('wilhelm', { vol: 0.82, delay: 180 });
      }
    },
    eliminated() {
      playClip('explosion', { vol: 0.72 });
      playClip('wilhelm', { vol: 0.85, delay: 120 });
    },
  };

  const AVATARS = [
    '/art/avatars/av1.jpg', // tin-foil conspiracy cat
    '/art/avatars/av2.jpg', // judge-wig pug
    '/art/avatars/av3.jpg', // disco-wizard sphynx
    '/art/avatars/av4.jpg', // diving-helmet dachshund
    '/art/avatars/av5.jpg', // rubber-chicken chef cat
    '/art/avatars/av6.jpg', // propeller-beanie golden retriever
    '/art/avatars/av7.jpg', // viking chihuahua
    '/art/avatars/av8.jpg', // cardboard-robot persian cat
  ];
  function avatarIdxFor(name, idx) {
    let h = idx || 0;
    for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h % AVATARS.length;
  }
  function avatarFor(name, idx) {
    return AVATARS[avatarIdxFor(name, idx)];
  }

  // ---- Curved Targeting Arrow & Animated Pointing Hand ----
  function drawTargetArrow(fromEl, toEl, persist = false) {
    const svg = $('arrowLayer'); if (!svg) return;
    svg.innerHTML = '';
    if (!fromEl || !toEl) return;
    const a = centerOf(fromEl), b = centerOf(toEl);
    const mx = (a.x + b.x) / 2;
    const my = Math.min(a.y, b.y) - 70;
    const ns = 'http://www.w3.org/2000/svg';
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`);
    path.setAttribute('class', 'attack-arc');
    svg.appendChild(path);

    const tip = document.createElementNS(ns, 'circle');
    tip.setAttribute('cx', b.x);
    tip.setAttribute('cy', b.y);
    tip.setAttribute('r', '10');
    tip.setAttribute('fill', '#ffd15c');
    tip.setAttribute('stroke', '#000');
    tip.setAttribute('stroke-width', '3');
    svg.appendChild(tip);

    if (!persist) {
      setTimeout(() => { if (svg.contains(path)) svg.innerHTML = ''; }, 820);
    }
  }
  function clearTargetArrow() {
    const svg = $('arrowLayer'); if (svg) svg.innerHTML = '';
  }

  function animateAttackHand(fromEl, toEl) {
    const layer = $('animLayer'); if (!layer || !fromEl || !toEl) return;
    drawTargetArrow(fromEl, toEl, false);
    const a = centerOf(fromEl), b = centerOf(toEl);
    const hand = document.createElement('div');
    hand.className = 'attack-pointer';
    const angle = Math.atan2(b.y - a.y, b.x - a.x) * (180 / Math.PI);
    hand.textContent = '👉';
    hand.style.left = (a.x - 20) + 'px';
    hand.style.top = (a.y - 20) + 'px';
    layer.appendChild(hand);
    const dx = b.x - a.x, dy = b.y - a.y;
    const anim = hand.animate([
      { transform: `translate(0px, 0px) rotate(${angle}deg) scale(0.9)`, opacity: 1 },
      { transform: `translate(${dx * 0.85}px, ${dy * 0.85}px) rotate(${angle}deg) scale(1.35)`, opacity: 1, offset: 0.72 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${angle}deg) scale(1.1)`, opacity: 0 },
    ], { duration: 760, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
    anim.onfinish = () => hand.remove();
  }

  // ---- Rich Illustrated Satirical Paws permanently paired 1-to-1 with av1..av8 ----
  const PAW_URLS = [
    '/art/paws/paw1.jpg', // av1 orange tabby -> Oligarch Monopolist
    '/art/paws/paw2.jpg', // av2 pug judge -> Supreme Inquisitor
    '/art/paws/paw3.jpg', // av3 sphynx -> Cult-Leader Oligarch
    '/art/paws/paw4.jpg', // av4 brown dachshund -> Kleptocrat Robber-Baron
    '/art/paws/paw5.jpg', // av5 tuxedo cat -> Gilded-Age Aristocrat
    '/art/paws/paw6.jpg', // av6 golden retriever -> Military-Industrialist
    '/art/paws/paw7.jpg', // av7 viking chihuahua -> Authoritarian Commissar
    '/art/paws/paw8.jpg', // av8 white persian -> Theocrat High-Priest
  ];
  function pawUrlForSeat(seatIdx) {
    const p = state && state.players && state.players[seatIdx];
    const k = p ? avatarIdxFor(p.name, p.idx) : ((seatIdx || 0) % PAW_URLS.length);
    return PAW_URLS[k];
  }
  const pawCutoutCache = new Map();
  // Paw cutout: flood-fill the backdrop from the edges to transparent, then trim.
  function flatCutout(url, onReady) {
    const img = new Image();
    img.onload = () => {
      const M = 420, iw = img.naturalWidth || 384, ih = img.naturalHeight || 384;
      const w = iw >= ih ? M : Math.max(64, Math.round(M * iw / ih)), h = ih >= iw ? M : Math.max(64, Math.round(M * ih / iw));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
      const id = ctx.getImageData(0, 0, w, h), d = id.data, at = (x, y) => (y * w + x) * 4;
      const cs = [at(2, 2), at(w - 3, 2), at(2, h - 3), at(w - 3, h - 3)];
      const bg = [0, 1, 2].map(k => cs.map(p => d[p + k]).sort((x, y) => x - y)[1]);
      const dist = p => Math.hypot(d[p] - bg[0], d[p + 1] - bg[1], d[p + 2] - bg[2]);
      const vis = new Uint8Array(w * h), q = new Int32Array(w * h); let head = 0, tail = 0;
      const push = (x, y) => { const k = y * w + x; if (!vis[k] && dist(k * 4) < 64) { vis[k] = 1; q[tail++] = k; } };
      for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
      for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
      while (head < tail) { const k = q[head++]; d[k * 4 + 3] = 0; const x = k % w, y = (k - x) / w; if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1); }
      ctx.putImageData(id, 0, 0);
      let x0 = w, x1 = 0, y0 = h, y1 = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[at(x, y) + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 <= x0 || y1 <= y0) return onReady(cv.toDataURL('image/png'));
      const sw = x1 - x0 + 1, sh = y1 - y0 + 1, out = document.createElement('canvas'); out.width = sw; out.height = sh;
      out.getContext('2d').drawImage(cv, x0, y0, sw, sh, 0, 0, sw, sh);
      // Arm extent at the cut-out's bottom edge, and its last rows: stretched downward they continue the sleeve seamlessly.
      const oc = out.getContext('2d'), band = oc.getImageData(0, Math.max(0, sh - 8), sw, 4).data;
      let xl = sw, xr = 0;
      for (let x = 0; x < sw; x++) if (band[x * 4 + 3] > 140) { if (x < xl) xl = x; if (x > xr) xr = x; }
      if (xr <= xl) { xl = 0; xr = sw - 1; }
      const aw = xr - xl + 1, strip = document.createElement('canvas'); strip.width = aw; strip.height = 6;
      strip.getContext('2d').drawImage(out, xl, Math.max(0, sh - 14), aw, 6, 0, 0, aw, 6);
      onReady(out.toDataURL('image/png'), { url: strip.toDataURL('image/png'), left: xl / sw, width: aw / sw });
    };
    img.src = url;
  }
  // Paw cutouts are made here, with flatCutout, so they never depend on the 3D module's load order.
  function getPawCutout(url, cb) {
    if (pawCutoutCache.has(url)) {
      const val = pawCutoutCache.get(url);
      if (!Array.isArray(val)) return cb(val.src, val.strip);
      val.push(cb);
      return;
    }
    const waiters = [cb];
    pawCutoutCache.set(url, waiters);
    flatCutout(url, (src, strip) => {
      pawCutoutCache.set(url, { src, strip });
      waiters.forEach(fn => fn(src, strip));
    });
  }
  setTimeout(() => PAW_URLS.forEach(u => getPawCutout(u, () => {})), 800);

  // kind 'draw' | 'play'. cardName: draw -> the real card to flip face-up (own draw only); play -> the card carried.
  // One paw on the table at a time: a plain FIFO with a single runner. The next paw starts only after the current one has left.
  const handQ = []; let handBusy = false;
  function reachHand(opts) {
    if (handQ.length >= 3) { if (opts.onSlap) opts.onSlap(opts.target); return; }     // backlog: skip the picture, keep the effect
    handQ.push(opts); pumpHands();
  }
  function pumpHands() {
    if (handBusy || !handQ.length) return;
    handBusy = true;
    const dur = reachHandNow(handQ.shift()) || 0;
    setTimeout(() => { handBusy = false; pumpHands(); }, dur + 150);
  }
  function reachHandNow({ kind, seat, seatIdx, target, cardName, onSlap }) {
    const layer = $('animLayer'); if (!layer || !seat || !target) { if (onSlap) onSlap(target); return 0; }
    const mine = state && seatIdx === state.meIdx;
    const dx = target.x - seat.x, dy = target.y - seat.y;
    const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    const px = -uy, py = ux; // perpendicular vector for sweeping curved swoop!
    const swingSide = mine ? 1 : (seat.x < window.innerWidth / 2 ? -1 : 1);
    const rot = Math.atan2(ux, -uy) * 180 / Math.PI;
    const Lold = Math.max(len, 340) + 460;
    const L = Math.hypot(window.innerWidth, window.innerHeight) * .8 + 700;   // starts fully off stage
    const vk = Math.min(1, window.innerWidth / 1700, window.innerHeight / 950);   // paws scale with the window, not a fixed size
    const SC = (mine ? 1.9 : 1.4) * vk;
    const el = document.createElement('div');
    el.className = 'grab-hand illustrated-paw';
    const pawUrl = pawUrlForSeat(seatIdx == null ? 0 : seatIdx);
    const face = cardName && cardName !== '__TRAP__' ? CardKit.html(cardName, 'thumb', { cls: 'gh-img', plain: true }) : '<div class="gh-trap">🪤</div>';
    el.innerHTML = `<div class="gh-card"><div class="gh-flip"><div class="gh-face back"><b>PAWS &amp; CLAWS</b></div><div class="gh-face front">${cardName ? face : ''}</div></div></div><div class="gh-sleeve"></div><img class="gh-paw-img" alt="" />`;
    const pawImg = el.querySelector('.gh-paw-img');
    pawImg.style.visibility = 'hidden';                              // never show the raw picture while the cutout is pending
    const sleeve = el.querySelector('.gh-sleeve');
    getPawCutout(pawUrl, (src, strip) => {
      pawImg.onload = () => {                                         // size the paw to its art so the sleeve lines up exactly
        const w = Math.round(pawImg.naturalWidth / pawImg.naturalHeight * 440);
        el.style.width = w + 'px'; pawImg.style.width = w + 'px'; el.style.left = (target.x - w / 2) + 'px';
        pawImg.style.visibility = '';
      };
      if (strip) { sleeve.style.backgroundImage = `url(${strip.url})`; sleeve.style.left = (strip.left * 100).toFixed(2) + '%'; sleeve.style.width = (strip.width * 100).toFixed(2) + '%'; }
      pawImg.src = src;
    });
    const card = el.querySelector('.gh-card'), flip = el.querySelector('.gh-flip');
    el.style.left = (target.x - 155) + 'px';
    el.style.top = (target.y - 45) + 'px';
    layer.appendChild(el);
    // Curved 2D swoop + dynamic wrist twist + 3D height scale (never rigid/linear!)
    const pose = (along, arc, wristDeg, sx = 1, sy = sx) => {
      const D = along >= 1 ? L : along * Lold;
      const tx = -ux * D + px * arc * swingSide;
      const ty = -uy * D + py * arc * swingSide;
      return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) rotate(${(rot + wristDeg * swingSide).toFixed(1)}deg) scale(${(sx * SC).toFixed(3)}, ${(sy * SC).toFixed(3)})`;
    };
    const up = (ty, deg, s) => `translate(0px, ${ty}px) rotate(${(-rot + deg).toFixed(1)}deg) scale(${s})`;
    // Timing copied from the footage: a wary creep with a twitch back, a fast greedy snap, then a slow sneak away.
    const CREEP = 'cubic-bezier(.3,.05,.6,.95)', SNAP = 'cubic-bezier(.7,0,1,.5)', SNEAK = 'cubic-bezier(.45,0,.55,1)', SETTLE = 'cubic-bezier(.2,.7,.3,1)';
    const F = (along, arc, wr, sx, sy, offset, easing, opacity = 1) =>
      ({ transform: pose(along, arc * .3, wr * .35, sx, sy), opacity, offset, easing });
    let dur, slap;
    if (kind === 'play') {
      dur = mine ? 2400 : 2000; slap = 0.5;
      flip.style.transform = 'rotateY(180deg)';
      el.animate([
        F(1.05, 130, -24, .96, .96, 0, CREEP, 0), F(.5, 95, -14, 1.14, 1.14, .2, CREEP), F(.3, 60, -8, 1.16, 1.16, .34, SETTLE),
        F(.32, 30, -2, 1.14, 1.14, .46, SNAP), F(-.04, 10, 5, 1.06, .92, .5, SETTLE),
        F(0, 0, 2, .98, 1.02, .56, SNEAK), F(0, 0, 2, .98, 1.02, .68, SNEAK), F(.5, -75, 16, 1.1, 1.1, .92, SNEAK), F(1.05, -120, 22, .94, .94, 1, SNEAK, 0),
      ], { duration: dur, fill: 'forwards' });
      card.animate([
        { transform: up(-10, 12, 1.55), opacity: 1 }, { transform: up(0, -4, 1.02), opacity: 1, offset: .5 },
        { transform: up(0, -3, 1.0), opacity: 1, offset: .58 }, { transform: up(0, -3, 1.0), opacity: 0, offset: .64 },
        { transform: up(0, -3, 1.0), opacity: 0 },
      ], { duration: dur, fill: 'forwards' });
    } else {
      const flipsUp = mine && !!cardName;
      dur = flipsUp ? 3600 : 2500; slap = flipsUp ? 0.5 : 0.58;
      if (flipsUp) {
        el.animate([
          F(1.05, 140, -22, .96, .96, 0, CREEP, 0), F(.6, 100, -14, 1.12, 1.12, .12, CREEP), F(.42, 70, -8, 1.14, 1.14, .26, SETTLE),
          F(.4, 40, -4, 1.12, 1.12, .42, SNAP), F(-.04, 8, 4, 1.04, .93, .48, SETTLE),
          F(0, 0, 2, .97, 1.01, .54, SNEAK), F(.28, -58, 12, 1.22, 1.22, .64, SNEAK), F(.3, -64, 14, 1.22, 1.22, .8, SNEAK), F(1.05, -110, 22, .95, .95, 1, SNEAK, 0),
        ], { duration: dur, fill: 'forwards' });
        card.animate([
          { transform: up(0, 0, 1), opacity: 0 }, { transform: up(0, 0, 1), opacity: 1, offset: .5 },
          { transform: up(0, 0, 1), opacity: 1, offset: .56, easing: SETTLE }, { transform: up(42, -9, 1.95), opacity: 1, offset: .7 },
          { transform: up(42, -9, 1.95), opacity: 1, offset: .86 }, { transform: up(190, 6, 1.15), opacity: .85, offset: .97 },
          { transform: up(190, 6, 1.15), opacity: 0 },
        ], { duration: dur, fill: 'forwards' });
        flip.animate([
          { transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)', offset: .66 },
          { transform: 'rotateY(90deg)', offset: .7 }, { transform: 'rotateY(180deg)', offset: .75 }, { transform: 'rotateY(180deg)' },
        ], { duration: dur, fill: 'forwards' });
      } else {
        el.animate([
          F(1.05, 115, -20, .95, .95, 0, CREEP, 0), F(.55, 90, -12, 1.12, 1.12, .14, CREEP), F(.38, 65, -8, 1.14, 1.14, .3, SETTLE),
          F(.36, 35, -3, 1.12, 1.12, .5, SNAP), F(-.04, 6, 4, 1.04, .93, .58, SETTLE),
          F(0, 0, 2, .98, 1, .64, SNEAK), F(0, 0, 2, .98, 1, .72, SNEAK), F(.5, -68, 14, 1.1, 1.1, .92, SNEAK), F(1.05, -110, 20, .92, .92, 1, SNEAK, 0),
        ], { duration: dur, fill: 'forwards' });
        card.animate([
          { transform: up(0, 0, 1), opacity: 0 }, { transform: up(0, 0, 1), opacity: 1, offset: .58 },
          { transform: up(0, 10, .88), opacity: 1, offset: .9 }, { transform: up(0, 12, .6), opacity: 0 },
        ], { duration: dur, fill: 'forwards' });
      }
    }
    // Finger business on the paw image: twiddle while it hesitates, spread as it lunges, claw shut on the grab.
    const front = el.querySelector('.gh-paw-img');
    const gAt = kind === 'play' ? .5 : (mine && cardName ? .48 : .58);
    const w0 = kind === 'play' ? .2 : (mine && cardName ? .12 : .14);
    front.style.transformOrigin = '50% 62%';
    const fk = [{ transform: 'none', offset: 0 },
      { transform: 'scale(1.04,1.08)', offset: gAt - .02, easing: 'cubic-bezier(.7,0,1,.5)' },          // fingers spread as it lunges
      { transform: 'scale(1.08,.84)', offset: gAt + .035, easing: 'cubic-bezier(.3,0,.4,1)' },          // claws close on the card
      { transform: 'scale(1.05,.88)', offset: .9 }, { transform: 'none', offset: 1 }];
    front.animate(fk, { duration: dur, fill: 'forwards' });
    // Native (compositor) animations: no per-frame JS, so a busy page cannot make the paw stutter.
    const anims = el.getAnimations({ subtree: true });
    Promise.all(anims.map(an => an.finished.catch(() => {}))).then(() => el.remove());
    setTimeout(() => { if (el.isConnected) el.remove(); }, dur + 400);
    setTimeout(() => { if (onSlap) onSlap(target); }, dur * slap);
    return dur;
  }
  // ---- Exploding-Kittens-style Flying Card Animations ----
  function centerOf(el) {
    const padX = 85, padY = 95;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    return {
      x: clamp(r.left + r.width / 2, padX, window.innerWidth - padX),
      y: clamp(r.top + Math.min(r.height / 2, 120), padY, window.innerHeight - padY),
    };
  }

  function playerSeatEl(pIdx) {
    if (!state) return null;
    if (pIdx === state.meIdx) return $('myHand') || $('myStatus');
    return document.querySelector(`.opp-card[data-pidx="${pIdx}"] .opp-hand-fan`)
        || document.querySelector(`.opp-card[data-pidx="${pIdx}"]`);
  }

  function spawnImpact(x, y, cls = '') {
    const layer = $('animLayer'); if (!layer) return;
    const ring = document.createElement('div');
    ring.className = 'impact-ring ' + cls;
    ring.style.left = x + 'px';
    ring.style.top = y + 'px';
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 500);
  }

  function flyCard({ fromEl, toEl, cardName, whoLabel, isBack, isTrap, isCrisis, duration = 700, onLand }) {
    const layer = $('animLayer'); if (!layer) return;
    const from = centerOf(fromEl);
    const to = centerOf(toEl);
    const el = document.createElement('div');
    if (isTrap) {
      el.className = 'fly-card trap-back';
      el.textContent = '🪤';
    } else if (isBack) {
      el.className = 'fly-card back';
      el.innerHTML = `<span>🐾</span>${whoLabel ? `<span class="fly-who">${whoLabel}</span>` : ''}`;
    } else {
      el.className = 'fly-card face' + (isCrisis ? ' crisis-face' : '');
      const vm = CardKit.describe(cardName);
      const title = vm ? vm.name : (cardName || '');
      el.innerHTML = `${vm ? CardKit.html(cardName, 'thumb', { cls: 'fly-img', plain: true }) : ''}<div class="fly-cap">${whoLabel ? `${whoLabel}: ` : ''}${title}</div>`;
    }
    const w = isBack || isTrap ? 112 : 156;
    const h = isBack || isTrap ? 150 : 196;
    el.style.left = (from.x - w / 2) + 'px';
    el.style.top = (from.y - h / 2) + 'px';
    layer.appendChild(el);

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const rotStart = (Math.random() - 0.5) * 16;
    const rotEnd = (Math.random() - 0.5) * 10;
    const arcY = Math.min(-60, -Math.abs(dx) * 0.14);

    const anim = el.animate([
      { transform: `translate(0px, 0px) scale(0.75) rotate(${rotStart}deg)`, opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 + arcY}px) scale(${isBack ? 1.12 : 1.28}) rotate(${(rotStart + rotEnd) / 2}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx * 0.6}px, ${dy * 0.6 + arcY * 0.7}px) scale(${isBack ? 1.08 : 1.22}) rotate(${(rotStart + rotEnd) / 2}deg)`, opacity: 1, offset: 0.65 },
      { transform: `translate(${dx}px, ${dy}px) scale(${isBack ? 0.72 : 0.98}) rotate(${rotEnd}deg)`, opacity: 0.96 },
    ], { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });

    anim.onfinish = () => {
      el.remove();
      if (onLand) onLand(to);
    };
  }

  function shakeDeck() {
    const db = $('deckBox'); if (!db) return;
    db.classList.remove('shaking');
    void db.offsetWidth;
    db.classList.add('shaking');
  }

  // ---- Skipped-turn swoosh, who-goes-first intro, empty-pile outline and the end-of-game podium ----
  function showSwoosh(text) {
    const el = document.createElement('div');
    el.className = 'swoosh';
    el.innerHTML = '<div class="swoosh-band"><span class="swoosh-text"></span></div><div class="swoosh-cat">🐈</div>';
    el.querySelector('.swoosh-text').textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }
  function showIntro(name, mine) {
    const el = document.createElement('div');
    el.className = 'intro-banner';
    el.innerHTML = '<div class="ib-top">THE ONE WITH THE MOST KNOBBLY ELBOWS GOES FIRST.</div><div class="ib-bot"></div>';
    el.querySelector('.ib-bot').textContent = mine ? `THAT MEANS YOU, ${name.toUpperCase()}` : `THAT MEANS ${name.toUpperCase()}`;
    const colors = ['#ff5a5f', '#ffd15c', '#4cd97b', '#4aa8ff', '#c77dff'];
    for (let i = 0; i < 46; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + '%';
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = (Math.random() * 0.8) + 's';
      c.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      el.appendChild(c);
    }
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }
  function showPodium(st) {
    let el = $('podium');
    if (!el) { el = document.createElement('div'); el.id = 'podium'; document.body.appendChild(el); el.onclick = () => el.classList.add('hidden'); }
    const r = st.ranking || [];
    const order = [r[1], r[0], r[2]].filter(Boolean);              // 2nd | 1st | 3rd
    const rest = r.slice(3);
    const ordinal = n => ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH'][n] || (n + 1) + 'TH';
    const col = p => {
      const place = r.indexOf(p);
      const win = place === 0;
      return `<div class="pod-col place-${place + 1}"><div class="pod-fig">${win ? '🏆' : (p.out ? '💀' : '😿')}</div><div class="pod-name"></div><div class="pod-rank">${ordinal(place)}</div></div>`;
    };
    el.className = 'podium';
    el.innerHTML = `<div class="pod-title">WINNER</div><div class="pod-row">${order.map(col).join('')}</div>${rest.length ? `<div class="pod-rest">${rest.map(p => `${ordinal(r.indexOf(p))} ${'<b></b>'}`).join(' · ')}</div>` : ''}<div class="pod-sub"></div><div class="pod-fire"></div>`;
    el.querySelectorAll('.pod-name').forEach((n, i) => { n.textContent = order[i].name; });
    el.querySelectorAll('.pod-rest b').forEach((n, i) => { n.textContent = rest[i].name; });
    el.querySelector('.pod-sub').textContent = `${st.lastEvent && st.lastEvent.desc ? st.lastEvent.desc + ' ' : ''}Click to close. A new game starts soon.`;
  }

  // ---- Big comic slams: NOPE! on a counter, skull + flames when a player is out ----
  function showSlam(kind, text, sub) {
    let el = $('slam');
    if (!el) { el = document.createElement('div'); el.id = 'slam'; document.body.appendChild(el); }
    el.className = 'slam slam-' + kind;
    el.innerHTML = `${kind === 'out' ? '<div class="slam-skull">💀</div>' : ''}<div class="slam-text"></div>${sub ? '<div class="slam-sub"></div>' : ''}${kind === 'out' ? '<div class="slam-fire"></div>' : ''}`;
    el.querySelector('.slam-text').textContent = text;
    if (sub) el.querySelector('.slam-sub').textContent = sub;
    void el.offsetWidth; el.classList.add('show');
    clearTimeout(showSlam.t);
    showSlam.t = setTimeout(() => el.classList.remove('show'), kind === 'out' ? 2300 : 1400);
  }

  // ---- "NAME PLAYED CARD" ribbon (Exploding Kittens style): every play is announced in plain words ----
  let ribbonTimer = null;
  function showPlayRibbon(who, cardName) {
    let el = $('playRibbon');
    if (!el) { el = document.createElement('div'); el.id = 'playRibbon'; el.className = 'play-ribbon'; document.body.appendChild(el); }
    const label = cardName === '__TRAP__' ? 'a Trap' : (CARDS[cardName] ? CARDS[cardName].name : cardName || 'a card');
    el.innerHTML = `<span class="pr-who"></span> PLAYED <b class="pr-card"></b>`;
    el.querySelector('.pr-who').textContent = who;
    el.querySelector('.pr-card').textContent = label;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(ribbonTimer);
    ribbonTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  // ---- Hover a card in your hand: big tilted preview on the left, big readable rules on the right ----
  function wireHandPreview() {
    const hand = $('myHand');
    let box = null;
    const hide = () => { if (box) box.classList.add('hidden'); };
    hand.addEventListener('mouseover', e => {
      const c = e.target.closest('.card');
      if (!c || !c.dataset.card || !CARDS[c.dataset.card]) return hide();
      if (!box) { box = document.createElement('div'); box.id = 'handPreview'; box.className = 'hand-preview'; document.body.appendChild(box); }
      const d = CARDS[c.dataset.card];
      box.innerHTML = '<div class="hp-card"></div><div class="hp-text"><div class="hp-name"></div><div class="hp-desc"></div><div class="hp-ctr"></div></div>';
      box.querySelector('.hp-card').appendChild(renderCardEl(c.dataset.card, { slot: 'inspect' }));
      box.querySelector('.hp-name').textContent = d.name;
      box.querySelector('.hp-desc').textContent = d.desc;
      box.querySelector('.hp-ctr').textContent = '🛡 ' + CTR_DESC[d.ctr];
      box.classList.remove('hidden');
    });
    hand.addEventListener('mouseleave', hide);
    hand.addEventListener('click', hide);
  }

  // ---- Exploding Kittens 2 Trailer Effects: First-Person Paw, NOPE! Splash, Explosion Splash ----
  let pawTimer = null;
  function triggerPaw(mode = 'play') {
    const paw = $('ekPaw');
    if (!paw) return;
    paw.classList.remove('hidden', 'paw-draw', 'paw-play');
    void paw.offsetWidth;
    paw.classList.add(mode === 'draw' ? 'paw-draw' : 'paw-play');
    clearTimeout(pawTimer);
    pawTimer = setTimeout(() => paw.classList.add('hidden'), 720);
  }

  let nopeTimer = null;
  function triggerNopeSplash(who, cardName) {
    const el = $('nopeSplash');
    if (!el) return;
    $('nopeSub').textContent = `${(who || 'RIVAL').toUpperCase()} PLAYED ${cardName ? cardName.toUpperCase() : 'COUNTER'}!`;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(nopeTimer);
    nopeTimer = setTimeout(() => el.classList.add('hidden'), 1250);
  }

  let explodeTimer = null;
  function flashStandby(msg) {
    const sb = $('standbyFlash');
    if (!sb) return;
    if ($('standbySub')) $('standbySub').textContent = msg || 'DUCK AND COVER, CITIZEN!';
    sb.classList.remove('hidden');
    sb.style.animation = 'none';
    void sb.offsetWidth;
    sb.style.animation = '';
    setTimeout(() => sb.classList.add('hidden'), 1150);
  }
  function triggerExplodeSplash(who, cName, reinsert) {
    flashStandby(reinsert ? 'CRISIS DEFUSED — RETURN TO YOUR DESK!' : 'PLEASE STAND BY — CITIZEN LIQUIDATED!');
    const el = $('explodeSplash');
    const flames = $('ekFlames');
    if (flames) {
      flames.classList.add('surge');
      setTimeout(() => flames.classList.remove('surge'), 2400);
    }
    if (!el) return;
    const shortName = cName && cName.startsWith('CRISIS:') ? cName.split(':')[1] : (cName || 'CRISIS');
    $('explodeTitle').textContent = reinsert
      ? `${(who || 'PLAYER').toUpperCase()} DEFUSED IT!!`
      : `${(who || 'PLAYER').toUpperCase()} EXPLODED!!`;
    $('explodeSub').textContent = reinsert ? `${shortName} stuffed back into the deck!` : `${shortName} DETONATED!`;
    el.classList.toggle('defused', !!reinsert);
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(explodeTimer);
    explodeTimer = setTimeout(() => el.classList.add('hidden'), 1850);
  }

  // ---- Your own draw: the new card flips up big beside the deck for a moment, then drops into your hand ----
  function newCardsSince(prev, cur) {
    const left = (prev || []).slice();
    const added = [];
    (cur || []).forEach(c => { const i = left.indexOf(c); if (i >= 0) left.splice(i, 1); else added.push(c); });
    return added;
  }
  function revealDraw(cards) {
    if (!cards.length) return;
    const pts = stage3d && stage3d.tablePoints ? stage3d.tablePoints() : { deck: { x: window.innerWidth * 0.4, y: window.innerHeight * 0.45 } };
    const wrap = document.createElement('div');
    wrap.className = 'draw-reveal';
    cards.slice(0, 3).forEach((c, i) => {
      const slot = document.createElement('div');
      slot.className = 'dr-card';
      slot.style.setProperty('--i', i);
      slot.appendChild(renderCardEl(c, { slot: 'inspect' }));
      wrap.appendChild(slot);
    });
    const label = document.createElement('div');
    label.className = 'dr-label';
    label.textContent = cards.length > 1 ? `YOU DREW ${cards.length} CARDS` : 'YOU DREW';
    wrap.appendChild(label);
    wrap.style.setProperty('--sx', pts.deck.x + 'px');
    wrap.style.setProperty('--sy', pts.deck.y + 'px');
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 2100);
  }

  function processAnimEvents(prevHand) {
    if (!state || !state.animEvents) return;
    const evs = state.animEvents;
    if (lastAnimSeq === null) {
      lastAnimSeq = evs.length ? evs[evs.length - 1].seq : 0;
      return;
    }
    if (evs.length && evs[evs.length - 1].seq < lastAnimSeq) {
      lastAnimSeq = 0;
    }
    const fresh = evs.filter(e => e.seq > lastAnimSeq);
    if (!fresh.length) return;
    lastAnimSeq = fresh[fresh.length - 1].seq;

    fresh.forEach((ev, idx) => {
      const delay = idx * 240;
      setTimeout(() => {
        if (stage3d) stage3d.triggerEvent(ev);
        const deckEl = $('deckBox');
        const seatEl = playerSeatEl(ev.playerIdx);
        const pName = (state.players[ev.playerIdx] && state.players[ev.playerIdx].name) || '';
        if (ev.type === 'emote') {
          if (stage3d) stage3d.showEmote(ev.playerIdx, ev.emote);
          sfx.emote(ev.emote);
        } else if (ev.type === 'draw') {
          let ownCard = null;
          if (ev.playerIdx === state.meIdx && prevHand) {
            const mine = newCardsSince(prevHand, (state.players[state.meIdx] && state.players[state.meIdx].hand) || []);
            if (mine.length === 1) ownCard = mine[0];                       // the hand flips it face-up itself
            else setTimeout(() => revealDraw(mine), 1300);
          }
          sfx.whoosh();
          const pts = stage3d && stage3d.tablePoints ? stage3d.tablePoints() : null;
          const seatPt = stage3d && stage3d.seatScreen ? stage3d.seatScreen(ev.playerIdx) : centerOf(seatEl);
          reachHand({
            kind: 'draw', seatIdx: ev.playerIdx, cardName: ownCard, seat: seatPt, target: pts ? pts.deck : centerOf(deckEl),
            onSlap: () => { shakeDeck(); if (seatEl) { seatEl.classList.remove('hand-pop'); void seatEl.offsetWidth; seatEl.classList.add('hand-pop'); } },
          });
        } else if (ev.type === 'skip') {
          sfx.trombone();
          showSwoosh(`${pName} SKIPPED A TURN`);
        } else if (ev.type === 'start') {
          sfx.fanfare();
          showIntro(pName, ev.playerIdx === state.meIdx);
        } else if (ev.type === 'out') {
          sfx.eliminated();
          showSlam('out', `${pName} IS OUT!!`, 'No cards left');
        } else if (ev.type === 'crisis') {
          shakeDeck();
          sfx.crisis(ev.reinsert);
          const cName = ev.cards && ev.cards[0];
          triggerExplodeSplash(pName, cName, ev.reinsert);
          const tableEl = $('tableCards');
          flyCard({
            fromEl: deckEl,
            toEl: tableEl,
            cardName: cName,
            whoLabel: pName,
            isCrisis: true,
            duration: 780,
            onLand: pos => {
              spawnImpact(pos.x, pos.y, 'crisis');
              if (ev.reinsert) {
                setTimeout(() => {
                  sfx.whoosh();
                  flyCard({
                    fromEl: tableEl,
                    toEl: deckEl,
                    cardName: cName,
                    isCrisis: true,
                    duration: 680,
                    onLand: () => shakeDeck(),
                  });
                }, 700);
              }
            },
          });
        } else if (ev.type === 'play') {
          const cards = ev.cards || [];
          sfx.cardPlay(cards[0], ev.kind);
          if (ev.kind === 'counter') { showSlam('nope', 'NOPE!', `${pName} countered with ${cards[0]}`); } else showPlayRibbon(pName, cards[0]);
          const destEl = ev.kind === 'reg' ? $('regsRow') : $('tableCards');
          if (ev.targetIdx !== null && ev.targetIdx !== undefined) {
            const targetEl = playerSeatEl(ev.targetIdx);
            if (!(ev.kind !== 'reg' && stage3d && stage3d.tablePoints)) animateAttackHand(seatEl, targetEl);   // the paw already shows who acts; no second pointer hand
          }
          const useHand = ev.kind !== 'reg' && stage3d && stage3d.tablePoints;
          if (useHand) {
            const pts = stage3d.tablePoints();
            sfx.whoosh();
            reachHand({
              kind: 'play', seatIdx: ev.playerIdx, seat: stage3d.seatScreen(ev.playerIdx), target: pts.pile, cardName: cards[0],
              onSlap: pos => { sfx.slap(); spawnImpact(pos.x, pos.y); },
            });
          }
          (useHand ? [] : cards.slice(0, 4)).forEach((cn, ci) => {
            setTimeout(() => {
              sfx.whoosh();
              flyCard({
                fromEl: seatEl,
                toEl: destEl,
                cardName: cn,
                whoLabel: pName,
                isTrap: cn === '__TRAP__',
                duration: 740,
                onLand: pos => {
                  if (ci === 0) {
                    sfx.slap();
                    spawnImpact(pos.x, pos.y);
                  }
                },
              });
            }, ci * 110);
          });
        }
      }, delay);
    });
  }

  const $ = id => document.getElementById(id);
  $('nameInput').value = savedName;

  async function api(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pid, ...body }),
    });
    return res.json();
  }

  // ---- Cards are drawn by CardKit (rules + artwork + skin are separate layers; see cardkit/cardkit.js) ----
  function renderCardEl(cardName, opts = {}) {
    const el = CardKit.card(cardName, opts);
    if (opts.pickable) {
      el.classList.add('pick-card');
      const wrap = el.querySelector('.card-art-wrap') || el;
      const tag = document.createElement('div');
      tag.className = 'card-pick-tag';
      tag.textContent = opts.pickLabel || '✓ CLICK TO PICK';
      wrap.appendChild(tag);
    }
    return el;
  }

  function isMyTurn() {
    return state && state.phase === 'playing' && state.meIdx >= 0 && state.cur === state.meIdx && !state.pendingDefense && !state.waitingOnDefense;
  }

  function isFreeComboClient(cardName) {
    if (!state || !isMyTurn()) return false;
    const c = CARDS[cardName];
    const me = state.players[state.meIdx];
    if (!c || !c.combo || state.lastTag === null) return false;
    if (state.freeUsed >= state.cfg.combo_max) return false;
    if (state.cfg.diff_combo && cardName === state.lastCard) return false;
    const anyTag = !me.struck && me.biz.some(b => CARDS[b].power === 'combo_any');
    return c.tag === state.lastTag || anyTag;
  }

  function openInspect(cardName, note = '') {
    const slot = $('inspectCardSlot');
    slot.innerHTML = '';
    if (!CardKit.describe(cardName)) return;
    slot.appendChild(CardKit.card(cardName, { slot: 'inspect' }));
    $('inspectNote').textContent = note;
    $('inspectOverlay').classList.remove('hidden');
  }
  function closeInspect() { $('inspectOverlay').classList.add('hidden'); }
  $('closeInspect').onclick = closeInspect;
  $('inspectOverlay').onclick = e => { if (e.target === $('inspectOverlay')) closeInspect(); };

  // ---- Modal Helpers ----
  function openModal(title, desc, buttons) {
    $('modalTitle').textContent = title;
    $('modalDesc').textContent = desc;
    const body = $('modalBody');
    body.innerHTML = '';
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (b.cls || 'btn-primary');
      btn.textContent = b.label;
      btn.onclick = () => { closeModal(); b.onClick(); };
      body.appendChild(btn);
    }
    $('modalOverlay').classList.remove('hidden');
  }
  function closeModal() { $('modalOverlay').classList.add('hidden'); }
  $('modalCancel').onclick = closeModal;

  async function sendAction(payload) {
    $('actionError').textContent = '';
    const r = await api('/api/action', payload);
    if (!r.ok) {
      $('actionError').textContent = r.error || 'Action failed';
    } else {
      selectedIndices = [];
    }
  }

  function clearPickMode() {
    pickMode = null;
    clearTargetArrow();
    if (stage3d) stage3d.setPickTargets(new Set(), null);
    $('pickBanner').classList.add('hidden');
  }
  $('cancelPickBtn').onclick = () => { clearPickMode(); render(); };

  function pickRival(title, desc, filterFn, onPick) {
    const rivals = state.players.filter(p => p.alive && p.idx !== state.meIdx && (!filterFn || filterFn(p)));
    if (!rivals.length) { $('actionError').textContent = 'No valid rival target.'; return; }
    if (rivals.length === 1) {
      // Only 1 valid rival — no need to ask!
      onPick(rivals[0].idx);
      return;
    }
    pickMode = { type: 'rival', prompt: `🎯 ${title}: ${desc} (Click a glowing rival above)`, filterFn, onPick };
    window.scrollTo({ top: 0, behavior: 'smooth' });
    render();
  }

  function pickOtherCard(title, desc, excludeIdx, filterFn, onPick) {
    const me = state.players[state.meIdx];
    const opts = [];
    me.hand.forEach((c, idx) => {
      if (idx === excludeIdx) return;
      if (filterFn && !filterFn(c)) return;
      opts.push({ c, idx });
    });
    if (!opts.length) { $('actionError').textContent = 'No valid card in your hand.'; return; }
    pickMode = { type: 'handCard', prompt: `🃏 ${title}: ${desc} (Click a glowing card in your hand below)`, excludeIdx, filterFn, onPick };
    render();
  }

  // ---- Contextual Action Buttons ----
  // ---- Coach: always says what the goal is, what is happening and what you can do ----
  let defSel = null;   // the counter chosen but not yet played: { src: 'hand'|'trap', card }

  function renderCoach() {
    const el = $('coach');
    if (!state || state.meIdx < 0 || state.phase === 'lobby') { el.classList.add('hidden'); return; }
    const me = state.players[state.meIdx];
    const rivals = state.players.filter(p => p.alive && p.idx !== state.meIdx);
    const c = state.cfg;
    const goal = c.two_stage ? 'Shed cards down to exactly 1 (Stage 2) while you build your engine.' : 'Get down to exactly <b>1 card</b>. Have 1 card on your turn (or start your turn with 1) and you win.';
    const counts = rivals.length ? ` Rivals: ${rivals.map(r => `<b>${r.name}</b> ${r.handCount}`).join(', ')}.` : '';
    let now;
    if (state.phase === 'ended') now = 'Game over. A new game starts by itself in a few seconds.';
    else if (!me.alive) now = 'You are out. You can rejoin with 5 fresh cards.';
    else if (state.pendingDefense) now = `<b>${state.pendingDefense.actorName}</b> played <b>${state.pendingDefense.card}</b> on you. Answer it with a counter card (you lose that card, which also helps you shed) or let it happen.`;
    else if (state.waitingOnDefense) now = `Waiting for <b>${state.waitingOnDefense}</b> to answer a card.`;
    else if (isMyTurn()) now = `<b>Your turn.</b> You drew ${c.draw_n} card${c.draw_n > 1 ? 's' : ''}. Click a card to play it, or press End Turn. Playing a card removes it from your hand, so a plain play just cancels out the card you drew; Gift and Layoff get rid of one more.`;
    else { const cp = state.players[state.cur]; now = `Waiting for <b>${cp ? cp.name : 'the next player'}</b> to play. Watch the log and the cards on the table.`; }
    const danger = state.phase === 'playing' && me.alive ? rivals.filter(r => r.handCount === 2) : [];
    const warn = danger.length ? `<div class="coach-warn">⚠ <b>${danger.map(r => r.name).join(' and ')}</b> ${danger.length > 1 ? 'have' : 'has'} 2 cards. Taking a card from them (Jail, Seize) leaves them on 1, and a player who starts their turn on 1 card wins.</div>` : '';
    el.innerHTML = `<div>🎯 ${goal} You have <b>${me.handCount}</b>.${counts}</div><div class="coach-now">${now}</div>${warn}`;
    el.classList.remove('hidden');
  }

  function renderActions() {
    const info = $('selectionInfo');
    const btns = $('actionButtons');
    btns.innerHTML = '';
    if (!state || state.meIdx < 0) return;
    const me = state.players[state.meIdx];

    if (state.phase === 'ended') {
      info.textContent = `Game Over! ${state.players[state.winner]?.name || ''} won (${state.how}).`;
      const b = document.createElement('button');
      b.className = 'btn btn-go';
      const secs = state.nextGameAt ? Math.max(0, Math.ceil((state.nextGameAt - Date.now()) / 1000)) : null;
      b.textContent = `Next game starts in ${secs ?? '…'}s (play now: it starts by itself)`;
      b.disabled = true;
      btns.appendChild(b);
      return;
    }

    if (!me.alive) {
      info.textContent = 'You are eliminated. Rejoin with 5 fresh cards any time.';
      const rj = document.createElement('button');
      rj.className = 'btn btn-go';
      rj.textContent = 'Rejoin with 5 cards';
      rj.onclick = () => api('/api/join', { name: localStorage.getItem('mopc_name') || me.name });
      btns.appendChild(rj);
      return;
    }

    if (state.waitingOnDefense) {
      info.textContent = `Waiting for ${state.waitingOnDefense} to decide on a Counter...`;
      return;
    }

    if (!isMyTurn()) {
      info.innerHTML = `<span class="turn-pill wait-turn">⏳ Waiting for ${state.players[state.cur]?.name || '...'}'s turn...</span>`;
      return;
    }

    const addBtn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.className = 'btn ' + cls;
      b.textContent = label;
      b.onclick = fn;
      btns.appendChild(b);
    };

    // Predict whether a play will leave 0 plays & 0 free combos (so turn auto-ends!)
    function endTag(cardName, eff, spentCount, isFree) {
      const remPlays = isFree ? state.playsLeft : state.playsLeft - 1;
      const remHand = me.hand.length - spentCount;
      if (eff === 'combine') {
        const canStillAct = remPlays > 0 && (remHand >= 2 || (state.cfg.biz_combine && me.biz.length - 2 >= 2));
        return canStillAct ? '' : ' (Ends Turn)';
      }
      if (remHand < 2) return ' (Ends Turn)';
      if (remPlays > 0) return '';
      const nextFreeUsed = isFree ? state.freeUsed + 1 : state.freeUsed;
      if (eff === 'trap' || nextFreeUsed >= state.cfg.combo_max) return ' (Ends Turn)';
      const playedTag = cardName && CARDS[cardName] ? CARDS[cardName].tag : null;
      const anyTag = !me.struck && me.biz.some(b => CARDS[b].power === 'combo_any');
      const remaining = [...me.hand];
      const idx0 = remaining.indexOf(cardName);
      if (idx0 >= 0) remaining.splice(idx0, 1);
      const hasFollowup = remaining.some(x => {
        const sp = CARDS[x];
        if (!sp || !sp.combo) return false;
        if (state.cfg.diff_combo && x === cardName) return false;
        return sp.tag === playedTag || anyTag;
      });
      return hasFollowup ? ' (⚡ Combo next)' : ' (Ends Turn)';
    }

    // Combine 2 businesses button (no card selection needed)
    if (state.cfg.biz_combine && state.playsLeft > 0 && me.biz.length >= 2) {
      addBtn(`Merge 2 Businesses → Conglomerate${endTag(null, 'combine', 0, false)}`, 'btn-warn', () => {
        sendAction({ eff: 'combine', par: { b1: me.biz[0], b2: me.biz[1] } });
      });
    }

    // Selected cards logic
    const selCards = selectedIndices.map(idx => me.hand[idx]).filter(Boolean);
    if (selCards.length === 0) {
      info.innerHTML = `<span class="turn-pill my-turn">▶ YOUR TURN (${state.playsLeft} play${state.playsLeft === 1 ? '' : 's'} left) — Click a card to play!</span>`;
    } else if (selCards.length === 1) {
      const idx = selectedIndices[0];
      const cardName = selCards[0];
      const c = CARDS[cardName];
      const free = isFreeComboClient(cardName);
      info.innerHTML = `<span class="turn-pill my-turn">Selected: ${cardName}${free ? ' (FREE COMBO ⚡!)' : ''} — Click Play →</span>`;

      if (free || state.playsLeft > 0) {
        const et1 = endTag(cardName, c.act, 1, free);
        const et2 = endTag(cardName, c.act, 2, free);
        if (c.kind === 'biz') {
          if (state.cfg.found_cost > 0) {
            addBtn(`Found ${cardName} (discard 1)${endTag(cardName, 'found', 2, free)}`, 'btn-primary', () => {
              pickOtherCard(`Found ${cardName}`, 'Choose 1 other card from your hand to discard as founding cost:', idx, null, costCard => {
                sendAction({ eff: 'found', card: cardName, par: { costCard } });
              });
            });
          } else {
            addBtn(`🏢 Build ${cardName}${et1}`, 'btn-primary', () => sendAction({ eff: 'found', card: cardName, par: {} }));
          }
        } else if (c.kind === 'reg') {
          addBtn(`Enact Regulation: ${cardName}${et1}`, 'btn-primary', () => sendAction({ eff: 'enact', card: cardName }));
        } else if (c.act === 'draw2' || c.act === 'bail') {
          addBtn(`Play ${cardName}${et1}`, 'btn-primary', () => sendAction({ eff: c.act, card: cardName }));
        } else if (c.act === 'redis_biz') {
          addBtn(`⚖️ Redistribute Richest Industry${et1}`, 'btn-primary', () => sendAction({ eff: 'redis_biz', card: cardName, par: {} }));
        } else if (c.act === 'peek') {
          addBtn(`🕵️ Peek Top 3 Deck${et1}`, 'btn-primary', () => sendAction({ eff: 'peek', card: cardName }));
        } else if (c.act === 'audit') {
          addBtn(`Audit (Rival Draws 2)${et1}`, 'btn-primary', () => {
            pickRival('Emergency Audit', 'Force which rival to draw 2 cards?', null, target => {
              sendAction({ eff: 'audit', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'hoard') {
          addBtn(`Hoarder's Tax${et1}`, 'btn-primary', () => {
            const most = Math.max(...state.players.filter(r => r.idx !== state.meIdx && r.alive).map(r => r.handCount));
            pickRival("Hoarder's Tax", 'The rival with the most cards discards 2 random cards:', r => r.handCount === most && r.handCount >= 2, target => {
              sendAction({ eff: 'hoard', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'migrate') {
          addBtn(`Migration on the Leader${et1}`, 'btn-primary', () => {
            const most = Math.max(...state.players.filter(r => r.idx !== state.meIdx && r.alive).map(r => (r.biz || []).length));
            pickRival('Migration', 'The rival with the most Industries must take 2 cards:', r => (r.biz || []).length === most && most >= 1, target => {
              sendAction({ eff: 'migrate', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'means') {
          addBtn(`Control the Means of Production${et1}`, 'btn-primary', () => sendAction({ eff: 'means', card: cardName, par: {} }));
        } else if (c.act === 'gift') {
          addBtn(`Play Gift${et2}`, 'btn-primary', () => {
            pickRival('Gift — Choose Rival', 'Who receives your card?', null, target => {
              pickOtherCard('Gift — Choose Card', 'Which card from your hand will you give?', idx, null, giftCard => {
                sendAction({ eff: 'gift', card: cardName, par: { target, giftCard } });
              });
            });
          });
        } else if (c.act === 'bribe') {
          addBtn(`Play Bribe${et1}`, 'btn-primary', () => {
            pickRival('Bribe — Choose Rival', 'Swap 1 chosen card for 1 random card from whom?', r => r.handCount >= 1, target => {
              pickOtherCard('Bribe — Choose Card to Give', 'Which card will you slide across the desk?', idx, null, giftCard => {
                sendAction({ eff: 'bribe', card: cardName, par: { target, giftCard } });
              });
            });
          });
        } else if (c.act === 'redis') {
          addBtn(`Play Redistribute${et1}`, 'btn-primary', () => {
            pickRival('Redistribute — Take From', 'Take 1 random card from which rival (2+ cards)?', r => r.handCount >= 2, from => {
              pickRival('Redistribute — Give To', 'Give that card to which other rival?', r => r.idx !== from, to => {
                sendAction({ eff: 'redis', card: cardName, par: { from, to } });
              });
            });
          });
        } else if (c.act === 'seize' || c.act === 'jail') {
          addBtn(`Play ${cardName}${et1}`, 'btn-primary', () => {
            pickRival(cardName, 'Choose a rival with 2+ cards:', r => r.handCount >= 2, target => {
              sendAction({ eff: c.act, card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'purge') {
          addBtn(`Purge Leader (1–2 cards → +3)${et1}`, 'btn-danger', () => {
            pickRival('PURGE', 'Force which rival (1–2 cards) to draw 3 cards?', r => r.handCount <= 2, target => {
              sendAction({ eff: 'purge', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'nation') {
          addBtn(`Slap Tariffs on Rival Industry${et1}`, 'btn-primary', () => {
            pickRival('Tariffs', 'Choose a rival with an Industry or Trap to hit with Tariffs:', r => r.biz.length > 0 || r.trapCount > 0, target => {
              sendAction({ eff: 'nation', card: cardName, par: { target } });
            });
          });
          if (state.regs.length > 0) {
            addBtn(`Repeal Oldest Regulation${et1}`, 'btn-warn', () => sendAction({ eff: 'repeal', card: cardName }));
          }
        } else if (c.act === 'strike') {
          addBtn(`Call Strike (+1 Rival Draw)${et1}`, 'btn-primary', () => {
            pickRival('General Strike', 'Shut down Businesses & force +1 extra draw on which rival?', null, target => {
              sendAction({ eff: 'strike', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'buyout') {
          addBtn(`Steal Rival Business${et1}`, 'btn-primary', () => {
            pickRival('Hostile Buyout', 'Steal a Business from which rival?', r => r.biz.length > 0, target => {
              sendAction({ eff: 'buyout', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'ipo') {
          addBtn(`Play IPO${et2}`, 'btn-primary', () => {
            pickOtherCard('IPO', 'Choose a Business card from your hand to put straight into play:', idx, x => CARDS[x].kind === 'biz', bizCard => {
              sendAction({ eff: 'ipo', card: cardName, par: { bizCard } });
            });
          });
        } else if (c.act === 'swap') {
          addBtn(`Hostile Takeover (Swap Hands!)${et1}`, 'btn-danger', () => {
            pickRival('Takeover', 'Swap your entire hand with which rival?', r => r.handCount >= 1, target => {
              sendAction({ eff: 'swap', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'dragnet') {
          addBtn(`Run Dragnet${et1}`, 'btn-primary', () => {
            pickRival('Dragnet', 'Wipe all face-down Traps of which rival?', r => r.trapCount > 0, target => {
              sendAction({ eff: 'dragnet', card: cardName, par: { target } });
            });
          });
        }
      }

      if (state.playsLeft > 0 && state.cfg.trap_max > 0) {
        addBtn(`Set as Face-Down Trap${endTag(cardName, 'trap', 1, false)}`, '', () => sendAction({ eff: 'trap', card: cardName }));
      }
    } else if (selCards.length >= 2 && selCards.length <= 4) {
      const sameMin = selCards.every(x => CARDS[x].ministry === CARDS[selCards[0]].ministry);
      const sameAff = selCards.every(x => CARDS[x].affil === CARDS[selCards[0]].affil);
      if (sameMin || sameAff) {
        const matchLabel = sameMin ? MINISTRIES[CARDS[selCards[0]].ministry].name : `${AFFILS[CARDS[selCards[0]].affil].icon} ${AFFILS[CARDS[selCards[0]].affil].name}`;
        info.textContent = `Valid ${selCards.length}-of-a-kind SET (${matchLabel})!`;
        if (state.playsLeft > 0) {
          const effHint = selCards.length === 2
            ? 'Shed 2'
            : selCards.length === 3 ? 'Shed 3 + Rival Draws 1' : 'Shed 4 + All Draw 1';
          addBtn(`Play ${selCards.length}-Set (${effHint})${endTag(selCards[0], 'meld', selCards.length, false)}`, 'btn-go', () => {
            if (selCards.length === 3) {
              pickRival('3-of-a-Kind Target', 'Force which rival to draw 1?', null, target => {
                sendAction({ eff: 'meld', par: { cards: selCards, target } });
              });
            } else {
              sendAction({ eff: 'meld', par: { cards: selCards, target: null } });
            }
          });
        }
      } else {
        info.textContent = `Selected ${selCards.length} cards — they must all share a Ministry (color) OR Affiliation (shape) to play as a Set.`;
      }
    }

    if (!state.mediaUsedThisTurn && me.biz && me.biz.includes('MediaCo') && me.hand && me.hand.length >= 2) {
      addBtn('🔄 MediaCo Cycle (Free)', 'btn-warn', () => {
        pickOtherCard('MediaCo Cycle', 'Pick 1 card from your hand to discard and draw 1 fresh card:', -1, null, dropCard => {
          sendAction({ eff: 'media_cycle', par: { dropCard } });
        });
      });
    }
    if (selCards.length > 0) {
      addBtn('Clear', 'btn-sm', () => { selectedIndices = []; render(); });
    }
      addBtn('End Turn', 'btn-danger', () => api('/api/end-turn', {}));

      // Also mirror the primary Play button directly onto the selected card so you never have to hunt for it!
      if (isMyTurn() && selectedIndices.length === 1 && !(pickMode && pickMode.type === 'handCard')) {
        const selEl = $('myHand').children[selectedIndices[0]];
        const primaryBtns = [...btns.querySelectorAll('button')].filter(b => b.textContent !== 'Clear' && b.textContent !== 'End Turn' && !b.textContent.startsWith('Merge'));
        if (selEl && primaryBtns.length > 0) {
          const ov = document.createElement('div');
          ov.className = 'card-play-overlay';
          for (const pb of primaryBtns) {
            const clone = document.createElement('button');
            clone.className = pb.className;
            clone.textContent = pb.textContent;
            clone.onclick = e => { e.stopPropagation(); pb.click(); };
            ov.appendChild(clone);
          }
          const wrap = selEl.querySelector('.card-art-wrap') || selEl;
          wrap.appendChild(ov);
        }
      }
    }

  // ---- Main Render ----
  function render() {
    if (!state) return;
    $('lanBadge').textContent = `LAN: ${state.lanUrl}`;

    if (state.phase === 'lobby' || state.meIdx < 0) {
      $('lobbyView').classList.remove('hidden');
      $('gameView').classList.add('hidden');
      $('resetBtn').classList.add('hidden');

      const secs = state.nextGameAt ? Math.max(0, Math.ceil((state.nextGameAt - Date.now()) / 1000)) : null;
      $('tableStatus').textContent = state.meQueued
        ? `You're in. ${state.phase === 'ended' ? `Next game starts in ${secs ?? '…'}s.` : 'Dealing you in…'}`
        : state.phase === 'playing' ? `A game is in progress (${state.players.filter(p => p.alive).length} alive). Join to be dealt 5 cards now.`
        : state.phase === 'ended' ? `Game over. The next game starts in ${secs ?? '…'}s and you can join it.`
        : 'Nobody is at the table yet. Join to start a game.';

      const ul = $('rosterList');
      ul.innerHTML = '';
      const roster = state.phase === 'lobby' ? [] : state.players;
      if (!roster.length) {
        ul.innerHTML = '<li class="roster-item">No bureaucrats yet. Enter your name & click Join Table!</li>';
      }
      for (const lp of roster) {
        const li = document.createElement('li');
        li.className = 'roster-item';
        li.innerHTML = `<span>${lp.isBot ? '🤖' : '🧑'} ${lp.name}${lp.id === pid ? ' (YOU)' : ''}</span>`;
        ul.appendChild(li);
      }
      return;
    }

    $('lobbyView').classList.add('hidden');
    $('gameView').classList.remove('hidden');
    $('resetBtn').classList.add('hidden');

    // Lazily boot the Three.js 3D Tabletop Stage once #gameView is visible!
    if (!stage3d && typeof window.initStage3D === 'function' && $('stage3d')) {
      stage3d = window.initStage3D($('stage3d'));
      if (stage3d) stage3d.handsOn = true;
    }
    if (stage3d) {
      if (pickMode && pickMode.type === 'rival') {
        const allowed = new Set(state.players.filter(p => p.alive && p.idx !== state.meIdx && (!pickMode.filterFn || pickMode.filterFn(p))).map(p => p.idx));
        stage3d.setPickTargets(allowed, targetIdx => {
          if (!pickMode) return;
          const cb = pickMode.onPick;
          clearPickMode();
          cb(targetIdx);
        });
      } else {
        stage3d.setPickTargets(new Set(), null);
      }
      stage3d.syncState(state);
    }

    // Event banner
    if (state.lastEvent && JSON.stringify(state.lastEvent) !== lastDismissedEvent) {
      $('eventBanner').classList.remove('hidden');
      $('eventTitle').textContent = state.lastEvent.title;
      $('eventDesc').textContent = state.lastEvent.desc;
      $('eventArt').src = CardKit.art(state.lastEvent.id && CRISES[state.lastEvent.id] ? 'CRISIS:' + state.lastEvent.id : 'Propaganda', 'thumb').src;
    } else {
      $('eventBanner').classList.add('hidden');
    }

    // Helper for visual mini Business / Trap tiles (used on both opponents and my shelf)
    function renderMiniBizTile(name, struck, ownerLabel) {
      return CardKit.html(name, 'tile', { struck, note: `${ownerLabel || ''}${struck ? ' (STRUCK — powers disabled)' : ''}` });
    }

    // Direct-pick banner visibility (allow rival pick during redirect defense too!)
    if (pickMode && !state.pendingDefense && (!isMyTurn() || state.phase !== 'playing')) clearPickMode();
    if (pickMode) {
      $('pickBannerText').textContent = pickMode.prompt;
      $('pickBanner').classList.remove('hidden');
    } else {
      $('pickBanner').classList.add('hidden');
    }

    // Opponents
    const oppRow = $('opponentsRow');
    oppRow.innerHTML = '';
    for (const p of state.players) {
      if (p.idx === state.meIdx) continue;
      const isRivalPick = pickMode && pickMode.type === 'rival';
      const canPickRival = isRivalPick && p.alive && (!pickMode.filterFn || pickMode.filterFn(p));
      const div = document.createElement('div');
      div.dataset.pidx = String(p.idx);
      div.className = 'opp-card'
        + (p.idx === state.cur ? ' active-turn' : '')
        + (!p.alive ? ' dead' : '')
        + (p.alive && p.handCount === 1 ? ' crowned' : '')
        + (canPickRival ? ' pickable' : (isRivalPick ? ' pick-dim' : ''));
      if (canPickRival) {
        div.onmouseenter = () => {
          const fromCard = selectedIndices.length ? $('myHand').children[selectedIndices[0]] : $('myHand');
          drawTargetArrow(fromCard || $('myHand'), div, true);
        };
        div.onmouseleave = () => clearTargetArrow();
        div.onclick = () => {
          const cb = pickMode.onPick;
          clearPickMode();
          cb(p.idx);
        };
      }

      const shownBacks = Math.min(p.handCount, 10);
      const handBacksHtml = Array(shownBacks).fill('<span class="card-back"></span>').join('');
      const trapBacksHtml = p.trapCount > 0
        ? `<div class="opp-hand-fan" title="${p.trapCount} hidden face-down Trap(s)">
             <div class="card-backs">${Array(p.trapCount).fill('<span class="card-back trap-back"></span>').join('')}</div>
             <span class="hand-count-pill">🪤 ${p.trapCount}</span>
           </div>`
        : '';

      const bizHtml = [
        ...Array(p.mega).fill(`<div class="mini-biz mega"><div class="mini-biz-info"><span class="mini-biz-name">★ Conglomerate</span><span class="mini-biz-sub">+1 play/turn • counts as 2 biz</span></div></div>`),
        ...p.biz.map(b => renderMiniBizTile(b, p.struck, `${p.name}'s Business`)),
      ].join('');

      div.innerHTML = `
        <div class="opp-card-layout">
          <div class="avatar-3d">
            <div class="avatar-3d-inner">
              <img class="player-avatar" src="${avatarFor(p.name, p.idx)}" alt="${p.name}" />
            </div>
          </div>
          <div class="opp-card-main">
            <div class="opp-head">
              <div class="opp-who">
                <span>${p.name}${p.isBot ? ' 🤖' : ''}${p.alive && p.handCount === 1 ? ' 👑' : ''}${!p.alive ? ' 💀' : ''}</span>
              </div>
              <div class="opp-badges">
                ${canPickRival ? '<span class="point-hand">👇</span><span class="target-pill">🎯 CLICK TO ATTACK</span>' : ''}
                ${p.hasSetHold ? '<span class="stat-chip" style="background:#d5f2e1">🛡 3-Set Shield</span>' : ''}
                ${p.gulagCount > 0 ? `<span class="stat-chip">⛓ Gulag: ${p.gulagCount}</span>` : ''}
              </div>
            </div>
            <div class="opp-visual-row">
              <div class="opp-hand-fan" title="${p.handCount} cards in hand">
                <div class="card-backs">${handBacksHtml || '<span style="font-size:.75rem;color:#666">0</span>'}</div>
                <span class="hand-count-pill${p.alive && p.handCount === 1 ? ' danger' : ''}">${p.handCount} card${p.handCount === 1 ? '' : 's'}</span>
              </div>
              ${trapBacksHtml}
              ${state.cfg.biz_cards ? `<div class="opp-biz-row">${bizHtml || '<span style="font-size:.82rem;color:#666;font-style:italic">No businesses yet</span>'}</div>` : ''}
            </div>
          </div>
        </div>
      `;
      oppRow.appendChild(div);
    }

    // Center table + Exploding Kittens 2 Bomb Odds Gauge
    $('deckCount').textContent = state.deckCount;
    $('crisisMeter').textContent = `💣 ${state.crises} Crises`;
    $('crisisMeter').classList.toggle('hidden', !state.cfg.austerity_n && !state.cfg.other_crises);
    $('deckBox').classList.toggle('tense', state.deckCount <= 18 || state.crises >= 3);
    if ($('bombPct') && $('gaugeNeedle')) {
      const bombsInDeck = state.cfg.austerity_n || 0;
      const pct = state.deckCount > 0 ? Math.min(100, Math.round((bombsInDeck / state.deckCount) * 100)) : 0;
      $('bombPct').textContent = bombsInDeck ? `${pct}% BOMB` : 'DECK';
      $('gaugeNeedle').style.left = `${Math.min(96, Math.max(4, pct))}%`;
      const bar = $('gaugeNeedle').parentElement;
      if (bar) bar.classList.toggle('hidden', !bombsInDeck);
      if ($('ekFlames')) $('ekFlames').classList.toggle('hot', bombsInDeck > 0 && pct >= 25);
    }

    // Trigger dramatic "YOUR TURN" golden sweep banner once when it becomes your turn!
    if (state.phase === 'playing' && state.meIdx >= 0 && state.cur === state.meIdx && state.turn !== lastTurnNotified) {
      lastTurnNotified = state.turn;
      const bombsNow = state.cfg.austerity_n || 0;
      const bombPctNow = state.deckCount > 0 ? Math.round((bombsNow / state.deckCount) * 100) : 0;
      if (bombsNow && bombPctNow >= 25) sfx.geiger();
      else sfx.chime();
      const sweep = $('yourTurnSweep');
      if (sweep) {
        const meP = state.players[state.meIdx];
        $('yourTurnAvatar').src = avatarFor(meP.name, meP.idx);
        sweep.classList.remove('hidden');
        sweep.style.animation = 'none';
        void sweep.offsetWidth;
        sweep.style.animation = '';
        setTimeout(() => sweep.classList.add('hidden'), 1380);
      }
    }
    $('discardCount').textContent = state.discardCount;
    if (state.discardTop && CARDS[state.discardTop]) {
      $('discardSlot').innerHTML = `${CardKit.html(state.discardTop, 'thumb', { cls: 'discard-thumb', plain: true })}<span>${CARDS[state.discardTop].name}</span>`;
      $('discardBox').onclick = () => openInspect(state.discardTop, `Top of Discard Pile (${state.discardCount} total)`);
    } else {
      $('discardSlot').textContent = 'Empty';
      $('discardBox').onclick = null;
    }

    // Cards played on the Felt Table (who played what!)
    const tcEl = $('tableCards');
    tcEl.innerHTML = '';
    const tPlays = state.tablePlays || [];
    if (!tPlays.length) {
      tcEl.innerHTML = `<div class="reg-empty">Table is clear — play a card${state.cfg.set_play ? ' or Set' : ''} to toss it onto the felt!</div>`;
    } else {
      tPlays.forEach((tp, idx) => {
        const item = document.createElement('div');
        item.className = 'table-play-item' + (idx === 0 ? ' newest' : '');
        const thumbs = tp.cards.map(cn => {
          if (cn === '__TRAP__') return '<div class="table-play-card trap-slot" title="Face-down Trap">🪤</div>';
          return CardKit.html(cn, 'thumb', { note: `${tp.playerName}${cn.startsWith('CRISIS:') ? ': ' : ' — '}${tp.label}` });
        }).join('');
        item.innerHTML = `
          <div class="table-play-who">${tp.isBot ? '🤖' : '🧑'} ${tp.playerName}</div>
          <div class="table-play-thumbs">${thumbs}</div>
          <div class="table-play-label">${tp.label}</div>
        `;
        tcEl.appendChild(item);
      });
    }

    // Active Regulations (the panel only exists when Regulations are switched on)
    document.querySelector('.zone-regs')?.classList.toggle('hidden', !state.cfg.reg);
    const regsRow = $('regsRow');
    regsRow.innerHTML = '';
    if (!state.regs.length) {
      regsRow.innerHTML = '<div class="reg-empty">No active Regulations. Enact a Cat Regulation card to change the rules for everyone!</div>';
    } else {
      for (const r of state.regs) {
        const cardEl = renderCardEl(r, { mini: true });
        cardEl.onclick = () => openInspect(r, 'Active Table-Wide Regulation');
        regsRow.appendChild(cardEl);
      }
    }

    // Log
    const logEl = $('logList');
    logEl.innerHTML = '';
    for (const entry of state.log) {
      const d = document.createElement('div');
      d.className = 'log-entry ' + entry.kind;
      d.textContent = entry.msg;
      logEl.appendChild(d);
    }

    // My Visual HUD & Hand
    if (state.meIdx >= 0) {
      const me = state.players[state.meIdx];
      const bizScore = me.biz.length + 2 * me.mega;
      const bizGoal = state.cfg.cleanout_biz;
      const bizPips = Array.from({ length: bizGoal }, (_, k) => `<span class="pip${k < bizScore ? ' on-biz' : ''}"></span>`).join('');
      const playPips = isMyTurn()
        ? Array.from({ length: Math.max(1, state.playsLeft) }, (_, k) => `<span class="pip${k < state.playsLeft ? ' on-play' : ''}"></span>`).join('')
        : '<span class="pip"></span>';

      // Update bottom-left foreground 2.5D transparent cutout for YOUR avatar!
      if ($('meCorner') && $('meCutoutImg') && $('meCornerName')) {
        $('meCorner').classList.remove('hidden');
        $('meCorner').classList.toggle('my-turn', isMyTurn() && me.alive);
        const avUrl = avatarFor(me.name, me.idx);
        if ($('meCutoutImg').dataset.cutoutSrc !== avUrl) {
          if (typeof window.makeAvatarCutout === 'function') {
            $('meCutoutImg').dataset.cutoutSrc = avUrl;
            window.makeAvatarCutout(avUrl, dataUrl => { $('meCutoutImg').src = dataUrl; });
          } else if ($('meCutoutImg').dataset.rawSrc !== avUrl) {
            $('meCutoutImg').dataset.rawSrc = avUrl;
            $('meCutoutImg').src = avUrl;
          }
        }
        const myOwn = new Set(me.ministries || []);
        const myMinPips = state.cfg && state.cfg.ministry_win
          ? ` <span class="ek-min-pips" title="Ministries: Peace, Education, Love, Wealth">${myOwn.has('peace') ? '🔵' : '⚪'}${myOwn.has('education') ? '🟡' : '⚪'}${myOwn.has('love') ? '🔴' : '⚪'}${myOwn.has('wealth') ? '🟢' : '⚪'}</span>`
          : '';
        $('meCornerName').innerHTML = `<span class="ek-name">${me.name.toUpperCase()}</span><span class="ek-meta"><span class="ek-count-pill${!me.alive ? ' dead' : ''}">${me.alive ? me.handCount : '💀'}</span>${myMinPips}${me.handCount === 1 && me.alive ? ' 👑' : ''}</span>`;
      }

      // Exploding Kittens 2 centered tabletop status ribbon ("WAITING FOR ..." / "YOUR TURN")
      if ($('ekTableStatus')) {
        const ts = $('ekTableStatus');
        if (state.phase === 'playing') {
          ts.classList.remove('hidden');
          const curP = state.players[state.cur];
          if (state.pendingDefense) {
            ts.className = 'ek-table-status alert';
            ts.textContent = `COUNTER ${state.pendingDefense.actorName.toUpperCase()}'S ${state.pendingDefense.card.toUpperCase()}?`;
          } else if (state.waitingOnDefense) {
            ts.className = 'ek-table-status';
            ts.textContent = `WAITING FOR ${state.waitingOnDefense.toUpperCase()}`;
          } else if (isMyTurn()) {
            ts.className = 'ek-table-status my-turn';
            ts.textContent = `YOUR TURN • PLAY A CARD OR END TURN`;
          } else {
            ts.className = 'ek-table-status';
            ts.textContent = `WAITING FOR ${(curP ? curP.name : 'RIVAL').toUpperCase()}`;
          }
        } else {
          ts.classList.add('hidden');
        }
      }

      $('myStatus').innerHTML = `
        <span style="font-size:1.05rem">${me.name}${me.handCount === 1 && me.alive ? ' 👑 CROWNED' : ''}${!me.alive ? ' 💀' : ''}</span>
        <span class="hud-meter" title="Plays remaining this turn">▶ ${playPips}</span>
        ${me.hasSetHold ? '<span class="stat-chip" style="background:#d5f2e1">🛡 3-Set Shield</span>' : ''}
        ${me.gulagCount > 0 ? `<span class="stat-chip">⛓ ${me.gulagCount}</span>` : ''}
      `;

      // Visual Business & Trap Slots (traps glow green when usable as Counter during pendingDefense!)
      const pd = state.pendingDefense;
      const trapDefendOpts = pd ? pd.opts.filter(o => o.src === 'trap') : [];
      const bizItems = [
        ...Array(me.mega).fill(`<div class="mini-biz mega"><div class="mini-biz-info"><span class="mini-biz-name">★ Conglomerate</span><span class="mini-biz-sub">+1 play • 2 biz</span></div></div>`),
        ...me.biz.map(b => renderMiniBizTile(b, me.struck, 'Your Business')),
        ...(me.traps || []).map(t => {
          const tOpts = trapDefendOpts.filter(o => o.card === t);
          if (tOpts.length > 0) {
            return `<div class="mini-biz trap-defend" data-trap-defend="${t}" title="Click to fire this Trap as a Counter!">${CardKit.html(t, 'thumb', { cls: 'mini-biz-thumb', plain: true })}<div class="mini-biz-info"><span class="mini-biz-name">🛡 FIRE TRAP: ${t}</span><span class="mini-biz-sub">${tOpts[0].kind === 'cancel' ? 'Click to CANCEL attack' : 'Click to REDIRECT attack'}</span></div></div>`;
          }
          return CardKit.html(t, 'tile', { variant: 'trap', note: `Your Face-Down Trap (Counter: ${CTR_DESC[CARDS[t].ctr]})` });
        }),
      ];
      if (state.cfg.biz_cards && me.biz.length === 0 && me.mega === 0) bizItems.push('<span class="empty-slot">🏢 Business Slot</span>');
      if (state.cfg.trap_max > 0 && (me.traps || []).length === 0) bizItems.push('<span class="empty-slot">🪤 Trap Slot</span>');
      $('myBoard').innerHTML = bizItems.join('');

      $('myBoard').querySelectorAll('[data-trap-defend]').forEach(el => {
        const tName = el.getAttribute('data-trap-defend');
        el.onclick = () => selectDefend('trap', tName);
      });

      // Clamp selectedIndices if hand shrank
      selectedIndices = selectedIndices.filter(idx => idx < (me.hand ? me.hand.length : 0));

      // Compute Quick Sets in hand (Ministry-only, respecting set_min/set_max and excluding Takedown cards!)
      const hand = me.hand || [];
      const setMin = state.cfg.set_min || 2;
      const setMax = state.cfg.set_max || 4;
      const nonTdCount = hand.filter(c => !(CARDS[c] && CARDS[c].takedown)).length;
      const byMin = {};
      hand.forEach((c, idx) => {
        if (!CARDS[c] || CARDS[c].takedown) return;
        (byMin[CARDS[c].ministry] = byMin[CARDS[c].ministry] || []).push(idx);
      });
      const qsBar = $('quickSetsBar');
      qsBar.innerHTML = '';
      const quickSets = [];
      for (const [m, idxs] of Object.entries(byMin)) {
        const take = Math.min(idxs.length, setMax);
        if (take >= setMin && nonTdCount - take >= 1) {
          quickSets.push({ label: `${take}× ${MINISTRIES[m].short}`, idxs: idxs.slice(0, take), color: MINISTRIES[m].color });
        }
      }
      if (state.cfg.set_play && quickSets.length && isMyTurn()) {
        for (const qs of quickSets) {
          const btn = document.createElement('button');
          btn.className = 'set-chip-btn';
          btn.style.borderLeft = `6px solid ${qs.color}`;
          btn.textContent = qs.label;
          btn.title = 'Click to select this Set';
          btn.onclick = () => { selectedIndices = [...qs.idxs]; render(); };
          qsBar.appendChild(btn);
        }
      }

      // Determine which unselected cards can combine into a Set with current selection
      const selCards = selectedIndices.map(i => hand[i]).filter(Boolean);
      let reqMin = null, reqAff = null;
      if (selCards.length >= 1 && selCards.length < 4) {
        const allSameMin = selCards.every(x => CARDS[x].ministry === CARDS[selCards[0]].ministry);
        const allSameAff = selCards.every(x => CARDS[x].affil === CARDS[selCards[0]].affil);
        if (allSameMin) reqMin = CARDS[selCards[0]].ministry;
        if (allSameAff) reqAff = CARDS[selCards[0]].affil;
      }

      // Defence is two steps: pick a counter (click it), then press the Play button in the banner.
      function selectDefend(src, cardName) {
        defSel = defSel && defSel.src === src && defSel.card === cardName ? null : { src, card: cardName };
        render();
      }
      function triggerDefendCard(src, cardName) {
        if (!state.pendingDefense) return;
        const matching = state.pendingDefense.opts.filter(o => o.src === src && o.card === cardName);
        if (!matching.length) return;
        const cancelOpt = matching.find(o => o.kind === 'cancel');
        if (cancelOpt) { api('/api/defend', cancelOpt); return; }
        if (matching.length === 1) { api('/api/defend', matching[0]); return; }
        const allowedTargets = new Set(matching.map(o => o.newTarget));
        pickMode = {
          type: 'rival',
          prompt: `↩ REDIRECT ${state.pendingDefense.card} with ${cardName}: Click which rival gets hit instead!`,
          filterFn: r => allowedTargets.has(r.idx),
          onPick: targetIdx => {
            const chosen = matching.find(o => o.newTarget === targetIdx);
            if (chosen) api('/api/defend', chosen);
          },
        };
        window.scrollTo({ top: 0, behavior: 'smooth' });
        render();
      }

      const handEl = $('myHand');
      const prevLen = Number(handEl.dataset.prevLen || 0);
      handEl.dataset.prevLen = String(hand.length);
      handEl.innerHTML = '';
      const handDefendOpts = pd ? pd.opts.filter(o => o.src === 'hand') : [];
      hand.forEach((cardName, idx) => {
        const isSel = selectedIndices.includes(idx);
        const isDefendMode = Boolean(pd) && !(pickMode && pickMode.type === 'rival');
        const defOptsForCard = isDefendMode ? handDefendOpts.filter(o => o.card === cardName) : [];
        const canDefendWithCard = defOptsForCard.length > 0;
        const isHandPick = !isDefendMode && pickMode && pickMode.type === 'handCard';
        const canPickCard = isHandPick && idx !== pickMode.excludeIdx && (!pickMode.filterFn || pickMode.filterFn(cardName));
        let matchHint = null;
        let dimmed = false;
        let pickLabel = '✓ CLICK TO PICK';
        if (isDefendMode) {
          dimmed = !canDefendWithCard || (defSel && defSel.src === 'hand' && !(defSel.card === cardName && idx === hand.indexOf(cardName)));
          if (canDefendWithCard) {
            pickLabel = defOptsForCard[0].kind === 'cancel' ? '🛡 SELECT TO CANCEL' : '↩ SELECT TO REDIRECT';
          }
        } else if (isHandPick) {
          dimmed = !canPickCard;
        } else if (state.cfg.set_play && !isSel && selCards.length >= 1 && selCards.length < 4) {
          const c = CARDS[cardName];
          const mOk = reqMin && c.ministry === reqMin;
          const aOk = reqAff && c.affil === reqAff;
          if (mOk && aOk) matchHint = `${MINISTRIES[reqMin].short} & ${AFFILS[reqAff].icon}`;
          else if (mOk) matchHint = MINISTRIES[reqMin].short;
          else if (aOk) matchHint = `${AFFILS[reqAff].icon} ${AFFILS[reqAff].name}`;
          else dimmed = true;
        }
        const el = renderCardEl(cardName, {
          selected: (isSel && !isHandPick && !isDefendMode) || (isDefendMode && defSel && defSel.src === 'hand' && defSel.card === cardName && idx === hand.indexOf(cardName)),
          freeCombo: !isHandPick && !isDefendMode && isFreeComboClient(cardName),
          pickable: canPickCard || canDefendWithCard,
          pickLabel,
          matchHint,
          dimmed,
        });
        // Arched Exploding Kittens 2 fan curve (parabolic arc + natural spread)
        const mid = (hand.length - 1) / 2;
        const rel = hand.length > 1 ? (idx - mid) / Math.max(1, mid) : 0;
        const fanRot = (idx - mid) * Math.min(3.4, 22 / Math.max(4, hand.length));
        const fanY = Math.round(rel * rel * 24);
        el.style.setProperty('--fan-rot', `${fanRot.toFixed(1)}deg`);
        el.style.setProperty('--fan-y', `${fanY}px`);
        if (prevLen > 0 && idx >= prevLen) el.classList.add('card-dealt');

        // Drag-to-play upward onto the "PLACE CARD HERE" table zone!
        let dragMoved = false;
        el.addEventListener('pointerdown', ev => {
          if (ev.button !== 0 || isDefendMode || isHandPick || !isMyTurn() || dimmed) return;
          const startX = ev.clientX, startY = ev.clientY;
          let dragging = false;
          const onMove = mv => {
            const dx = mv.clientX - startX, dy = mv.clientY - startY;
            if (!dragging && Math.hypot(dx, dy) > 14) {
              dragging = true;
              dragMoved = true;
              el.classList.add('dragging');
            }
            if (!dragging) return;
            const tilt = Math.max(-18, Math.min(18, dx * 0.08));
            el.style.transform = `translate(${dx}px, ${dy - 44}px) rotate(${tilt}deg) scale(1.14)`;
          };
          const onUp = up => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (!dragging) return;
            el.classList.remove('dragging');
            el.style.transform = '';
            const lifted = startY - up.clientY;
            if (lifted > 95) {
              selectedIndices = [idx];
              render();
              const playBtn = document.querySelector('#actionButtons .btn-primary');
              if (playBtn && !playBtn.disabled) playBtn.click();
            }
            setTimeout(() => { dragMoved = false; }, 30);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });

        el.onclick = () => {
          if (dragMoved) return;
          sfx.pipClick();
          if (isDefendMode) {
            if (canDefendWithCard) selectDefend('hand', cardName);
            return;
          }
          if (isHandPick) {
            if (!canPickCard) return;
            const cb = pickMode.onPick;
            clearPickMode();
            cb(cardName);
            return;
          }
          if (state.cfg.set_play) {
            if (selectedIndices.includes(idx)) selectedIndices = selectedIndices.filter(i => i !== idx);
            else selectedIndices.push(idx);
            render();
          } else if (isMyTurn() && !dimmed) {
            // 1-click instant play (Exploding Kittens 2 feel — no hunting for a separate Play button!)
            selectedIndices = [idx];
            render();
            const playBtn = document.querySelector('#actionButtons .btn-primary');
            if (playBtn && !playBtn.disabled) playBtn.click();
          } else {
            selectedIndices = selectedIndices.includes(idx) ? [] : [idx];
            render();
          }
        };
        handEl.appendChild(el);
      });
    }

    renderActions();
    renderCoach();

    // Secret Top-3 Deck Peek Banner (Propaganda!)
    if ($('peekBanner') && $('peekSlots')) {
      if (state.peekCards && state.peekCards.length) {
        $('peekBanner').classList.remove('hidden');
        $('peekSlots').innerHTML = state.peekCards.map((cn, idx) => {
          const isBomb = cn === 'CRISIS:austerity';
          const isCrisis = cn.startsWith('CRISIS:');
          const label = isCrisis ? (CRISES[cn.split(':')[1]]?.name || cn) : (CARDS[cn]?.name || cn);
          return `<div class="peek-card${isBomb ? ' bomb' : isCrisis ? ' crisis' : ''}" data-peek-idx="${idx}" title="Click to put this card on TOP and keep the rest in order" style="cursor:pointer">
            <span class="peek-pos">#${idx + 1}</span>
            ${CardKit.html(cn, 'thumb', { cls: 'peek-thumb', plain: true })}
            <span class="peek-name">${isBomb ? '💣 ' : ''}${label}</span>
          </div>`;
        }).join('');
      } else {
        $('peekBanner').classList.add('hidden');
      }
    }

    // Weaponized Bomb Reinsertion Banner (after defusing an Austerity Bomb!)
    if ($('reinsertBanner')) {
      $('reinsertBanner').classList.toggle('hidden', !state.pendingReinsert);
    }

    // Inline Incoming Attack Banner (select Counter directly from your hand or traps — no modal!)
    if (state.pendingDefense) {
      const pd = state.pendingDefense;
      $('defendHeader').textContent = `⚔️ ${pd.actorName} ATTACKED YOU WITH ${pd.card.toUpperCase()}!`;
      $('defendDesc').textContent = `Choose one answer below, then press Play. It costs that card${state.cfg.counter_draw ? ' (you draw a replacement)' : ''}. Or take the hit.`;
      const thumb = $('defendAttackThumb');
      if (CARDS[pd.card]) {
        thumb.src = CardKit.art(pd.card, 'thumb').src;
        thumb.alt = pd.card;
        thumb.onclick = () => openInspect(pd.card, `${pd.actorName} attacked you with ${pd.card}`);
      }
      // One tile per distinct counter you can use, so it is clear what your choices are and what each costs.
      const optsEl = $('defendOpts');
      optsEl.innerHTML = '';
      const seen = new Set();
      const myHandNow = (state.players[state.meIdx] && state.players[state.meIdx].hand) || [];
      pd.opts.forEach(o => {
        const k = o.src + '|' + o.card;
        if (seen.has(k)) return;
        seen.add(k);
        const n = o.src === 'hand' ? myHandNow.filter(x => x === o.card).length : 1;
        const kinds = pd.opts.filter(x => x.src === o.src && x.card === o.card);
        const cancels = kinds.some(x => x.kind === 'cancel');
        const tile = document.createElement('button');
        tile.className = 'defend-opt' + (defSel && defSel.src === o.src && defSel.card === o.card ? ' on' : '');
        tile.innerHTML = `${CardKit.html(o.card, 'thumb', { cls: 'defend-opt-img', plain: true })}<span class="defend-opt-txt"><b></b><i></i></span>`;
        tile.querySelector('b').textContent = `${o.card}${n > 1 ? ' ×' + n : ''}${o.src === 'trap' ? ' (trap)' : ''}`;
        tile.querySelector('i').textContent = cancels ? `Cancels the ${pd.card}` : `Redirects the ${pd.card} to another rival`;
        tile.onclick = () => selectDefend(o.src, o.card);
        optsEl.appendChild(tile);
      });
      const passRow = $('defendPassRow');
      passRow.innerHTML = '';
      if (defSel && !pd.opts.some(o => o.src === defSel.src && o.card === defSel.card)) defSel = null;
      const playBtn = document.createElement('button');
      playBtn.className = 'btn btn-primary defend-play';
      const selKind = defSel ? pd.opts.find(o => o.src === defSel.src && o.card === defSel.card).kind : null;
      playBtn.disabled = !defSel;
      playBtn.textContent = defSel ? `🛡 Play ${defSel.card} to ${selKind === 'cancel' ? 'cancel it' : 'redirect it'}` : '🛡 Pick a counter first';
      playBtn.onclick = () => { if (defSel) { const d = defSel; defSel = null; triggerDefendCard(d.src, d.card); } };
      passRow.appendChild(playBtn);
      const passBtn = document.createElement('button');
      passBtn.className = 'btn btn-danger';
      passBtn.textContent = 'Take the Hit';
      passBtn.onclick = () => { clearPickMode(); api('/api/defend', { pass: true }); };
      passRow.appendChild(passBtn);
      $('defendBanner').classList.remove('hidden');
      // The attacking card looms over the deck, big, so it is obvious what you are answering.
      const loom = $('loomCard');
      const key = `${pd.actorName}|${pd.card}`;
      if (loom.dataset.key !== key) {
        loom.dataset.key = key;
        loom.innerHTML = `<div class="loom-from">⚔ ${pd.actorName}</div>`;
        loom.appendChild(renderCardEl(pd.card, { slot: 'inspect' }));
      }
      loom.classList.remove('hidden');
    } else {
      defSel = null;
      $('loomCard').classList.add('hidden'); $('loomCard').dataset.key = '';
      $('defendBanner').classList.add('hidden');
    }
  }

  // ---- Wire Lobby & Topbar Controls ----
  $('joinBtn').onclick = async () => {
    const name = $('nameInput').value.trim() || 'Bureaucrat';
    localStorage.setItem('mopc_name', name);
    $('lobbyError').textContent = '';
    const r = await api('/api/join', { name });
    if (r && r.ok === false) $('lobbyError').textContent = r.error || 'Could not join';
  };
  $('dismissBanner').onclick = () => {
    if (state && state.lastEvent) lastDismissedEvent = JSON.stringify(state.lastEvent);
    $('eventBanner').classList.add('hidden');
  };
  $('rulesBtn').onclick = () => $('rulesOverlay').classList.remove('hidden');
  $('inlineRulesBtn').onclick = () => $('rulesOverlay').classList.remove('hidden');
  $('closeRules').onclick = () => $('rulesOverlay').classList.add('hidden');
  function updateSfxBtn() {
    if (!$('sfxBtn')) return;
    $('sfxBtn').textContent = sfxEnabled ? '🔊 SFX ON' : '🔇 SFX OFF';
    $('sfxBtn').classList.toggle('btn-primary', sfxEnabled);
  }
  updateSfxBtn();
  if ($('sfxBtn')) {
    $('sfxBtn').onclick = e => {
      e.stopPropagation();
      sfxEnabled = !sfxEnabled;
      localStorage.setItem('mopc_sfx', sfxEnabled ? '1' : '0');
      if (!sfxEnabled) stopAllSfx();
      else sfx.pipClick();
      updateSfxBtn();
    };
  }
  if ($('logToggleBtn')) {
    $('logToggleBtn').onclick = () => $('logDrawer').classList.toggle('hidden');
  }

  setInterval(() => { if (state && state.nextGameAt) render(); }, 1000);

  // ---- Modes & settings panel ----
  let settingsKey = '';
  function renderSettings() {
    if (!state) return;
    const open = state.setupOpen, mode = state.mode;
    $('modePill').textContent = mode.toUpperCase();
    if ($('settingsOverlay').classList.contains('hidden')) return;
    const key = JSON.stringify([state.cfg, open, state.meIdx, state.meQueued]);
    if (key === settingsKey) return;
    settingsKey = key;
    const canEdit = open && (state.meIdx >= 0 || state.meQueued);
    $('settingsNote').textContent = !open ? 'Rules are locked because play has started. They can change between games.'
      : canEdit ? 'Anyone at the table can change these until the first card is played. Changing them re-deals a game that has just started.'
      : 'Join the table to change the rules.';
    const mr = $('modeRow'); mr.innerHTML = '';
    for (const m of ['beginner', 'normal', 'expert']) {
      const b = document.createElement('button');
      b.className = 'btn' + (mode === m ? ' active' : '');
      b.textContent = m.toUpperCase();
      b.disabled = !canEdit;
      b.onclick = () => api('/api/settings', { mode: m });
      mr.appendChild(b);
    }
    if (mode === 'custom') { const c = document.createElement('button'); c.className = 'btn active'; c.textContent = 'CUSTOM'; c.disabled = true; mr.appendChild(c); }
    $('modeBlurb').textContent = state.modeBlurb[mode] || 'Your own mix of settings.';
    const list = $('settingsList'); list.innerHTML = '';
    let group = '';
    for (const s of state.schema) {
      if (s.group !== group) { group = s.group; const h4 = document.createElement('h4'); h4.textContent = group; list.appendChild(h4); }
      const row = document.createElement('div'); row.className = 'set-row';
      row.innerHTML = `<span class="set-text">${s.label}<small>${s.desc}</small></span>`;
      const inp = document.createElement('input');
      if (s.type === 'bool') { inp.type = 'checkbox'; inp.checked = !!state.cfg[s.key]; }
      else { inp.type = 'number'; inp.min = s.min; inp.max = s.max; inp.value = state.cfg[s.key]; }
      inp.disabled = !canEdit;
      inp.onchange = () => api('/api/settings', { settings: { [s.key]: s.type === 'bool' ? inp.checked : Number(inp.value) } });
      row.appendChild(inp); list.appendChild(row);
    }
  }
  const origRender = render;
  render = function () { origRender(); renderSettings(); };
  $('settingsBtn').onclick = () => { settingsKey = ''; CardKit.mountPicker($('cardLook')); $('settingsOverlay').classList.remove('hidden'); renderSettings(); };
  $('closeSettings').onclick = () => $('settingsOverlay').classList.add('hidden');

  function buildRules(c) {
    if (c.ministry_win) {
      return [
        `<b>Goal — 4-Ministry Total Control:</b> Control all <b>4 Ministries</b> (🔵 Peace, 🟡 Education, 🔴 Love, 🟢 Wealth) in either of two ways:`,
        `<b>1. TOTAL MONOPOLY:</b> Own all <b>4 Ministry Industries</b> on the table (🔵 <b>ShieldCo</b>, 🟡 <b>MediaCo</b>, 🔴 <b>Lobbyists</b>, 🟢 <b>Franchise</b>).`,
        `<b>2. SUPREME TYRANT:</b> Own <b>3 Ministry Industries</b> on the table <i>and</i> shed your hand down to <b>1 remaining Tyrant card</b> whose Ministry completes the 4th! <b>Takedown cards in your hand don't count</b>, so you can win while holding them.`,
        `<b>Your Turn:</b> Draw 1 card, then make <b>one play</b>: <b>1 action</b>, <i>or</i> <b>1 Industry</b>, <i>or</i> <b>a set</b>. Discard pile automatically reshuffles when the deck empties.`,
        `<b>The 4 Industries (play directly onto the table):</b> 🔵 <b>ShieldCo</b> (Peace — a <b>pair</b> blocks 1 card-taking attack per round), 🟡 <b>MediaCo</b> (Education — a <b>pair</b> blocks 1 Gift per round), 🔴 <b>Lobbyists</b> (Love — a <b>pair</b> blocks 1 Buyout/Tariffs/Redistribute per round), 🟢 <b>Franchise</b> (Wealth — a <b>pair</b> blocks 1 hand swap per round). A single Industry counts toward winning but only a <b>pair</b> of the same one defends you.`,
        `<b>Takedowns (free, any time):</b> 4 special cards, each playable only while you own the Industry of its colour. 🔵 <b>Nope</b> cancels the action just played. 🟡 <b>I'll Take That</b> cancels it and the card comes to you. 🔴 <b>Let's Distribute That</b> cancels it and gives the card to a third player (discarded if only two players are left). 🟢 <b>Hostile Bailout</b> takes 1 random card from a rival.`,
        `<b>Sets:</b> play <b>3 action cards of one colour</b> to <b>FORGE that Ministry's Industry</b> onto your board. If you already own that Industry, <b>2 action cards of its colour</b> forge a second copy. Two copies of an Industry are a <b>pair</b> (shown as ² on the scoreboard), and a pair is what defends you.`,
        `<b>Sabotage &amp; Dedicated Counters:</b> Use <b>Buyout</b> (steal Industry), <b>Tariffs</b> (smash Industry + rival draws 2), <b>Redistribute</b> (seize Industry from richest tycoon → poorest player), <b>Gift</b>, <b>Layoff</b>, <b>Lobby</b>, <b>Takeover</b>, and <b>Purge</b>. Only <b>Bail</b> (VETO any attack) and <b>Bribe</b> (REDIRECT any attack) can counter — countering draws a replacement card.`,
      ].map(x => `<li>${x}</li>`).join('');
    }
    const L = [];
    L.push(c.two_stage
      ? `<b>Stage 1 - HOARDING:</b> draw ${c.draw_n} cards a turn. Found <b>Businesses</b> (costs ${c.found_cost ? '1 extra discard' : 'nothing extra'})${c.biz_combine ? ', merge two into a <b>Conglomerate</b> (+1 play, counts as 2)' : ''}${c.reg ? ', enact table-wide <b>Regulations</b>' : ''}${c.set_play ? ' and collect matching sets' : ''}.`
      : `<b>The race:</b> draw ${c.draw_n} card${c.draw_n > 1 ? 's' : ''} a turn, play ${c.biz_cards ? 'up to ' + c.max_plays + ' cards' : '1 card'}, and get your hand down to <b>1 card</b>.${c.biz_cards || c.combo_max ? ` You may shed at most ${c.shed_cap} cards a turn.` : ''}`);
    if (c.two_stage) L.push(`<b>Stage 2 - CLEANOUT:</b> you enter it with ${c.cleanout_biz}+ businesses, or everyone enters after ${c.cleanout_crises} Crises. In Cleanout you may shed at most ${c.shed_cap} cards a turn.`);
    L.push(c.lap ? `<b>Winning:</b> be on exactly <b>1 card</b>${c.two_stage ? ' in Cleanout' : ''} and still on 1 card when your next turn begins. Or be the last player standing. At 0 cards you are out.`
      : `<b>Winning:</b> the moment you reach exactly <b>1 card</b>${c.two_stage ? ' in Cleanout' : ''} on your turn you win, and so do you if your turn <i>starts</i> with 1 card. Or be the last player standing. At 0 cards you are out.`);
    L.push(`<b>Counters:</b> when a card targets you, answer with a matching counter card from your hand${c.trap_max ? ' or flip a face-down Trap (up to ' + c.trap_max + ')' : ''}.${c.trap_max ? ' Purge cannot be stopped by traps.' : ''}${c.crown_vuln ? ' A one-card player loses business shields.' : ''}`);
    if (c.combo_max) L.push(`<b>Combos:</b> ${c.combo_max} free extra play${c.combo_max > 1 ? 's' : ''} a turn if the card shares the previous card's tag.`);
    if (c.set_play) L.push(`<b>Sets:</b> play 2-4 cards that share a <b>Ministry</b> colour or an <b>Affiliation</b> shape together. 2: shed both. 3: shed 3 and a rival draws 1. 4: shed 4 and all rivals draw 1.${c.set_hold ? ' Holding 3 matching cards also shields you from Takes.' : ''}`);
    L.push(c.austerity_n ? `<b>Austerity Bombs (${c.austerity_n} in the deck):</b> drawing one eliminates you unless you defuse it with a Hedge, a face-down Trap or a Take-counter. A defused bomb goes back into the deck.` : `<b>No bombs:</b> nobody is eliminated by drawing a card.`);
    if (c.other_crises) L.push(`<b>Crises</b> also reshuffle cards: Revolution, Leveling, Bubble and Boom.`);
    L.push(`<b>If the deck runs out,</b> whoever holds the fewest cards wins.`);
    // Plain-language strategy, derived from the active rules so it never lies about the mode.
    const net = c.draw_n - 1;
    L.push(`<b>The maths:</b> each turn you draw ${c.draw_n} and a normal play costs 1 card, so a plain play changes your hand by ${net > 0 ? '+' : ''}${net}${net === 0 ? ' (nothing)' : ''}. To really shrink you need cards that remove a second card: <b>Gift</b> (give one to a rival) and <b>Layoff</b> (discard one). Playing a <b>counter</b> from your hand also removes a card.`);
    L.push(c.copies && c.copies.Jail === 0
      ? `<b>Strategy:</b> make rivals' hands <i>bigger</i> and yours smaller. <b>Gift</b> and <b>Redistribute</b> push cards onto whoever is closest to 1, <b>Takeover</b> swaps your big hand for a small one, and a counter replaces itself with a new card, so only counter what really hurts.`
      : `<b>Strategy:</b> make rivals' hands <i>bigger</i> and yours smaller. Taking cards from a rival (<b>Jail</b>, <b>Seize</b>) shrinks <i>them</i>, so never cut a rival down to 1 unless you can finish them. <b>Purge</b> is the only answer to a rival sitting on exactly 1.`);
    return L.map(x => `<li>${x}</li>`).join('');
  }
  const openRules = () => {
    $('rulesTitle').textContent = `HOW TO PLAY (${state ? state.mode.toUpperCase() : ''} MODE)`;
    $('rulesList').innerHTML = state ? buildRules(state.cfg) : '';
    $('rulesOverlay').classList.remove('hidden');
  };
  $('rulesBtn').onclick = openRules;
  if ($('inlineRulesBtn')) $('inlineRulesBtn').onclick = openRules;

  if ($('radioBtn')) $('radioBtn').onclick = () => { sfx.pipClick(); toggleRadio(); };
  if ($('peekSlots')) $('peekSlots').onclick = e => {
    const el = e.target.closest('[data-peek-idx]');
    if (!el || !state.peekCards) return;
    const i = +el.dataset.peekIdx;
    const order = [state.peekCards[i], ...state.peekCards.filter((_, k) => k !== i)];
    api('/api/peek-action', { shuffle: false, order }).catch(() => {});
  };
  if ($('peekLeaveBtn')) $('peekLeaveBtn').onclick = () => { sfx.pipClick(); api('/api/peek-action', { shuffle: false }).catch(() => {}); };
  if ($('peekShuffleBtn')) $('peekShuffleBtn').onclick = () => { sfx.whoosh(); api('/api/peek-action', { shuffle: true }).catch(() => {}); };
  if ($('reinsertBanner')) {
    $('reinsertBanner').addEventListener('click', e => {
      const btn = e.target.closest('[data-spot]');
      if (!btn) return;
      sfx.pipClick();
      api('/api/reinsert', { spot: btn.getAttribute('data-spot') }).catch(() => {});
    });
  }
  // Emote bubble & picker (Exploding Kittens 2 reaction stickers!)
  if ($('emoteBtn') && $('emotePicker')) {
    $('emoteBtn').onclick = e => {
      e.stopPropagation();
      $('emotePicker').classList.toggle('hidden');
    };
    $('emotePicker').addEventListener('click', e => {
      const btn = e.target.closest('.emote-opt');
      if (!btn) return;
      const emote = btn.getAttribute('data-emote');
      $('emotePicker').classList.add('hidden');
      api('/api/emote', { emote }).catch(() => {});
    });
    document.addEventListener('click', () => {
      if ($('emotePicker')) $('emotePicker').classList.add('hidden');
    });
  }

  // Delegated click handler for inspecting any placed card (opponents' biz, your biz/traps, table plays)
  document.addEventListener('click', e => {
    const target = e.target.closest('[data-inspect]');
    if (target) {
      openInspect(target.getAttribute('data-inspect'), target.getAttribute('data-note') || '');
    }
  });

  // ---- Connect SSE ----
  function connect() {
    const es = new EventSource(`/api/events?pid=${encodeURIComponent(pid)}`);
    es.onmessage = ev => {
      try {
        const next = JSON.parse(ev.data);
        if (next.buildId) {
          if (seenBuildId && seenBuildId !== next.buildId) { location.reload(); return; }
          seenBuildId = next.buildId;
        }
        const prevHand = state && state.meIdx >= 0 && state.players[state.meIdx] ? (state.players[state.meIdx].hand || []).slice() : null;
        const prevPhase = state ? state.phase : null;
        state = next;
        render();
        processAnimEvents(prevHand);
        if (state.phase === 'ended' && prevPhase === 'playing' && state.ranking && state.ranking.length >= 2) setTimeout(() => showPodium(state), 1800);
        if (state.phase !== 'ended' && $('podium')) $('podium').classList.add('hidden');
      } catch (e) { console.error(e); }
    };
    es.onerror = () => {
      es.close();
      setTimeout(connect, 1500);
    };
  }
  CardKit.onChange(() => { if (state) render(); });
  wireHandPreview();
  CardKit.ready.then(connect);
})();
