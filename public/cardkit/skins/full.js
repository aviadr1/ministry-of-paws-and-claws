/* Skin "full": 3 distinct card faces — Leaders (comic posters), Industries (architectural deeds), Takedowns (noir hazard interrupts). Pure template: no card data, no image paths. */
(function () {
  const shortPower = d => { const s = d.replace(/^BUSINESS \([^)]+\):\s*/, ''); return s.length > 44 ? s.slice(0, 42) + '…' : s; };

  function renderIndustry(vm, ctx, K) {
    const minShort = K.f('ministry', vm.ministry ? vm.ministry.short.toUpperCase() : '');
    const motto = K.f('affil', vm.affil ? `${vm.affil.icon} ${vm.affil.name}` : '');
    return `
      <div class="ind-header" style="background:${K.accent(vm)}">
        <span class="ind-kicker">🏛️ ${minShort ? minShort + ' • ' : ''}INDUSTRY</span>
        <span class="ind-seal">1 OF 4</span>
      </div>
      <div class="ind-plate-outer">
        <div class="card-art-wrap ind-art-wrap" style="background:${vm.bg}">
          ${K.img(vm, 'card', '')}
          ${ctx.matchHint ? `<div class="card-match-tag">+ ${K.esc(ctx.matchHint)}</div>` : ''}
          <span class="ind-rivet tl">◆</span><span class="ind-rivet tr">◆</span>
          <span class="ind-rivet bl">◆</span><span class="ind-rivet br">◆</span>
        </div>
      </div>
      <div class="ind-title-band">
        <div class="ind-name">${K.esc(vm.name)}</div>
        ${motto ? `<div class="ind-motto">${motto}</div>` : ''}
      </div>
      <div class="card-body ind-body">${K.esc(vm.desc)}</div>
      <div class="ind-foot">
        <span>🏛️ TABLE DEED</span>
        <span>🛡️ PAIR SHIELDS</span>
      </div>`;
  }

  function renderTakedown(vm, ctx, K) {
    const minReq = vm.ministry ? vm.ministry.short.toUpperCase() : 'MINISTRY';
    return `
      <div class="td-hazard-top"></div>
      <div class="td-header">
        <span class="td-kicker">⚡ TAKEDOWN</span>
        <span class="td-free-stamp">FREE • ANY TIME</span>
      </div>
      <div class="card-art-wrap td-art-wrap">
        ${K.img(vm, 'card', '')}
        ${ctx.matchHint ? `<div class="card-match-tag">+ ${K.esc(ctx.matchHint)}</div>` : ''}
        <div class="td-title-slam">
          <div class="td-name">${K.esc(vm.name)}</div>
        </div>
      </div>
      <div class="card-body td-body">${K.esc(vm.desc)}</div>
      <div class="td-foot" style="background:${K.accent(vm)}">
        <span>⚡ NEEDS ${K.esc(minReq)} INDUSTRY</span>
        <span class="td-instant-pill">INTERRUPT</span>
      </div>`;
  }

  function renderLeader(vm, ctx, K) {
    const ribbon = K.f('ministry', vm.ministry ? vm.ministry.short + ' • ' : '') + vm.kindLabel;
    const badge = K.f('affil', vm.affil ? vm.affil.icon + ' ' : '') + K.f('tag', vm.tag ? vm.tag + (vm.combo ? ' ⚡' : '') : '');
    const motto = K.f('affil', vm.affil ? `${vm.affil.icon} ${vm.affil.name}` : '');
    return `
      <div class="card-art-wrap" style="background:${vm.bg}">
        ${K.img(vm, 'card', '')}
        <div class="card-top-overlay">
          <div class="card-ribbon" style="background:${K.accent(vm)}">${ribbon}</div>
          ${badge.trim() ? `<div class="card-badge">${badge}</div>` : ''}
        </div>
        ${ctx.matchHint ? `<div class="card-match-tag">+ ${K.esc(ctx.matchHint)}</div>` : ''}
        <div class="card-title-bar">
          <div class="card-name">${K.esc(vm.name)}</div>
          <div class="card-motto">${motto}</div>
        </div>
      </div>
      <div class="card-body">${K.esc(vm.desc)}</div>
      ${K.f('counter', `<div class="card-ctr"><span>${K.esc(vm.counterText)}</span>${K.f('faction', `<span class="card-fac-pill">${vm.factionLabel}</span>`)}</div>`)}`;
  }

  function card(vm, ctx, K) {
    if (vm.cardType === 'industry') return renderIndustry(vm, ctx, K);
    if (vm.cardType === 'takedown') return renderTakedown(vm, ctx, K);
    return renderLeader(vm, ctx, K);
  }

  function tile(vm, ctx, K) {
    const trap = ctx.variant === 'trap';
    const border = K.on('ministry') ? ` style="border-left:6px solid ${vm.accent}"` : '';
    return `<div class="mini-biz${ctx.struck ? ' struck' : ''}${trap ? ' trap' : ''}" data-inspect="${K.esc(vm.id)}" data-note="${K.esc(ctx.note || '')}"${border} title="Click to inspect ${K.esc(vm.name)}">
      ${K.img(vm, 'thumb', 'mini-biz-thumb')}
      <div class="mini-biz-info">
        <span class="mini-biz-name">${trap ? '🪤 ' : '🏛️ '}${K.esc(vm.name)}</span>
        <span class="mini-biz-sub">${K.esc(trap ? vm.counterShort : shortPower(vm.desc))}</span>
      </div>
    </div>`;
  }

  function thumb(vm, ctx, K) {
    return K.img(vm, 'thumb', ctx.cls || 'table-play-card',
      ctx.plain ? '' : `data-inspect="${K.esc(vm.id)}" data-note="${K.esc(ctx.note || '')}" title="Click to inspect ${K.esc(vm.name)}"`);
  }

  CardKit.registerSkin('full', { label: 'Full', slots: { card, tile, thumb } });
})();
