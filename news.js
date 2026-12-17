// Each news item has a different parametric surface. Reuse a pair of
// coordinates on all six so each point has a continuous path between them.
(() => {
  const news = document.querySelector('#news');
  const items = news.querySelectorAll('li');
  const controls = news.querySelector('.news-controls');
  const canvas = news.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const {sin, cos, PI} = Math;
  const tau = PI * 2;
  const count = 6200;
  const surfaces = Array.from(items, () => new Float32Array(count * 3));
  for (let i = 0; i < count; i++) {
    const u = tau * (i % 100) / 100;
    const v = tau * (i / 100 | 0) / (count / 100);
    const r = .65 + .24*cos(v);
    const w = .42 * (v / PI - 1);
    const a = u + .45*sin(3*v);
    const put = (index, x, y, z) => surfaces[index]?.set([x,y,z], i*3);
    // Trefoil tube, twisted lattice, spherical harmonic, Möbius strip,
    // rippled torus, and a saddle.
    put(0, .23*(sin(u)+2*sin(2*u)) + .17*cos(v)*cos(u),
           .23*(cos(u)-2*cos(2*u)) + .17*cos(v)*sin(u), .38*sin(3*u)+.17*sin(v));
    put(1, .67*cos(a), .92*(v/PI-1), .67*sin(a));
    const radius = .72 + .22*sin(3*u)*cos(4*v);
    put(2, radius*cos(u)*sin(v), radius*sin(u)*sin(v), radius*cos(v));
    put(3, (.65+w*cos(u/2))*cos(u), (.65+w*cos(u/2))*sin(u), w*sin(u/2));
    put(4, r*cos(u), r*sin(u), .26*sin(v)+.32*cos(4*u));
    put(5, .75*(u/PI-1), .75*(v/PI-1), .4*(sin(u)+cos(v)));
  }

  const points = surfaces[0].slice();
  let index = 0, yaw = .35, pitch = -.38, drag, frame, last;
  let paused = reduced.matches;
  let visible = false;

  function draw(blend) {
    const cy = cos(yaw), sy = sin(yaw), cx = cos(pitch), sx = sin(pitch);
    const target = surfaces[index];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1b1c31';
    for (let i = 0; i < points.length; i += 3) {
      for (let j = i; j < i+3; j++) points[j] += (target[j]-points[j]) * blend;
      const x = cy*points[i] - sy*points[i+2];
      const depth = sy*points[i] + cy*points[i+2];
      const y = cx*points[i+1] - sx*depth;
      const z = sx*points[i+1] + cx*depth;
      const scale = 374 / (1 - z*.21);
      ctx.globalAlpha = Math.max(.1, Math.min(1, .55+z*.55));
      const size = 3.7 + 2.3*z;
      ctx.fillRect(450+x*scale, 450+y*scale, size, size);
    }
  }
  function animate(now) {
    const dt = Math.min(.065, (now-last)/1000);
    if (dt >= .03) {
      if (!drag) yaw += dt*.32;
      draw(1-Math.exp(-5*dt));
      last = now;
    }
    frame = requestAnimationFrame(animate);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (!paused && visible && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    } else draw(1);
  }
  function select(next) {
    index = (next + items.length) % items.length;
    items.forEach((item, i) => { item.hidden = i !== index; });
    controls.querySelector('span').textContent = (index+1) + ' / ' + items.length;
    if (paused || !visible) draw(1);
  }
  controls.hidden = false;
  canvas.hidden = false;
  select(0);
  controls.firstElementChild.onclick = () => select(index-1);
  controls.lastElementChild.onclick = () => select(index+1);
  let startX;
  news.addEventListener('touchstart', event => { startX = event.touches[0].clientX; }, {passive:true});
  news.addEventListener('touchend', event => {
    const dx = startX - event.changedTouches[0].clientX;
    if (event.target !== canvas && Math.abs(dx) > 65) select(index + Math.sign(dx));
  });
  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId);
    drag = {x:event.clientX, y:event.clientY, moved:false};
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    yaw += dx*.012;
    pitch -= dy*.012;
    drag = {x:event.clientX, y:event.clientY, moved:drag.moved || Math.abs(dx)+Math.abs(dy) > 2};
    if (paused) draw(1);
  });
  canvas.addEventListener('pointerup', () => {
    if (drag && !drag.moved) { paused = !paused; update(); }
    drag = null;
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('keydown', event => {
    if (event.key === ' ') { paused = !paused; update(); }
    else if (event.key === 'ArrowLeft') yaw -= .24;
    else if (event.key === 'ArrowRight') yaw += .24;
    else if (event.key === 'ArrowUp') pitch += .24;
    else if (event.key === 'ArrowDown') pitch -= .24;
    else return;
    event.preventDefault();
    if (paused) draw(1);
  });
  reduced.addEventListener('change', () => { paused = reduced.matches; update(); });
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(canvas);
})();
