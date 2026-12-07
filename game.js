'use strict';
const { CARDS, CRISES, setCard, makeSetToken } = require('./cards');

const DEFAULT_CFG = {
  hand: 5,
  deck_mult: 2,
  draw_n: 2,
  max_plays: 3,
  combo_max: 1,
  diff_combo: true,
  found_cost: 1,
  layoff_k: 1,
  protect: true,
  shed_cap: 2,
  lap: false,
  trap_max: 1,
  trap_no_exec: true,
  crown_vuln: true,
  kill_bounty: 2,
  two_stage: false,
  cleanout_biz: 3,
  cleanout_crises: 5,
  set_play: true,
  set_hold: true,
  biz_combine: true,
  reg: true,
  biz_cards: true,
  copies: null,          // per-mode card counts (before deck_mult), e.g. { Jail: 0, Gift: 5 }; null = every card's normal count
  counter_draw: false,   // playing a counter from your hand draws you a replacement card
  max_regs: 2,
  austerity_n: 3,
  other_crises: true,
  reinsert_top_k: 20,
  max_crises: 40,
  crisis_mix: [
    'austerity', 'austerity', 'austerity',
    'revolution', 'revolution',
    'leveling', 'leveling',
    'bubble', 'boom',
  ],
};

// ---- Settings that can be set one by one or picked as a play mode ----------------------------------------
// EXPERT is the full ruleset (DEFAULT_CFG). NORMAL drops the hardest-to-track parts. BEGINNER is the plain race:
// shed down to one card and win. Bot-only simulation: Beginner ~3 rounds, Normal ~4-5, Expert ~4-5 (3-5 players).
const SETTINGS = [
  { key: 'two_stage', group: 'Shape of the game', label: 'Two stages', type: 'bool',
    desc: 'Stage 1 Hoarding (build businesses, collect cards), then Stage 2 Cleanout (shed down to 1 card). Off: everyone races to 1 card from the start.' },
  { key: 'lap', group: 'Shape of the game', label: 'Survive a lap to win', type: 'bool',
    desc: 'Off (default): reaching 1 card wins at once. On: a player on 1 card must still have 1 card when their turn comes round again.' },
  { key: 'hand', group: 'Shape of the game', label: 'Starting hand', type: 'int', min: 3, max: 7, desc: 'Cards you are dealt at the start (and when you join mid-game).' },
  { key: 'draw_n', group: 'Shape of the game', label: 'Cards drawn per turn', type: 'int', min: 1, max: 3, desc: 'More cards means a longer game.' },
  { key: 'shed_cap', group: 'Shape of the game', label: 'Shed limit (cards per turn)', type: 'int', min: 1, max: 4, desc: 'The most cards that may leave your hand in one turn once you are racing to 1 card.' },
  { key: 'max_plays', group: 'Shape of the game', label: 'Plays per turn (max)', type: 'int', min: 1, max: 3, desc: 'Franchise-type businesses add plays up to this ceiling.' },
  { key: 'combo_max', group: 'Cards and combos', label: 'Free combos per turn', type: 'int', min: 0, max: 2, desc: 'A second card that shares the previous card\'s tag plays for free. 0 turns combos off.' },
  { key: 'set_play', group: 'Cards and combos', label: 'Play sets (2-4 matching cards)', type: 'bool', desc: 'Cards sharing a Ministry colour or an Affiliation shape can be played together as a set.' },
  { key: 'set_hold', group: 'Cards and combos', label: 'Holding 3 matching cards shields you', type: 'bool', desc: 'Three matching cards in hand give a passive shield against Takes.' },
  { key: 'biz_cards', group: 'Cards and combos', label: 'Businesses in the deck', type: 'bool', desc: 'Business cards (permanent shields and powers) and the cards that attack them. Off removes the whole business layer.' },
  { key: 'biz_combine', group: 'Cards and combos', label: 'Merge businesses (Conglomerates)', type: 'bool', desc: 'Two businesses merge into a Conglomerate: +1 play, counts as 2.' },
  { key: 'reg', group: 'Cards and combos', label: 'Regulations (table-wide rules)', type: 'bool', desc: 'Adds the four Regulation cards that change the rules for everyone.' },
  { key: 'counter_draw', group: 'Defence and risk', label: 'Counters draw a replacement card', type: 'bool', desc: 'Playing a counter from your hand gives you a new card, so defending does not also shrink your hand for free.' },
  { key: 'trap_max', group: 'Defence and risk', label: 'Face-down traps allowed', type: 'int', min: 0, max: 2, desc: 'Hidden counters. 0 removes traps and the bluffing around them.' },
  { key: 'crown_vuln', group: 'Defence and risk', label: 'Shields fail on one card', type: 'bool', desc: 'A player down to 1 card loses their business shields, so the leader can be caught.' },
  { key: 'austerity_n', group: 'Defence and risk', label: 'Austerity bombs in the deck', type: 'int', min: 0, max: 3, desc: 'Drawing one eliminates you unless you can defuse it. 0 means nobody is eliminated by luck.' },
  { key: 'other_crises', group: 'Defence and risk', label: 'Other Crises', type: 'bool', desc: 'Revolution, Leveling, Bubble and Boom events that reshuffle cards between players.' },
  { key: 'kill_bounty', group: 'Defence and risk', label: 'Kill bounty', type: 'int', min: 0, max: 2, desc: 'Reward for eliminating a rival. 0 none, 1 shed a card, 2 also seize one of their businesses.' },
];
const SETTING_KEYS = SETTINGS.map(x => x.key);

const MODE_NAMES = ['beginner', 'normal', 'expert'];
const MODE_OVERLAYS = {
  // Simplest game: draw 1, play 1 card, first to reach 1 card wins. No businesses, combos, traps, sets, bombs or events.
  beginner: { two_stage: false, biz_cards: false, reg: false, set_play: false, set_hold: false, biz_combine: false,
              combo_max: 0, trap_max: 0, crown_vuln: false, kill_bounty: 0, austerity_n: 0, other_crises: false, draw_n: 1,
              counter_draw: true, deck_mult: 3,
              // Only cards that move the race: shed your own cards (Gift, Layoff), push cards onto the leader
              // (Redistribute, Bribe) or swap hands (Takeover). Counts are before deck_mult (x3), so 78 cards. Cards that take cards from rivals (Jail, Seize, Purge),
              // add cards to you (Propaganda, Lobby, Bail) are out: in a race to 1 they help the target or hurt you.
              copies: { Gift: 8, Layoff: 8, Redistribute: 4, Takeover: 3, Bribe: 3,
                        Jail: 0, Seize: 0, Purge: 0, Bail: 0, Propaganda: 0, Lobby: 0 } },
  // Default mode: 4-Ministry Total Control! Control all 4 Ministries (Peace, Education, Love, Wealth)
  // either by owning all 4 Industries on the table, OR owning 3 Industries + your 1 last Tyrant card completing the 4th!
  normal:   { two_stage: false, biz_cards: true, reg: false, set_play: true, set_hold: false, biz_combine: false,
              combo_max: 0, trap_max: 0, crown_vuln: false, kill_bounty: 0, austerity_n: 0, other_crises: false,
              found_cost: 0, shed_cap: 99, draw_n: 1, counter_draw: false, deck_mult: 1, ministry_win: true, start_industry: true,
              max_plays: 1, set_min: 2, set_max: 3, no_draw2: true, color_turns: true, takedowns: true,
              copies: {
                // 56 cards: 16 Industries (4 per colour) + 8 Takedowns (2 per colour) + 32 actions (8 per colour)
                ShieldCo: 4, MediaCo: 4, Lobbyists: 4, Franchise: 4,
                Nope: 2, IllTakeThat: 2, LetsDistribute: 2, HostileBailout: 2,
                Bail: 4, Purge: 4,
                Nationalize: 3, Redistribute: 2, Lobby: 3,
                Bribe: 4, Gift: 4,
                Takeover: 2, Layoff: 3, Buyout: 3,
                Holding: 0, Hedge: 0, Vault: 0, IPO: 0, Jail: 0, Seize: 0, Dragnet: 0, Strike: 0, Propaganda: 0 } },
  expert:   {},
};
const MODE_BLURB = {
  beginner: 'Simple race: draw 1, play 1, reach 1 card to win. No businesses or sets.',
  normal: '4-Ministry Total Control: own all 4 Industries (Peace, Education, Love, Wealth) — OR own 3 Industries and shed down to 1 Tyrant card of the 4th Ministry!',
  expert: 'Hardcore chaos: adds Regulations, Conglomerates, Traps, Combos & 3 Austerity Bombs.',
};

function modeCfg(name) { const c = { ...DEFAULT_CFG, ...(MODE_OVERLAYS[name] || {}) }; if (c.copies) c.copies = { ...c.copies }; return c; }
function crisisMixFor(cfg) {
  const mix = Array(cfg.austerity_n).fill('austerity');
  if (cfg.other_crises) mix.push('revolution', 'revolution', 'leveling', 'leveling', 'bubble', 'boom');
  return mix;
}
function detectMode(cfg) {
  for (const m of MODE_NAMES) {
    const ref = modeCfg(m);
    if (SETTING_KEYS.every(k => cfg[k] === ref[k]) && JSON.stringify(cfg.copies || null) === JSON.stringify(ref.copies || null)) return m;
  }
  return 'custom';
}

// Businesses and every card that only exists to build, steal, shut down or exile them.
const BIZ_ACTS = new Set(['buyout', 'ipo', 'nation', 'strike', 'dragnet']);
function BIZ_RELATED(spec) { return spec.kind === 'biz' || BIZ_ACTS.has(spec.act); }

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function randItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function popRand(arr) {
  const idx = Math.floor(Math.random() * arr.length);
  return arr.splice(idx, 1)[0];
}

function removeOne(arr, val) {
  const idx = arr.indexOf(val);
  if (idx >= 0) { arr.splice(idx, 1); return true; }
  return false;
}

class CardGame {
  constructor(onChange) {
    this.onChange = onChange;
    this.cfg = modeCfg('normal');                   // NORMAL (full bombs, peek, audit, sets, traps, biz) is the default mode!
    this.phase = 'lobby'; // 'lobby' | 'playing' | 'ended'
    this.humans = new Map(); // pid -> { name, seen }
    this.connected = null;   // set by the server: pid -> is a live connection open
    this.nextGameAt = null;
    this.turnSince = Date.now();
    this.defSince = Date.now();
    this.botCounter = 1;
    this.botTimer = null;
    this.animSeq = 0;
    this.resetState();
    this.ticker = setInterval(() => { try { this.tick(); } catch (e) { console.error('tick', e); } }, 1000);
    if (this.ticker.unref) this.ticker.unref();
  }

  resetState() {
    if (this.botTimer) { clearTimeout(this.botTimer); this.botTimer = null; }
    if (this.autoEndTimer) { clearTimeout(this.autoEndTimer); this.autoEndTimer = null; }
    this.pl = [];
    this.deck = [];
    this.discard = [];
    this.regs = [];
    this.struck = {};
    this.extraDraw = {}; // seatIdx -> bonus forced draws next turn (from Strike!)
    this.trapUsedThisTurn = false;
    this.foundedThisTurn = false; this.turnAct = false; this.turnInd = false; this.turnSet = false; this.turnColor = null;
    this.mediaUsedThisTurn = false;
    this.pendingReinsert = null; // { playerIdx, card } — human chooses where to plant a defused Austerity Bomb!
    this.peekState = null;       // { playerIdx, cards } — private top-3 deck peek (Propaganda!)
    this.crises = 0;
    this.turn = 0;
    this.cur = 0;
    this.playsLeft = 0;
    this.freeUsed = 0;
    this.lastTag = null;
    this.lastCard = null;
    this.startHand = 0;
    this.winner = null;
    this.outOrder = [];   // seat indexes in the order players were eliminated
    this.how = null;
    this.acted = false;   // has anyone played a card yet? (rules can only change before that)
    this.tdStack = [];
    this.pending = null; // { actorIdx, card, eff, par, free, victimsQueue, currentVictim, options }
    this.lastEvent = null; // banner for crises/wins
    this.tablePlays = []; // [{ playerName, isBot, cards, label, kind, ts }]
    this.animEvents = []; // [{ seq, type, playerIdx, cards, label, kind, reinsert }]
    this.log = [];
  }

  pushAnim(type, playerIdx, cards = [], extra = {}) {
    this.animSeq += 1;
    this.animEvents.push({ seq: this.animSeq, type, playerIdx, cards, ...extra });
    if (this.animEvents.length > 20) this.animEvents.shift();
  }

  recordPlay(player, cards, label, kind = 'play', targetIdx = null) {
    const cleanCards = (cards || []).filter(Boolean);
    this.tablePlays.unshift({
      playerName: player ? player.name : 'DECK',
      isBot: player ? player.isBot : false,
      cards: cleanCards,
      label,
      kind,
      ts: Date.now(),
    });
    if (this.tablePlays.length > 2) this.tablePlays.length = 2;
    if (kind !== 'crisis') {
      const pIdx = player ? this.pl.findIndex(q => q.id === player.id) : -1;
      this.pushAnim('play', pIdx, cleanCards, { label, kind, targetIdx });
    }
  }

  addLog(msg, kind = 'info') {
    this.log.unshift({ ts: Date.now(), msg, kind });
    if (this.log.length > 60) this.log.length = 60;
  }

  emit() {
    if (this.onChange) this.onChange();
  }

  handleEmote(pid, emote) {
    const idx = this.pl.findIndex(p => p.id === pid);
    if (idx < 0 || !emote) return { ok: false };
    this.pushAnim('emote', idx, [], { emote: String(emote).slice(0, 16) });
    this.emit();
    return { ok: true };
  }

  // ---- One shared table: anyone may join at any time ----
  // There is exactly one game. A joiner is dealt `cfg.hand` cards (5) straight away and seated at the end of the
  // turn order. When a game ends, the next one starts automatically with whoever is still around.
  touch(pid, acted = false) {
    const h = this.humans.get(pid);
    if (h) h.seen = Date.now();
    if (acted) {
      const p = this.pl.find(x => x.id === pid);
      if (p) p.auto = false;                     // a human who acts takes their seat back from autopilot
      if (this.pl[this.cur] && this.pl[this.cur].id === pid) this.turnSince = Date.now();
    }
  }

  isAuto(p) { return !!p && (p.isBot || p.auto); }

  makePlayer(id, name, isBot, hand) {
    return {
      id, name, isBot, auto: false, hand, biz: [], gulag: [], traps: [], mega: 0, alive: true,
      sh_take: false, sh_gift: false, sh_biz: false, hedged: false,
      cleanout: !this.cfg.two_stage || this.crises >= this.cfg.cleanout_crises,
    };
  }

  // Take n non-Crisis cards for a new hand: from the top of the deck, then from the shuffled discard.
  dealHand(n) {
    const out = [];
    for (let k = this.deck.length - 1; k >= 0 && out.length < n; k--) {
      if (!this.deck[k].startsWith('CRISIS:')) out.push(this.deck.splice(k, 1)[0]);
    }
    if (out.length < n && this.discard.length) {
      shuffle(this.discard);
      while (out.length < n && this.discard.length) out.push(this.discard.pop());
    }
    return out;
  }

  join(pid, name) {
    if (!pid) return { ok: false, error: 'Missing player id' };
    const clean = String(name || 'Bureaucrat').trim().slice(0, 18) || 'Bureaucrat';
    this.humans.set(pid, { name: clean, seen: Date.now() });
    const seat = this.pl.findIndex(p => p.id === pid);
    if (seat >= 0) this.pl[seat].name = clean;

    if (this.phase === 'lobby') {
      this.newGame();                                   // first visitor wakes the table up
    } else if (this.phase === 'playing') {
      if (seat < 0 || !this.pl[seat].alive) {
        const r = this.seatLate(pid, clean, seat);
        if (!r.ok) return r;
      } else {
        this.pl[seat].auto = false;
      }
    }                                                   // 'ended': they are queued for the next game
    this.emit();
    this.scheduleBotIfNeeded();
    return { ok: true, id: pid };
  }

  seatLate(pid, name, deadSeat) {
    const alive = this.aliveIndices();
    const seatNo = deadSeat >= 0 ? deadSeat : -1;
    if (alive.length >= 5) {
      const busy = new Set([this.cur]);
      if (this.pending) {
        busy.add(this.pending.actorIdx);
        if (this.pending.current) busy.add(this.pending.current.vIdx);
        for (const [v] of this.pending.vq) busy.add(v);
      }
      const i = alive.find(k => this.pl[k].isBot && !busy.has(k));
      if (i === undefined) return { ok: false, error: 'The table is full (5 live players). Try again in a moment.' };
      const old = this.pl[i];
      this.discard.push(...old.hand, ...old.biz, ...old.gulag, ...old.traps);
      delete this.struck[i];
      for (const k of Object.keys(this.struck)) if (this.struck[k] === i) delete this.struck[k];
      this.pl[i] = this.makePlayer(pid, name, false, this.dealHand(this.cfg.hand));
      this.addLog(`${name} joins the table and takes over ${old.name}'s seat with ${this.cfg.hand} cards.`, 'phase');
      if (seatNo >= 0 && seatNo !== i) this.pl[seatNo].id = `gone_${pid}_${Date.now()}`;
      return { ok: true };
    }
    const fresh = this.makePlayer(pid, name, false, this.dealHand(this.cfg.hand));
    if (seatNo >= 0) {
      this.pl[seatNo] = fresh;
      delete this.struck[seatNo];
    } else {
      this.pl.push(fresh);
    }
    this.addLog(`${name} joins the table with ${fresh.hand.length} cards.`, 'phase');
    return { ok: true };
  }

  // Start a fresh game with every human who is still around, topped up with house bots to 3 seats.
  newGame() {
    const now = Date.now();
    for (const [id, h] of this.humans) {
      const here = this.connected ? this.connected(id) : false;
      if (!here && now - h.seen > 120000) this.humans.delete(id);
    }
    const seats = [...this.humans.entries()].sort((x, y) => y[1].seen - x[1].seen).slice(0, 5)
      .map(([id, h]) => ({ id, name: h.name, isBot: false }));
    if (!seats.length) { this.phase = 'lobby'; this.cfg = modeCfg('beginner'); this.resetState(); this.emit(); return false; }
    const botNames = ['Comrade Whiskers', 'CEO Barkley', 'Inspector Purr', 'Senator Woof', 'Clerk Mittens', 'Baron Fido'];
    const used = new Set(seats.map(x => x.name));
    while (seats.length < 2) {
      const name = botNames.find(n => !used.has(n)) || `Bot ${this.botCounter}`;
      used.add(name);
      seats.push({ id: `bot_${this.botCounter++}`, name, isBot: true });
    }
    this.beginGame(seats);
    return true;
  }

  beginGame(seats) {
    this.resetState();
    this.phase = 'playing';
    this.nextGameAt = null;
    this.pl = seats.map(lp => this.makePlayer(lp.id, lp.name, lp.isBot, []));

    const real = [];
    for (const [name, spec] of Object.entries(CARDS)) {
      if (spec.kind === 'reg' && !this.cfg.reg) continue;
      if (spec.takedown && !this.cfg.takedowns) continue;
      if (!this.cfg.biz_cards && BIZ_RELATED(spec)) continue;
      const base = this.cfg.copies && name in this.cfg.copies ? this.cfg.copies[name] : spec.copies;
      const count = base * this.cfg.deck_mult;
      for (let i = 0; i < count; i++) real.push(name);
    }
    shuffle(real);

    for (const p of this.pl) {
      for (let i = 0; i < this.cfg.hand; i++) {
        if (real.length) p.hand.push(real.pop());
      }
    }

    if (this.cfg.start_industry) {
      // Everyone opens with a different Ministry Industry in hand, so nobody starts at 0 Ministries.
      const mins = shuffle(['peace', 'education', 'love', 'wealth']);
      this.pl.forEach((p, i) => {
        const m = mins[i % mins.length];
        const at = real.findIndex(c => CARDS[c].kind === 'biz' && CARDS[c].ministry === m);
        if (at < 0 || p.hand.some(c => CARDS[c].kind === 'biz' && CARDS[c].ministry === m)) return;
        const [ind] = real.splice(at, 1);
        real.push(p.hand.splice(Math.floor(Math.random() * p.hand.length), 1)[0]);   // swap out one random starter
        p.hand.push(ind);
      });
      shuffle(real);
    }
    const cr = crisisMixFor(this.cfg).map(t => `CRISIS:${t}`);
    this.deck = shuffle([...real, ...cr]);
    this.cur = Math.floor(Math.random() * this.pl.length);   // anyone can go first
    this.addLog(`Game started in ${detectMode(this.cfg).toUpperCase()} mode. ${MODE_BLURB[detectMode(this.cfg)] || ''}`, 'phase');
    this.beginTurn(this.cur);
    this.pushAnim('start', this.cur);
    this.emit();
    this.scheduleBotIfNeeded();
  }

  // Runs every second: restarts finished games and takes over for players who walked away.
  tick() {
    const now = Date.now();
    if (this.phase === 'ended') {
      if (!this.nextGameAt) { this.nextGameAt = now + 30000; this.emit(); }
      else if (now >= this.nextGameAt) this.newGame();
      return;
    }
    if (this.phase !== 'playing') return;
    const tdCtx = this.cfg.takedowns ? this.tdContext() : null;
    if (tdCtx && tdCtx.asker != null && !(this.pending && this.pending.current)) {
      if (now - this.tdSince > 30000) this.handleTakedownPass(this.pl[tdCtx.asker].id);
    } else if (this.pending && this.pending.current) {
      const v = this.pl[this.pending.current.vIdx];
      if (!this.isAuto(v) && now - this.defSince > 45000) {
        v.auto = true;
        const { vIdx, cat, opts } = this.pending.current;
        const choice = this.botChooseDefense(vIdx, this.pending.eff, opts);
        if (choice) this.applyDefenseChoice(vIdx, cat, choice);
        this.pending.current = null;
        this.addLog(`${v.name} is away; autopilot answers for them.`, 'info');
        this.continueResolution();
      }
    } else if (!this.pending) {
      const p = this.pl[this.cur];
      if (p && !this.isAuto(p) && now - this.turnSince > 60000) {
        p.auto = true;
        this.addLog(`${p.name} is away; autopilot plays their turn.`, 'info');
        this.emit();
        this.scheduleBotIfNeeded();
      }
    }
  }

  // Rules can change while nobody has played yet: on the empty table, in the gap between games, and at the very
  // start of a game (before the first card is played). Any seated or queued player may change them.
  setupOpen() {
    return this.phase === 'lobby' || this.phase === 'ended' || (this.phase === 'playing' && !this.acted && this.turn === 0);
  }

  setSettings(pid, req) {
    if (!this.setupOpen()) return { ok: false, error: 'Rules are locked once the first card is played. They can change between games.' };
    const who = (this.humans.get(pid) || {}).name;
    if (!who) return { ok: false, error: 'Join the table first' };
    const next = { ...this.cfg };
    let label = '';
    if (req.mode !== undefined) {
      if (!MODE_NAMES.includes(req.mode)) return { ok: false, error: 'Unknown mode' };
      Object.assign(next, modeCfg(req.mode));
      label = `${req.mode.toUpperCase()} mode`;
    }
    const patch = req.settings || {};
    for (const [k, v] of Object.entries(patch)) {
      const spec = SETTINGS.find(x => x.key === k);
      if (!spec) return { ok: false, error: `Unknown setting ${k}` };
      if (spec.type === 'bool') next[k] = Boolean(v);
      else {
        const n = Math.round(Number(v));
        if (!Number.isFinite(n)) return { ok: false, error: `Bad value for ${spec.label}` };
        next[k] = Math.max(spec.min, Math.min(spec.max, n));
      }
      label = label || spec.label;
    }
    if (!label) return { ok: false, error: 'Nothing to change' };
    this.cfg = next;
    const mode = detectMode(next).toUpperCase();
    if (this.phase === 'playing') {                         // nobody has played: re-deal the same seats under the new rules
      const seats = this.pl.map(p => ({ id: p.id, name: p.name, isBot: p.isBot }));
      this.beginGame(seats);
      this.addLog(`${who} changed the rules (${label}); fresh deal. Mode: ${mode}.`, 'phase');
    } else {
      this.addLog(`${who} set the rules for the next game (${label}). Mode: ${mode}.`, 'phase');
    }
    this.emit();
    this.scheduleBotIfNeeded();
    return { ok: true };
  }

  addBot() { return { ok: false, error: 'Disabled: there is one shared table' }; }
  removeBot() { return { ok: false, error: 'Disabled: there is one shared table' }; }
  updateConfig() { return { ok: false, error: 'Disabled: there is one shared table' }; }
  resetToLobby() { return { ok: false, error: 'Disabled: there is one shared table' }; }
  startGame() { return { ok: false, error: 'Disabled: the game starts by itself' }; }

  // ---- Helpers ----
  aliveIndices() {
    return this.pl.map((p, i) => (p.alive ? i : -1)).filter(i => i >= 0);
  }

  rivals(i) {
    return this.pl.map((p, j) => (p.alive && j !== i ? j : -1)).filter(j => j >= 0);
  }

  leftOf(i) {
    let j = (i + 1) % this.pl.length;
    while (!this.pl[j].alive) j = (j + 1) % this.pl.length;
    return j;
  }

  powers(i) {
    if (i in this.struck) return [];
    return this.pl[i].biz.map(b => CARDS[b].power).filter(Boolean);
  }

  regPowers() {
    return this.regs.map(r => CARDS[r].power).filter(Boolean);
  }

  playsAllowed(i) {
    if (this.cfg.color_turns) return 1;   // one play per turn: an action, an Industry, or a set
    const extra = this.powers(i).filter(pw => pw === 'extra_play').length;
    return Math.min(this.cfg.max_plays, 1 + extra + this.pl[i].mega);
  }

  hasSetHold(p) {
    if (!this.cfg.set_hold) return false;
    const mc = {}, ac = {};
    for (const c of p.hand) {
      const m = CARDS[c].ministry, a = CARDS[c].affil;
      mc[m] = (mc[m] || 0) + 1;
      ac[a] = (ac[a] || 0) + 1;
      if (mc[m] >= 3 || ac[a] >= 3) return true;
    }
    return false;
  }

  checkCleanout(i) {
    if (!this.cfg.two_stage) return;
    const p = this.pl[i];
    if (!p.alive || p.cleanout) return;
    if (p.biz.length + 2 * p.mega >= this.cfg.cleanout_biz || this.crises >= this.cfg.cleanout_crises) {
      p.cleanout = true;
      this.addLog(`${p.name} enters CLEANOUT STAGE! Shed your party down to 1 card!`, 'phase');
    }
  }

  killCheck(i, killer = null) {
    const p = this.pl[i];
    if (p.alive && p.hand.length === 0) {
      p.alive = false;
      this.outOrder.push(i);
      if (killer !== null && killer !== i && this.pl[killer].alive && this.cfg.kill_bounty) {
        const kp = this.pl[killer];
        if (this.cfg.kill_bounty >= 2 && p.biz.length > 0) {
          const stolen = p.biz.shift();
          kp.biz.push(stolen);
          this.addLog(`Kill bounty! ${kp.name} seizes ${stolen} from ${p.name}.`, 'good');
        }
        if (kp.hand.length > 2) {
          this.discard.push(kp.hand.pop());
          this.addLog(`Kill bounty! ${kp.name} sheds 1 card.`, 'good');
        }
      }
      this.discard.push(...p.biz, ...p.gulag, ...p.traps);
      p.biz = []; p.gulag = []; p.traps = [];
      this.addLog(`${p.name} has been ELIMINATED!`, 'danger');
      this.pushAnim('out', i, []);
    }
    const al = this.aliveIndices();
    if (al.length === 1 && this.winner === null) {
      this.winner = al[0];
      this.how = 'last';
      this.phase = 'ended';
      this.lastEvent = { kind: 'win', title: `${this.pl[al[0]].name} WINS!`, desc: 'Last bureaucrat standing!' };
      this.addLog(`${this.pl[al[0]].name} wins as the last survivor!`, 'win');
    }
  }

  // ---- Drawing & Crises ----
  // A smashed set sends every one of its cards to the discard pile (never a made-up Industry card).
  flushSets() {
    const out = [];
    for (const c of this.discard) {
      if (typeof c === 'string' && c.startsWith('SET:')) out.push(...c.split(':')[2].split('+')); else out.push(c);
    }
    this.discard.length = 0; this.discard.push(...out);
  }

  refillDeckIfEmpty() {
    this.flushSets();
    if (this.deck.length === 0 && this.discard.length > 0) {
      this.deck = shuffle(this.discard.splice(0));
      this.addLog(`Deck reshuffled from discard pile (${this.deck.length} cards)!`, 'phase');
    }
  }

  drawCard(i) {
    this.refillDeckIfEmpty();
    if (!this.deck.length) return false;
    const c = this.deck.pop();
    const p = this.pl[i];
    if (c.startsWith('CRISIS:')) {
      this.crises += 1;
      const kind = c.split(':')[1];
      const reins = this.resolveCrisis(i, kind);
      const willReinsert = Boolean(reins && this.crises < this.cfg.max_crises);
      this.pushAnim('crisis', i, [c], { kind, reinsert: willReinsert });
      if (willReinsert) {
        if (!this.isAuto(p)) {
          // Let the human defuser WEAPONIZE where the Austerity Bomb goes!
          this.pendingReinsert = { playerIdx: i, card: c };
          this.addLog(`${p.name} defused the Austerity Bomb — choosing where to plant it in the deck!`, 'crisis');
        } else {
          const nextP = this.pl[this.leftOf(i)];
          const trapTop = nextP && nextP.hand.length <= 3;
          const offset = trapTop ? 0 : Math.floor(Math.random() * (Math.min(this.cfg.reinsert_top_k, this.deck.length) + 1));
          const pos = Math.max(0, this.deck.length - offset);
          this.deck.splice(pos, 0, c);
          this.addLog(`Austerity Bomb secretly planted back into the deck by ${p.name}!`, 'crisis');
        }
      }
      for (let k = 0; k < this.pl.length; k++) this.checkCleanout(k);
    } else {
      p.hand.push(c);
      this.pushAnim('draw', i, []);
    }
    return true;
  }

  resolveCrisis(i, kind) {
    const p = this.pl[i];
    const al = this.aliveIndices();
    const info = CRISES[kind];
    let reinsert = false;

    if (kind === 'austerity') {
      if (this.powers(i).includes('hedge') && !p.hedged) {
        p.hedged = true;
        reinsert = true;
        this.lastEvent = { kind: 'crisis', id: kind, title: `${info.name} DEFUSED!`, desc: `${p.name}'s Hedge absorbed the bomb!` };
        this.addLog(`${p.name} drew AUSTERITY BOMB — defused by Hedge!`, 'crisis');
      } else if (p.traps.length > 0) {
        const spent = popRand(p.traps);
        this.discard.push(spent);
        reinsert = true;
        this.lastEvent = { kind: 'crisis', id: kind, title: `${info.name} DEFUSED!`, desc: `${p.name} sacrificed face-down Trap (${spent}) to defuse!` };
        this.addLog(`${p.name} drew AUSTERITY BOMB — defused by sacrificing a Trap!`, 'crisis');
      } else {
        const takeCtrs = p.hand.filter(c => CARDS[c].ctr === 'take');
        if (p.hand.length >= 2 && takeCtrs.length > 0) {
          const spent = randItem(takeCtrs);
          removeOne(p.hand, spent);
          this.discard.push(spent);
          reinsert = true;
          this.lastEvent = { kind: 'crisis', id: kind, title: `${info.name} DEFUSED!`, desc: `${p.name} spent ${spent} to defuse the bomb!` };
          this.addLog(`${p.name} drew AUSTERITY BOMB — defused with ${spent}!`, 'crisis');
        } else {
          this.discard.push(...p.hand);
          p.hand = [];
          this.lastEvent = { kind: 'crisis', id: kind, title: `${info.name} DETONATED!`, desc: `${p.name} had no defuse and exploded!` };
          this.addLog(`${p.name} drew AUSTERITY BOMB and EXPLODED!`, 'danger');
          this.killCheck(i);
        }
      }
    } else if (kind === 'revolution') {
      const passes = {};
      for (const j of al) {
        if (this.pl[j].hand.length) passes[j] = popRand(this.pl[j].hand);
      }
      for (const [jStr, card] of Object.entries(passes)) {
        this.pl[this.leftOf(Number(jStr))].hand.push(card);
      }
      this.lastEvent = { kind: 'crisis', id: kind, title: info.name, desc: info.desc };
      this.addLog(`CRISIS: Revolution! Everyone passed 1 random card left.`, 'crisis');
    } else if (kind === 'bubble') {
      let popped = 0;
      for (const j of al) {
        if (this.pl[j].biz.length) {
          this.discard.push(popRand(this.pl[j].biz));
          popped++;
        }
      }
      this.lastEvent = { kind: 'crisis', id: kind, title: info.name, desc: `${popped} Business(es) burst!` };
      this.addLog(`CRISIS: Market Bubble! ${popped} business(es) discarded.`, 'crisis');
    } else if (kind === 'leveling') {
      const hs = al.map(j => ({ h: this.pl[j].hand.length, j }));
      const lo = Math.min(...hs.map(x => x.h));
      const hi = Math.max(...hs.map(x => x.h));
      if (hi > lo) {
        const giver = randItem(hs.filter(x => x.h === hi)).j;
        const taker = randItem(hs.filter(x => x.h === lo)).j;
        this.pl[taker].hand.push(popRand(this.pl[giver].hand));
        this.addLog(`CRISIS: Great Leveling! ${this.pl[giver].name} gave 1 card to ${this.pl[taker].name}.`, 'crisis');
      }
      this.lastEvent = { kind: 'crisis', id: kind, title: info.name, desc: info.desc };
    } else if (kind === 'boom') {
      for (const j of al) {
        if (this.deck.length && !this.deck[this.deck.length - 1].startsWith('CRISIS:')) {
          this.pl[j].hand.push(this.deck.pop());
        }
      }
      this.lastEvent = { kind: 'crisis', id: kind, title: info.name, desc: info.desc };
      this.addLog(`CRISIS: Economic Boom! Everyone drew 1 card.`, 'crisis');
    }
    this.recordPlay(p, [`CRISIS:${kind}`], `CRISIS: ${info.name}`, 'crisis');
    return reinsert;
  }

  // ---- Turn Loop ----
  beginTurn(i) {
    if (this.phase !== 'playing') return;
    this.cur = i;
    this.turnSince = Date.now();
    const p = this.pl[i];
    for (const [k, v] of Object.entries(this.struck)) {
      if (v === i) delete this.struck[k];
    }
    p.sh_take = false; p.sh_gift = false; p.sh_biz = false; p.sh_swap = false;
    this.freeUsed = 0;
    this.trapUsedThisTurn = false;
    this.foundedThisTurn = false; this.turnAct = false; this.turnInd = false; this.turnSet = false; this.turnColor = null;
    this.mediaUsedThisTurn = false;
    this.peekState = null;
    this.lastTag = null;
    this.lastCard = null;

    // Victory check at turn start
    const startWin = this.checkWinCondition(p);
    if (startWin) {
      this.triggerWin(i, startWin);
      return;
    }

    // Refill deck from discard pile so every game reaches a true 1-card climax!
    this.refillDeckIfEmpty();
    if (!this.deck.length) {
      const al = this.aliveIndices();
      const mn = Math.min(...al.map(k => this.pl[k].hand.length));
      const ws = al.filter(k => this.pl[k].hand.length === mn);
      const w = randItem(ws);
      this.winner = w;
      this.how = 'reckon';
      this.phase = 'ended';
      this.lastEvent = { kind: 'win', title: `${this.pl[w].name} WINS!`, desc: `Deck exhausted — fewest cards (${mn}) wins!` };
      this.addLog(`Deck empty! ${this.pl[w].name} wins by reckoning with ${mn} card(s).`, 'win');
      return;
    }

    const bonusDraws = this.extraDraw[i] || 0;
    if (bonusDraws > 0) {
      delete this.extraDraw[i];
      this.addLog(`General Strike hits ${p.name}: forced to draw +${bonusDraws} extra card(s)!`, 'danger');
    }
    const totalDraws = this.cfg.draw_n + bonusDraws;
    for (let d = 0; d < totalDraws; d++) {
      if (!p.alive || this.phase !== 'playing') break;
      this.drawCard(i);
    }
    if (this.phase !== 'playing') return;
    if (p.alive && this.regPowers().includes('reg_wealthtax') && (p.biz.length + 2 * p.mega) >= 2) {
      this.addLog(`WealthTax triggers on ${p.name} (+1 card)!`, 'reg');
      this.drawCard(i);
    }
    if (this.phase !== 'playing') return;
    if (!p.alive) {
      this.advanceTurn();
      return;
    }

    this.checkCleanout(i);
    this.startHand = p.hand.length;
    this.playsLeft = this.playsAllowed(i);
    this.addLog(`--- ${p.name}'s turn (${p.hand.length} cards, ${this.playsLeft} play${this.playsLeft > 1 ? 's' : ''}) ---`, 'turn');
  }

  // Without the lap rule, reaching exactly 1 card on your own turn wins at once (no need to press End Turn).
  // Dog card = Monopoly, Cat card = Dearest Leader (the satire's two endings).
  factionEnding(p) {
    const lastCard = this.countedHand(p)[0] || p.hand[0];
    const c = CARDS[lastCard];
    if (!c) return 'Reached 1 card!';
    return c.fac === 'D' ? 'MONOPOLY! The last card standing is a Dog.' : 'DEAREST LEADER! The last card standing is a Cat.';
  }

  ownedMinistries(p) {
    const s = new Set();
    for (const b of (p.biz || [])) {
      if (CARDS[b] && CARDS[b].ministry) s.add(CARDS[b].ministry);
    }
    return s;
  }

  // Takedown cards in hand are "free baggage": they never count toward the shed-to-1 win or the last-card rule.
  countedHand(p) {
    return this.cfg.takedowns ? p.hand.filter(c => !(CARDS[c] && CARDS[c].takedown)) : p.hand;
  }

  checkWinCondition(p) {
    if (!p || !p.alive) return null;
    if (this.cfg.ministry_win) {
      const mins = this.ownedMinistries(p);
      if (mins.size >= 4) return 'monopoly4';
      const counted = this.countedHand(p);
      if (counted.length === 1 && CARDS[counted[0]]) {
        mins.add(CARDS[counted[0]].ministry);
        if (mins.size >= 4) return 'tyrant4';
      }
      return null;
    }
    if ((!this.cfg.two_stage || p.cleanout) && p.hand.length === 1) {
      return this.cfg.lap ? 'lap' : 'one';
    }
    return null;
  }

  triggerWin(i, how) {
    const p = this.pl[i];
    this.winner = i;
    this.how = how;
    this.phase = 'ended';
    const lastCard = this.countedHand(p)[0] || p.hand[0];
    let desc = this.factionEnding(p);
    if (how === 'monopoly4') desc = 'TOTAL MONOPOLY! Controlled all 4 Ministry Industries (Peace, Education, Love, Wealth)!';
    else if (how === 'tyrant4') desc = `SUPREME TYRANT! Last Tyrant card (${lastCard}) completed all 4 Ministries!`;
    else if (how === 'lap') desc = 'Survived a full table lap on 1 card!';
    this.lastEvent = { kind: 'win', title: `${p.name} WINS!`, desc };
    this.addLog(`${p.name} WINS! ${desc}`, 'win');
  }

  checkInstantWin() {
    if (this.phase !== 'playing' || this.cfg.lap || this.pending) return false;
    const p = this.pl[this.cur];
    const how = this.checkWinCondition(p);
    if (!how) return false;
    this.triggerWin(this.cur, how);
    return true;
  }

  advanceTurn() {
    if (this.phase !== 'playing') return;
    const p = this.pl[this.cur];
    this.checkCleanout(this.cur);
    const how = this.checkWinCondition(p);
    if (how) {
      if (!this.cfg.lap) {
        this.triggerWin(this.cur, how);
        return;
      } else {
        this.addLog(`${p.name} is CROWNED! Survive 1 lap to win!`, 'phase');
      }
    }
    this.turn += 1;
    const next = this.leftOf(this.cur);
    this.beginTurn(next);
  }

  // ---- Victims & Defense ----
  victims(eff, par) {
    if (eff === 'gift' || eff === 'migrate') return [[par.target, 'gift']];
    if (eff === 'redis') return [[par.from, 'take'], [par.to, 'gift']];
    if (eff === 'redis_biz' && par.from !== undefined && par.from !== null) return [[par.from, 'biz']];
    if (['seize', 'hoard', 'jail', 'purge', 'bribe', 'swap', 'audit'].includes(eff)) return [[par.target, 'take']];
    if (['nation', 'strike', 'buyout', 'dragnet'].includes(eff)) return [[par.target, 'biz']];
    if (eff === 'meld') return []; // Sets resolve cleanly without misleading single-target cancel prompts!
    return [];
  }

  shieldBlocks(v, cat, eff) {
    const p = this.pl[v];
    const pw = this.powers(v);
    if (this.cfg.crown_vuln && p.hand.length === 1) return false;
    if (this.regPowers().includes('reg_curfew') && this.pl.some(q => q.alive && (q.cleanout || q.hand.length === 1))) {
      if (cat === 'take' || cat === 'gift') return false;
    }
    if (cat === 'take' && !p.sh_take && this.hasSetHold(p)) { p.sh_take = true; return '3-of-a-Kind Shield'; }
    // An Industry only defends once you hold a PAIR of it; then it blocks one matching hit per round.
    // Peace: card-taking attacks. Education: gifts. Love: Industry attacks. Wealth: hand swaps.
    const pair = key => pw.filter(x => x === key).length >= 2;
    if (cat === 'take' && eff === 'swap' && !p.sh_swap && pair('shield_swap')) { p.sh_swap = true; return 'Franchise'; }
    if (cat === 'take' && eff !== 'swap' && !p.sh_take && pair('shield_all')) { p.sh_take = true; return 'ShieldCo'; }
    if (cat === 'gift' && !p.sh_gift && pair('shield_gift')) { p.sh_gift = true; return 'MediaCo'; }
    if (cat === 'biz' && !p.sh_biz && pair('shield_biz')) { p.sh_biz = true; return 'Lobbyists'; }
    return false;
  }

  getDefenseOptions(actorIdx, vIdx, cat, eff) {
    const pv = this.pl[vIdx];
    const opts = [];
    const add = (src, c) => {
      const ctr = CARDS[c].ctr;
      if (!ctr || ctr === 'none') return;
      if (ctr === 'any' || ctr === cat) opts.push({ src, card: c, kind: 'cancel' });
      else if (ctr === 'redirect' && (cat === 'take' || cat === 'gift' || cat === 'biz') && eff !== 'redis' && eff !== 'meld') {
        for (const r of this.rivals(actorIdx)) {
          if (r === vIdx) continue;
          if (cat === 'biz' && this.pl[r].biz.length === 0) continue;
          opts.push({ src, card: c, kind: 'redir', newTarget: r });
        }
      }
    };
    if (pv.hand.length >= 2) {
      for (const c of new Set(pv.hand)) add('hand', c);
    }
    if (!(this.cfg.trap_no_exec && eff === 'purge')) {
      for (const c of new Set(pv.traps)) add('trap', c);
    }
    return opts;
  }

  isFreeCombo(i, cardName) {
    const spec = CARDS[cardName];
    if (!spec || !spec.combo || this.lastTag === null) return false;
    if (this.freeUsed >= this.cfg.combo_max) return false;
    if (this.cfg.diff_combo && cardName === this.lastCard) return false;
    const anyTag = this.powers(i).includes('combo_any');
    return spec.tag === this.lastTag || anyTag;
  }

  hasAnyPlayLeft(i) {
    const p = this.pl[i];
    if (!p || !p.alive) return false;
    if (this.cfg.color_turns) return this.legalPlayExists(i);
    if (this.cfg.biz_combine && this.playsLeft > 0 && p.biz.length >= 2) return true;
    if (p.hand.length < 2) return false;
    if (this.playsLeft > 0) return true;
    return p.hand.some(c => this.isFreeCombo(i, c));
  }

  autoEndTurnIfDone() {
    if (this.phase !== 'playing' || this.pending) return;
    const p = this.pl[this.cur];
    if (!p || this.isAuto(p)) return;
    if (!this.hasAnyPlayLeft(this.cur)) {
      const turnSnap = this.turn, curSnap = this.cur;
      if (this.autoEndTimer) clearTimeout(this.autoEndTimer);
      this.autoEndTimer = setTimeout(() => {
        this.autoEndTimer = null;
        if (this.phase === 'playing' && !this.pending && this.turn === turnSnap && this.cur === curSnap && !this.hasAnyPlayLeft(curSnap)) {
          this.advanceTurn();
          this.emit();
          this.scheduleBotIfNeeded();
        }
      }, 720);
    }
  }

  // ---- Player Action ----
  handleAction(pid, req) {
    const r = this._handleAction(pid, req);
    if (r && r.ok && this.cfg.color_turns && req.eff !== 'trap') {
      const kind = req.eff === 'meld' ? 'set' : (req.eff === 'found' ? 'ind' : 'act');
      const ministry = kind === 'set' ? (req.par && req.par.cards && CARDS[req.par.cards[0]] ? CARDS[req.par.cards[0]].ministry : null) : (CARDS[req.card] ? CARDS[req.card].ministry : null);
      this.noteColorPlay(kind, ministry);
    }
    if (r && r.ok) { this.acted = true; this.checkInstantWin(); }
    return r;
  }

  // ---- Takedowns ----
  // A Takedown is itself an action: while one is waiting for answers, any other player may answer it with their own Takedown.
  // this.tdStack holds Takedowns waiting for answers; the TOP item (else the pending action) is what an answer targets.
  takedownKind(card) { return CARDS[card] && CARDS[card].takedown ? CARDS[card].takedown : null; }

  canUseTakedown(i, card) {
    const p = this.pl[i];
    const kind = this.takedownKind(card);
    return Boolean(kind && p && p.alive && p.hand.includes(card) && p.hand.length >= 2 && this.ownedMinistries(p).has(CARDS[card].ministry));
  }

  reactiveTakedowns(i) {
    return [...new Set(this.pl[i].hand)].filter(c => ['nope', 'take', 'distribute'].includes(this.takedownKind(c)) && this.canUseTakedown(i, c));
  }

  thirdPlayers(takerIdx, ownerIdx) {
    return this.pl.map((q, k) => k).filter(k => k !== takerIdx && k !== ownerIdx && this.pl[k].alive);
  }

  // What an answer would target right now: the newest Takedown still waiting, else the pending action.
  tdContext() {
    if (this.tdStack.length) {
      const it = this.tdStack[this.tdStack.length - 1];
      return { type: 'item', item: it, asker: it.current, ownerIdx: it.player, card: it.card, cancelled: it.cancelled };
    }
    const pe = this.pending;
    if (pe && pe.td) return { type: 'pending', asker: pe.td.current, ownerIdx: pe.actorIdx, card: pe.card, cancelled: pe.cancelled };
    return null;
  }

  askersAfter(playerIdx) {
    const out = [];
    for (let k = 1; k < this.pl.length; k++) { const j = (playerIdx + k) % this.pl.length; if (this.reactiveTakedowns(j).length) out.push(j); }
    return out;
  }

  availableTakedowns(i) {
    const out = [];
    const ctx = this.tdContext();
    const myTurnToAnswer = ctx && ctx.asker === i && !ctx.cancelled;
    for (const c of new Set(this.pl[i].hand)) {
      if (!this.canUseTakedown(i, c)) continue;
      const kind = this.takedownKind(c);
      if (kind === 'steal') {
        if (this.pending && !myTurnToAnswer) continue;
        if (!this.pending && ctx && !myTurnToAnswer) continue;
        const t = this.rivals(i).filter(r => this.pl[r].hand.length >= 2);
        if (t.length) out.push({ card: c, kind, targets: t });
      } else if (myTurnToAnswer) {
        out.push({ card: c, kind, targets: kind === 'distribute' ? this.thirdPlayers(i, ctx.ownerIdx) : [] });
      }
    }
    return out;
  }

  handleTakedown(pid, req) {
    const i = this.pl.findIndex(q => q.id === pid);
    if (i < 0) return { ok: false, error: 'Unknown player' };
    return this.playTakedown(i, req || {});
  }

  playTakedown(i, req) {
    if (this.phase !== 'playing' || !this.cfg.takedowns) return { ok: false, error: 'Takedowns are not active' };
    const card = req.card;
    const kind = this.takedownKind(card);
    if (!kind) return { ok: false, error: 'Not a Takedown card' };
    if (!this.canUseTakedown(i, card)) return { ok: false, error: `Needs the ${CARDS[card].ministry} Industry on your table, the card in hand, and 2+ cards in hand` };
    const p = this.pl[i];
    const ctx = this.tdContext();
    const myTurnToAnswer = ctx && ctx.asker === i && !ctx.cancelled;
    const item = { card, kind, player: i, target: null, thirdIdx: null, queue: [], current: null, cancelled: false, base: null, consumes: false };
    if (kind === 'steal') {
      if ((this.pending || ctx) && !myTurnToAnswer) return { ok: false, error: 'Wait for the current action to finish' };
      const t = req.target;
      if (t === i || !this.pl[t] || !this.pl[t].alive) return { ok: false, error: 'Pick a rival' };
      if (this.pl[t].hand.length < 2) return { ok: false, error: 'They only have 1 card' };
      item.target = t;
      item.base = ctx;
    } else {
      if (!myTurnToAnswer) return { ok: false, error: 'No action to respond to right now' };
      if (kind === 'distribute') {
        const opts = this.thirdPlayers(i, ctx.ownerIdx);
        if (opts.length) {
          if (!opts.includes(req.target)) return { ok: false, error: 'Pick a third player (not you, not the one who played it)' };
          item.thirdIdx = req.target;
        }
      }
      item.base = ctx;
      item.consumes = true;
    }
    removeOne(p.hand, card); this.discard.push(card);
    item.queue = this.askersAfter(i);
    this.tdStack.push(item);
    this.addLog(`${p.name} plays ${CARDS[card].name}${kind === 'steal' ? ` on ${this.pl[item.target].name}` : ` against ${ctx.card}`} (others may answer with a Takedown)...`, 'danger');
    this.advanceTd();
    return { ok: true };
  }

  handleTakedownPass(pid) {
    const i = this.pl.findIndex(q => q.id === pid);
    const ctx = this.tdContext();
    if (!ctx || ctx.asker !== i) return { ok: false, error: 'No Takedown decision pending for you' };
    if (ctx.type === 'item') { ctx.item.queue.shift(); ctx.item.current = null; }
    else { this.pending.td.queue.shift(); this.pending.td.current = null; }
    this.advanceTd();
    return { ok: true };
  }

  // Walk the stack from the top: ask each waiting item's answerers, resolve items whose answerers are done.
  advanceTd() {
    while (this.tdStack.length) {
      const top = this.tdStack[this.tdStack.length - 1];
      if (top.cancelled) { this.tdStack.pop(); this.releaseBase(top); continue; }
      if (top.current !== null) { this.emit(); return; }
      let asked = false;
      while (top.queue.length) {
        const j = top.queue[0];
        if (this.isAuto(this.pl[j])) {
          top.current = j;
          const req = this.botTakedownReq(j);
          if (req) { const r = this.playTakedown(j, req); if (r.ok) return; }
          top.queue.shift(); top.current = null;
          continue;
        }
        top.current = j; this.tdSince = Date.now(); this.emit(); asked = true; break;
      }
      if (asked) return;
      this.tdStack.pop();
      this.resolveTakedown(top);
      this.releaseBase(top);
    }
    if (this.pending) this.continueResolution();
    else { this.checkInstantWin(); this.emit(); this.autoEndTurnIfDone(); this.scheduleBotIfNeeded(); }
  }

  // The asker who played an answer has used their decision on the thing they answered.
  releaseBase(item) {
    const base = item.base;
    if (!base || !item.consumes) return;
    if (base.type === 'item') { const b = base.item; if (b.current === item.player) { b.queue.shift(); b.current = null; } }
    else if (this.pending && this.pending.td && this.pending.td.current === item.player) { this.pending.td.queue.shift(); this.pending.td.current = null; }
  }

  resolveTakedown(item) {
    const p = this.pl[item.player];
    const kind = item.kind;
    if (kind === 'steal') {
      const t = this.pl[item.target];
      if (!t || !t.alive || t.hand.length < 2 || p.hand.length < 1) { this.addLog(`${p.name}'s Hostile Bailout fizzles.`, 'info'); return; }
      const got = popRand(t.hand);
      p.hand.push(got);
      this.recordPlay(p, [item.card], `HOSTILE BAILOUT → ${t.name}`, 'counter');
      this.addLog(`${p.name} played HOSTILE BAILOUT and took a random card from ${t.name}!`, 'danger');
      this.checkCleanout(item.target);
      return;
    }
    const base = item.base;
    const played = base.card;
    const owner = this.pl[base.ownerIdx];
    if (base.type === 'item') base.item.cancelled = true; else this.pending.cancelled = true;
    const at = this.discard.lastIndexOf(played);
    if (kind === 'nope') {
      this.recordPlay(p, [item.card], `NOPE → ${played}`, 'counter');
      this.addLog(`${p.name} said NOPE! ${owner.name}'s ${played} is cancelled.`, 'danger');
    } else if (kind === 'take') {
      if (at >= 0) { this.discard.splice(at, 1); p.hand.push(played); }
      this.recordPlay(p, [item.card], `I'LL TAKE THAT → ${played}`, 'counter');
      this.addLog(`${p.name}: "I'LL TAKE THAT!" ${owner.name}'s ${played} goes into ${p.name}'s hand.`, 'danger');
    } else if (kind === 'distribute') {
      if (item.thirdIdx !== null && this.pl[item.thirdIdx] && at >= 0) {
        this.discard.splice(at, 1); this.pl[item.thirdIdx].hand.push(played);
        this.recordPlay(p, [item.card], `DISTRIBUTE → ${this.pl[item.thirdIdx].name}`, 'counter');
        this.addLog(`${p.name}: "LET'S DISTRIBUTE THAT!" ${owner.name}'s ${played} goes to ${this.pl[item.thirdIdx].name}.`, 'danger');
      } else {
        this.recordPlay(p, [item.card], `DISTRIBUTE → discard`, 'counter');
        this.addLog(`${p.name}: "LET'S DISTRIBUTE THAT!" Nobody else to give it to, so ${owner.name}'s ${played} is discarded.`, 'danger');
      }
    }
  }

  // A bot's answer to whatever is on top right now, or null to pass.
  botTakedownReq(j) {
    const ctx = this.tdContext();
    if (!ctx || ctx.asker !== j || ctx.cancelled) return null;
    const owner = this.pl[ctx.ownerIdx];
    const ownerLead = this.ownedMinistries(owner).size >= 3;
    let aimedAtMe = false;
    if (ctx.type === 'pending') { const par = this.pending.par || {}; aimedAtMe = par.target === j || par.from === j || par.to === j; }
    else aimedAtMe = ctx.item.kind === 'steal' && ctx.item.target === j;
    if (!(ownerLead || aimedAtMe)) return null;
    const pick = this.reactiveTakedowns(j)[0];
    if (!pick) return null;
    const req = { card: pick };
    if (this.takedownKind(pick) === 'distribute') { const o = this.thirdPlayers(j, ctx.ownerIdx); if (o.length) req.target = randItem(o); }
    return req;
  }

  // ---- Colour turns: 1 action, OR 1 Industry, OR 1 action + 1 Industry of the SAME colour, OR a 3-action set (forges an Industry) ----
  colorTurnError(kind, ministry) {
    if (this.turnAct || this.turnInd || this.turnSet) return 'One play per turn: an action, an Industry, or a set';
    return null;
  }

  noteColorPlay(kind, ministry) {
    if (kind === 'set') { this.turnSet = true; return; }
    if (kind === 'act') this.turnAct = true; else this.turnInd = true;
    if (!this.turnColor) this.turnColor = ministry;
  }

  legalPlayExists(i) {
    const p = this.pl[i];
    if (!p || !p.alive || this.countedHand(p).length < 2) return false;
    const acts = {};
    for (const c of new Set(p.hand)) {
      const spec = CARDS[c];
      if (!spec || spec.takedown) continue;
      const kind = spec.kind === 'biz' ? 'ind' : 'act';
      if (!this.colorTurnError(kind, spec.ministry)) return true;
    }
    if (!this.turnAct && !this.turnInd && !this.turnSet) {
      for (const c of p.hand) if (CARDS[c] && CARDS[c].kind === 'act' && !CARDS[c].takedown) acts[CARDS[c].ministry] = (acts[CARDS[c].ministry] || 0) + 1;
      const mine = this.ownedMinistries(p);
      if (Object.entries(acts).some(([m, n]) => n >= 3 || (n >= 2 && mine.has(m)))) return true;
    }
    return false;
  }

  _handleAction(pid, req) {
    if (this.phase !== 'playing') return { ok: false, error: 'Game not active' };
    if (this.pending || this.tdStack.length) return { ok: false, error: 'Waiting for counter decision' };
    const i = this.cur;
    const p = this.pl[i];
    if (p.id !== pid) return { ok: false, error: 'Not your turn' };

    const { eff, card, par = {} } = req;

    if (CARDS[card] && CARDS[card].takedown) return { ok: false, error: 'Takedowns are played any time with the Takedown button (they need the matching Industry)' };

    if (this.cfg.color_turns && eff !== 'trap') {
      const kind = eff === 'meld' ? 'set' : (eff === 'found' ? 'ind' : 'act');
      const ministry = kind === 'set' ? (par.cards && CARDS[par.cards[0]] ? CARDS[par.cards[0]].ministry : null) : (CARDS[card] ? CARDS[card].ministry : null);
      const err = this.colorTurnError(kind, ministry);
      if (err) return { ok: false, error: err };
      if (kind === 'set' && (par.cards || []).some(x => !CARDS[x] || CARDS[x].kind !== 'act' || CARDS[x].takedown)) return { ok: false, error: 'A set is made of 3 action cards of one colour' };
    }

    // Combine 2 businesses
    if (eff === 'combine') {
      if (!this.cfg.biz_combine || this.playsLeft <= 0 || p.biz.length < 2) return { ok: false, error: 'Cannot combine' };
      const b1 = par.b1 || p.biz[0];
      const b2 = par.b2 || p.biz[1];
      if (!removeOne(p.biz, b1) || !removeOne(p.biz, b2)) return { ok: false, error: 'Invalid businesses' };
      this.discard.push(b1, b2);
      p.mega += 1;
      this.playsLeft -= 1;
      this.recordPlay(p, [b1, b2], 'Merged → Conglomerate', 'good');
      this.addLog(`${p.name} merged ${b1} + ${b2} into a CONGLOMERATE (+1 play/turn)!`, 'good');
      this.checkCleanout(i);
      this.emit();
      this.autoEndTurnIfDone();
      this.scheduleBotIfNeeded();
      return { ok: true };
    }

    // Meld 2/3/4 of a kind (Ministry or Affiliation)
    if (eff === 'meld') {
      if (!this.cfg.set_play || this.playsLeft <= 0) return { ok: false, error: 'Cannot play set' };
      const cards = par.cards || [];
      const setMin = this.cfg.set_min || 2, setMax = this.cfg.set_max || 4;
      if (cards.length < setMin || cards.length > setMax) return { ok: false, error: setMin === setMax ? `A set is exactly ${setMin} cards` : `Sets must be ${setMin} to ${setMax} cards` };
      if (this.cfg.ministry_win && cards.length === 2) {
        const m2 = CARDS[cards[0]] ? CARDS[cards[0]].ministry : null;
        if (!m2 || !this.ownedMinistries(p).has(m2)) return { ok: false, error: `A 2-card set only works for a colour whose Industry you already own (it forges your second copy: a pair). Otherwise use 3 cards.` };
      }
      if (this.countedHand(p).length - cards.length < 1) return { ok: false, error: 'Must keep at least 1 non-Takedown card in hand' };
      // Check shed cap in Cleanout
      if ((!this.cfg.two_stage || p.cleanout) && (this.startHand - (p.hand.length - cards.length)) > this.cfg.shed_cap) {
        return { ok: false, error: `Cleanout shed limit is ${this.cfg.shed_cap} cards/turn` };
      }
      if (cards.some(x => CARDS[x] && CARDS[x].takedown)) return { ok: false, error: 'Takedown cards cannot be part of a set: they are played free, in response, with the matching Industry' };
      // Verify ownership
      const copy = [...p.hand];
      for (const x of cards) {
        if (!removeOne(copy, x)) return { ok: false, error: 'Missing card in hand' };
      }
      const sameMin = cards.every(x => CARDS[x].ministry === CARDS[cards[0]].ministry);
      if (!sameMin) return { ok: false, error: 'Set cards must share the same Ministry color!' };

      for (const x of cards) { removeOne(p.hand, x); this.discard.push(x); }
      this.playsLeft -= 1;
      this.lastCard = cards[0];
      this.lastTag = CARDS[cards[0]].tag;
      const label = sameMin ? `Ministry of ${CARDS[cards[0]].ministry}` : CARDS[cards[0]].affil;
      this.recordPlay(p, cards, `${cards.length}-Set (${label})`, 'set');
      this.addLog(`${p.name} played a ${cards.length}-of-a-kind SET (${label})!`, 'good');

      const vq = this.victims('meld', par);
      this.startResolution(i, cards[0], 'meld', par, vq);
      return { ok: true };
    }

    // Free once-per-turn MediaCo card cycle (discard 1, draw 1 fresh card!)
    if (eff === 'media_cycle') {
      if (this.mediaUsedThisTurn) return { ok: false, error: 'Already used MediaCo cycle this turn' };
      if (!this.powers(i).includes('media_cycle')) return { ok: false, error: 'You need MediaCo to cycle a card' };
      if (!par.dropCard || !p.hand.includes(par.dropCard)) return { ok: false, error: 'Choose a card to cycle' };
      removeOne(p.hand, par.dropCard);
      this.discard.push(par.dropCard);
      this.mediaUsedThisTurn = true;
      this.drawCard(i);
      this.recordPlay(p, [par.dropCard], 'MediaCo Cycle (Free)', 'good');
      this.addLog(`${p.name} used MediaCo to cycle 1 card for a fresh draw!`, 'good');
      this.checkInstantWin();
      this.emit(); this.autoEndTurnIfDone(); this.scheduleBotIfNeeded();
      return { ok: true };
    }

    // Standard single-card play
    if (!card || !p.hand.includes(card)) return { ok: false, error: 'Card not in hand' };
    if (this.countedHand(p).length < 2) return { ok: false, error: 'Cannot play your last card' };

    const spec = CARDS[card];
    const free = eff !== 'trap' && this.isFreeCombo(i, card);
    if (!free && this.playsLeft <= 0) return { ok: false, error: 'No plays left' };

    // Cleanout shed cap check
    let extraSpend = 0;
    if (eff === 'found' && this.cfg.found_cost > 0) extraSpend = 1;
    if (eff === 'buyout' || eff === 'gift') extraSpend = 1;
    if (eff === 'means' && !this.deck.length && !this.discard.length) return { ok: false, error: 'The deck is empty' };
    if (eff === 'migrate') {
      const rvs = this.rivals(i), most = Math.max(...rvs.map(r => this.pl[r].biz.length));
      if (most < 1) return { ok: false, error: 'No rival has an Industry yet' };
      if (!rvs.includes(par.target) || this.pl[par.target].biz.length < most) return { ok: false, error: 'Migration must target the rival with the most Industries' };
    }
    if (eff === 'hoard') {
      const rvs = this.rivals(i), most = Math.max(...rvs.map(r => this.pl[r].hand.length));
      if (!rvs.includes(par.target) || this.pl[par.target].hand.length < most) return { ok: false, error: "Hoarder's Tax must target a rival holding the most cards" };
      if (this.pl[par.target].hand.length < 2) return { ok: false, error: 'They only have 1 card' };
    }
    if ((!this.cfg.two_stage || p.cleanout) && eff !== 'swap') {
      const projected = p.hand.length - 1 - extraSpend;
      if (this.startHand - projected > this.cfg.shed_cap) {
        return { ok: false, error: `Cleanout shed limit is ${this.cfg.shed_cap} cards/turn` };
      }
    }

    // Validate move-specific requirements
    if (eff === 'draw2' && this.cfg.no_draw2) return { ok: false, error: 'Bail is a counter only' };
    if (eff === 'trap') {
      const cap = this.cfg.trap_max + (this.powers(i).includes('trap_slot') ? 1 : 0);
      if (this.trapUsedThisTurn) return { ok: false, error: 'Already set a Trap this turn' };
      if (p.traps.length >= cap) return { ok: false, error: 'Trap slots full' };
      removeOne(p.hand, card);
      p.traps.push(card);
      this.trapUsedThisTurn = true; // Free bonus action — encourages bluffing & trap mind-games!
      this.recordPlay(p, ['__TRAP__'], 'Set Face-Down Trap (FREE)', 'trap');
      this.addLog(`${p.name} secretly set a face-down Trap!`, 'info');
      this.emit(); this.autoEndTurnIfDone(); this.scheduleBotIfNeeded();
      return { ok: true };
    }

    if (eff === 'enact') {
      if (spec.kind !== 'reg' || this.regs.includes(card)) return { ok: false, error: 'Regulation already active' };
      removeOne(p.hand, card);
      this.regs.push(card);
      if (this.regs.length > this.cfg.max_regs) {
        const old = this.regs.shift();
        this.discard.push(old);
        this.addLog(`Old regulation ${old} was pushed out!`, 'reg');
      }
      if (free) this.freeUsed += 1; else this.playsLeft -= 1;
      this.lastCard = card; this.lastTag = spec.tag;
      this.recordPlay(p, [card], 'Enacted Regulation', 'reg');
      this.addLog(`${p.name} enacted REGULATION: ${card}!`, 'reg');
      if (spec.power === 'reg_antitrust') {
        const cap = Math.max(1, (this.cfg.biz_max || 99) - 1);
        for (const q of this.pl) {
          if (q.alive && q.biz.length > cap) {
            const lost = q.biz.pop();
            this.discard.push(lost);
            this.addLog(`Antitrust forced ${q.name} to discard ${lost}!`, 'reg');
          }
        }
      }
      this.emit(); this.autoEndTurnIfDone(); this.scheduleBotIfNeeded();
      return { ok: true };
    }

    if (eff === 'found') {
      if (spec.kind !== 'biz') return { ok: false, error: 'Not a business' };
      if (this.foundedThisTurn && this.cfg.ministry_win) return { ok: false, error: 'Limit: 1 Business founded per turn' };
      const costCard = par.costCard;
      if (this.cfg.found_cost > 0) {
        if (!costCard || p.hand.length < 3) return { ok: false, error: 'Need 1 extra card to discard (and keep 1)' };
        const tmp = [...p.hand];
        if (!removeOne(tmp, card) || !removeOne(tmp, costCard)) return { ok: false, error: 'Invalid discard card' };
        removeOne(p.hand, card);
        removeOne(p.hand, costCard);
        this.discard.push(costCard);
      } else {
        removeOne(p.hand, card);
      }
      p.biz.push(card);
      this.foundedThisTurn = true;
      if (free) this.freeUsed += 1; else this.playsLeft -= 1;
      this.lastCard = card; this.lastTag = spec.tag;
      this.recordPlay(p, [card], `Founded Business${free ? ' ⚡' : ''}`, 'good');
      this.addLog(`${p.name} founded ${card}${free ? ' (FREE COMBO!)' : ''}!`, 'good');
      if (this.regPowers().includes('reg_censor')) {
        this.addLog(`Censorship triggers: ${p.name} draws +1 card.`, 'reg');
        this.drawCard(i);
      }
      this.checkCleanout(i);
      this.checkInstantWin();
      this.emit(); this.autoEndTurnIfDone(); this.scheduleBotIfNeeded();
      return { ok: true };
    }

    // Validate target for targeted action cards so missing/invalid targets never silently burn a card!
    if (['buyout', 'nation', 'gift', 'audit', 'purge', 'swap', 'bribe'].includes(eff)) {
      if (par.target === undefined || par.target === null || !this.pl[par.target] || !this.pl[par.target].alive || par.target === i) {
        return { ok: false, error: 'Select a valid rival target' };
      }
      if ((eff === 'buyout' || eff === 'nation') && this.pl[par.target].biz.length === 0 && this.pl[par.target].traps.length === 0) {
        return { ok: false, error: 'Target has no Industries to hit' };
      }
    }

    // Action cards (Buyout steals directly without an extra discard tax!)
    removeOne(p.hand, card); this.discard.push(card);

    if (free) this.freeUsed += 1; else this.playsLeft -= 1;
    this.lastCard = card; this.lastTag = spec.tag;
    const tIdx = par.target !== undefined ? par.target : (par.from !== undefined ? par.from : null);
    if (eff === 'redis_biz' && (par.from === undefined || par.from === null)) {
      // Auto-pick the richest Business owner (preferring unshielded on tie) & poorest Ministry player (preferring caster on tie)!
      const withBiz = this.rivals(i).filter(r => this.pl[r].biz.length > 0)
        .sort((a, b) =>
          (this.ownedMinistries(this.pl[b]).size - this.ownedMinistries(this.pl[a]).size) ||
          (this.pl[b].biz.length - this.pl[a].biz.length) ||
          ((this.pl[a].biz.includes('Lobbyists') && !this.pl[a].sh_biz ? 1 : 0) - (this.pl[b].biz.includes('Lobbyists') && !this.pl[b].sh_biz ? 1 : 0))
        );
      if (withBiz.length) {
        par.from = withBiz[0];
        const candidates = this.aliveIndices().filter(k => k !== par.from)
          .sort((a, b) =>
            (this.ownedMinistries(this.pl[a]).size - this.ownedMinistries(this.pl[b]).size) ||
            (this.pl[a].biz.length - this.pl[b].biz.length) ||
            ((a === i ? 0 : 1) - (b === i ? 0 : 1))
          );
        par.to = candidates.length ? candidates[0] : i;
      }
    }
    const finalTIdx = par.target !== undefined ? par.target : (par.from !== undefined ? par.from : tIdx);
    const tName = finalTIdx !== null && this.pl[finalTIdx] ? ` → ${this.pl[finalTIdx].name}` : '';
    this.recordPlay(p, [card], `${eff === 'redis_biz' ? 'REDISTRIBUTE' : eff.toUpperCase()}${tName}${free ? ' ⚡' : ''}`, 'play', finalTIdx);
    this.addLog(`${p.name} played ${card}${free ? ' (FREE COMBO!)' : ''}!`, 'info');

    const vq = this.victims(eff, par);
    this.startResolution(i, card, eff, par, vq);
    return { ok: true };
  }

  startResolution(actorIdx, card, eff, par, vq) {
    this.pending = { actorIdx, card, eff, par: { ...par }, vq: [...vq], cancelled: false, current: null };
    this.continueResolution();
  }

  continueResolution() {
    const pend = this.pending;
    if (!pend) return;

    // Takedown window: every rival holding a usable reactive Takedown gets one chance, in seat order, before victims answer.
    if (this.cfg.takedowns && !pend.tdDone && !pend.cancelled) {
      if (!pend.td) pend.td = { queue: this.askersAfter(pend.actorIdx), current: null };
      while (pend.td.queue.length && !pend.cancelled) {
        const j = pend.td.queue[0];
        if (this.isAuto(this.pl[j])) {
          pend.td.current = j;
          const req = this.botTakedownReq(j);
          if (req) { const r = this.playTakedown(j, req); if (r.ok) return; }
          pend.td.queue.shift(); pend.td.current = null;
          continue;
        }
        pend.td.current = j;
        this.tdSince = Date.now();
        this.emit();
        return;
      }
      pend.td.current = null;
      pend.tdDone = true;
    }

    while (pend.vq.length > 0 && !pend.cancelled) {
      const [vIdx, cat] = pend.vq.shift();
      if (!this.pl[vIdx] || !this.pl[vIdx].alive) continue;

      const blockedBy = this.shieldBlocks(vIdx, cat, pend.eff);
      if (blockedBy) {
        pend.cancelled = true;
        this.addLog(`${this.pl[vIdx].name}'s ${blockedBy} automatically blocked ${pend.card}!`, 'good');
        break;
      }

      const opts = this.getDefenseOptions(pend.actorIdx, vIdx, cat, pend.eff);
      if (opts.length === 0) continue;

      if (this.isAuto(this.pl[vIdx])) {
        // Bot decides immediately
        const choice = this.botChooseDefense(vIdx, pend.eff, opts);
        if (choice) {
          this.applyDefenseChoice(vIdx, cat, choice);
          if (pend.cancelled) break;
        }
        continue;
      }

      // Pause for human victim to choose Counter / Redirect / Pass!
      pend.current = { vIdx, cat, opts };
      this.defSince = Date.now();
      this.emit();
      return;
    }

    // Done checking victims
    const { actorIdx, eff, par, cancelled } = pend;
    this.pending = null;
    if (!cancelled) {
      this.applyEffect(actorIdx, eff, par);
    }
    this.checkCleanout(actorIdx);
    this.checkInstantWin();
    this.emit();
    this.autoEndTurnIfDone();
    this.scheduleBotIfNeeded();
  }

  handleDefend(pid, decision) {
    if (!this.pending || !this.pending.current) return { ok: false, error: 'No pending defense' };
    const { vIdx, cat, opts } = this.pending.current;
    if (this.pl[vIdx].id !== pid) return { ok: false, error: 'Not the target' };

    if (decision && decision.pass) {
      this.pending.current = null;
      this.continueResolution();
      return { ok: true };
    }

    const match = opts.find(o => o.src === decision.src && o.card === decision.card && o.kind === decision.kind && (o.kind !== 'redir' || o.newTarget === decision.newTarget));
    if (!match) return { ok: false, error: 'Invalid counter choice' };

    this.applyDefenseChoice(vIdx, cat, match);
    this.pending.current = null;
    this.continueResolution();
    return { ok: true };
  }

  applyDefenseChoice(vIdx, cat, choice) {
    const pv = this.pl[vIdx];
    if (choice.src === 'hand') removeOne(pv.hand, choice.card);
    else removeOne(pv.traps, choice.card);
    this.discard.push(choice.card);
    if (choice.src === 'hand' && this.cfg.counter_draw) {
      const got = this.dealHand(1);
      if (got.length) { pv.hand.push(...got); this.addLog(`${pv.name} draws a replacement card.`, 'info'); }
    }

    if (choice.kind === 'cancel') {
      this.pending.cancelled = true;
      this.recordPlay(pv, [choice.card], `COUNTERED ${this.pending.card}!`, 'counter');
      this.addLog(`${pv.name} COUNTERED with ${choice.card}${choice.src === 'trap' ? ' (TRAP!)' : ''}!`, 'good');
    } else if (choice.kind === 'redir') {
      this.pending.par.target = choice.newTarget;
      this.pending.vq.unshift([choice.newTarget, cat]);   // the new victim gets their own shield check and defence window
      if (this.pending.eff === 'redis_biz') this.pending.par.from = choice.newTarget;
      this.recordPlay(pv, [choice.card], `REDIRECTED → ${this.pl[choice.newTarget].name}`, 'counter');
      this.addLog(`${pv.name} REDIRECTED ${this.pending.card} to ${this.pl[choice.newTarget].name} using ${choice.card}!`, 'good');
      const blockedBy = this.shieldBlocks(choice.newTarget, cat, this.pending.eff);
      if (blockedBy) {
        this.pending.cancelled = true;
        this.addLog(`${this.pl[choice.newTarget].name}'s ${blockedBy} automatically blocked the redirected ${this.pending.card}!`, 'good');
      }
    }
  }

  applyEffect(i, eff, par) {
    const me = this.pl[i];
    if (eff === 'gift') {
      const t = this.pl[par.target];
      if (t && t.alive && removeOne(me.hand, par.giftCard)) {
        t.hand.push(par.giftCard);
        if (this.deck.length) this.drawCard(par.target);
        this.addLog(`${me.name} dumped a card on ${t.name} AND forced them to draw +1!`, 'info');
      }
    } else if (eff === 'redis_biz') {
      const from = this.pl[par.from], to = this.pl[par.to];
      if (from && to && from.alive && to.alive && from.biz.length) {
        const toMins = this.ownedMinistries(to);
        const wantIdx = from.biz.findIndex(b => CARDS[b] && !toMins.has(CARDS[b].ministry));
        const b = wantIdx >= 0 ? from.biz.splice(wantIdx, 1)[0] : popRand(from.biz);
        to.biz.push(b);
        this.addLog(`${me.name} REDISTRIBUTED ${from.name}'s ${b} to ${to.name}!`, 'phase');
        const toWin = this.checkWinCondition(to);
        if (toWin && this.phase === 'playing') this.triggerWin(par.to, toWin);
      } else {
        this.addLog(`${me.name} played Redistribute (no rival Industries to redistribute).`, 'info');
      }
    } else if (eff === 'redis') {
      const a = this.pl[par.from], b = this.pl[par.to];
      if (a && b && a.alive && b.alive && a.hand.length) {
        b.hand.push(popRand(a.hand));
        this.addLog(`${me.name} redistributed 1 card from ${a.name} to ${b.name}.`, 'info');
        this.killCheck(par.from, i);
      }
    } else if (eff === 'hoard') {
      const t = this.pl[par.target];
      if (t && t.alive) {
        let n = 0;
        while (n < 2 && t.hand.length > 1) { this.discard.push(popRand(t.hand)); n++; }
        this.addLog(`${me.name} taxed ${t.name}'s hoard: ${t.name} discarded ${n} card${n === 1 ? '' : 's'}!`, 'danger');
      }
    } else if (eff === 'seize') {
      const t = this.pl[par.target];
      if (t && t.hand.length) {
        me.hand.push(popRand(t.hand));
        this.addLog(eff === 'hoard' ? `${me.name} taxed ${t.name}'s hoard: took 1 card!` : `${me.name} seized 1 card from ${t.name}.`, 'info');
        this.killCheck(par.target, i);
      }
    } else if (eff === 'jail') {
      const t = this.pl[par.target];
      if (t && t.hand.length) {
        t.gulag.push(popRand(t.hand));
        this.addLog(`${me.name} sent 1 of ${t.name}'s cards to the Gulag!`, 'info');
        this.killCheck(par.target, i);
      }
    } else if (eff === 'purge') {
      const t = this.pl[par.target];
      if (t && t.alive && t.hand.length <= 2) {
        this.addLog(`${me.name} PURGED frontrunner ${t.name} — forced to draw 3 cards!`, 'danger');
        for (let k = 0; k < 3; k++) if (t.alive && this.phase === 'playing') this.drawCard(par.target);
      }
    } else if (eff === 'nation') {
      const t = this.pl[par.target];
      if (t) {
        if (t.biz.length) {
          const b = popRand(t.biz);
          this.discard.push(b);
          this.addLog(`${me.name} slapped TARIFFS on ${t.name}'s ${b} — smashed it and forced them to draw 2 cards!`, 'danger');
          for (let k = 0; k < 2; k++) if (t.alive && this.phase === 'playing') this.drawCard(par.target);
        } else if (t.traps.length) {
          this.discard.push(popRand(t.traps));
          this.addLog(`${me.name} slapped TARIFFS on ${t.name}'s Trap!`, 'info');
        }
      }
    } else if (eff === 'repeal') {
      if (this.regs.length) {
        const old = this.regs.shift();
        this.discard.push(old);
        this.addLog(`${me.name} REPEALED regulation ${old}!`, 'reg');
      }
    } else if (eff === 'strike') {
      this.struck[par.target] = i;
      this.extraDraw[par.target] = (this.extraDraw[par.target] || 0) + 1;
      this.addLog(`${me.name} called a GENERAL STRIKE on ${this.pl[par.target].name} (Businesses shut down + forced +1 draw next turn)!`, 'info');
    } else if (eff === 'peek') {
      const top3 = this.deck.slice(-3).reverse();
      if (!this.isAuto(me)) {
        this.peekState = { playerIdx: i, cards: top3 };
        this.addLog(`${me.name} ran State Surveillance — peeking at the top ${top3.length} cards of the deck!`, 'good');
      } else {
        // Bot peeks: if a bomb is in top 2, leave it for next player!
        const hasBombTop = top3.slice(0, 2).some(x => x === 'CRISIS:austerity');
        if (!hasBombTop && Math.random() < 0.35) {
          shuffle(this.deck);
          this.addLog(`${me.name} peeked at the deck and SHUFFLED it!`, 'info');
        } else {
          this.addLog(`${me.name} peeked at the top 3 cards and smiled menacingly...`, 'info');
        }
      }
    } else if (eff === 'audit') {
      const t = this.pl[par.target];
      if (t && t.alive) {
        this.addLog(`${me.name} hit ${t.name} with an EMERGENCY AUDIT — forced to draw 2 ${this.cfg.austerity_n > 0 ? 'from the Bomb deck' : 'cards'}!`, 'danger');
        for (let k = 0; k < 2; k++) {
          if (t.alive && this.phase === 'playing') this.drawCard(par.target);
        }
      }
    } else if (eff === 'draw2') {
      for (let k = 0; k < 2; k++) if (me.alive && this.phase === 'playing') this.drawCard(i);
    } else if (eff === 'bail') {
      if (me.gulag.length) {
        const c = popRand(me.gulag);
        me.hand.push(c);
        this.addLog(`${me.name} bailed a card out of the Gulag.`, 'info');
      }
    } else if (eff === 'buyout') {
      const t = this.pl[par.target];
      if (t && t.biz.length) {
        // Smartly steal a Ministry Industry the buyer doesn't own yet (if available)!
        const myMins = this.ownedMinistries(me);
        const wantIdx = t.biz.findIndex(b => CARDS[b] && !myMins.has(CARDS[b].ministry));
        const b = wantIdx >= 0 ? t.biz.splice(wantIdx, 1)[0] : popRand(t.biz);
        me.biz.push(b);
        this.addLog(`${me.name} bought out ${t.name}'s ${b} (${CARDS[b]?.ministry || ''})!`, 'good');
      }
    } else if (eff === 'means') {
      this.refillDeckIfEmpty();
      const top3 = this.deck.slice(-3).reverse();
      if (!this.isAuto(me)) {
        this.peekState = { playerIdx: i, cards: top3 };
        this.addLog(`${me.name} seized the MEANS OF PRODUCTION: peeking at the top ${top3.length} cards to rearrange them!`, 'good');
      } else {
        // Bot: hide cards the next players would love (missing Industries) at the bottom of the three.
        const need = this.ownedMinistries(me);
        const good = x => CARDS[x] && CARDS[x].kind === 'biz' && !need.has(CARDS[x].ministry) ? 1 : 0;
        const ordered = [...top3].sort((x, y) => good(x) - good(y));   // useful-to-me last, junk first
        this.deck.splice(this.deck.length - top3.length, top3.length, ...[...ordered].reverse());
        this.addLog(`${me.name} seized the MEANS OF PRODUCTION and rearranged the top of the deck.`, 'info');
      }
    } else if (eff === 'migrate') {
      const t = this.pl[par.target];
      if (t && t.alive) {
        this.addLog(`${me.name} sent a MIGRATION wave: ${t.name} must take 2 cards!`, 'danger');
        for (let k = 0; k < 2; k++) if (t.alive && this.phase === 'playing') this.drawCard(par.target);
      }
    } else if (eff === 'bribe') {
      const t = this.pl[par.target];
      if (t && t.alive && t.hand.length && removeOne(me.hand, par.giftCard)) {
        t.hand.push(par.giftCard);
        me.hand.push(popRand(t.hand));
        this.addLog(`${me.name} bribed ${t.name} (swapped 1 card).`, 'info');
        this.killCheck(par.target, i);
      }
    } else if (eff === 'ipo') {
      if (removeOne(me.hand, par.bizCard)) {
        me.biz.push(par.bizCard);
        this.addLog(`${me.name} IPO'd ${par.bizCard} directly into play!`, 'good');
      }
    } else if (eff === 'swap') {
      const t = this.pl[par.target];
      if (t && t.alive) {
        [me.hand, t.hand] = [t.hand, me.hand];
        this.addLog(`${me.name} executed a HOSTILE TAKEOVER — swapped hands with ${t.name}!`, 'phase');
        this.killCheck(par.target, i);
        this.killCheck(i);
      }
    } else if (eff === 'dragnet') {
      const t = this.pl[par.target];
      if (t && t.traps.length) {
        this.discard.push(...t.traps);
        t.traps = [];
        this.addLog(`${me.name} ran a Dragnet, wiping ${t.name}'s Traps!`, 'info');
      }
    } else if (eff === 'meld') {
      const cards = par.cards || [];
      const k = cards.length;
      if (k >= 2) {
        // A set forges that Ministry's Industry for the setter: 3 cards for any colour, 2 cards for a second copy (a pair).
        const min = cards[0] && CARDS[cards[0]] ? CARDS[cards[0]].ministry : null;
        if (min) {
          // The set's own cards stay on the table as the Industry: pull them back out of the discard pile.
          for (const x of cards) removeOne(this.discard, x);
          const token = makeSetToken(min, cards);
          setCard(token);
          me.biz.push(token);
          this.addLog(`${k}-of-a-Kind SET! ${me.name} laid ${cards.join(' + ')} on the table as the ${min.toUpperCase()} Industry!`, 'phase');
        }
      }
    }
  }

  endTurn(pid) {
    if (this.phase !== 'playing' || this.pending || this.tdStack.length) return { ok: false, error: 'Cannot end turn now' };
    if (this.pl[this.cur].id !== pid) return { ok: false, error: 'Not your turn' };
    if (this.playsLeft === this.playsAllowed(this.cur)) this.pushAnim('skip', this.cur);   // ended the turn without playing
    this.advanceTurn();
    this.emit();
    this.scheduleBotIfNeeded();
    return { ok: true };
  }

  // ---- Bot AI ----
  botChooseDefense(vIdx, eff, opts) {
    const pv = this.pl[vIdx];
    if (eff === 'purge' || eff === 'swap' || eff === 'buyout' || eff === 'nation' || pv.hand.length <= 2) {
      return opts.find(o => o.kind === 'cancel') || opts[0];
    }
    return Math.random() < 0.35 ? opts[0] : null;
  }

  scheduleBotIfNeeded() {
    if (this.botTimer) { clearTimeout(this.botTimer); this.botTimer = null; }
    if (this.phase !== 'playing' || this.pending) return;
    const p = this.pl[this.cur];
    if (!this.isAuto(p)) return;
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      this.botStep();
    }, 850);
  }

  botStep() {
    if (this.phase !== 'playing' || this.pending) return;
    const i = this.cur;
    const p = this.pl[i];
    if (!this.isAuto(p)) return;

    const rv = this.rivals(i);
    if (this.playsLeft <= 0 && !p.hand.some(c => this.isFreeCombo(i, c))) {
      this.endTurn(p.id);
      return;
    }

    // 1. Purge any crowned 1-card rival!
    const crowned = rv.find(r => this.pl[r].hand.length === 1);
    if (crowned !== undefined && p.hand.includes('Purge') && p.hand.length >= 2) {
      if (this.handleAction(p.id, { eff: 'purge', card: 'Purge', par: { target: crowned } }).ok) return;
    }

    // 2. Combine 2 businesses if possible
    if (this.cfg.biz_combine && this.playsLeft > 0 && p.biz.length >= 2 && p.mega < 2) {
      if (this.handleAction(p.id, { eff: 'combine', par: { b1: p.biz[0], b2: p.biz[1] } }).ok) return;
    }

    // 3. In Hoarding: draw2, found biz, enact reg, or set trap
    if (this.cfg.two_stage && !p.cleanout) {
      for (const c of ['Propaganda', 'Lobby']) {
        if (p.hand.includes(c) && p.hand.length >= 2 && this.deck.length) {
          if (this.handleAction(p.id, { eff: 'draw2', card: c }).ok) return;
        }
      }
      const bizCard = p.hand.find(c => CARDS[c].kind === 'biz');
      if (bizCard && p.hand.length >= 3) {
        const other = p.hand.find(x => x !== bizCard);
        if (this.handleAction(p.id, { eff: 'found', card: bizCard, par: { costCard: other } }).ok) return;
      }
      const regCard = p.hand.find(c => CARDS[c].kind === 'reg' && !this.regs.includes(c));
      if (regCard && p.hand.length >= 2) {
        if (this.handleAction(p.id, { eff: 'enact', card: regCard }).ok) return;
      }
    }

    // 3a. Use MediaCo free card cycle once per turn to hunt missing Ministries!
    if (!this.mediaUsedThisTurn && this.powers(i).includes('media_cycle') && p.hand.length >= 2) {
      const myMins = this.ownedMinistries(p);
      const junk = p.hand.find(c => CARDS[c].kind !== 'biz' && CARDS[c].ctr === 'none' && myMins.has(CARDS[c].ministry));
      if (junk && this.handleAction(p.id, { eff: 'media_cycle', par: { dropCard: junk } }).ok) return;
    }

    // 3b. Build missing Ministry Industries first & steal/smash rival Industries!
    if (this.cfg.biz_cards && p.hand.length >= 2 && this.playsLeft > 0) {
      const myMins = this.ownedMinistries(p);
      const missingBiz = p.hand.find(c => CARDS[c].kind === 'biz' && !myMins.has(CARDS[c].ministry));
      const anyBiz = p.hand.find(c => CARDS[c].kind === 'biz');
      const bizCard = missingBiz || (p.biz.length < 4 ? anyBiz : null);
      if (bizCard && (this.cfg.found_cost === 0 || p.hand.length >= 3)) {
        const other = p.hand.find(x => x !== bizCard);
        if (this.handleAction(p.id, { eff: 'found', card: bizCard, par: this.cfg.found_cost ? { costCard: other } : {} }).ok) return;
      }
      if (p.hand.includes('Redistribute')) {
        const rich = rv.find(r => this.pl[r].biz.length >= 2) ?? rv.find(r => this.pl[r].biz.length > 0 && p.biz.length === 0);
        if (rich !== undefined && this.handleAction(p.id, { eff: 'redis_biz', card: 'Redistribute', par: {} }).ok) return;
      }
      if (p.hand.includes('Buyout')) {
        const bt = rv.find(r => this.pl[r].biz.some(b => !myMins.has(CARDS[b].ministry))) ?? rv.find(r => this.pl[r].biz.length > 0);
        if (bt !== undefined && this.handleAction(p.id, { eff: 'buyout', card: 'Buyout', par: { target: bt } }).ok) return;
      }
      if (p.hand.includes('Nationalize')) {
        const threat = [...rv].sort((a, b) => this.ownedMinistries(this.pl[b]).size - this.ownedMinistries(this.pl[a]).size).find(r => this.pl[r].biz.length > 0);
        if (threat !== undefined && this.handleAction(p.id, { eff: 'nation', card: 'Nationalize', par: { target: threat } }).ok) return;
      }
    }

    // 4. Play a 3-of-a-kind or 2-of-a-kind Ministry color set!
    if (this.cfg.set_play && this.playsLeft > 0) {
      const byM = {};
      for (const c of p.hand) {
        (byM[CARDS[c].ministry] = byM[CARDS[c].ministry] || []).push(c);
      }
      const groups = Object.values(byM).sort((a, b) => b.length - a.length);
      for (const g of groups) {
        const k = Math.min(g.length, 3);
        if (k >= 2 && p.hand.length - k >= 1) {
          const t = rv.length ? randItem(rv) : null;
          if (this.handleAction(p.id, { eff: 'meld', par: { cards: g.slice(0, k), target: t } }).ok) return;
        }
      }
    }

    // 5. Try useful action cards
    if (p.hand.length >= 2 && rv.length > 0) {
      const target = crowned !== undefined ? crowned : rv.sort((a, b) => this.pl[a].hand.length - this.pl[b].hand.length)[0];
      const regCard = p.hand.find(c => CARDS[c].kind === 'reg' && !this.regs.includes(c));
      if (regCard && this.handleAction(p.id, { eff: 'enact', card: regCard }).ok) return;

      const bizCard = p.hand.find(c => CARDS[c].kind === 'biz');
      if (bizCard && p.hand.length >= 3) {
        const other = p.hand.find(x => x !== bizCard);
        if (this.handleAction(p.id, { eff: 'found', card: bizCard, par: { costCard: other } }).ok) return;
      }

      for (const c of p.hand) {
        const act = CARDS[c].act;
        if (act === 'gift' && p.hand.length >= 3) {
          const other = p.hand.find(x => x !== c);
          if (this.handleAction(p.id, { eff: 'gift', card: c, par: { target, giftCard: other } }).ok) return;
        }
        if (act === 'means') {
          if (this.handleAction(p.id, { eff: 'means', card: c, par: {} }).ok) return;
        }
        if (act === 'hoard') {
          const big = [...rv].sort((x, y) => this.pl[y].hand.length - this.pl[x].hand.length)[0];
          if (big !== undefined && this.handleAction(p.id, { eff: 'hoard', card: c, par: { target: big } }).ok) return;
        }
        if (act === 'migrate') {
          const top = [...rv].sort((x, y) => this.pl[y].biz.length - this.pl[x].biz.length)[0];
          if (top !== undefined && this.handleAction(p.id, { eff: 'migrate', card: c, par: { target: top } }).ok) return;
        }


        if ((act === 'jail' || act === 'seize') && this.pl[target].hand.length >= 2) {
          if (this.handleAction(p.id, { eff: act, card: c, par: { target } }).ok) return;
        }
        if (act === 'purge') {
          const pt = rv.find(r => this.pl[r].hand.length <= 2);
          if (pt !== undefined && this.handleAction(p.id, { eff: 'purge', card: c, par: { target: pt } }).ok) return;
        }
        if (act === 'buyout') {
          const bt = rv.find(r => this.pl[r].biz.length > 0);
          if (bt !== undefined && this.handleAction(p.id, { eff: 'buyout', card: c, par: { target: bt } }).ok) return;
        }
        if (act === 'nation') {
          const bt = rv.find(r => this.pl[r].biz.length > 0 || this.pl[r].traps.length > 0);
          if (bt !== undefined && this.handleAction(p.id, { eff: 'nation', card: c, par: { target: bt } }).ok) return;
        }
        if (act === 'strike') {
          const bt = rv.find(r => this.pl[r].biz.length > 0) ?? rv[0];
          if (bt !== undefined && this.handleAction(p.id, { eff: 'strike', card: c, par: { target: bt } }).ok) return;
        }
        if (act === 'audit') {
          const bt = [...rv].sort((x, y) => this.pl[x].hand.length - this.pl[y].hand.length)[0];
          if (bt !== undefined && this.handleAction(p.id, { eff: 'audit', card: c, par: { target: bt } }).ok) return;
        }
        if (act === 'peek') {
          if (this.handleAction(p.id, { eff: 'peek', card: c, par: {} }).ok) return;
        }
        if (act === 'redis' && rv.length >= 2) {            // take from the biggest hand, give to the closest-to-1 rival
          const bySize = [...rv].sort((x, y) => this.pl[y].hand.length - this.pl[x].hand.length);
          const from = bySize.find(r => this.pl[r].hand.length >= 3);
          const to = [...rv].sort((x, y) => this.pl[x].hand.length - this.pl[y].hand.length).find(r => r !== from);
          if (from !== undefined && to !== undefined && this.handleAction(p.id, { eff: 'redis', card: c, par: { from, to } }).ok) return;
        }
        if (act === 'swap') {                                // trade my big hand for a clearly smaller one
          const sw = [...rv].sort((x, y) => this.pl[x].hand.length - this.pl[y].hand.length).find(r => this.pl[r].hand.length >= 2);
          if (sw !== undefined && p.hand.length - 1 >= this.pl[sw].hand.length + 2 && this.handleAction(p.id, { eff: 'swap', card: c, par: { target: sw } }).ok) return;
        }
        if (act === 'bribe' && p.hand.length >= 3) {
          const other = p.hand.find(x => x !== c);
          if (this.handleAction(p.id, { eff: 'bribe', card: c, par: { target, giftCard: other } }).ok) return;
        }
      }
      // Set a trap if slots open
      const trapCap = this.cfg.trap_max + (this.powers(i).includes('trap_slot') ? 1 : 0);
      if (this.playsLeft > 0 && p.traps.length < trapCap && p.hand.length >= 2) {
        if (this.handleAction(p.id, { eff: 'trap', card: p.hand[0] }).ok) return;
      }
    }

    this.endTurn(p.id);
  }

  // Finishing order for the podium: the winner, then survivors (fewest cards first), then the eliminated, latest out first.
  ranking() {
    if (this.phase !== 'ended' || this.winner === null) return [];
    const rest = this.pl.map((p, i) => i).filter(i => i !== this.winner && !this.outOrder.includes(i))
      .sort((a, b) => this.pl[a].hand.length - this.pl[b].hand.length);
    return [this.winner, ...rest, ...[...this.outOrder].reverse().filter(i => i !== this.winner)]
      .map(i => ({ idx: i, name: this.pl[i].name, cards: this.pl[i].hand.length, out: this.outOrder.includes(i) && i !== this.winner }));
  }

  // ---- Personalized Client View (hides private hands/traps) ----
  handleReinsert(pid, spot) {
    if (!this.pendingReinsert) return { ok: false, error: 'No bomb waiting to be planted' };
    const { playerIdx, card } = this.pendingReinsert;
    if (!this.pl[playerIdx] || this.pl[playerIdx].id !== pid) return { ok: false, error: 'Not your bomb to plant' };
    let offset = 0;
    if (spot === 'top') offset = 0;
    else if (spot === 'second') offset = 1;
    else if (spot === 'fourth') offset = 3;
    else offset = Math.floor(Math.random() * (Math.min(15, this.deck.length) + 1));
    const pos = Math.max(0, this.deck.length - offset);
    this.deck.splice(pos, 0, card);
    this.pendingReinsert = null;
    this.addLog(`${this.pl[playerIdx].name} secretly planted the Austerity Bomb back into the deck!`, 'crisis');
    this.emit();
    return { ok: true };
  }

  handlePeekAction(pid, doShuffle, order) {
    if (!this.peekState) return { ok: false };
    const { playerIdx, cards } = this.peekState;
    if (!this.pl[playerIdx] || this.pl[playerIdx].id !== pid) return { ok: false };
    if (Array.isArray(order) && order.length === cards.length) {
      const left = [...cards];
      if (!order.every(x => removeOne(left, x))) return { ok: false, error: 'That is not the same 3 cards' };
      this.peekState = null;
      this.deck.splice(this.deck.length - order.length, order.length, ...[...order].reverse());   // order is top-first
      this.addLog(`${this.pl[playerIdx].name} rearranged the top of the deck.`, 'info');
      this.emit();
      return { ok: true };
    }
    this.peekState = null;
    if (doShuffle) {
      shuffle(this.deck);
      this.addLog(`${this.pl[playerIdx].name} SHUFFLED the deck after peeking!`, 'info');
    } else {
      this.addLog(`${this.pl[playerIdx].name} left the top of the deck untouched...`, 'info');
    }
    this.emit();
    return { ok: true };
  }

  getViewFor(pid, lanUrl) {
    const meIdx = this.pl.findIndex(p => p.id === pid);
    return {
      lanUrl,
      phase: this.phase,
      cfg: this.cfg,
      lobby: [],
      mode: detectMode(this.cfg),
      setupOpen: this.setupOpen(),
      schema: SETTINGS,
      modeBlurb: MODE_BLURB,
      nextGameAt: this.nextGameAt,
      meQueued: meIdx < 0 && this.humans.has(pid),
      waitingNames: [...this.humans.values()].map(h => h.name),
      meIdx,
      cur: this.cur,
      turn: this.turn,
      deckCount: this.deck.length,
      discardTop: (this.flushSets(), this.discard.length) ? this.discard[this.discard.length - 1] : null,
      discardCount: this.discard.length,
      crises: this.crises,
      regs: this.regs,
      struck: this.struck,
      playsLeft: this.playsLeft,
      foundedThisTurn: this.foundedThisTurn,
      takedowns: (() => { const me = this.pl.findIndex(q => q.id === pid); return me >= 0 ? this.availableTakedowns(me) : []; })(),
      pendingTakedown: (() => { const me = this.pl.findIndex(q => q.id === pid); const cx = me >= 0 ? this.tdContext() : null; return (cx && cx.asker === me && !cx.cancelled) ? { actorName: this.pl[cx.ownerIdx].name, card: cx.card, eff: cx.type === 'item' ? 'takedown' : this.pending.eff, targetIdx: cx.type === 'pending' && this.pending.par ? (this.pending.par.target ?? null) : (cx.type === 'item' ? cx.item.target : null) } : null; })(),
      turnState: { act: this.turnAct, ind: this.turnInd, set: this.turnSet, color: this.turnColor },
      mediaUsedThisTurn: this.mediaUsedThisTurn,
      freeUsed: this.freeUsed,
      lastTag: this.lastTag,
      lastCard: this.lastCard,
      startHand: this.startHand,
      winner: this.winner,
      ranking: this.ranking(),
      how: this.how,
      lastEvent: this.lastEvent,
      tablePlays: this.tablePlays,
      animEvents: this.animEvents,
      log: this.log.slice(0, 25),
      pendingDefense: (this.pending && this.pending.current && this.pl[this.pending.current.vIdx].id === pid) ? {
        actorName: this.pl[this.pending.actorIdx].name,
        card: this.pending.card,
        eff: this.pending.eff,
        cat: this.pending.current.cat,
        opts: this.pending.current.opts,
      } : null,
      waitingOnDefense: (this.pending && this.pending.current) ? this.pl[this.pending.current.vIdx].name : null,
      pendingReinsert: (this.pendingReinsert && this.pl[this.pendingReinsert.playerIdx] && this.pl[this.pendingReinsert.playerIdx].id === pid) ? {
        card: this.pendingReinsert.card,
      } : null,
      peekCards: (this.peekState && this.pl[this.peekState.playerIdx] && this.pl[this.peekState.playerIdx].id === pid) ? this.peekState.cards : null,
      players: this.pl.map((p, idx) => ({
        idx,
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        away: !!p.auto && !p.isBot,
        alive: p.alive,
        cleanout: p.cleanout,
        handCount: p.hand.length,
        hand: idx === meIdx ? p.hand : null,
        biz: p.biz,
        ministries: [...this.ownedMinistries(p)],
        shieldUsed: !!p.sh_take,
        lobbyUsed: !!p.sh_biz,
        mega: p.mega,
        gulagCount: p.gulag.length,
        trapCount: p.traps.length,
        traps: idx === meIdx ? p.traps : null,
        hedged: p.hedged,
        struck: idx in this.struck,
        hasSetHold: this.hasSetHold(p),
      })),
    };
  }
}

module.exports = { CardGame, DEFAULT_CFG, SETTINGS, MODE_NAMES, modeCfg, detectMode };
