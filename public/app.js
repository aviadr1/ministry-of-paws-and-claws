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
      b.textContent = 'Back to Lobby';
      b.onclick = () => api('/api/reset', {});
      btns.appendChild(b);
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
            ? (me.cleanout ? 'Shed 2' : 'Draw 1 + Steal 1')
            : selCards.length === 3 ? 'Shed 3 + Rival Draws 1' : 'Shed 4 + Cleanout + All Draw 1';
          addBtn(`Play ${selCards.length}-Set (${effHint})`, 'btn-go', () => {
            if (selCards.length === 2 || selCards.length === 3) {
              pickRival(`${selCards.length}-of-a-Kind Target`, selCards.length === 2 ? 'Steal from / target which rival?' : 'Force which rival to draw 1?', null, target => {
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

    if (state.phase === 'lobby') {
      $('lobbyView').classList.remove('hidden');
      $('gameView').classList.add('hidden');
      $('resetBtn').classList.add('hidden');

      $('cfgTwoStage').checked = state.cfg.two_stage;
      $('cfgReg').checked = state.cfg.reg;
      $('cfgSetPlay').checked = state.cfg.set_play;
      $('cfgCombine').checked = state.cfg.biz_combine;

      const ul = $('rosterList');
      ul.innerHTML = '';
      if (!state.lobby.length) {
        ul.innerHTML = '<li class="roster-item">No bureaucrats yet. Enter your name & click Join Table!</li>';
      }
      for (const lp of state.lobby) {
        const li = document.createElement('li');
        li.className = 'roster-item';
        li.innerHTML = `<span>${lp.isBot ? '🤖' : '🧑'} ${lp.name}${lp.id === pid ? ' (YOU)' : ''}</span>`;
        if (lp.isBot) {
          const rm = document.createElement('button');
          rm.className = 'btn btn-sm btn-danger';
          rm.textContent = 'Remove';
          rm.onclick = () => api('/api/remove-bot', { id: lp.id });
          li.appendChild(rm);
        }
        ul.appendChild(li);
      }
      return;
    }

    $('lobbyView').classList.add('hidden');
    $('gameView').classList.remove('hidden');
    $('resetBtn').classList.remove('hidden');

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
    function renderMiniBizTile(name, struck) {
      const c = CARDS[name];
      const min = MINISTRIES[c.ministry];
      return `<div class="mini-biz${struck ? ' struck' : ''}" style="border-left:6px solid ${min.color}" title="${c.desc}">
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
        ...p.biz.map(b => renderMiniBizTile(b, p.struck)),
      ].join('');

      div.innerHTML = `
        <div class="opp-head">
          <span>${p.isBot ? '🤖' : '🧑'} ${p.name}${p.alive && p.handCount === 1 ? ' 👑 CROWNED' : ''}${!p.alive ? ' 💀 ELIMINATED' : ''}</span>
          <div class="opp-badges">
            ${p.hasSetHold ? '<span class="stat-chip" style="background:#d5f2e1">🛡 3-Set Shield</span>' : ''}
            ${p.gulagCount > 0 ? `<span class="stat-chip">⛓ Gulag: ${p.gulagCount}</span>` : ''}
            <span class="stage-pill ${p.cleanout ? 'stage-clean' : 'stage-hoard'}">${p.cleanout ? 'Cleanout' : `Hoarding (${p.biz.length + 2 * p.mega}/${state.cfg.cleanout_biz} biz)`}</span>
          </div>
        </div>
        <div class="opp-visual-row">
          <div class="opp-hand-fan" title="${p.handCount} cards in hand">
            <div class="card-backs">${handBacksHtml || '<span style="font-size:.75rem;color:#666">0</span>'}</div>
            <span class="hand-count-pill${p.alive && p.handCount === 1 ? ' danger' : ''}">${p.handCount} card${p.handCount === 1 ? '' : 's'}</span>
          </div>
          ${trapBacksHtml}
          <div class="opp-biz-row">${bizHtml || '<span style="font-size:.82rem;color:#666;font-style:italic">No businesses yet</span>'}</div>
        </div>
      `;
      oppRow.appendChild(div);
    }

    // Center table
    $('deckCount').textContent = state.deckCount;
    $('crisisMeter').textContent = `Crises: ${state.crises} / ${state.cfg.cleanout_crises} (Cleanout)`;
    $('discardCount').textContent = state.discardCount;
    if (state.discardTop && CARDS[state.discardTop]) {
      const dc = CARDS[state.discardTop];
      $('discardSlot').innerHTML = `<img class="discard-thumb" src="${dc.art}" alt="${dc.name}" /><span>${dc.name}</span>`;
    } else {
      $('discardSlot').textContent = 'Empty';
    }

    // Cards played on the Felt Table (who played what!)
    const tcEl = $('tableCards');
    tcEl.innerHTML = '';
    const tPlays = state.tablePlays || [];
    if (!tPlays.length) {
      tcEl.innerHTML = '<div class="reg-empty">Table is clear — play a card or Set to toss it onto the felt!</div>';
    } else {
      tPlays.forEach((tp, idx) => {
        const item = document.createElement('div');
        item.className = 'table-play-item' + (idx === 0 ? ' newest' : '');
        const thumbs = tp.cards.map(cn => {
          if (cn === '__TRAP__') return '<div class="table-play-card trap-slot" title="Face-down Trap">🪤</div>';
          if (cn.startsWith('CRISIS:')) {
            const cr = CRISES[cn.split(':')[1]];
            return cr ? `<img class="table-play-card" src="${cr.art}" alt="${cr.name}" title="${cr.name}: ${cr.desc}" />` : '';
          }
          const c = CARDS[cn];
          return c ? `<img class="table-play-card" src="${c.art}" alt="${c.name}" title="${c.name}: ${c.desc}" />` : '';
        }).join('');
        item.innerHTML = `
          <div class="table-play-who">${tp.isBot ? '🤖' : '🧑'} ${tp.playerName}</div>
          <div class="table-play-thumbs">${thumbs}</div>
          <div class="table-play-label">${tp.label}</div>
        `;
        tcEl.appendChild(item);
      });
    }

    // Active Regulations
    const regsRow = $('regsRow');
    regsRow.innerHTML = '';
    if (!state.regs.length) {
      regsRow.innerHTML = '<div class="reg-empty">No active Regulations. Enact a Cat Regulation card to change the rules for everyone!</div>';
    } else {
      for (const r of state.regs) {
        regsRow.appendChild(renderCardEl(r, { mini: true }));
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
        <span style="font-size:1.05rem">${me.name}${me.handCount === 1 && me.alive ? ' 👑' : ''}${!me.alive ? ' 💀' : ''}</span>
        <span class="stage-pill ${me.cleanout ? 'stage-clean' : 'stage-hoard'}" title="${me.cleanout ? 'Shed down to 1 card & survive 1 lap!' : 'Build 3 Businesses or hit 5 Crises to enter Cleanout'}">${me.cleanout ? 'CLEANOUT → 1 CARD' : 'HOARDING'}</span>
        ${!me.cleanout ? `<span class="hud-meter" title="Businesses toward Cleanout (${bizScore}/${bizGoal})">🏢 ${bizPips}</span>` : ''}
        <span class="hud-meter" title="Plays remaining this turn">▶ ${playPips}</span>
        ${me.hasSetHold ? '<span class="stat-chip" style="background:#d5f2e1">🛡 3-Set</span>' : ''}
        ${me.gulagCount > 0 ? `<span class="stat-chip">⛓ ${me.gulagCount}</span>` : ''}
      `;

      // Visual Business & Trap Slots (filled with illustrated mini-cards, or clean dotted slots!)
      const bizItems = [
        ...Array(me.mega).fill(`<div class="mini-biz mega"><div class="mini-biz-info"><span class="mini-biz-name">★ Conglomerate</span><span class="mini-biz-sub">+1 play • 2 biz</span></div></div>`),
        ...me.biz.map(b => renderMiniBizTile(b, me.struck)),
        ...(me.traps || []).map(t => `<div class="mini-biz trap" title="Face-down Trap"><img class="mini-biz-thumb" src="${CARDS[t].art}" alt="${t}" /><div class="mini-biz-info"><span class="mini-biz-name">🪤 ${t}</span><span class="mini-biz-sub">${CTR_DESC[CARDS[t].ctr]}</span></div></div>`),
      ];
      if (me.biz.length === 0 && me.mega === 0) bizItems.push('<span class="empty-slot">🏢 Business Slot</span>');
      if ((me.traps || []).length === 0) bizItems.push('<span class="empty-slot">🪤 Trap Slot</span>');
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
      if (quickSets.length && isMyTurn()) {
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
          } else {
            selectedIndices.push(idx);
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
    await api('/api/join', { name });
  };
  $('addBotBtn').onclick = () => api('/api/add-bot', {});
  $('startBtn').onclick = async () => {
    $('lobbyError').textContent = '';
    const r = await api('/api/start', {});
    if (!r.ok) $('lobbyError').textContent = r.error || 'Could not start';
  };
  $('resetBtn').onclick = () => api('/api/reset', {});
  $('dismissBanner').onclick = () => {
    if (state && state.lastEvent) lastDismissedEvent = JSON.stringify(state.lastEvent);
    $('eventBanner').classList.add('hidden');
  };
  $('rulesBtn').onclick = () => $('rulesOverlay').classList.remove('hidden');
  $('inlineRulesBtn').onclick = () => $('rulesOverlay').classList.remove('hidden');
  $('closeRules').onclick = () => $('rulesOverlay').classList.add('hidden');

  for (const [id, key] of [
    ['cfgTwoStage', 'two_stage'],
    ['cfgReg', 'reg'],
    ['cfgSetPlay', 'set_play'],
    ['cfgCombine', 'biz_combine'],
  ]) {
    $(id).onchange = () => api('/api/config', { [key]: $(id).checked });
  }

  // ---- Connect SSE ----
  function connect() {
    const es = new EventSource(`/api/events?pid=${encodeURIComponent(pid)}`);
    es.onmessage = ev => {
      try {
        state = JSON.parse(ev.data);
        render();
      } catch (e) { console.error(e); }
    };
    es.onerror = () => {
      es.close();
      setTimeout(connect, 1500);
    };
  }
  connect();
})();
