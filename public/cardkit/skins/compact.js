/* Skin "compact": small cards that fit a whole hand on screen. Same view model and features as 'full'. */
(function () {
  function card(vm, ctx, K) {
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
      <span class="mini-biz-name">${trap ? '🪤 ' : ''}${K.esc(vm.name)}</span>
    </div>`;
  }

  CardKit.registerSkin('compact', { label: 'Compact', slots: { card, tile } });
})();
