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
    take:     'Cancel a Take/Attack',
    gift:     'Cancel a Gift',
    biz:      'Cancel a Biz/Reg hit',
    redirect: 'Redirect a Take/Gift',
  };

  // Every card has clear on-card rules text (`desc`) + counter text (`ctrText`).
  const CARDS = {
    // ---- CATS: Actions ----
    Gift: {
      name: 'Gift', fac: 'C', kind: 'act', tag: 'Party', combo: true, act: 'gift', ctr: 'gift', power: null, copies: 3,
      ministry: 'love', affil: 'theocracy', art: '/art/Gift.svg',
      desc: 'Give 1 other card from your hand to any rival.',
    },
    Redistribute: {
      name: 'Redistribute', fac: 'C', kind: 'act', tag: 'Party', combo: true, act: 'redis', ctr: 'redirect', power: null, copies: 3,
      ministry: 'education', affil: 'kleptocracy', art: '/art/Redistribute.svg',
      desc: 'Take 1 random card from Rival A (2+ cards) and give it to Rival B.',
    },
    Seize: {
      name: 'Seize', fac: 'C', kind: 'act', tag: 'Police', combo: false, act: 'seize', ctr: 'take', power: null, copies: 2,
      ministry: 'peace', affil: 'kleptocracy', art: '/art/Seize.svg',
      desc: 'Steal 1 random card from a rival with 2+ cards.',
    },
    Jail: {
      name: 'Jail', fac: 'C', kind: 'act', tag: 'Police', combo: true, act: 'jail', ctr: 'take', power: null, copies: 3,
      ministry: 'peace', affil: 'theocracy', art: '/art/Jail.svg',
      desc: 'Send 1 random card from a rival (2+ cards) into their Gulag.',
    },
    Purge: {
      name: 'Purge', fac: 'C', kind: 'act', tag: 'Police', combo: true, act: 'purge', ctr: 'take', power: null, copies: 3,
      ministry: 'love', affil: 'theocracy', art: '/art/Purge.svg',
      desc: 'Execute a rival holding exactly 1 card! (Traps cannot block Purge.)',
    },
    Nationalize: {
      name: 'Nationalize', fac: 'C', kind: 'act', tag: 'State', combo: false, act: 'nation', ctr: 'biz', power: null, copies: 2,
      ministry: 'education', affil: 'oligarchy', art: '/art/Nationalize.svg',
      desc: 'Exile 1 rival Business (or Trap) — OR Repeal the oldest active Regulation.',
    },
    Strike: {
      name: 'Strike', fac: 'C', kind: 'act', tag: 'State', combo: true, act: 'strike', ctr: 'biz', power: null, copies: 2,
      ministry: 'peace', affil: 'idiocracy', art: '/art/Strike.svg',
      desc: 'Shut down all of a rival\'s Business powers until your next turn.',
    },
    Propaganda: {
      name: 'Propaganda', fac: 'C', kind: 'act', tag: 'Party', combo: false, act: 'draw2', ctr: 'gift', power: null, copies: 2,
      ministry: 'education', affil: 'idiocracy', art: '/art/Propaganda.svg',
      desc: 'Draw 2 cards from the deck. Great for Hoarding sets!',
    },
    Dragnet: {
      name: 'Dragnet', fac: 'C', kind: 'act', tag: 'State', combo: true, act: 'dragnet', ctr: 'biz', power: null, copies: 1,
      ministry: 'peace', affil: 'theocracy', art: '/art/Dragnet.svg',
      desc: 'Exile all face-down Traps belonging to one rival.',
    },

    // ---- CATS: Conditional Regulations ----
    Antitrust: {
      name: 'Antitrust', fac: 'C', kind: 'reg', tag: 'State', combo: true, act: 'enact', ctr: 'biz', power: 'reg_antitrust', copies: 1,
      ministry: 'education', affil: 'oligarchy', art: '/art/Antitrust.svg',
      desc: 'REGULATION: Lowers everyone\'s Business cap by 1. Anyone over cap immediately exiles 1 Business.',
    },
    WealthTax: {
      name: 'WealthTax', fac: 'C', kind: 'reg', tag: 'Party', combo: true, act: 'enact', ctr: 'gift', power: 'reg_wealthtax', copies: 1,
      ministry: 'love', affil: 'kleptocracy', art: '/art/WealthTax.svg',
      desc: 'REGULATION: IF a player has 2+ Businesses (or a Conglomerate) at turn start, they draw +1 extra card.',
    },
    Curfew: {
      name: 'Curfew', fac: 'C', kind: 'reg', tag: 'Police', combo: false, act: 'enact', ctr: 'take', power: 'reg_curfew', copies: 1,
      ministry: 'peace', affil: 'theocracy', art: '/art/Curfew.svg',
      desc: 'REGULATION: IF anyone is in Cleanout or at 1 card, all passive Take & Gift shields are disabled.',
    },
    Censorship: {
      name: 'Censorship', fac: 'C', kind: 'reg', tag: 'State', combo: true, act: 'enact', ctr: 'redirect', power: 'reg_censor', copies: 1,
      ministry: 'wealth', affil: 'idiocracy', art: '/art/Censorship.svg',
      desc: 'REGULATION: IF anyone founds a Business, they must draw +1 extra card.',
    },

    // ---- DOGS: Businesses ----
    ShieldCo: {
      name: 'ShieldCo', fac: 'D', kind: 'biz', tag: 'Law', combo: true, act: 'found', ctr: 'take', power: 'shield_take', copies: 2,
      ministry: 'peace', affil: 'oligarchy', art: '/art/ShieldCo.svg',
      desc: 'BUSINESS (discard 1 to found): Once per turn, automatically block 1 Take/Attack.',
    },
    MediaCo: {
      name: 'MediaCo', fac: 'D', kind: 'biz', tag: 'Media', combo: true, act: 'found', ctr: 'gift', power: 'shield_gift', copies: 2,
      ministry: 'education', affil: 'idiocracy', art: '/art/MediaCo.svg',
      desc: 'BUSINESS (discard 1 to found): Once per turn, automatically block 1 Gift.',
    },
    Franchise: {
      name: 'Franchise', fac: 'D', kind: 'biz', tag: 'Media', combo: true, act: 'found', ctr: 'redirect', power: 'extra_play', copies: 2,
      ministry: 'wealth', affil: 'idiocracy', art: '/art/Franchise.svg',
      desc: 'BUSINESS (discard 1 to found): +1 Play per turn.',
    },
    Holding: {
      name: 'Holding', fac: 'D', kind: 'biz', tag: 'Money', combo: false, act: 'found', ctr: 'biz', power: 'combo_any', copies: 1,
      ministry: 'wealth', affil: 'oligarchy', art: '/art/Holding.svg',
      desc: 'BUSINESS (discard 1 to found): Your Combo cards chain off ANY tag.',
    },
    Hedge: {
      name: 'Hedge', fac: 'D', kind: 'biz', tag: 'Law', combo: true, act: 'found', ctr: 'take', power: 'hedge', copies: 1,
      ministry: 'peace', affil: 'oligarchy', art: '/art/Hedge.svg',
      desc: 'BUSINESS (discard 1 to found): Defuse 1 Austerity Bomb (once per game) & reinsert it.',
    },
    Lobbyists: {
      name: 'Lobbyists', fac: 'D', kind: 'biz', tag: 'Law', combo: true, act: 'found', ctr: 'biz', power: 'shield_biz', copies: 1,
      ministry: 'education', affil: 'oligarchy', art: '/art/Lobbyists.svg',
      desc: 'BUSINESS (discard 1 to found): Once per turn, block 1 attack on your Businesses.',
    },
    Vault: {
      name: 'Vault', fac: 'D', kind: 'biz', tag: 'Money', combo: true, act: 'found', ctr: 'gift', power: 'trap_slot', copies: 1,
      ministry: 'wealth', affil: 'kleptocracy', art: '/art/Vault.svg',
      desc: 'BUSINESS (discard 1 to found): +1 face-down Trap slot.',
    },

    // ---- DOGS: Actions ----
    Buyout: {
      name: 'Buyout', fac: 'D', kind: 'act', tag: 'Money', combo: true, act: 'buyout', ctr: 'biz', power: null, copies: 2,
      ministry: 'wealth', affil: 'kleptocracy', art: '/art/Buyout.svg',
      desc: 'Discard 1 other card to steal 1 random Business from a rival.',
    },
    Layoff: {
      name: 'Layoff', fac: 'D', kind: 'act', tag: 'Money', combo: true, act: 'layoff', ctr: 'gift', power: null, copies: 1,
      ministry: 'wealth', affil: 'oligarchy', art: '/art/Layoff.svg',
      desc: 'Discard 1 other card from your hand (must keep at least 1).',
    },
    Bail: {
      name: 'Bail', fac: 'D', kind: 'act', tag: 'Law', combo: true, act: 'bail', ctr: 'take', power: null, copies: 2,
      ministry: 'love', affil: 'idiocracy', art: '/art/Bail.svg',
      desc: 'Retrieve 1 random card from your Gulag back into your hand.',
    },
    Bribe: {
      name: 'Bribe', fac: 'D', kind: 'act', tag: 'Law', combo: true, act: 'bribe', ctr: 'redirect', power: null, copies: 2,
      ministry: 'love', affil: 'kleptocracy', art: '/art/Bribe.svg',
      desc: 'Give 1 chosen card to a rival, then steal 1 random card back.',
    },
    Lobby: {
      name: 'Lobby', fac: 'D', kind: 'act', tag: 'Media', combo: false, act: 'draw2', ctr: 'gift', power: null, copies: 1,
      ministry: 'education', affil: 'idiocracy', art: '/art/Lobby.svg',
      desc: 'Draw 2 cards from the deck. Great for Hoarding sets!',
    },
    IPO: {
      name: 'IPO', fac: 'D', kind: 'act', tag: 'Money', combo: true, act: 'ipo', ctr: 'biz', power: null, copies: 2,
      ministry: 'wealth', affil: 'oligarchy', art: '/art/IPO.svg',
      desc: 'Play 1 Business card from your hand directly into play (no extra discard!).',
    },
    Takeover: {
      name: 'Takeover', fac: 'D', kind: 'act', tag: 'Money', combo: false, act: 'swap', ctr: 'take', power: null, copies: 1,
      ministry: 'wealth', affil: 'kleptocracy', art: '/art/Takeover.svg',
      desc: 'Swap your ENTIRE remaining hand with a rival!',
    },
  };

  const CRISES = {
    austerity: {
      id: 'austerity', name: 'AUSTERITY BOMB', art: '/art/CRISIS_austerity.svg',
      desc: 'BOOM! Eliminated unless defused by Hedge, a face-down Trap, or a Take-counter (then reinserted into top 20 cards!).',
    },
    revolution: {
      id: 'revolution', name: 'REVOLUTION', art: '/art/CRISIS_revolution.svg',
      desc: 'Everyone passes 1 random card from their hand to the player on their left.',
    },
    leveling: {
      id: 'leveling', name: 'GREAT LEVELING', art: '/art/CRISIS_leveling.svg',
      desc: 'The player with the most cards gives 1 random card to the player with the fewest.',
    },
    bubble: {
      id: 'bubble', name: 'MARKET BUBBLE', art: '/art/CRISIS_bubble.svg',
      desc: 'Every Business owner immediately exiles 1 random Business!',
    },
    boom: {
      id: 'boom', name: 'ECONOMIC BOOM', art: '/art/CRISIS_boom.svg',
      desc: 'Every surviving player draws 1 card from the deck.',
    },
  };

  const api = { MINISTRIES, AFFILS, CTR_DESC, CARDS, CRISES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CARD_DATA = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
