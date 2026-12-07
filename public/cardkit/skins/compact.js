/* Skin "compact": 3 distinct compact card faces (Leaders, Industries, Takedowns). Same view model and features as 'full'. */
(function () {
  function card(vm, ctx, K) {
    if (vm.cardType === 'industry') {
      const minShort = K.f('ministry', vm.ministry ? vm.ministry.short : '');
      return `
        <div class="c-head c-ind-head" style="background:${K.accent(vm)}"><span class="c-name">🏛️ ${K.esc(vm.name)}</span><span class="c-ind-tag">DEED</span></div>
        <div class="c-art c-ind-art" style="background:${vm.bg}">
          ${K.img(vm, 'card', '')}
          ${ctx.matchHint ? `<div class="c-match">+ ${K.esc(ctx.matchHint)}</div>` : ''}
        </div>
        <div class="c-body c-ind-body">${K.esc(vm.desc)}</div>
        <div class="c-foot c-ind-foot">${minShort ? K.esc(minShort) + ' • ' : ''}PAIR SHIELDS</div>`;
    }
    if (vm.cardType === 'takedown') {
      const minShort = vm.ministry ? vm.ministry.short.toUpperCase() : 'MINISTRY';
      return `
        <div class="c-td-hazard"></div>
        <div class="c-head c-td-head"><span class="c-name">⚡ ${K.esc(vm.name)}</span><span class="c-td-free">FREE</span></div>
        <div class="c-art c-td-art">
          ${K.img(vm, 'card', '')}
          ${ctx.matchHint ? `<div class="c-match">+ ${K.esc(ctx.matchHint)}</div>` : ''}
        </div>
        <div class="c-body c-td-body">${K.esc(vm.desc)}</div>
        <div class="c-foot c-td-foot" style="background:${K.accent(vm)}">NEEDS ${K.esc(minShort)}</div>`;
    }
    const shape = K.f('affil', vm.affil ? `<span class="c-shape" title="${K.esc(vm.affil.name)}">${vm.affil.icon}</span>` : '');
    const chips = K.f('tag', vm.tag ? `<span class="c-chip">${K.esc(vm.tag)}${vm.combo ? ' ⚡' : ''}</span>` : '')
                + K.f('ministry', vm.ministry ? `<span class="c-chip">${K.esc(vm.ministry.short)}</span>` : '');
    return `
      <div class="c-head" style="background:${K.accent(vm)}"><span class="c-name">${K.esc(vm.name)}</span>${shape}</div>
      <div class="c-art" style="background:${vm.bg}">
        ${K.img(vm, 'card', '')}
        ${ctx.matchHint ? `<div class="c-match">+ ${K.esc(ctx.matchHint)}</div>` : ''}
      </div>
      ${chips ? `<div class="c-meta">${chips}</div>` : ''}
      <div class="c-body">${K.esc(vm.desc)}</div>
      ${K.f('counter', `<div class="c-foot">${K.esc(vm.counterText)}</div>`)}`;
  }

  function tile(vm, ctx, K) {
    const trap = ctx.variant === 'trap';
    return `<div class="mini-biz compact${ctx.struck ? ' struck' : ''}${trap ? ' trap' : ''}" data-inspect="${K.esc(vm.id)}" data-note="${K.esc(ctx.note || '')}" title="Click to inspect ${K.esc(vm.name)}">
      <span class="c-dot" style="background:${K.accent(vm)}"></span>
      <span class="mini-biz-name">${trap ? '🪤 ' : '🏛️ '}${K.esc(vm.name)}</span>
    </div>`;
  }

  CardKit.registerSkin('compact', { label: 'Compact', slots: { card, tile } });
})();
