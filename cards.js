// Shared card & crisis definitions for both Node.js server and browser client.
(function (root) {
  const MINISTRIES = {
    peace:     { id: 'peace',     name: 'Ministry of Peace',     short: 'Peace',     color: '#1b6b7a', bg: '#d6eff3' },
    education: { id: 'education', name: 'Ministry of Education', short: 'Education', color: '#b57400', bg: '#fdf1cc' },
    love:      { id: 'love',      name: 'Ministry of Love',      short: 'Love',      color: '#b82442', bg: '#fcd9e0' },
    wealth:    { id: 'wealth',    name: 'Ministry of Wealth',    short: 'Wealth',    color: '#1c7c4a', bg: '#d5f2e1' },
  };

  const AFFILS = {
    oligarchy:   { id: 'oligarchy',   name: 'Oligarchy',   motto: 'We know better',   icon: '◆' },
    idiocracy:   { id: 'idiocracy',   name: 'Idiocracy',   motto: 'Let them vote',    icon: '●' },
    kleptocracy: { id: 'kleptocracy', name: 'Kleptocracy', motto: "I'll take that",   icon: '▲' },
    theocracy:   { id: 'theocracy',   name: 'Theocracy',   motto: 'God talked to me', icon: '★' },
  };

  const CTR_DESC = {
    any:      'VETO! Cancel ANY attack',
    take:     'Cancel a Take/Attack',
    gift:     'Cancel a Gift',
    biz:      'Cancel a Biz/Reg hit',
    redirect: 'REDIRECT an attack to another rival',
    none:     'Not a counter',
  };

  // Every card has clear on-card rules text (`desc`) + counter text (`ctrText`).
  const CARDS = {
    // ---- CATS: Actions ----
    Gift: {
      name: "Hoarder's Tax", fac: 'C', kind: 'act', tag: 'Party', combo: true, act: 'hoard', ctr: 'none', power: null, copies: 4,
      ministry: 'love', affil: 'theocracy',
      desc: "HOARDER'S TAX: The rival holding the MOST cards (if tied, you choose which) discards 2 random cards. You gain nothing, so it can never backfire on you!",
    },
    Redistribute: {
      name: 'Redistribute', fac: 'C', kind: 'act', tag: 'Party', combo: true, act: 'redis_biz', ctr: 'none', power: null, copies: 2,
      ministry: 'education', affil: 'kleptocracy',
      desc: 'REDISTRIBUTE THE MEANS: Seize 1 Industry from the richest tycoon and give it to the player with the fewest Ministries!',
    },
    Seize: {
      name: 'Seize', fac: 'C', kind: 'act', tag: 'Police', combo: false, act: 'seize', ctr: 'none', power: null, copies: 2,
      ministry: 'peace', affil: 'kleptocracy',
      desc: 'Steal 1 random card from a rival with 2+ cards.',
    },
    Jail: {
      name: 'Jail', fac: 'C', kind: 'act', tag: 'Police', combo: true, act: 'jail', ctr: 'none', power: null, copies: 2,
      ministry: 'peace', affil: 'theocracy',
      desc: 'Send 1 random card from a rival (2+ cards) into their Gulag.',
    },
    Purge: {
      name: 'Purge', fac: 'C', kind: 'act', tag: 'Police', combo: true, act: 'purge', ctr: 'none', power: null, copies: 3,
      ministry: 'peace', affil: 'theocracy',
      desc: 'Target a rival on 1–2 cards: force them to draw 3 cards immediately!',
    },
    Nationalize: {
      name: 'Tariffs', fac: 'C', kind: 'act', tag: 'State', combo: false, act: 'nation', ctr: 'none', power: null, copies: 3,
      ministry: 'education', affil: 'oligarchy',
      desc: 'TARIFFS: Smash 1 rival Industry AND force them to draw 2 cards!',
    },
    Strike: {
      name: 'Strike', fac: 'C', kind: 'act', tag: 'State', combo: true, act: 'strike', ctr: 'none', power: null, copies: 2,
      ministry: 'peace', affil: 'idiocracy',
      desc: 'Shut down a rival\'s Businesses AND force them to draw +1 extra card on their next turn!',
    },
    Propaganda: {
      name: 'Propaganda', fac: 'C', kind: 'act', tag: 'Party', combo: true, act: 'draw2', ctr: 'none', power: null, copies: 4,
      ministry: 'education', affil: 'idiocracy',
      desc: 'Draw 2 cards to build explosive 2-of-a-kind & 3-of-a-kind Ministry Sets!',
    },
    Dragnet: {
      name: 'Dragnet', fac: 'C', kind: 'act', tag: 'State', combo: true, act: 'dragnet', ctr: 'biz', power: null, copies: 1,
      ministry: 'peace', affil: 'theocracy',
      desc: 'Discard all face-down Traps belonging to one rival.',
    },

    // ---- CATS: Conditional Regulations ----
    Antitrust: {
      name: 'Antitrust', fac: 'C', kind: 'reg', tag: 'State', combo: true, act: 'enact', ctr: 'biz', power: 'reg_antitrust', copies: 1,
      ministry: 'education', affil: 'oligarchy',
      desc: 'REGULATION: Lowers everyone\'s Business cap by 1. Anyone over cap immediately discards 1 Business.',
    },
    WealthTax: {
      name: 'WealthTax', fac: 'C', kind: 'reg', tag: 'Party', combo: true, act: 'enact', ctr: 'gift', power: 'reg_wealthtax', copies: 1,
      ministry: 'love', affil: 'kleptocracy',
      desc: 'REGULATION: IF a player has 2+ Businesses (or a Conglomerate) at turn start, they draw +1 extra card.',
    },
    Curfew: {
      name: 'Curfew', fac: 'C', kind: 'reg', tag: 'Police', combo: false, act: 'enact', ctr: 'take', power: 'reg_curfew', copies: 1,
      ministry: 'peace', affil: 'theocracy',
      desc: 'REGULATION: IF anyone is in Cleanout or at 1 card, all passive Take & Gift shields are disabled.',
    },
    Censorship: {
      name: 'Censorship', fac: 'C', kind: 'reg', tag: 'State', combo: true, act: 'enact', ctr: 'redirect', power: 'reg_censor', copies: 1,
      ministry: 'wealth', affil: 'idiocracy',
      desc: 'REGULATION: IF anyone founds a Business, they must draw +1 extra card.',
    },

    // ---- DOGS: Businesses ----
    ShieldCo: {
      name: 'ShieldCo', fac: 'D', kind: 'biz', tag: 'Law', combo: true, act: 'found', ctr: 'none', power: 'shield_all', copies: 3,
      ministry: 'peace', affil: 'oligarchy',
      desc: 'PEACE INDUSTRY (1 of 4 Ministries to win). A PAIR of ShieldCo blocks 1 Purge, Lobby, or Bribe attack per round!',
    },
    MediaCo: {
      name: 'MediaCo', fac: 'D', kind: 'biz', tag: 'Media', combo: true, act: 'found', ctr: 'none', power: 'shield_gift', copies: 3,
      ministry: 'education', affil: 'idiocracy',
      desc: 'EDUCATION INDUSTRY (1 of 4 Ministries to win). A PAIR of MediaCo blocks 1 Gift per round!',
    },
    Franchise: {
      name: 'Franchise', fac: 'D', kind: 'biz', tag: 'Media', combo: true, act: 'found', ctr: 'none', power: 'shield_swap', copies: 3,
      ministry: 'wealth', affil: 'idiocracy',
      desc: 'WEALTH INDUSTRY (1 of 4 Ministries to win). A PAIR of Franchise blocks 1 hand swap per round!',
    },
    Holding: {
      name: 'Holding', fac: 'D', kind: 'biz', tag: 'Money', combo: false, act: 'found', ctr: 'biz', power: 'combo_any', copies: 1,
      ministry: 'wealth', affil: 'oligarchy',
      desc: 'BUSINESS (discard 1 to found): Your Combo cards chain off ANY tag.',
    },
    Hedge: {
      name: 'Hedge', fac: 'D', kind: 'biz', tag: 'Law', combo: true, act: 'found', ctr: 'take', power: 'hedge', copies: 1,
      ministry: 'peace', affil: 'oligarchy',
      desc: 'BUSINESS (discard 1 to found): Defuse 1 Austerity Bomb (once per game) & reinsert it.',
    },
    Lobbyists: {
      name: 'Lobbyists', fac: 'D', kind: 'biz', tag: 'Law', combo: true, act: 'found', ctr: 'none', power: 'shield_biz', copies: 3,
      ministry: 'love', affil: 'oligarchy',
      desc: 'LOVE INDUSTRY (1 of 4 Ministries to win). A PAIR of Lobbyists blocks 1 Buyout/Tariffs per round!',
    },
    Vault: {
      name: 'Vault', fac: 'D', kind: 'biz', tag: 'Money', combo: true, act: 'found', ctr: 'gift', power: 'trap_slot', copies: 1,
      ministry: 'wealth', affil: 'kleptocracy',
      desc: 'BUSINESS (discard 1 to found): +1 face-down Trap slot.',
    },

    // ---- DOGS: Actions & Dedicated Counters ----
    Buyout: {
      name: 'Buyout', fac: 'D', kind: 'act', tag: 'Money', combo: true, act: 'buyout', ctr: 'none', power: null, copies: 3,
      ministry: 'wealth', affil: 'kleptocracy',
      desc: 'HOSTILE BUYOUT: Steal 1 Business from any rival onto your side of the table!',
    },
    Layoff: {
      name: 'Control the Means of Production', fac: 'D', kind: 'act', tag: 'Money', combo: true, act: 'means', ctr: 'none', power: null, copies: 4,
      ministry: 'wealth', affil: 'oligarchy',
      desc: 'CONTROL THE MEANS OF PRODUCTION: Peek at the top 3 cards of the deck and put them back in any order you like.',
    },
    Bail: {
      name: 'Bail', fac: 'D', kind: 'act', tag: 'Law', combo: true, act: 'draw2', ctr: 'any', power: null, copies: 4,
      ministry: 'peace', affil: 'idiocracy',
      desc: 'COUNTER (VETO!): Cancel ANY attack against you.',
    },
    Bribe: {
      name: 'Bribe', fac: 'D', kind: 'act', tag: 'Law', combo: true, act: 'bribe', ctr: 'redirect', power: null, copies: 3,
      ministry: 'love', affil: 'kleptocracy',
      desc: 'DEDICATED REDIRECT: Bounce any attack to another rival — or swap 1 card with a rival.',
    },
    // ---- TAKEDOWNS: playable any time, free, only while you own the Industry of the card's colour ----
    Nope: {
      name: 'Nope', fac: 'C', kind: 'act', tag: 'Law', combo: false, act: 'takedown', takedown: 'nope', ctr: 'none', power: null, copies: 1,
      ministry: 'peace', affil: 'theocracy',
      desc: 'TAKEDOWN (needs your Peace Industry). Any time, free: cancel the action that was just played.',
    },
    IllTakeThat: {
      name: "I'll Take That", fac: 'D', kind: 'act', tag: 'Media', combo: false, act: 'takedown', takedown: 'take', ctr: 'none', power: null, copies: 1,
      ministry: 'education', affil: 'kleptocracy',
      desc: "TAKEDOWN (needs your Education Industry). Any time, free: cancel the action that was just played and take that card into your hand.",
    },
    LetsDistribute: {
      name: "Let's Distribute That", fac: 'C', kind: 'act', tag: 'Party', combo: false, act: 'takedown', takedown: 'distribute', ctr: 'none', power: null, copies: 1,
      ministry: 'love', affil: 'theocracy',
      desc: "TAKEDOWN (needs your Love Industry). Any time, free: cancel the action just played and hand that card to a third player (discard it if only two players are left).",
    },
    HostileBailout: {
      name: 'Hostile Bailout', fac: 'D', kind: 'act', tag: 'Money', combo: false, act: 'takedown', takedown: 'steal', ctr: 'none', power: null, copies: 1,
      ministry: 'wealth', affil: 'oligarchy',
      desc: 'TAKEDOWN (needs your Wealth Industry). Any time, free: take 1 random card from a rival\'s hand.',
    },
    Lobby: {
      name: 'Migration', fac: 'D', kind: 'act', tag: 'Media', combo: false, act: 'migrate', ctr: 'none', power: null, copies: 3,
      ministry: 'education', affil: 'idiocracy',
      desc: 'MIGRATION: The rival with the MOST Industries (if tied, you choose which) must take 2 cards from the deck. A pair of MediaCo blocks it.',
    },
    IPO: {
      name: 'IPO', fac: 'D', kind: 'act', tag: 'Money', combo: true, act: 'ipo', ctr: 'none', power: null, copies: 2,
      ministry: 'wealth', affil: 'oligarchy',
      desc: 'Play 1 Business card from your hand directly into play!',
    },
    Takeover: {
      name: 'Takeover', fac: 'D', kind: 'act', tag: 'Money', combo: false, act: 'swap', ctr: 'none', power: null, copies: 2,
      ministry: 'wealth', affil: 'kleptocracy',
      desc: 'HOSTILE TAKEOVER: Swap your ENTIRE remaining hand with any rival!',
    },
  };

  const CRISES = {
    austerity: {
      id: 'austerity', name: 'AUSTERITY BOMB',
      desc: 'BOOM! Eliminated unless defused by Hedge, a face-down Trap, or a Take-counter (then reinserted into top 20 cards!).',
    },
    revolution: {
      id: 'revolution', name: 'REVOLUTION',
      desc: 'Everyone passes 1 random card from their hand to the player on their left.',
    },
    leveling: {
      id: 'leveling', name: 'GREAT LEVELING',
      desc: 'The player with the most cards gives 1 random card to the player with the fewest.',
    },
    bubble: {
      id: 'bubble', name: 'MARKET BUBBLE',
      desc: 'Every Business owner immediately discards 1 random Business!',
    },
    boom: {
      id: 'boom', name: 'ECONOMIC BOOM',
      desc: 'Every surviving player draws 1 card from the deck.',
    },
  };

  // A SET on the table: its physical cards stay face up, and their colour says which Industry it is.
  // The token 'SET:<ministry>:<card>+<card>+...' stands for that group; it has the Industry's power and
  // goes to the discard pile as ALL of its cards when smashed (see CardGame.flushSets).
  const IND = { peace: 'ShieldCo', education: 'MediaCo', love: 'Lobbyists', wealth: 'Franchise' };
  function setCard(token) {
    if (typeof token !== 'string' || !token.startsWith('SET:')) return null;
    if (CARDS[token]) return CARDS[token];
    const [, ministry, list] = token.split(':');
    const base = CARDS[IND[ministry]];
    if (!base) return null;
    const cards = list.split('+');
    const titles = { peace: 'Peace', education: 'Education', love: 'Love', wealth: 'Wealth' };
    CARDS[token] = Object.assign({}, base, {
      name: `${titles[ministry]} Set (${cards.length} cards)`, isSet: true, setCards: cards, copies: 0, act: 'none',
      desc: `${titles[ministry].toUpperCase()} INDUSTRY made of ${cards.length} laid-down cards: ${cards.join(', ')}. Counts as the ${base.name} Industry (pairs with another copy). Smashed: all ${cards.length} cards go to the discard pile.`,
    });
    return CARDS[token];
  }
  const makeSetToken = (ministry, cards) => `SET:${ministry}:${cards.join('+')}`;

  const api = { MINISTRIES, AFFILS, CTR_DESC, CARDS, CRISES, setCard, makeSetToken };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CARD_DATA = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
