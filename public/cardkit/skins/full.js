/* Skin "full": the comic-poster card. Pure template: no card data, no image paths. */
(function () {
  const shortPower = d => { const s = d.replace(/^BUSINESS \([^)]+\):\s*/, ''); return s.length > 44 ? s.slice(0, 42) + '…' : s; };

  function card(vm, ctx, K) {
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
      ${K.f('counter', `<div class="card-ctr"><span>${K.esc(vm.counterText)}</span>${K.f('faction', `<span>${vm.factionLabel}</span>`)}</div>`)}`;
  }

  function tile(vm, ctx, K) {
    const trap = ctx.variant === 'trap';
    const border = K.on('ministry') ? ` style="border-left:6px solid ${vm.accent}"` : '';
    return `<div class="mini-biz${ctx.struck ? ' struck' : ''}${trap ? ' trap' : ''}" data-inspect="${K.esc(vm.id)}" data-note="${K.esc(ctx.note || '')}"${border} title="Click to inspect ${K.esc(vm.name)}">
      ${K.img(vm, 'thumb', 'mini-biz-thumb')}
      <div class="mini-biz-info">
        <span class="mini-biz-name">${trap ? '🪤 ' : ''}${K.esc(vm.name)}</span>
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
