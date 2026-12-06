'use strict';
const { CARDS, CRISES } = require('./cards');

const DEFAULT_CFG = {
  hand: 6,
  deck_mult: 2,
  draw_n: 2,
  max_plays: 3,
  combo_max: 1,
  diff_combo: true,
  found_cost: 1,
  layoff_k: 1,
  protect: true,
  shed_cap: 2,
  lap: true,
  trap_max: 1,
  trap_no_exec: true,
  crown_vuln: true,
  kill_bounty: 2,
  two_stage: true,
  cleanout_biz: 3,
  cleanout_crises: 5,
  set_play: true,
  set_hold: true,
  biz_combine: true,
  reg: true,
  max_regs: 2,
  reinsert_top_k: 20,
  max_crises: 40,
  crisis_mix: [
    'austerity', 'austerity', 'austerity',
    'revolution', 'revolution',
    'leveling', 'leveling',
    'bubble', 'boom',
  ],
};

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
    this.cfg = { ...DEFAULT_CFG };
    this.phase = 'lobby'; // 'lobby' | 'playing' | 'ended'
    this.lobby = [];      // [{ id, name, isBot }]
    this.botCounter = 1;
    this.botTimer = null;
    this.resetState();
  }

  resetState() {
    if (this.botTimer) { clearTimeout(this.botTimer); this.botTimer = null; }
    this.pl = [];
    this.deck = [];
    this.discard = [];
    this.exile = [];
    this.regs = [];
    this.struck = {};
    this.crises = 0;
    this.turn = 0;
    this.cur = 0;
    this.playsLeft = 0;
    this.freeUsed = 0;
    this.lastTag = null;
    this.lastCard = null;
    this.startHand = 0;
    this.winner = null;
    this.how = null;
    this.pending = null; // { actorIdx, card, eff, par, free, victimsQueue, currentVictim, options }
    this.lastEvent = null; // banner for crises/wins
    this.tablePlays = []; // [{ playerName, isBot, cards, label, kind, ts }]
    this.log = [];
  }

  recordPlay(player, cards, label, kind = 'play') {
    this.tablePlays.unshift({
      playerName: player ? player.name : 'DECK',
      isBot: player ? player.isBot : false,
      cards: (cards || []).filter(Boolean),
      label,
      kind,
      ts: Date.now(),
    });
    if (this.tablePlays.length > 5) this.tablePlays.length = 5;
  }

  addLog(msg, kind = 'info') {
    this.log.unshift({ ts: Date.now(), msg, kind });
    if (this.log.length > 60) this.log.length = 60;
  }

  emit() {
    if (this.onChange) this.onChange();
  }

  // ---- Lobby ----
  join(pid, name) {
    const clean = String(name || 'Bureaucrat').trim().slice(0, 18) || 'Bureaucrat';
    let existing = this.lobby.find(p => p.id === pid);
    if (existing) {
      existing.name = clean;
      const inGame = this.pl.find(p => p.id === pid);
      if (inGame) inGame.name = clean;
    } else if (this.phase === 'lobby' && this.lobby.length < 6) {
      this.lobby.push({ id: pid, name: clean, isBot: false });
    }
    this.emit();
    return { ok: true, id: pid };
  }

  addBot() {
    if (this.phase !== 'lobby' || this.lobby.length >= 6) return { ok: false, error: 'Cannot add bot' };
    const botNames = ['Comrade Whiskers', 'CEO Barkley', 'Inspector Purr', 'Senator Woof', 'Clerk Mittens', 'Baron Fido'];
    const used = new Set(this.lobby.map(p => p.name));
    const name = botNames.find(n => !used.has(n)) || `Bot ${this.botCounter}`;
    this.lobby.push({ id: `bot_${this.botCounter++}`, name, isBot: true });
    this.emit();
    return { ok: true };
  }

  removeBot(id) {
    if (this.phase !== 'lobby') return { ok: false, error: 'Game already started' };
    this.lobby = this.lobby.filter(p => p.id !== id);
    this.emit();
    return { ok: true };
  }

  updateConfig(patch) {
    if (this.phase !== 'lobby') return { ok: false, error: 'Only editable in lobby' };
    for (const k of ['two_stage', 'reg', 'set_play', 'set_hold', 'biz_combine', 'crown_vuln', 'lap']) {
      if (k in patch) this.cfg[k] = Boolean(patch[k]);
    }
    for (const k of ['hand', 'cleanout_biz', 'cleanout_crises', 'max_regs', 'trap_max']) {
      if (k in patch) this.cfg[k] = Math.max(1, Math.min(10, Number(patch[k]) || this.cfg[k]));
    }
    this.emit();
    return { ok: true };
  }

  resetToLobby() {
    this.phase = 'lobby';
    this.resetState();
    this.emit();
    return { ok: true };
  }

  startGame() {
    if (this.lobby.length < 2) return { ok: false, error: 'Need at least 2 players (add bots!)' };
    this.resetState();
    this.phase = 'playing';

    this.pl = this.lobby.map(lp => ({
      id: lp.id,
      name: lp.name,
      isBot: lp.isBot,
      hand: [],
      biz: [],
      gulag: [],
      traps: [],
      mega: 0,
      alive: true,
      sh_take: false,
      sh_gift: false,
      sh_biz: false,
      hedged: false,
      cleanout: !this.cfg.two_stage,
    }));

    const real = [];
    for (const [name, spec] of Object.entries(CARDS)) {
      if (spec.kind === 'reg' && !this.cfg.reg) continue;
      const count = spec.copies * this.cfg.deck_mult;
      for (let i = 0; i < count; i++) real.push(name);
    }
    shuffle(real);

    for (const p of this.pl) {
      for (let i = 0; i < this.cfg.hand; i++) {
        if (real.length) p.hand.push(real.pop());
      }
    }

    const cr = this.cfg.crisis_mix.map(t => `CRISIS:${t}`);
    this.deck = shuffle([...real, ...cr]);
    this.cur = 0;
    this.addLog(`Game started! ${this.cfg.two_stage ? 'STAGE 1: HOARDING — Build businesses & assemble sets!' : 'Race to 1 card!'}`, 'phase');
    this.beginTurn(0);
    this.emit();
    this.scheduleBotIfNeeded();
    return { ok: true };
  }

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
  drawCard(i) {
    if (!this.deck.length) return false;
    const c = this.deck.pop();
    const p = this.pl[i];
    if (c.startsWith('CRISIS:')) {
      this.crises += 1;
      const kind = c.split(':')[1];
      const reins = this.resolveCrisis(i, kind);
      if (reins && this.crises < this.cfg.max_crises) {
        const topk = this.cfg.reinsert_top_k;
        const pos = Math.max(0, this.deck.length - Math.floor(Math.random() * (Math.min(topk, this.deck.length) + 1)));
        this.deck.splice(pos, 0, c);
        this.addLog(`Austerity Bomb reinserted into top ${topk} cards of the deck!`, 'crisis');
      }
      for (let k = 0; k < this.pl.length; k++) this.checkCleanout(k);
    } else {
      p.hand.push(c);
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
          this.exile.push(popRand(this.pl[j].biz));
          popped++;
        }
      }
      this.lastEvent = { kind: 'crisis', id: kind, title: info.name, desc: `${popped} Business(es) burst!` };
      this.addLog(`CRISIS: Market Bubble! ${popped} business(es) exiled.`, 'crisis');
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
    const p = this.pl[i];
    for (const [k, v] of Object.entries(this.struck)) {
      if (v === i) delete this.struck[k];
    }
    p.sh_take = false; p.sh_gift = false; p.sh_biz = false;
    this.freeUsed = 0;
    this.lastTag = null;
    this.lastCard = null;

    // Lap victory check
    if (this.cfg.lap && (!this.cfg.two_stage || p.cleanout) && p.hand.length === 1) {
      this.winner = i;
      this.how = 'lap';
      this.phase = 'ended';
      this.lastEvent = { kind: 'win', title: `${p.name} WINS!`, desc: 'Survived a full table lap on 1 card!' };
      this.addLog(`${p.name} survived the lap on 1 card and WINS!`, 'win');
      return;
    }

    // Empty deck reckon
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

    for (let d = 0; d < this.cfg.draw_n; d++) {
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
    this.addLog(`--- ${p.name}'s turn (${p.cleanout ? 'CLEANOUT' : 'HOARDING'}, ${p.hand.length} cards, ${this.playsLeft} play${this.playsLeft > 1 ? 's' : ''}) ---`, 'turn');
  }

  advanceTurn() {
    if (this.phase !== 'playing') return;
    const p = this.pl[this.cur];
    this.checkCleanout(this.cur);
    if (p.alive && p.hand.length === 1 && (!this.cfg.two_stage || p.cleanout)) {
      if (!this.cfg.lap) {
        this.winner = this.cur;
        this.how = 'one';
        this.phase = 'ended';
        this.lastEvent = { kind: 'win', title: `${p.name} WINS!`, desc: 'Reached 1 card!' };
        this.addLog(`${p.name} reached 1 card and WINS!`, 'win');
        return;
      } else {
        this.addLog(`${p.name} is CROWNED on 1 card! Survive 1 lap to win!`, 'phase');
      }
    }
    this.turn += 1;
    const next = this.leftOf(this.cur);
    this.beginTurn(next);
  }

  // ---- Victims & Defense ----
  victims(eff, par) {
    if (eff === 'gift') return [[par.target, 'gift']];
    if (eff === 'redis') return [[par.from, 'take'], [par.to, 'gift']];
    if (['seize', 'jail', 'purge', 'bribe', 'swap'].includes(eff)) return [[par.target, 'take']];
    if (['nation', 'strike', 'buyout', 'dragnet'].includes(eff)) return [[par.target, 'biz']];
    if (eff === 'meld' && par.target !== null && par.target !== undefined) return [[par.target, 'take']];
    return [];
  }

  shieldBlocks(v, cat) {
    const p = this.pl[v];
    const pw = this.powers(v);
    if (this.cfg.crown_vuln && p.hand.length === 1) return false;
    if (this.regPowers().includes('reg_curfew') && this.pl.some(q => q.alive && (q.cleanout || q.hand.length === 1))) {
      if (cat === 'take' || cat === 'gift') return false;
    }
    if (cat === 'take' && !p.sh_take && this.hasSetHold(p)) { p.sh_take = true; return '3-of-a-Kind Shield'; }
    if (cat === 'take' && pw.includes('shield_take') && !p.sh_take) { p.sh_take = true; return 'ShieldCo'; }
    if (cat === 'gift' && pw.includes('shield_gift') && !p.sh_gift) { p.sh_gift = true; return 'MediaCo'; }
    if (cat === 'biz' && pw.includes('shield_biz') && !p.sh_biz) { p.sh_biz = true; return 'Lobbyists'; }
    return false;
  }

  getDefenseOptions(actorIdx, vIdx, cat, eff) {
    const pv = this.pl[vIdx];
    const opts = [];
    const add = (src, c) => {
      const ctr = CARDS[c].ctr;
      if (ctr === cat) opts.push({ src, card: c, kind: 'cancel' });
      else if (ctr === 'redirect' && (cat === 'take' || cat === 'gift') && eff !== 'redis' && eff !== 'meld') {
        for (const r of this.rivals(actorIdx)) {
          if (r !== vIdx) opts.push({ src, card: c, kind: 'redir', newTarget: r });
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

  // ---- Player Action ----
  handleAction(pid, req) {
    if (this.phase !== 'playing') return { ok: false, error: 'Game not active' };
    if (this.pending) return { ok: false, error: 'Waiting for counter decision' };
    const i = this.cur;
    const p = this.pl[i];
    if (p.id !== pid) return { ok: false, error: 'Not your turn' };

    const { eff, card, par = {} } = req;

    // Combine 2 businesses
    if (eff === 'combine') {
      if (!this.cfg.biz_combine || this.playsLeft <= 0 || p.biz.length < 2) return { ok: false, error: 'Cannot combine' };
      const b1 = par.b1 || p.biz[0];
      const b2 = par.b2 || p.biz[1];
      if (!removeOne(p.biz, b1) || !removeOne(p.biz, b2)) return { ok: false, error: 'Invalid businesses' };
      this.exile.push(b1, b2);
      p.mega += 1;
      this.playsLeft -= 1;
      this.recordPlay(p, [b1, b2], 'Merged → Conglomerate', 'good');
      this.addLog(`${p.name} merged ${b1} + ${b2} into a CONGLOMERATE (+1 play/turn)!`, 'good');
      this.checkCleanout(i);
      this.emit();
      this.scheduleBotIfNeeded();
      return { ok: true };
    }

    // Meld 2/3/4 of a kind (Ministry or Affiliation)
    if (eff === 'meld') {
      if (!this.cfg.set_play || this.playsLeft <= 0) return { ok: false, error: 'Cannot play set' };
      const cards = par.cards || [];
      if (cards.length < 2 || cards.length > 4) return { ok: false, error: 'Sets must be 2, 3, or 4 cards' };
      if (p.hand.length - cards.length < 1) return { ok: false, error: 'Must keep at least 1 card in hand' };
      // Check shed cap in Cleanout
      if ((!this.cfg.two_stage || p.cleanout) && (this.startHand - (p.hand.length - cards.length)) > this.cfg.shed_cap) {
        return { ok: false, error: `Cleanout shed limit is ${this.cfg.shed_cap} cards/turn` };
      }
      // Verify ownership
      const copy = [...p.hand];
      for (const x of cards) {
        if (!removeOne(copy, x)) return { ok: false, error: 'Missing card in hand' };
      }
      const sameMin = cards.every(x => CARDS[x].ministry === CARDS[cards[0]].ministry);
      const sameAff = cards.every(x => CARDS[x].affil === CARDS[cards[0]].affil);
      if (!sameMin && !sameAff) return { ok: false, error: 'Cards must share a Ministry or Affiliation!' };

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

    // Standard single-card play
    if (!card || !p.hand.includes(card)) return { ok: false, error: 'Card not in hand' };
    if (p.hand.length < 2) return { ok: false, error: 'Cannot play your last card' };

    const spec = CARDS[card];
    const free = eff !== 'trap' && this.isFreeCombo(i, card);
    if (!free && this.playsLeft <= 0) return { ok: false, error: 'No plays left' };

    // Cleanout shed cap check
    let extraSpend = 0;
    if (eff === 'found' && this.cfg.found_cost > 0) extraSpend = 1;
    if (eff === 'buyout' || eff === 'gift' || eff === 'layoff') extraSpend = 1;
    if ((!this.cfg.two_stage || p.cleanout) && eff !== 'swap') {
      const projected = p.hand.length - 1 - extraSpend;
      if (this.startHand - projected > this.cfg.shed_cap) {
        return { ok: false, error: `Cleanout shed limit is ${this.cfg.shed_cap} cards/turn` };
      }
    }

    // Validate move-specific requirements
    if (eff === 'trap') {
      const cap = this.cfg.trap_max + (this.powers(i).includes('trap_slot') ? 1 : 0);
      if (p.traps.length >= cap) return { ok: false, error: 'Trap slots full' };
      removeOne(p.hand, card);
      p.traps.push(card);
      this.playsLeft -= 1;
      this.recordPlay(p, ['__TRAP__'], 'Set Face-Down Trap', 'trap');
      this.addLog(`${p.name} set a face-down Trap.`, 'info');
      this.emit(); this.scheduleBotIfNeeded();
      return { ok: true };
    }

    if (eff === 'enact') {
      if (spec.kind !== 'reg' || this.regs.includes(card)) return { ok: false, error: 'Regulation already active' };
      removeOne(p.hand, card);
      this.regs.push(card);
      if (this.regs.length > this.cfg.max_regs) {
        const old = this.regs.shift();
        this.exile.push(old);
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
            this.exile.push(lost);
            this.addLog(`Antitrust forced ${q.name} to exile ${lost}!`, 'reg');
          }
        }
      }
      this.emit(); this.scheduleBotIfNeeded();
      return { ok: true };
    }

    if (eff === 'found') {
      if (spec.kind !== 'biz') return { ok: false, error: 'Not a business' };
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
      if (free) this.freeUsed += 1; else this.playsLeft -= 1;
      this.lastCard = card; this.lastTag = spec.tag;
      this.recordPlay(p, [card], `Founded Business${free ? ' ⚡' : ''}`, 'good');
      this.addLog(`${p.name} founded ${card}${free ? ' (FREE COMBO!)' : ''}!`, 'good');
      if (this.regPowers().includes('reg_censor')) {
        this.addLog(`Censorship triggers: ${p.name} draws +1 card.`, 'reg');
        this.drawCard(i);
      }
      this.checkCleanout(i);
      this.emit(); this.scheduleBotIfNeeded();
      return { ok: true };
    }

    // Action cards
    if (eff === 'buyout') {
      if (!par.costCard || p.hand.length < 3) return { ok: false, error: 'Select a discard card for Buyout' };
      removeOne(p.hand, card); this.discard.push(card);
      removeOne(p.hand, par.costCard); this.discard.push(par.costCard);
    } else {
      removeOne(p.hand, card); this.discard.push(card);
    }

    if (free) this.freeUsed += 1; else this.playsLeft -= 1;
    this.lastCard = card; this.lastTag = spec.tag;
    const tName = par.target !== undefined && this.pl[par.target] ? ` → ${this.pl[par.target].name}` : '';
    this.recordPlay(p, [card], `${eff.toUpperCase()}${tName}${free ? ' ⚡' : ''}`, 'play');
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

    while (pend.vq.length > 0 && !pend.cancelled) {
      const [vIdx, cat] = pend.vq.shift();
      if (!this.pl[vIdx] || !this.pl[vIdx].alive) continue;

      const blockedBy = this.shieldBlocks(vIdx, cat);
      if (blockedBy) {
        pend.cancelled = true;
        this.addLog(`${this.pl[vIdx].name}'s ${blockedBy} automatically blocked ${pend.card}!`, 'good');
        break;
      }

      const opts = this.getDefenseOptions(pend.actorIdx, vIdx, cat, pend.eff);
      if (opts.length === 0) continue;

      if (this.pl[vIdx].isBot) {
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
    this.emit();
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

    if (choice.kind === 'cancel') {
      this.pending.cancelled = true;
      this.recordPlay(pv, [choice.card], `COUNTERED ${this.pending.card}!`, 'counter');
      this.addLog(`${pv.name} COUNTERED with ${choice.card}${choice.src === 'trap' ? ' (TRAP!)' : ''}!`, 'good');
    } else if (choice.kind === 'redir') {
      this.pending.par.target = choice.newTarget;
      this.recordPlay(pv, [choice.card], `REDIRECTED → ${this.pl[choice.newTarget].name}`, 'counter');
      this.addLog(`${pv.name} REDIRECTED ${this.pending.card} to ${this.pl[choice.newTarget].name} using ${choice.card}!`, 'good');
    }
  }

  applyEffect(i, eff, par) {
    const me = this.pl[i];
    if (eff === 'gift') {
      const t = this.pl[par.target];
      if (t && t.alive && removeOne(me.hand, par.giftCard)) {
        t.hand.push(par.giftCard);
        this.addLog(`${me.name} gifted a card to ${t.name}.`, 'info');
      }
    } else if (eff === 'redis') {
      const a = this.pl[par.from], b = this.pl[par.to];
      if (a && b && a.alive && b.alive && a.hand.length) {
        b.hand.push(popRand(a.hand));
        this.addLog(`${me.name} redistributed 1 card from ${a.name} to ${b.name}.`, 'info');
        this.killCheck(par.from, i);
      }
    } else if (eff === 'seize') {
      const t = this.pl[par.target];
      if (t && t.hand.length) {
        me.hand.push(popRand(t.hand));
        this.addLog(`${me.name} seized 1 card from ${t.name}.`, 'info');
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
      if (t && t.hand.length === 1) {
        t.gulag.push(t.hand.pop());
        this.addLog(`${me.name} PURGED ${t.name}'s last card!`, 'danger');
        this.killCheck(par.target, i);
      }
    } else if (eff === 'nation') {
      const t = this.pl[par.target];
      if (t) {
        if (t.biz.length) {
          const b = popRand(t.biz);
          this.exile.push(b);
          this.addLog(`${me.name} nationalized ${t.name}'s ${b}!`, 'info');
        } else if (t.traps.length) {
          this.exile.push(popRand(t.traps));
          this.addLog(`${me.name} nationalized ${t.name}'s Trap!`, 'info');
        }
      }
    } else if (eff === 'repeal') {
      if (this.regs.length) {
        const old = this.regs.shift();
        this.exile.push(old);
        this.addLog(`${me.name} REPEALED regulation ${old}!`, 'reg');
      }
    } else if (eff === 'strike') {
      this.struck[par.target] = i;
      this.addLog(`${me.name} called a STRIKE on ${this.pl[par.target].name}'s businesses!`, 'info');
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
        const b = popRand(t.biz);
        me.biz.push(b);
        this.addLog(`${me.name} bought out ${t.name}'s ${b}!`, 'good');
      }
    } else if (eff === 'layoff') {
      if (removeOne(me.hand, par.dropCard)) {
        this.discard.push(par.dropCard);
        this.addLog(`${me.name} laid off 1 card.`, 'info');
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
        this.exile.push(...t.traps);
        t.traps = [];
        this.addLog(`${me.name} ran a Dragnet, wiping ${t.name}'s Traps!`, 'info');
      }
    } else if (eff === 'meld') {
      const k = (par.cards || []).length;
      if (k === 2 && this.cfg.two_stage && !me.cleanout) {
        if (this.deck.length && !this.deck[this.deck.length - 1].startsWith('CRISIS:')) me.hand.push(this.deck.pop());
        const t = this.pl[par.target];
        if (t && t.hand.length) {
          me.hand.push(popRand(t.hand));
          this.killCheck(par.target, i);
        }
      } else if (k === 3 && par.target !== null && par.target !== undefined) {
        const t = this.pl[par.target];
        if (t && t.alive && this.deck.length && !this.deck[this.deck.length - 1].startsWith('CRISIS:')) {
          t.hand.push(this.deck.pop());
          this.addLog(`3-of-a-Kind! ${t.name} was forced to draw 1 card!`, 'good');
        }
      } else if (k >= 4) {
        if (this.cfg.two_stage) me.cleanout = true;
        for (const r of this.rivals(i)) {
          if (this.deck.length && !this.deck[this.deck.length - 1].startsWith('CRISIS:')) {
            this.pl[r].hand.push(this.deck.pop());
          }
        }
        this.addLog(`4-of-a-KIND! ${me.name} enters Cleanout and all rivals draw 1!`, 'phase');
      }
    }
  }

  endTurn(pid) {
    if (this.phase !== 'playing' || this.pending) return { ok: false, error: 'Cannot end turn now' };
    if (this.pl[this.cur].id !== pid) return { ok: false, error: 'Not your turn' };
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
    if (!p || !p.isBot) return;
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      this.botStep();
    }, 850);
  }

  botStep() {
    if (this.phase !== 'playing' || this.pending) return;
    const i = this.cur;
    const p = this.pl[i];
    if (!p || !p.isBot) return;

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

    // 4. Play a 3-of-a-kind or 2-of-a-kind set if in Cleanout (or 3+ in Hoarding)
    if (this.cfg.set_play && this.playsLeft > 0) {
      const byM = {}, byA = {};
      for (const c of p.hand) {
        (byM[CARDS[c].ministry] = byM[CARDS[c].ministry] || []).push(c);
        (byA[CARDS[c].affil] = byA[CARDS[c].affil] || []).push(c);
      }
      const groups = [...Object.values(byM), ...Object.values(byA)].sort((a, b) => b.length - a.length);
      for (const g of groups) {
        const k = Math.min(g.length, p.cleanout ? 2 : 3);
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
        if (act === 'layoff' && p.hand.length >= 3) {
          const other = p.hand.find(x => x !== c);
          if (this.handleAction(p.id, { eff: 'layoff', card: c, par: { dropCard: other } }).ok) return;
        }
        if ((act === 'jail' || act === 'seize') && this.pl[target].hand.length >= 2) {
          if (this.handleAction(p.id, { eff: act, card: c, par: { target } }).ok) return;
        }
        if (act === 'buyout' && p.hand.length >= 3) {
          const bt = rv.find(r => this.pl[r].biz.length > 0);
          const other = p.hand.find(x => x !== c);
          if (bt !== undefined && this.handleAction(p.id, { eff: 'buyout', card: c, par: { target: bt, costCard: other } }).ok) return;
        }
        if (act === 'nation') {
          const bt = rv.find(r => this.pl[r].biz.length > 0 || this.pl[r].traps.length > 0);
          if (bt !== undefined && this.handleAction(p.id, { eff: 'nation', card: c, par: { target: bt } }).ok) return;
        }
        if (act === 'strike') {
          const bt = rv.find(r => this.pl[r].biz.length > 0);
          if (bt !== undefined && this.handleAction(p.id, { eff: 'strike', card: c, par: { target: bt } }).ok) return;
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

  // ---- Personalized Client View (hides private hands/traps) ----
  getViewFor(pid, lanUrl) {
    const meIdx = this.pl.findIndex(p => p.id === pid);
    return {
      lanUrl,
      phase: this.phase,
      cfg: this.cfg,
      lobby: this.lobby,
      meIdx,
      cur: this.cur,
      turn: this.turn,
      deckCount: this.deck.length,
      discardTop: this.discard.length ? this.discard[this.discard.length - 1] : null,
      discardCount: this.discard.length,
      crises: this.crises,
      regs: this.regs,
      struck: this.struck,
      playsLeft: this.playsLeft,
      freeUsed: this.freeUsed,
      lastTag: this.lastTag,
      lastCard: this.lastCard,
      startHand: this.startHand,
      winner: this.winner,
      how: this.how,
      lastEvent: this.lastEvent,
      tablePlays: this.tablePlays,
      log: this.log.slice(0, 25),
      pendingDefense: (this.pending && this.pending.current && this.pl[this.pending.current.vIdx].id === pid) ? {
        actorName: this.pl[this.pending.actorIdx].name,
        card: this.pending.card,
        eff: this.pending.eff,
        cat: this.pending.current.cat,
        opts: this.pending.current.opts,
      } : null,
      waitingOnDefense: (this.pending && this.pending.current) ? this.pl[this.pending.current.vIdx].name : null,
      players: this.pl.map((p, idx) => ({
        idx,
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        alive: p.alive,
        cleanout: p.cleanout,
        handCount: p.hand.length,
        hand: idx === meIdx ? p.hand : null,
        biz: p.biz,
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

module.exports = { CardGame, DEFAULT_CFG };
