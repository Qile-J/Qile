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

  // A short ballistic flight, then pull the record back into place.
  const duration = 760;
  function launch(piece, dx, dy, strength, restore) {
    const speed = (300 + 140 * Math.random()) * strength;
    const spin = (Math.random() - .5) * 400 * strength;
    const frames = [];
    const flight = restore ? 280 : 480;
    for (let ms = 0; ms <= flight; ms += 40) {
      const t = ms / 1000;
      const x = dx * speed * t;
      const y = dy * speed * t + .5 * 1250 * strength * t*t;
      frames.push({
        transform: `translate(${x}px, ${y}px) rotate(${spin*t}deg)`,
        offset: ms / (restore ? duration : flight),
        opacity: restore ? 1 : 1 - (ms/flight)**2
      });
    }
    if (restore) {
      frames.at(-1).easing = 'cubic-bezier(.25,0,.2,1.15)';
      frames.push({transform: 'none'});
    }
    piece.animate(frames, {duration: restore ? duration : flight, fill: 'forwards'});
  }

  // Intersect rays from the hit with the four sides of the entry. Include
  // every corner so the shards tile the whole rectangle, even for edge hits.
  function fracture(width, height, x, y) {
    const angles = Array.from({length: 10}, (_, i) => (i + Math.random()*.65) * Math.PI/5);
    for (const u of [0, width]) {
      for (const v of [0, height]) {
        angles.push((Math.atan2(v-y, u-x) + 2*Math.PI) % (2*Math.PI));
      }
    }
    const center = [x,y];
    return angles.sort((a,b) => a-b).map(angle => {
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const toSide = dx ? (dx > 0 ? width-x : -x) / dx : Infinity;
      const toEnd = dy ? (dy > 0 ? height-y : -y) / dy : Infinity;
      const distance = Math.min(toSide, toEnd);
      const point = r => [x + dx*r, y + dy*r];
      const inner = Math.min(distance*.56, 30 + Math.random()*42);
      const middle = 105 + Math.random()*72;
      const edge = point(distance);
      return [center, point(inner), middle < distance ? point(middle) : edge, edge];
    });
  }

  function breakRecord(record, clientX, clientY) {
    const rect = record.getBoundingClientRect();
    const x = Math.max(.1, Math.min(rect.width-.1, clientX - rect.left));
    const y = Math.max(.1, Math.min(rect.height-.1, clientY - rect.top));
    const rays = fracture(rect.width, rect.height, x, y);
    const layer = document.createElement('div');
    layer.className = 'fragments ' + (record.closest('.fold') ? 'fold ' : '') + record.parentElement.className;
    layer.inert = true;
    layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, {
      top: rect.y+'px', left: rect.x+'px', width: rect.width+'px', height: rect.height+'px',
      border: 'none'
    });
    rays.forEach((ray, i) => {
      const next = rays[(i+1) % rays.length];
      for (let j = 0; j < ray.length-1; j++) {
        // Short rays end at the edge sooner. Keep only distinct vertices.
        const corners = [...new Set([ray[j], ray[j+1], next[j+1], next[j]])];
        if (corners.length < 3) continue;
        const cx = corners.reduce((sum, p) => sum+p[0], 0) / corners.length;
        const cy = corners.reduce((sum, p) => sum+p[1], 0) / corners.length;
        const distance = Math.hypot(cx-x, cy-y);
        const piece = record.cloneNode(true);
        piece.style.clipPath = 'polygon('+corners.map(([a,b]) => a+'px '+b+'px').join(',')+')';
        piece.style.transformOrigin = cx+'px '+cy+'px';
        layer.append(piece);
        // Attenuate the impulse so the smallest pieces near the fist fly fastest.
        const strength = 1 / (1 + (distance/80)**2);
        launch(piece, (cx-x)/distance, (cy-y)/distance, strength, true);
      }
    });
    document.body.append(layer);
    const hideRecord = record.animate([{opacity:0}, {opacity:0}], duration);
    hideRecord.onfinish = () => layer.remove();
  }

  function smash(event) {
    const x = event.clientX, y = event.clientY;
    const record = event.target.closest('main li, .entry');
    if (record) return breakRecord(record, x, y);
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
    const source = target || event.target.closest('.field')?.querySelector('.portrait');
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
    }
    for (let i = 0; i < count; i++) {
      const shard = document.createElement('div');
      const [ax,ay] = edge[i], [bx,by] = edge[(i+1)%count];
      shard.className = 'shard';
      shard.style.clipPath = 'polygon(90px 90px,'+(ax+90)+'px '+(ay+90)+'px,'+(bx+90)+'px '+(by+90)+'px)';
      if (copy && i%3) shard.append(copy.cloneNode(true));
      burst.append(shard);
      const radius = Math.hypot(ax+bx, ay+by);
      shard.style.transformOrigin = (90+(ax+bx)/3)+'px '+(90+(ay+by)/3)+'px';
      launch(shard, (ax+bx)/radius, (ay+by)/radius, 1, false);
    }
    setTimeout(() => burst.remove(), duration);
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
