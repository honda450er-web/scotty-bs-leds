// Live sign designer: draws a lit sign on a building at night.
// The wall is shaded by the light the sign gives off, so colour, style and size all change the scene.
(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('scene'), ctx = canvas.getContext('2d');
  const PHONE = '+14194813567';

  const COLORS = [
    ['Red', '#ff2b1c'], ['Orange', '#ff7414'], ['Warm white', '#ffcf8f'], ['White', '#e6eeff'],
    ['Ice blue', '#35cfff'], ['Blue', '#2f55ff'], ['Green', '#27f05a'], ['Pink', '#ff3d9a']
  ];
  const STYLES = [['outline', 'LED outline'], ['face', 'Lit letters'], ['halo', 'Halo glow']];
  const FONTS = [
    ['Block', '400 100px "Russo One"'], ['Script', '400 100px Pacifico'],
    ['Round', '700 100px Fredoka'], ['Classic', '400 100px "Alfa Slab One"']
  ];
  const state = { text: '', style: 'outline', color: 0, font: 0, roof: true, on: true };
  let W = 0, H = 0, S = 1, wall = null, power = 0, raf = 0;

  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (hex, to, t) => { const a = rgb(hex), b = rgb(to); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`; };

  // Wall surface, before any light falls on it
  function buildWall() {
    const c = make(W * S, H * S), g = c.getContext('2d');
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.scale(S, S);
    const plank = Math.max(34, W / 30);
    for (let x = 0; x < W; x += plank) {
      const v = 128 + rnd() * 26;
      g.fillStyle = `rgb(${v + 6},${v},${v - 4})`; g.fillRect(x, 0, plank + 1, H);
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * .07})`;
        g.fillRect(x + rnd() * plank, rnd() * H, 1 + rnd() * 1.6, 40 + rnd() * H * .5);
      }
      g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(x, 0, 2, H);
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 2, 0, 1.2, H);
    }
    wall = c;
  }

  // Sum of progressively wider blurs, built by halving and doubling (works in every browser)
  function bloom(src, weights) {
    const levels = [src];
    for (let i = 1; i < weights.length; i++) {
      const p = levels[i - 1], c = make(p.width / 2, p.height / 2), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, c.width, c.height); levels.push(c);
    }
    let acc = null;
    for (let i = weights.length - 1; i >= 0; i--) {
      const l = levels[i], c = make(l.width, l.height), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      if (acc) g.drawImage(acc, 0, 0, c.width, c.height);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = weights[i]; g.drawImage(l, 0, 0);
      acc = c;
    }
    return acc;
  }

  const setFont = (g, size) => {
    const f = FONTS[state.font];
    g.font = f[1].replace('100px', size + 'px') + ', Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  };

  // Fit the name on one or two lines, whichever comes out larger
  function layout(top, bottom) {
    const text = state.text.trim() || 'Your Name', words = text.split(/\s+/), options = [[text]];
    for (let i = 1; i < words.length; i++) options.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
    let best = null;
    for (const lines of options) {
      setFont(ctx, 100);
      const m = lines.map(l => ctx.measureText(l));
      const wide = Math.max(...m.map(a => a.actualBoundingBoxLeft + a.actualBoundingBoxRight));
      const up = Math.max(...m.map(a => a.actualBoundingBoxAscent)), down = Math.max(...m.map(a => a.actualBoundingBoxDescent));
      const step = (up + down) * 1.16, tall = up + down + step * (lines.length - 1);
      const size = Math.min(W * (W < 600 ? .84 : .7) / wide, (bottom - top) * .66 / tall) * 100;
      if (!best || size > best.size * 1.05) best = { lines, size, up: up * size / 100, step: step * size / 100, tall: tall * size / 100 };
    }
    const y0 = (top + bottom) / 2 - best.tall / 2 + best.up;
    return { size: best.size, rows: best.lines.map((t, i) => [t, W / 2, y0 + i * best.step]) };
  }

  function draw() {
    if (!W) return;
    const color = COLORS[state.color][1], hot = mix(color, '#ffffff', .72), roofY = H * .12, groundY = H * .87;
    const L = layout(roofY + 8, groundY), em = L.size, tube = Math.max(2.4, em * .052);
    const each = (g, fn) => { setFont(g, em); L.rows.forEach(r => fn(r[0], r[1], r[2])); };
    const layer = fn => { const c = make(W * S, H * S), g = c.getContext('2d'); g.scale(S, S); fn(g); return c; };
    // A ring around the letters: from distance a to distance b outside the edge
    const ring = (a, b, col) => layer(g => {
      g.strokeStyle = g.fillStyle = col; g.lineWidth = b * 2; each(g, (t, x, y) => g.strokeText(t, x, y));
      g.globalCompositeOperation = 'destination-out';
      each(g, (t, x, y) => g.fillText(t, x, y));
      if (a > 0) { g.lineWidth = a * 2; each(g, (t, x, y) => g.strokeText(t, x, y)); }
    });
    const lit = state.style === 'outline' ? ring(0, tube, color) : state.style === 'halo' ? ring(0, em * .075, color)
      : layer(g => { g.fillStyle = color; each(g, (t, x, y) => g.fillText(t, x, y)); });

    // Everything that gives off light
    const glow = make(W, H), e = glow.getContext('2d');
    e.globalAlpha = power; e.drawImage(lit, 0, 0, W, H);
    if (state.roof) { e.fillStyle = color; e.fillRect(0, roofY - 2, W, 5); }
    const spill = bloom(glow, [0, .06, .16, .36, .7, 1.2, 1.7]);

    // Light on the wall, then the wall's own surface multiplied in
    const light = make(W, H), l = light.getContext('2d');
    const amb = l.createLinearGradient(0, 0, 0, H);
    amb.addColorStop(0, '#2a2c39'); amb.addColorStop(1, '#1a1b24');
    l.fillStyle = amb; l.fillRect(0, 0, W, H);
    l.globalCompositeOperation = 'lighter';
    const gain = state.style === 'face' ? 1 : 2;
    // Cap each channel at the LED colour so strong light stays the right hue instead of drifting to yellow
    const cast = make(W, H), k = cast.getContext('2d');
    k.fillStyle = '#000'; k.fillRect(0, 0, W, H); k.globalCompositeOperation = 'lighter';
    for (let i = 0; i < gain; i++) k.drawImage(spill, 0, 0, W, H);
    k.globalCompositeOperation = 'darken'; k.fillStyle = color; k.fillRect(0, 0, W, H);
    l.drawImage(cast, 0, 0);

    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.drawImage(wall, 0, 0, W, H);
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(light, 0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';

    // Roof edge
    const roof = ctx.createLinearGradient(0, 0, 0, roofY);
    roof.addColorStop(0, '#0b0a0c'); roof.addColorStop(1, '#1b191c');
    ctx.fillStyle = roof; ctx.fillRect(0, 0, W, roofY - 2);
    const under = ctx.createLinearGradient(0, roofY, 0, roofY + H * .1);
    under.addColorStop(0, `rgba(0,0,0,${state.roof ? .1 : .65})`); under.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = under; ctx.fillRect(0, roofY, W, H * .1);
    if (state.roof) {
      ctx.fillStyle = '#4a4648'; ctx.fillRect(0, roofY - 2, W, 5);
      ctx.globalAlpha = power; ctx.fillStyle = color; ctx.fillRect(0, roofY - 2, W, 5);
      ctx.fillStyle = hot; ctx.fillRect(0, roofY - .5, W, 2); ctx.globalAlpha = 1;
    }

    const shade = (depth, col) => {
      for (let d = depth; d > 0; d -= .8) { ctx.fillStyle = col; each(ctx, (t, x, y) => ctx.fillText(t, x + d * .35, y + d)); }
    };
    const add = (img, a) => { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(img, 0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
    const near = bloom(glow, [0, .3, .3, .22, .12]);

    if (state.style === 'outline') {
      // Backing panel cut to the shape of the name
      ctx.lineWidth = em * .25;
      ctx.strokeStyle = '#000000'; each(ctx, (t, x, y) => ctx.strokeText(t, x + em * .012, y + em * .03));
      ctx.strokeStyle = mix(color, '#2a2729', .8); ctx.lineWidth = em * .235; each(ctx, (t, x, y) => ctx.strokeText(t, x, y));
      ctx.strokeStyle = ctx.fillStyle = '#0d0b0d'; ctx.lineWidth = em * .22; each(ctx, (t, x, y) => { ctx.strokeText(t, x, y); ctx.fillText(t, x, y); });
      ctx.fillStyle = mix('#0d0b0d', color, .04 + .2 * power); each(ctx, (t, x, y) => ctx.fillText(t, x, y));
      ctx.drawImage(ring(0, tube, '#77716f'), 0, 0, W, H);
      ctx.globalAlpha = power; ctx.drawImage(lit, 0, 0, W, H);
      ctx.drawImage(ring(tube * .3, tube * .72, hot), 0, 0, W, H); ctx.globalAlpha = 1;
      add(near, .8);
    } else if (state.style === 'face') {
      ctx.fillStyle = 'rgba(0,0,0,.5)'; each(ctx, (t, x, y) => ctx.fillText(t, x + em * .05, y + em * .11));
      shade(em * .065, '#0c0a0b');
      ctx.strokeStyle = '#080708'; ctx.lineWidth = em * .035; each(ctx, (t, x, y) => ctx.strokeText(t, x, y));
      ctx.fillStyle = '#8d8785'; each(ctx, (t, x, y) => ctx.fillText(t, x, y));
      const top = L.rows[0][2] - em * .8, f = ctx.createLinearGradient(0, top, 0, L.rows.at(-1)[2] + em * .1);
      f.addColorStop(0, mix(color, '#ffffff', .42)); f.addColorStop(.55, mix(color, '#ffffff', .2)); f.addColorStop(1, color);
      ctx.globalAlpha = power; ctx.fillStyle = f; each(ctx, (t, x, y) => ctx.fillText(t, x, y)); ctx.globalAlpha = 1;
      add(near, .42);
    } else {
      add(near, .12); ctx.globalAlpha = .75 * power; ctx.drawImage(bloom(lit, [.3, .5, .2]), 0, 0, W, H); ctx.globalAlpha = 1;
      shade(em * .035, '#050405');
      const f = ctx.createLinearGradient(0, L.rows[0][2] - em * .8, 0, L.rows.at(-1)[2]);
      f.addColorStop(0, '#39343a'); f.addColorStop(1, '#141214');
      ctx.fillStyle = f; each(ctx, (t, x, y) => ctx.fillText(t, x, y));
    }

    // Wet pavement: a squeezed, softened mirror of the wall
    const gh = H - groundY, small = make(W / 2, gh), m = small.getContext('2d');
    m.translate(0, small.height); m.scale(1, -1);
    m.drawImage(canvas, 0, roofY * S, W * S, (groundY - roofY) * S, 0, 0, small.width, small.height);
    ctx.fillStyle = '#08080b'; ctx.fillRect(0, groundY, W, gh);
    ctx.globalAlpha = .6; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bloom(small, [.2, .4, .4]), 0, groundY, W, gh); ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, groundY, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.14, 'rgba(8,8,11,.1)'); g.addColorStop(1, 'rgba(20,18,19,.85)');
    ctx.fillStyle = g; ctx.fillRect(0, groundY, W, gh);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function animatePower() {
    cancelAnimationFrame(raf);
    const from = power, to = state.on ? 1 : 0, start = performance.now(), ms = to ? 900 : 250;
    if (calm.matches) { power = to; draw(); return; }
    const step = now => {
      const t = Math.min(1, (now - start) / ms);
      // One soft dip on the way up, like a sign warming
      const curve = to ? t * t * (3 - 2 * t) - .28 * Math.exp(-(((t - .5) / .1) ** 2)) : t;
      power = Math.max(0, Math.min(1, from + (to - from) * curve));
      draw();
      if (t < 1) raf = requestAnimationFrame(step); else { power = to; draw(); }
    };
    raf = requestAnimationFrame(step);
  }

  function update() {
    const name = state.text.trim(), color = COLORS[state.color][0].toLowerCase();
    const style = STYLES.find(s => s[0] === state.style)[1].toLowerCase();
    const msg = `Hi Scotty, I made a sign idea on your website: ${name ? `"${name}", ` : ''}${style} in ${color}, ${FONTS[state.font][0].toLowerCase()} lettering${state.roof ? ', with roofline lighting' : ''}. Can I get a quote?`;
    $('send').href = `sms:${PHONE}?&body=${encodeURIComponent(msg)}`;
    canvas.setAttribute('aria-label', `Preview of a sign reading ${name || 'Your Name'}, ${style} in ${color}${state.roof ? ' with matching roofline lighting' : ''}, ${state.on ? 'lit at night' : 'switched off'}`);
    draw();
  }

  const radios = (id, list, html) => {
    $(id).innerHTML = list.map((x, i) => `<label><input type="radio" name="${id}" id="${id}-${i}" value="${i}"${i ? '' : ' checked'}>${html(x)}</label>`).join('');
  };
  radios('styles', STYLES, x => `<span>${x[1]}</span>`);
  radios('fonts', FONTS, x => `<span>${x[0]}</span>`);
  radios('colors', COLORS, x => `<span class="dot" style="--c:${x[1]}" title="${x[0]}"><i>${x[0]}</i></span>`);
  $('styles').onchange = e => { state.style = STYLES[e.target.value][0]; update(); };
  $('colors').onchange = e => { state.color = +e.target.value; update(); };
  $('fonts').onchange = async e => { state.font = +e.target.value; await loadFont(); update(); };
  $('name').oninput = e => { state.text = e.target.value; update(); };
  $('roof').onchange = e => { state.roof = e.target.checked; update(); };
  $('power').onclick = () => {
    state.on = !state.on; $('power').setAttribute('aria-pressed', state.on); update(); animatePower();
  };
  $('save').onclick = () => canvas.toBlob(b => {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: 'my-sign-idea.png' });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    $('saved').textContent = 'Picture saved. Attach it to your text to Scotty.';
  });
  document.querySelectorAll('[data-try]').forEach(b => b.onclick = () => {
    const i = STYLES.findIndex(s => s[0] === b.dataset.try);
    $(`styles-${i}`).checked = true; state.style = b.dataset.try; update();
    $('top').scrollIntoView(); $('name').focus({ preventScroll: true });
  });

  const loadFont = () => Promise.race([document.fonts.load(FONTS[state.font][1]).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || (Math.round(r.width) === W && Math.round(r.height) === H)) return;
    W = Math.round(r.width); H = Math.round(r.height); S = Math.min(devicePixelRatio || 1, W > 900 ? 1.5 : 2);
    canvas.width = W * S; canvas.height = H * S; buildWall(); draw();
  }
  // Browsers may restore typed text after going back
  state.text = $('name').value; state.roof = $('roof').checked;
  new ResizeObserver(resize).observe(canvas); resize(); update();
  loadFont().then(() => { update(); animatePower(); });
})();
