(() => {
  const { MINISTRIES, AFFILS, CTR_DESC, CARDS, CRISES } = window.CARD_DATA;

  let pid = localStorage.getItem('mopc_pid');
  if (!pid) {
    pid = 'p_' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem('mopc_pid', pid);
  }
  const savedName = localStorage.getItem('mopc_name') || '';

  let state = null;
  let selectedIndices = []; // indices in my hand
  let lastDismissedEvent = null;
  let lastAnimSeq = null;
  let seenBuildId = null;
  let sfxEnabled = localStorage.getItem('mopc_sfx') !== '0';

  // ---- Synthesized Web Audio SFX (zero audio files needed) ----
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
  const sfx = {
    whoosh() {
      const ctx = getAudio(); if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(240, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 0.11);
      g.gain.setValueAtTime(0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.13);
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.14);
    },
    slap() {
      const ctx = getAudio(); if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(170, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.09);
      g.gain.setValueAtTime(0.14, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.11);
    },
    crisis() {
      const ctx = getAudio(); if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(320, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.32);
      g.gain.setValueAtTime(0.15, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.34);
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.35);
    },
  };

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
      let imgSrc = '', title = cardName || '';
      if (cardName && cardName.startsWith('CRISIS:')) {
        const cr = CRISES[cardName.split(':')[1]];
        if (cr) { imgSrc = cr.art; title = cr.name; }
      } else if (CARDS[cardName]) {
        imgSrc = CARDS[cardName].art; title = CARDS[cardName].name;
      }
      el.innerHTML = `<img src="${imgSrc}" alt="${title}" /><div class="fly-cap">${whoLabel ? `${whoLabel}: ` : ''}${title}</div>`;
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

  function processAnimEvents() {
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
        const deckEl = $('deckBox');
        const seatEl = playerSeatEl(ev.playerIdx);
        const pName = (state.players[ev.playerIdx] && state.players[ev.playerIdx].name) || '';
        if (ev.type === 'draw') {
          shakeDeck();
          sfx.whoosh();
          flyCard({
            fromEl: deckEl,
            toEl: seatEl,
            whoLabel: pName,
            isBack: true,
            duration: 660,
            onLand: () => {
              if (seatEl) {
                seatEl.classList.remove('hand-pop');
                void seatEl.offsetWidth;
                seatEl.classList.add('hand-pop');
              }
            },
          });
        } else if (ev.type === 'crisis') {
          shakeDeck();
          sfx.crisis();
          const cName = ev.cards && ev.cards[0];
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
          const destEl = ev.kind === 'reg' ? $('regsRow') : $('tableCards');
          cards.slice(0, 4).forEach((cn, ci) => {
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

  // ---- Card HTML Renderer (Option C: Full-Bleed Propaganda Poster / Comic Zine) ----
  function renderCardEl(cardName, opts = {}) {
    const c = CARDS[cardName];
    const min = MINISTRIES[c.ministry];
    const aff = AFFILS[c.affil];
    const el = document.createElement('div');
    el.className = 'card'
      + (opts.selected ? ' selected' : '')
      + (opts.freeCombo ? ' free-combo' : '')
      + (opts.matchHint ? ' match-hint' : '')
      + (opts.dimmed ? ' dimmed' : '')
      + (opts.mini ? ' mini' : '');
    const kindLabel = c.kind === 'biz' ? 'BIZ' : c.kind === 'reg' ? 'REG' : 'ACT';
    const facLabel = c.fac === 'C' ? '🐱 CAT' : '🐶 DOG';
    el.innerHTML = `
      <div class="card-art-wrap" style="background:${min.bg}">
        <img src="${c.art}" alt="${c.name}" loading="lazy" />
        <div class="card-top-overlay">
          <div class="card-ribbon" style="background:${min.color}">${min.short} • ${kindLabel}</div>
          <div class="card-badge">${aff.icon} ${c.tag}${c.combo ? ' ⚡' : ''}</div>
        </div>
        ${opts.matchHint ? `<div class="card-match-tag">+ ${opts.matchHint}</div>` : ''}
        <div class="card-title-bar">
          <div class="card-name">${c.name}</div>
          <div class="card-motto">${aff.icon} ${aff.name}</div>
        </div>
      </div>
      <div class="card-body">${c.desc}</div>
      <div class="card-ctr">
        <span>🛡 ${CTR_DESC[c.ctr]}</span>
        <span>${facLabel}</span>
      </div>
    `;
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
    if (cardName && cardName.startsWith('CRISIS:')) {
      const cr = CRISES[cardName.split(':')[1]];
      if (!cr) return;
      const el = document.createElement('div');
      el.className = 'card';
      el.innerHTML = `
        <div class="card-art-wrap" style="background:#2a1715">
          <img src="${cr.art}" alt="${cr.name}" />
          <div class="card-top-overlay"><div class="card-ribbon" style="background:#d94a2b">CRISIS</div></div>
          <div class="card-title-bar"><div class="card-name">${cr.name}</div></div>
        </div>
        <div class="card-body">${cr.desc}</div>
        <div class="card-ctr"><span>💣 Internal Clock Event</span><span>CRISIS</span></div>`;
      slot.appendChild(el);
    } else if (CARDS[cardName]) {
      slot.appendChild(renderCardEl(cardName));
    } else {
      return;
    }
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

  function pickRival(title, desc, filterFn, onPick) {
    const rivals = state.players.filter(p => p.alive && p.idx !== state.meIdx && (!filterFn || filterFn(p)));
    if (!rivals.length) { $('actionError').textContent = 'No valid rival target.'; return; }
    openModal(title, desc, rivals.map(r => ({
      label: `${r.name} (${r.handCount} cards, ${r.biz.length} biz)`,
      onClick: () => onPick(r.idx),
    })));
  }

  function pickOtherCard(title, desc, excludeIdx, filterFn, onPick) {
    const me = state.players[state.meIdx];
    const opts = [];
    me.hand.forEach((c, idx) => {
      if (idx === excludeIdx) return;
      if (filterFn && !filterFn(c)) return;
      opts.push({ c, idx });
    });
    if (!opts.length) { $('actionError').textContent = 'No valid card to choose.'; return; }
    openModal(title, desc, opts.map(o => ({
      label: `${o.c} (${MINISTRIES[CARDS[o.c].ministry].short} / ${AFFILS[CARDS[o.c].affil].icon})`,
      onClick: () => onPick(o.c),
    })));
  }

  // ---- Contextual Action Buttons ----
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
      info.textContent = `Waiting for ${state.players[state.cur]?.name || '...'}'s turn.`;
      return;
    }

    const addBtn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.className = 'btn ' + cls;
      b.textContent = label;
      b.onclick = fn;
      btns.appendChild(b);
    };

    // Combine 2 businesses button (no card selection needed)
    if (state.cfg.biz_combine && state.playsLeft > 0 && me.biz.length >= 2) {
      addBtn('Merge 2 Businesses → Conglomerate', 'btn-warn', () => {
        sendAction({ eff: 'combine', par: { b1: me.biz[0], b2: me.biz[1] } });
      });
    }

    // Selected cards logic
    const selCards = selectedIndices.map(idx => me.hand[idx]).filter(Boolean);
    if (selCards.length === 0) {
      info.textContent = '';
    } else if (selCards.length === 1) {
      const idx = selectedIndices[0];
      const cardName = selCards[0];
      const c = CARDS[cardName];
      const free = isFreeComboClient(cardName);
      info.textContent = `Selected: ${cardName}${free ? ' (FREE COMBO ⚡!)' : ''}`;

      if (free || state.playsLeft > 0) {
        if (c.kind === 'biz') {
          addBtn(`Found ${cardName} (discard 1)`, 'btn-primary', () => {
            pickOtherCard(`Found ${cardName}`, 'Choose 1 other card from your hand to discard as founding cost:', idx, null, costCard => {
              sendAction({ eff: 'found', card: cardName, par: { costCard } });
            });
          });
        } else if (c.kind === 'reg') {
          addBtn(`Enact Regulation: ${cardName}`, 'btn-primary', () => sendAction({ eff: 'enact', card: cardName }));
        } else if (c.act === 'draw2' || c.act === 'bail') {
          addBtn(`Play ${cardName}`, 'btn-primary', () => sendAction({ eff: c.act, card: cardName }));
        } else if (c.act === 'gift') {
          addBtn(`Play Gift`, 'btn-primary', () => {
            pickRival('Gift — Choose Rival', 'Who receives your card?', null, target => {
              pickOtherCard('Gift — Choose Card', 'Which card from your hand will you give?', idx, null, giftCard => {
                sendAction({ eff: 'gift', card: cardName, par: { target, giftCard } });
              });
            });
          });
        } else if (c.act === 'bribe') {
          addBtn(`Play Bribe`, 'btn-primary', () => {
            pickRival('Bribe — Choose Rival', 'Swap 1 chosen card for 1 random card from whom?', r => r.handCount >= 1, target => {
              pickOtherCard('Bribe — Choose Card to Give', 'Which card will you slide across the desk?', idx, null, giftCard => {
                sendAction({ eff: 'bribe', card: cardName, par: { target, giftCard } });
              });
            });
          });
        } else if (c.act === 'redis') {
          addBtn(`Play Redistribute`, 'btn-primary', () => {
            pickRival('Redistribute — Take From', 'Take 1 random card from which rival (2+ cards)?', r => r.handCount >= 2, from => {
              pickRival('Redistribute — Give To', 'Give that card to which other rival?', r => r.idx !== from, to => {
                sendAction({ eff: 'redis', card: cardName, par: { from, to } });
              });
            });
          });
        } else if (c.act === 'seize' || c.act === 'jail') {
          addBtn(`Play ${cardName}`, 'btn-primary', () => {
            pickRival(cardName, 'Choose a rival with 2+ cards:', r => r.handCount >= 2, target => {
              sendAction({ eff: c.act, card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'purge') {
          addBtn(`Execute Purge!`, 'btn-danger', () => {
            pickRival('PURGE', 'Choose a rival holding exactly 1 card!', r => r.handCount === 1, target => {
              sendAction({ eff: 'purge', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'nation') {
          addBtn(`Nationalize Rival Biz`, 'btn-primary', () => {
            pickRival('Nationalize', 'Choose a rival with a Business or Trap:', r => r.biz.length > 0 || r.trapCount > 0, target => {
              sendAction({ eff: 'nation', card: cardName, par: { target } });
            });
          });
          if (state.regs.length > 0) {
            addBtn(`Repeal Oldest Regulation`, 'btn-warn', () => sendAction({ eff: 'repeal', card: cardName }));
          }
        } else if (c.act === 'strike') {
          addBtn(`Call Strike`, 'btn-primary', () => {
            pickRival('Strike', 'Shut down which rival\'s Businesses?', r => r.biz.length > 0, target => {
              sendAction({ eff: 'strike', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'buyout') {
          addBtn(`Play Buyout (discard 1)`, 'btn-primary', () => {
            pickRival('Buyout', 'Steal a Business from which rival?', r => r.biz.length > 0, target => {
              pickOtherCard('Buyout Cost', 'Choose 1 card to discard for Buyout:', idx, null, costCard => {
                sendAction({ eff: 'buyout', card: cardName, par: { target, costCard } });
              });
            });
          });
        } else if (c.act === 'layoff') {
          addBtn(`Play Layoff`, 'btn-primary', () => {
            pickOtherCard('Layoff', 'Choose 1 other card to discard:', idx, null, dropCard => {
              sendAction({ eff: 'layoff', card: cardName, par: { dropCard } });
            });
          });
        } else if (c.act === 'ipo') {
          addBtn(`Play IPO`, 'btn-primary', () => {
            pickOtherCard('IPO', 'Choose a Business card from your hand to put straight into play:', idx, x => CARDS[x].kind === 'biz', bizCard => {
              sendAction({ eff: 'ipo', card: cardName, par: { bizCard } });
            });
          });
        } else if (c.act === 'swap') {
          addBtn(`Hostile Takeover (Swap Hands!)`, 'btn-danger', () => {
            pickRival('Takeover', 'Swap your entire hand with which rival?', r => r.handCount >= 1, target => {
              sendAction({ eff: 'swap', card: cardName, par: { target } });
            });
          });
        } else if (c.act === 'dragnet') {
          addBtn(`Run Dragnet`, 'btn-primary', () => {
            pickRival('Dragnet', 'Wipe all face-down Traps of which rival?', r => r.trapCount > 0, target => {
              sendAction({ eff: 'dragnet', card: cardName, par: { target } });
            });
          });
        }
      }

      if (state.playsLeft > 0) {
        addBtn(`Set as Face-Down Trap`, '', () => sendAction({ eff: 'trap', card: cardName }));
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
          addBtn(`Play ${selCards.length}-Set (${effHint})`, 'btn-go', () => {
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

    if (selCards.length > 0) {
      addBtn('Clear', 'btn-sm', () => { selectedIndices = []; render(); });
    }
    addBtn('End Turn', 'btn-danger', () => api('/api/end-turn', {}));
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

    // Event banner
    if (state.lastEvent && JSON.stringify(state.lastEvent) !== lastDismissedEvent) {
      $('eventBanner').classList.remove('hidden');
      $('eventTitle').textContent = state.lastEvent.title;
      $('eventDesc').textContent = state.lastEvent.desc;
      const art = state.lastEvent.id && CRISES[state.lastEvent.id] ? CRISES[state.lastEvent.id].art : '/art/Propaganda.jpg';
      $('eventArt').src = art;
    } else {
      $('eventBanner').classList.add('hidden');
    }

    // Helper for visual mini Business / Trap tiles (used on both opponents and my shelf)
    function shortBizPower(name) {
      const d = CARDS[name].desc.replace(/^BUSINESS \([^)]+\):\s*/, '');
      return d.length > 44 ? d.slice(0, 42) + '…' : d;
    }
    function renderMiniBizTile(name, struck, ownerLabel) {
      const c = CARDS[name];
      const min = MINISTRIES[c.ministry];
      return `<div class="mini-biz${struck ? ' struck' : ''}" data-inspect="${name}" data-note="${ownerLabel || ''}${struck ? ' (STRUCK — powers disabled)' : ''}" style="border-left:6px solid ${min.color}" title="Click to inspect ${c.name}">
        <img class="mini-biz-thumb" src="${c.art}" alt="${c.name}" />
        <div class="mini-biz-info">
          <span class="mini-biz-name">${c.name}</span>
          <span class="mini-biz-sub">${shortBizPower(name)}</span>
        </div>
      </div>`;
    }

    // Opponents
    const oppRow = $('opponentsRow');
    oppRow.innerHTML = '';
    for (const p of state.players) {
      if (p.idx === state.meIdx) continue;
      const div = document.createElement('div');
      div.dataset.pidx = String(p.idx);
      div.className = 'opp-card' + (p.idx === state.cur ? ' active-turn' : '') + (!p.alive ? ' dead' : '') + (p.alive && p.handCount === 1 ? ' crowned' : '');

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
        <div class="opp-head">
          <span>${p.isBot ? '🤖' : '🧑'} ${p.name}${p.alive && p.handCount === 1 ? ' 👑 CROWNED' : ''}${!p.alive ? ' 💀 ELIMINATED' : ''}</span>
          <div class="opp-badges">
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
      `;
      oppRow.appendChild(div);
    }

    // Center table
    $('deckCount').textContent = state.deckCount;
    $('crisisMeter').textContent = `💣 ${state.crises} Crises`;
    $('crisisMeter').classList.toggle('hidden', !state.cfg.austerity_n && !state.cfg.other_crises);
    $('deckBox').classList.toggle('tense', state.deckCount <= 18 || state.crises >= 3);
    $('discardCount').textContent = state.discardCount;
    if (state.discardTop && CARDS[state.discardTop]) {
      const dc = CARDS[state.discardTop];
      $('discardSlot').innerHTML = `<img class="discard-thumb" src="${dc.art}" alt="${dc.name}" /><span>${dc.name}</span>`;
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
          if (cn.startsWith('CRISIS:')) {
            const cr = CRISES[cn.split(':')[1]];
            return cr ? `<img class="table-play-card" data-inspect="${cn}" data-note="${tp.playerName}: ${tp.label}" src="${cr.art}" alt="${cr.name}" title="Click to inspect ${cr.name}" />` : '';
          }
          const c = CARDS[cn];
          return c ? `<img class="table-play-card" data-inspect="${cn}" data-note="${tp.playerName} — ${tp.label}" src="${c.art}" alt="${c.name}" title="Click to inspect ${c.name}" />` : '';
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

      $('myStatus').innerHTML = `
        <span style="font-size:1.1rem">${me.name}${me.handCount === 1 && me.alive ? ' 👑 CROWNED' : ''}${!me.alive ? ' 💀' : ''}</span>
        <span class="hud-meter" title="Plays remaining this turn">▶ ${playPips}</span>
        ${me.hasSetHold ? '<span class="stat-chip" style="background:#d5f2e1">🛡 3-Set Shield</span>' : ''}
        ${me.gulagCount > 0 ? `<span class="stat-chip">⛓ Gulag: ${me.gulagCount}</span>` : ''}
      `;

      // Visual Business & Trap Slots (filled with illustrated mini-cards, or clean dotted slots!)
      const bizItems = [
        ...Array(me.mega).fill(`<div class="mini-biz mega"><div class="mini-biz-info"><span class="mini-biz-name">★ Conglomerate</span><span class="mini-biz-sub">+1 play • 2 biz</span></div></div>`),
        ...me.biz.map(b => renderMiniBizTile(b, me.struck, 'Your Business')),
        ...(me.traps || []).map(t => `<div class="mini-biz trap" data-inspect="${t}" data-note="Your Face-Down Trap (Counter: ${CTR_DESC[CARDS[t].ctr]})" title="Click to inspect your Trap"><img class="mini-biz-thumb" src="${CARDS[t].art}" alt="${t}" /><div class="mini-biz-info"><span class="mini-biz-name">🪤 ${t}</span><span class="mini-biz-sub">${CTR_DESC[CARDS[t].ctr]}</span></div></div>`),
      ];
      if (state.cfg.biz_cards && me.biz.length === 0 && me.mega === 0) bizItems.push('<span class="empty-slot">🏢 Business Slot</span>');
      if (state.cfg.trap_max > 0 && (me.traps || []).length === 0) bizItems.push('<span class="empty-slot">🪤 Trap Slot</span>');
      $('myBoard').innerHTML = bizItems.join('');

      // Clamp selectedIndices if hand shrank
      selectedIndices = selectedIndices.filter(idx => idx < (me.hand ? me.hand.length : 0));

      // Compute Quick Sets in hand
      const hand = me.hand || [];
      const byMin = {}, byAff = {};
      hand.forEach((c, idx) => {
        (byMin[CARDS[c].ministry] = byMin[CARDS[c].ministry] || []).push(idx);
        (byAff[CARDS[c].affil] = byAff[CARDS[c].affil] || []).push(idx);
      });
      const qsBar = $('quickSetsBar');
      qsBar.innerHTML = '';
      const quickSets = [];
      for (const [m, idxs] of Object.entries(byMin)) {
        if (idxs.length >= 2 && hand.length - Math.min(idxs.length, 4) >= 1) {
          quickSets.push({ label: `${Math.min(idxs.length, 4)}× ${MINISTRIES[m].short}`, idxs: idxs.slice(0, 4), color: MINISTRIES[m].color });
        }
      }
      for (const [a, idxs] of Object.entries(byAff)) {
        if (idxs.length >= 2 && hand.length - Math.min(idxs.length, 4) >= 1) {
          quickSets.push({ label: `${Math.min(idxs.length, 4)}× ${AFFILS[a].icon} ${AFFILS[a].name}`, idxs: idxs.slice(0, 4), color: '#475569' });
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

      const handEl = $('myHand');
      handEl.innerHTML = '';
      hand.forEach((cardName, idx) => {
        const isSel = selectedIndices.includes(idx);
        let matchHint = null;
        let dimmed = false;
        if (!isSel && selCards.length >= 1 && selCards.length < 4) {
          const c = CARDS[cardName];
          const mOk = reqMin && c.ministry === reqMin;
          const aOk = reqAff && c.affil === reqAff;
          if (mOk && aOk) matchHint = `${MINISTRIES[reqMin].short} & ${AFFILS[reqAff].icon}`;
          else if (mOk) matchHint = MINISTRIES[reqMin].short;
          else if (aOk) matchHint = `${AFFILS[reqAff].icon} ${AFFILS[reqAff].name}`;
          else dimmed = true;
        }
        const el = renderCardEl(cardName, {
          selected: isSel,
          freeCombo: isFreeComboClient(cardName),
          matchHint,
          dimmed,
        });
        el.onclick = () => {
          if (selectedIndices.includes(idx)) {
            selectedIndices = selectedIndices.filter(i => i !== idx);
          } else if (state.cfg.set_play) {
            selectedIndices.push(idx);
          } else {
            selectedIndices = [idx];
          }
          render();
        };
        handEl.appendChild(el);
      });
    }

    renderActions();

    // Pending Defense Modal
    if (state.pendingDefense) {
      const pd = state.pendingDefense;
      $('defendDesc').textContent = `${pd.actorName} played ${pd.card} (${pd.eff}) targeting YOU! Spend a Counter or let it happen?`;
      const box = $('defendOpts');
      box.innerHTML = '';
      for (const opt of pd.opts) {
        const b = document.createElement('button');
        b.className = 'btn btn-primary';
        if (opt.kind === 'cancel') {
          b.textContent = `Cancel with ${opt.card}${opt.src === 'trap' ? ' (TRAP)' : ''}`;
        } else {
          b.textContent = `Redirect to ${state.players[opt.newTarget].name} with ${opt.card}${opt.src === 'trap' ? ' (TRAP)' : ''}`;
        }
        b.onclick = () => api('/api/defend', opt);
        box.appendChild(b);
      }
      const passBtn = document.createElement('button');
      passBtn.className = 'btn btn-danger';
      passBtn.textContent = 'Let It Happen';
      passBtn.onclick = () => api('/api/defend', { pass: true });
      box.appendChild(passBtn);
      $('defendOverlay').classList.remove('hidden');
    } else {
      $('defendOverlay').classList.add('hidden');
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
  function updateSfxBtn() { $('sfxBtn').textContent = sfxEnabled ? '🔊 SFX' : '🔇 Muted'; }
  updateSfxBtn();
  $('sfxBtn').onclick = () => {
    sfxEnabled = !sfxEnabled;
    localStorage.setItem('mopc_sfx', sfxEnabled ? '1' : '0');
    updateSfxBtn();
  };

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
  $('settingsBtn').onclick = () => { settingsKey = ''; $('settingsOverlay').classList.remove('hidden'); renderSettings(); };
  $('closeSettings').onclick = () => $('settingsOverlay').classList.add('hidden');

  function buildRules(c) {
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
    return L.map(x => `<li>${x}</li>`).join('');
  }
  const openRules = () => {
    $('rulesTitle').textContent = `HOW TO PLAY (${state ? state.mode.toUpperCase() : ''} MODE)`;
    $('rulesList').innerHTML = state ? buildRules(state.cfg) : '';
    $('rulesOverlay').classList.remove('hidden');
  };
  $('rulesBtn').onclick = openRules;
  if ($('inlineRulesBtn')) $('inlineRulesBtn').onclick = openRules;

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
        state = next;
        render();
        processAnimEvents();
      } catch (e) { console.error(e); }
    };
    es.onerror = () => {
      es.close();
      setTimeout(connect, 1500);
    };
  }
  connect();
})();
