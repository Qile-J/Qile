// The cursor is a visual layer only. The page keeps its native hit targets,
// selection, keyboard behavior and link destinations.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const cursor = document.createElement('div');
  cursor.className = 'gloves';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<img src="images/glove.svg" alt=""><img src="images/glove.svg" alt="">';
  document.body.append(cursor);
  let left = true;
  let touchTimer;

  function hide() {
    document.documentElement.classList.remove('boxing');
  }
  function point(event) {
    if (event.pointerType !== 'mouse' || reduce.matches) return;
    clearTimeout(touchTimer);
    document.documentElement.classList.add('boxing');
    cursor.style.transform = 'translate3d(' + event.clientX + 'px,' + event.clientY + 'px,0)';
  }
  window.addEventListener('pointermove', point, {passive: true});
  document.documentElement.addEventListener('pointerleave', hide);
  window.addEventListener('blur', hide);
  document.addEventListener('keydown', hide);
  reduce.addEventListener('change', hide);

  function jab(event) {
    if (event.pointerType === 'mouse') point(event);
    else {
      clearTimeout(touchTimer);
      cursor.style.transform = 'translate3d(' + event.clientX + 'px,' + event.clientY + 'px,0)';
      document.documentElement.classList.add('boxing');
      touchTimer = setTimeout(hide, 345);
    }
    left = !left;
    const hand = cursor.children[left ? 0 : 1];
    const side = left ? 1 : -1;
    hand.animate([
      {translate: '0 0', scale: 1},
      {translate: (side * 20) + 'px -27px', scale: 1.65, offset: .22},
      {translate: (side * 12) + 'px -9px', scale: 1.25, offset: .52},
      {translate: '0 0', scale: 1}
    ], {duration: 345, easing: 'ease-out'});
  }

  function scatter(node, angle, distance) {
    const x = Math.cos(angle)*distance;
    const y = Math.sin(angle)*distance;
    const spin = 110*(Math.random()-.5);
    const animation = node.animate([
      {transform: 'none', opacity: 1},
      {transform: 'translate('+x+'px,'+y+'px) rotate('+spin+'deg)', opacity: 1, offset: .52},
      {transform: 'translate('+x*1.3+'px,'+(y+75)+'px) rotate('+spin*2+'deg) scale(.45)', opacity: 0}
    ], {duration: 440+Math.random()*220, easing: 'cubic-bezier(.18,.55,.28,1)'});
    animation.onfinish = () => node.remove();
  }

  // Split an entire record along shared cuts, so the title, byline and
  // metadata break together. The real record stays in the document flow.
  function breakRecord(record, x, y) {
    const rect = record.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'fragments ' + (record.closest('.fold') ? 'fold ' : '') + record.parentElement.className;
    layer.inert = true;
    layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, {
      top: rect.y+'px', left: rect.x+'px', width: rect.width+'px', height: rect.height+'px',
      border: 'none'
    });
    const columns = Math.max(3, Math.min(8, Math.ceil(rect.width/140)));
    const edges = Array.from({length: 3}, (_, row) => Array.from({length: columns+1}, (_, col) => [
      col * rect.width/columns + (col && col < columns ? Math.random()*66-33 : 0),
      row * rect.height/2 + (row === 1 ? (Math.random()-.5)*rect.height*.5 : 0)
    ]));
    const duration = 720;
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < 2; j++) {
        const corners = [edges[j][i], edges[j][i+1], edges[j+1][i+1], edges[j+1][i]];
        const piece = record.cloneNode(true);
        const cx = (i+.5)*rect.width/columns;
        const cy = (j+.5)*rect.height/2;
        const dx = (rect.x+cx-x)*.22;
        const dy = (rect.y+cy-y)*.38 + (j ? 1 : -1)*(32+Math.random()*43);
        const turn = (Math.random()-.5)*40;
        piece.style.clipPath = 'polygon('+corners.map(([a,b]) => a+'px '+b+'px').join(',')+')';
        piece.style.transformOrigin = cx+'px '+cy+'px';
        layer.append(piece);
        piece.animate([
          {transform:'none'},
          {transform:'translate('+dx+'px,'+dy+'px) rotate('+turn+'deg)', offset:.36},
          {transform:'translateY(4px) rotate(1deg)', offset:.88},
          {transform:'none'}
        ], {duration, easing:'ease-in-out'});
      }
    }
    document.body.append(layer);
    const hideRecord = record.animate([{opacity:0}, {opacity:0}], duration);
    hideRecord.onfinish = () => layer.remove();
  }

  function smash(event) {
    const x = event.clientX, y = event.clientY;
    const record = event.target.closest('main li, .entry');
    if (record) breakRecord(record, x, y);
    const target = event.target.closest('a,button,summary,h1,h2,h3,p,strong,canvas');
    const burst = document.createElement('div');
    burst.className = 'impact';
    burst.setAttribute('aria-hidden', 'true');
    burst.inert = true;
    burst.style.left = x+'px';
    burst.style.top = y+'px';
    document.body.append(burst);

    // The cutout and the flying pieces share the same jagged boundary.
    const count = 13;
    const angles = Array.from({length: count}, (_, i) => (i + Math.random()*.45) * 2*Math.PI/count);
    const edge = angles.map((angle, i) => {
      const length = (i%2 ? 32 : 65) * (.75 + Math.random()*.6);
      return [Math.cos(angle)*length, Math.sin(angle)*length];
    });
    const hole = document.createElement('div');
    hole.className = 'hole';
    hole.style.clipPath = 'polygon('+edge.map(([dx,dy]) => (90+dx)+'px '+(90+dy)+'px').join(',')+')';
    burst.append(hole);
    hole.animate([{scale: .3}, {scale: 1, offset:.2}, {scale:.8, offset:.58}, {scale:0}],
      {duration: 450, fill:'forwards'});

    // Clip real copies of the struck text, icon, or photo into shards.
    const source = !record && (target || event.target.closest('.field')?.querySelector('.portrait'));
    let copy;
    if (source) {
      const box = source.getBoundingClientRect();
      copy = source.cloneNode(true);
      copy.removeAttribute('id');
      const style = getComputedStyle(source);
      for (const name of ['font', 'lineHeight', 'letterSpacing', 'textAlign', 'color', 'padding',
        'backgroundColor', 'borderRadius', 'display', 'gap', 'alignItems', 'justifyContent']) {
        copy.style[name] = style[name];
      }
      Object.assign(copy.style, {
        position: 'absolute', margin: 0, left: (90+box.x-x)+'px', top: (90+box.y-y)+'px',
        width: box.width+'px', height: box.height+'px', transform: 'none', animation: 'none'
      });
      if (target) target.animate([{opacity:1}, {opacity:.05,offset:.16}, {opacity:.1,offset:.45}, {opacity:1}], 470);
    }
    for (let i = 0; i < count; i++) {
      const shard = document.createElement('div');
      const [ax,ay] = edge[i], [bx,by] = edge[(i+1)%count];
      shard.className = 'shard';
      shard.style.clipPath = 'polygon(90px 90px,'+(ax+90)+'px '+(ay+90)+'px,'+(bx+90)+'px '+(by+90)+'px)';
      if (copy && i%3) shard.append(copy.cloneNode(true));
      burst.append(shard);
      scatter(shard, Math.atan2(ay+by,ax+bx), 44+Math.random()*88);
    }
    setTimeout(() => burst.remove(), 740);
  }

  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button === 0 && !reduce.matches) jab(event);
  }, true);
  document.addEventListener('click', event => {
    if (!window.getSelection().isCollapsed || reduce.matches || !event.detail || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey) return;
    if (event.pointerType && event.pointerType !== 'mouse') jab(event);
    smash(event);
  }, true);
})();
