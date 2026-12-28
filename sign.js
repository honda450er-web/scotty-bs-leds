// Live sign designer: draws a lit sign on a building at night.
// The wall is shaded by the light the sign gives off, so colour, style and size all change the scene.
(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('scene'), ctx = canvas.getContext('2d');
  const PHONE = '+14194813567';
  // Computers rarely handle text links, so they get email instead
  const MOBILE = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  // Browsers inside apps like Messenger usually block downloads
  const IN_APP = /FBAN|FBAV|FB_IAB|Messenger|Instagram|; wv\)/i.test(navigator.userAgent);
  let touched = false;

  const COLORS = [
    ['Red', '#ff2b1c'], ['Orange', '#ff7414'], ['Warm white', '#ffcf8f'], ['White', '#e6eeff'],
    ['Ice blue', '#35cfff'], ['Blue', '#2f55ff'], ['Green', '#27f05a'], ['Pink', '#ff3d9a']
  ];
  // What the LED line itself looks like up close: nearly white, warmer for red and orange
  const HOT = ['#ffc65c', '#ffdc7a', '#fff3dc', '#ffffff', '#e4fbff', '#c3d0ff', '#dcffe2', '#ffdcee'];
  const STYLES = [['outline', 'LED outline'], ['panel', 'Lit panel'], ['face', 'Lit letters'], ['halo', 'Halo glow']];
  const FONTS = [
    ['Block', '400 100px "Russo One"'], ['Script', '400 100px Pacifico'],
    ['Round', '700 100px Fredoka'], ['Classic', '400 100px "Alfa Slab One"']
  ];
  const WALLS = ['Dark wood', 'Brick', 'Light block', 'Metal'];
  // color2 is for the small line and the roofline; -1 means match the sign
  const state = { tag: '', color2: -1, wall: 0, text: '', style: 'outline', color: 0, font: 0, roof: true, on: true, logo: null, photo: null, px: .5, py: .4, size: 1 };
  let W = 0, H = 0, S = 1, wall = null, night = 1, box = null, power = 0, raf = 0;

  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (hex, to, t) => { const a = rgb(hex), b = rgb(to); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`; };

  // Wall surface, before any light falls on it
  function buildWall() {
    const c = make(W * S, H * S), g = c.getContext('2d');
    if (state.photo) {
      // Visitor's own building: fill the frame, and work out how much to darken it for night
      const p = state.photo, k = Math.max(c.width / p.width, c.height / p.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(p, (c.width - p.width * k) / 2, (c.height - p.height * k) / 2, p.width * k, p.height * k);
      const t = make(16, 16), h = t.getContext('2d'); h.drawImage(c, 0, 0, 16, 16);
      const d = h.getImageData(0, 0, 16, 16).data; let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
      night = Math.max(.3, Math.min(1, .2 / (sum / (768 * 255) + .01)));
      wall = c; return;
    }
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.scale(S, S);
    if (state.wall) { paintWall(g, rnd); wall = c; return; }
    const plank = Math.max(34, W / 30);
    for (let x = 0; x < W; x += plank) {
      const v = 128 + rnd() * 26;
      g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(x, 0, plank + 1, H);
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * .07})`;
        g.fillRect(x + rnd() * plank, rnd() * H, 1 + rnd() * 1.6, 40 + rnd() * H * .5);
      }
      g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(x, 0, 2, H);
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 2, 0, 1.2, H);
    }
    wall = c;
  }

  function paintWall(g, rnd) {
    const grey = (v, r = 0, b = 0) => `rgb(${v + r | 0},${v | 0},${v + b | 0})`;
    if (state.wall === 3) {
      // Ribbed metal panels
      const rib = Math.max(20, W / 58);
      for (let x = 0; x < W; x += rib) {
        const f = g.createLinearGradient(x, 0, x + rib, 0);
        f.addColorStop(0, '#4d5054'); f.addColorStop(.12, '#c3c7cc'); f.addColorStop(.3, '#93979c'); f.addColorStop(.8, '#85898e'); f.addColorStop(1, '#3e4145');
        g.fillStyle = f; g.fillRect(x, 0, rib + 1, H);
      }
      return;
    }
    const brick = state.wall === 1, bw = brick ? Math.max(30, W / 34) : Math.max(74, W / 13), bh = brick ? bw * .36 : bw * .5, gap = brick ? 2.4 : 1.6;
    g.fillStyle = brick ? '#6f6a67' : '#8e8d8c'; g.fillRect(0, 0, W, H);
    for (let y = 0, row = 0; y < H; y += bh, row++) for (let x = row % 2 ? -bw / 2 : 0; x < W; x += bw) {
      g.fillStyle = brick ? grey(98 + rnd() * 40, 46, -10) : grey(188 + rnd() * 14, 2, -2);
      g.fillRect(x, y, bw - gap, bh - gap);
      g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x, y, bw - gap, 1);
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y + bh - gap - 1.2, bw - gap, 1.2);
      for (let i = 0; i < (brick ? 5 : 14); i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * .1})`; g.fillRect(x + rnd() * (bw - gap - 4), y + rnd() * (bh - gap - 3), 1 + rnd() * 4, 1 + rnd() * 2); }
    }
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
  function layout(cx, cy, maxW, maxH) {
    const text = state.text.trim() || 'Your Name', words = text.split(/\s+/), options = [[text]];
    for (let i = 1; i < words.length; i++) options.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
    let best = null;
    for (const lines of options) {
      setFont(ctx, 100);
      const m = lines.map(l => ctx.measureText(l));
      const wide = Math.max(...m.map(a => a.actualBoundingBoxLeft + a.actualBoundingBoxRight));
      const up = Math.max(...m.map(a => a.actualBoundingBoxAscent)), down = Math.max(...m.map(a => a.actualBoundingBoxDescent));
      const step = (up + down) * 1.16, tall = up + down + step * (lines.length - 1);
      const size = Math.min(maxW / wide, maxH / tall) * 100;
      if (!best || size > best.size * 1.05) best = { lines, size, up: up * size / 100, step: step * size / 100, tall: tall * size / 100 };
    }
    const y0 = cy - best.tall / 2 + best.up;
    return { size: best.size, tall: best.tall, rows: best.lines.map((t, i) => [t, cx, y0 + i * best.step]) };
  }

  let version = 0;
  function draw() {
    if (!W) return;
    const color = COLORS[state.color][1], hot = HOT[state.color], traced = state.style === 'outline' || state.style === 'panel', second = state.color2 < 0 ? color : COLORS[state.color2][1], own = !!state.photo, logo = state.logo;
    const roofY = own ? 0 : H * .12, groundY = own ? H : H * .87, roof_ = state.roof && !own;
    const cx = own ? state.px * W : W / 2, cy = own ? state.py * H : (roofY + 8 + groundY) / 2;
    const maxW = own ? W * .5 * state.size : W * (W < 600 ? .84 : .7), room = own ? H * .42 * state.size : (groundY - roofY) * (W < 600 ? .58 : .66);
    const small = state.tag.trim(), maxH = small ? room * .72 : room;
    const L = logo ? null : layout(cx, cy, maxW, maxH);
    if (logo) { const k = Math.min(maxW / logo.width, maxH / logo.height); box = [cx - logo.width * k / 2, cy - logo.height * k / 2, logo.width * k, logo.height * k]; }
    const em = logo ? Math.min(box[3], box[2] * .7) * .55 : L.size, tube = Math.max(1.7, em * .03), edge = em * .125;
    // The small line sits under the name or logo, as solid lit letters
    let tag = null;
    if (small) {
      const f = z => `700 ${z}px Saira, Arial, sans-serif`; ctx.font = f(100);
      const z = Math.min(room * .23, maxW * .94 / ctx.measureText(small).width * 100), tall = logo ? box[3] : L.tall;
      const pad = em * (traced ? .2 : .1) + z * .3, lift = (z * .72 + pad) / 2;
      if (logo) box[1] -= lift; else L.rows.forEach(r => { r[2] -= lift; });
      tag = { z, y: cy - lift + tall / 2 + pad + z * .72, paint: (g, x = 0, y = 0) => { g.font = f(z); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.fillText(small, cx + x, tag.y + y); } };
    }
    const each = (g, fn) => { setFont(g, em); L.rows.forEach(r => fn(r[0], r[1], r[2])); };
    const layer = fn => { const c = make(W * S, H * S), g = c.getContext('2d'); g.scale(S, S); fn(g); return c; };
    const gap = em * .05, tints = {};
    // The logo's silhouette in one colour, grown outward by r
    const grow = (g, r, col) => {
      if (!tints[col]) { const c = tints[col] = make(box[2] * S, box[3] * S), q = c.getContext('2d'); q.drawImage(traced ? state.solid : logo, 0, 0, c.width, c.height); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); }
      if (r <= 0) { g.drawImage(tints[col], ...box); return; }
      const steps = Math.max(12, Math.min(72, Math.round(r * 3)));
      for (let i = 0; i < steps; i++) { const a = i / steps * Math.PI * 2; g.drawImage(tints[col], box[0] + Math.cos(a) * r, box[1] + Math.sin(a) * r, box[2], box[3]); }
      g.drawImage(tints[col], ...box);
    };
    // A ring around the letters: from distance a to distance b outside the edge
    const ring = (a, b, col) => layer(g => {
      if (logo) { grow(g, b, col); g.globalCompositeOperation = 'destination-out'; grow(g, a, '#000000'); return; }
      g.strokeStyle = g.fillStyle = col; g.lineWidth = b * 2; each(g, (t, x, y) => g.strokeText(t, x, y));
      g.globalCompositeOperation = 'destination-out';
      each(g, (t, x, y) => g.fillText(t, x, y));
      if (a > 0) { g.lineWidth = a * 2; each(g, (t, x, y) => g.strokeText(t, x, y)); }
    });
    const lit = logo && state.style === 'face' ? layer(g => { g.imageSmoothingQuality = 'high'; g.drawImage(logo, ...box); }) : logo && traced ? ring(gap, gap + tube, color) : traced ? ring(0, tube, color) : state.style === 'halo' ? ring(0, em * .075, color)
      : layer(g => { g.fillStyle = color; each(g, (t, x, y) => g.fillText(t, x, y)); });

    // Everything that gives off light
    const extras = g => { g.globalAlpha = power; g.fillStyle = second; if (roof_) g.fillRect(0, roofY - 2, W, 5); if (tag) tag.paint(g); };
    const glow = make(W, H), e = glow.getContext('2d');
    e.globalAlpha = power; e.drawImage(lit, 0, 0, W, H);
    if (second === color) extras(e);
    // Bigger scenes need wider light to fill the wall the same way
    const wide = src => bloom(src, W > 800 ? [0, .06, .14, .32, .7, 1.6, 3, 4] : [0, .06, .16, .36, .7, 1.2, 1.7]);

    // Light on the wall, then the wall's own surface multiplied in
    const light = make(W, H), l = light.getContext('2d');
    const amb = l.createLinearGradient(0, 0, 0, H);
    const n = own ? night : 0, tone = (r, g, b) => `rgb(${r},${g},${b})`;
    amb.addColorStop(0, own ? tone(205 * n, 212 * n, 255 * n) : ['#2a2c39', '#4b4a58', '#4a4d60', '#454956'][state.wall]); amb.addColorStop(1, own ? tone(190 * n, 195 * n, 235 * n) : ['#1a1b24', '#2c2b35', '#2b2d3a', '#292b35'][state.wall]);
    l.fillStyle = amb; l.fillRect(0, 0, W, H);
    l.globalCompositeOperation = 'lighter';
    const gain = logo && state.style === 'face' ? 1 : state.style === 'face' || (state.style === 'halo' && W > 800) ? 1 : 2, boost = state.style === 'panel' ? 1 : 0;
    // Cap each channel at the LED colour so strong light stays the right hue instead of drifting to yellow
    const cast = (src, cap, times) => {
      const c = make(W, H), k = c.getContext('2d'), spill = wide(src);
      k.fillStyle = '#000'; k.fillRect(0, 0, W, H); k.globalCompositeOperation = 'lighter';
      for (let i = 0; i < times; i++) k.drawImage(spill, 0, 0, W, H);
      if (cap) { k.globalCompositeOperation = 'darken'; k.fillStyle = cap; k.fillRect(0, 0, W, H); }
      l.drawImage(c, 0, 0);
    };
    cast(glow, logo && state.style === 'face' ? null : color, gain + boost);
    if (second !== color && (roof_ || tag)) { const o = make(W, H); extras(o.getContext('2d')); cast(o, second, 2); }

    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.drawImage(wall, 0, 0, W, H);
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(light, 0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';

    if (!own) {
    // Roof edge
    const roof = ctx.createLinearGradient(0, 0, 0, roofY);
    roof.addColorStop(0, '#0b0a0c'); roof.addColorStop(1, '#1b191c');
    ctx.fillStyle = roof; ctx.fillRect(0, 0, W, roofY - 2);
    const under = ctx.createLinearGradient(0, roofY, 0, roofY + H * .1);
    under.addColorStop(0, `rgba(0,0,0,${state.roof ? .1 : .65})`); under.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = under; ctx.fillRect(0, roofY, W, H * .1);
    if (state.roof) {
      ctx.fillStyle = '#4a4648'; ctx.fillRect(0, roofY - 2, W, 5);
      ctx.globalAlpha = power; ctx.fillStyle = second; ctx.fillRect(0, roofY - 2, W, 5);
      ctx.fillStyle = mix(second, '#ffffff', .72); ctx.fillRect(0, roofY - .5, W, 2); ctx.globalAlpha = 1;
    }
    }

    const shade = (depth, col) => {
      for (let d = depth; d > 0; d -= .8) { ctx.fillStyle = col; each(ctx, (t, x, y) => ctx.fillText(t, x + d * .35, y + d)); }
    };
    const add = (img, a) => { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.drawImage(img, 0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
    const near = bloom(glow, [0, .3, .3, .22, .12]);

    // Built the way Scotty builds them: one panel cut to the outline, a thin LED line on the edge of the letters,
    // and colour that bleeds across the panel and fades toward the middle of each letter
    const tracedSign = () => {
      const put = (c, a = 1) => { ctx.globalAlpha = a; ctx.drawImage(c, 0, 0, W, H); ctx.globalAlpha = 1; };
      const out = (logo ? gap + tube : 0) + edge, inner = logo ? gap : 0;
      const plate = (r, col, dx = 0, dy = 0) => layer(g => {
        g.translate(dx, dy);
        if (logo) { grow(g, r, col); return; }
        g.strokeStyle = g.fillStyle = col; g.lineWidth = r * 2; each(g, (t, x, y) => { g.strokeText(t, x, y); g.fillText(t, x, y); });
      });
      const letters = col => layer(g => { if (logo) { grow(g, 0, col); return; } g.fillStyle = col; each(g, (t, x, y) => g.fillText(t, x, y)); });
      put(bloom(plate(out, '#000000', em * .03, em * .06), [0, .3, .5, .3]), .8);
      put(plate(out, '#1b1819', em * .012, em * .028)); put(plate(out, mix(color, '#141213', .45), em * .012, em * .028), power);
      const body = plate(out, '#0b090a'), panel = state.style === 'panel'; put(body);
      if (panel) { put(plate(out, '#8b8786')); put(plate(out, mix(color, '#2a2729', .3)), power); }
      const skin = (src, weights, a) => { const c = make(W * S, H * S), g = c.getContext('2d'); g.drawImage(bloom(src, weights), 0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(body, 0, 0); add(c, a); };
      const px = [0, .1, .22, .4, .6, .55, .3];
      skin(lit, px, (panel ? .5 : 1) * power); if (!panel) skin(lit, px, .5 * power);
      if (panel) { put(letters('#0d0b0d')); add(near, .1); }
      if (logo) { ctx.globalAlpha = .5 + .5 * power; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(logo, ...box); ctx.globalAlpha = 1; }
      const rim = Math.max(1, em * .009); put(ring(out - rim, out, color), .12 + .5 * power);
      put(ring(inner, inner + tube, '#77716f')); put(lit, power); put(ring(inner + tube * .12, inner + tube * .88, hot), power);
      add(near, .55);
    };

    if (traced) tracedSign();
    else if (logo) {
      const art = a => { ctx.globalAlpha = a; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(logo, ...box); ctx.globalAlpha = 1; };
      const put = c => ctx.drawImage(c, 0, 0, W, H);
      if (state.style === 'face') {
        for (let d = em * .07; d > 0; d -= 1) put(layer(g => { g.translate(d * .35, d); grow(g, 1.5, '#0c0a0b'); }));
        art(1); ctx.globalAlpha = .55 * (1 - power); put(layer(g => grow(g, 0, '#2a2729'))); ctx.globalAlpha = 1;
        add(near, .5);
      } else {
        add(near, .12); ctx.globalAlpha = .75 * power; put(bloom(lit, [.3, .5, .2])); ctx.globalAlpha = 1;
        put(layer(g => { g.translate(em * .012, em * .03); grow(g, 1, '#050405'); })); art(1);
        ctx.globalAlpha = .28; put(layer(g => grow(g, 0, '#0d0b0d'))); ctx.globalAlpha = 1;
      }
    } else if (state.style === 'face') {
      ctx.fillStyle = 'rgba(0,0,0,.5)'; each(ctx, (t, x, y) => ctx.fillText(t, x + em * .05, y + em * .11));
      shade(em * .065, '#0c0a0b');
      ctx.strokeStyle = '#080708'; ctx.lineWidth = em * .035; each(ctx, (t, x, y) => ctx.strokeText(t, x, y));
      ctx.fillStyle = '#8d8785'; each(ctx, (t, x, y) => ctx.fillText(t, x, y));
      const top = L.rows[0][2] - em * .8, f = ctx.createLinearGradient(0, top, 0, L.rows.at(-1)[2] + em * .1);
      f.addColorStop(0, mix(color, '#1a1718', .16)); f.addColorStop(1, mix(color, '#1a1718', .34));
      ctx.globalAlpha = power; ctx.fillStyle = f; each(ctx, (t, x, y) => ctx.fillText(t, x, y));
      const rimmed = (w, col) => layer(g => { g.strokeStyle = g.fillStyle = col; g.lineWidth = w * 2; each(g, (t, x, y) => g.strokeText(t, x, y)); g.globalCompositeOperation = 'destination-in'; const m = layer(q => { q.fillStyle = '#000'; each(q, (t, x, y) => q.fillText(t, x, y)); }); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(m, 0, 0); });
      ctx.drawImage(rimmed(em * .03, hot), 0, 0, W, H); ctx.globalAlpha = 1;
      add(near, .22);
    } else {
      add(near, .12); ctx.globalAlpha = .75 * power; ctx.drawImage(bloom(lit, [.3, .5, .2]), 0, 0, W, H); ctx.globalAlpha = 1;
      shade(em * .035, '#050405');
      const f = ctx.createLinearGradient(0, L.rows[0][2] - em * .8, 0, L.rows.at(-1)[2]);
      f.addColorStop(0, '#39343a'); f.addColorStop(1, '#141214');
      ctx.fillStyle = f; each(ctx, (t, x, y) => ctx.fillText(t, x, y));
    }

    if (tag) {
      ctx.strokeStyle = '#0b090b'; ctx.lineWidth = tag.z * .3; ctx.font = `700 ${tag.z}px Saira, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      ctx.strokeText(small, cx + tag.z * .03, tag.y + tag.z * .06);
      ctx.fillStyle = '#8d8785'; tag.paint(ctx);
      ctx.globalAlpha = power; ctx.fillStyle = mix(second, '#ffffff', .14); tag.paint(ctx); ctx.globalAlpha = 1;
      const o = make(W, H), g = o.getContext('2d'); g.globalAlpha = power; g.fillStyle = second; tag.paint(g); add(bloom(o, [0, .3, .3, .2]), .55);
    }

    if (own) return;
    // Wet pavement: a squeezed, softened mirror of the wall
    const gh = H - groundY, mirror = make(W / 2, gh), m = mirror.getContext('2d');
    m.translate(0, mirror.height); m.scale(1, -1);
    m.drawImage(canvas, 0, roofY * S, W * S, (groundY - roofY) * S, 0, 0, mirror.width, mirror.height);
    ctx.fillStyle = '#08080b'; ctx.fillRect(0, groundY, W, gh);
    ctx.globalAlpha = .6; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bloom(mirror, [.2, .4, .4]), 0, groundY, W, gh); ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, groundY, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.14, 'rgba(8,8,11,.1)'); g.addColorStop(1, 'rgba(20,18,19,.85)');
    ctx.fillStyle = g; ctx.fillRect(0, groundY, W, gh);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function animatePower() {
    cancelAnimationFrame(raf);
    const from = power, to = state.on ? 1 : 0, ms = to ? 900 : 250;
    if (calm.matches) { power = to; draw(); return; }
    // Draw the sign unlit and lit once each, then fade between the two: far lighter work for phones
    const copy = () => { const c = make(canvas.width, canvas.height); c.getContext('2d').drawImage(canvas, 0, 0); return c; };
    const snap = v => {
      const before = copy(); if (power === v) return before;
      const was = power; power = v; draw(); const c = copy(); power = was;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(before, 0, 0); return c;
    };
    const mine = ++version; let dark = null, lit = null, begun = 0;
    const step = now => {
      if (mine !== version) { power = to; draw(); return; }
      if (!dark) { dark = snap(0); raf = requestAnimationFrame(step); return; }
      if (!lit) { lit = snap(1); raf = requestAnimationFrame(step); return; }
      begun = begun || now;
      const t = Math.min(1, (now - begun) / ms);
      // One soft dip on the way up, like a sign warming
      const curve = to ? t * t * (3 - 2 * t) - .28 * Math.exp(-(((t - .5) / .1) ** 2)) : t;
      power = Math.max(0, Math.min(1, from + (to - from) * curve));
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(dark, 0, 0);
      ctx.globalAlpha = power; ctx.drawImage(lit, 0, 0); ctx.globalAlpha = 1;
      if (t < 1) raf = requestAnimationFrame(step); else power = to;
    };
    raf = requestAnimationFrame(step);
  }

  // A link that reopens this exact design. It sits after the #, so it is never sent to a server.
  const link = () => `${location.origin}${location.pathname}#${new URLSearchParams({ sign: state.text.trim(), style: state.style, color: state.color, font: state.font, roof: +state.roof, line: state.tag.trim(), color2: state.color2, wall: state.wall })}`;
  function readLink() {
    const q = new URLSearchParams(location.hash.slice(1));
    if (!q.has('sign') && !q.has('style')) return false;
    const num = (k, list) => Math.max(0, Math.min(list.length - 1, parseInt(q.get(k)) || 0));
    const s = Math.max(0, STYLES.findIndex(x => x[0] === q.get('style')));
    Object.assign(state, { text: (q.get('sign') || '').slice(0, 28), style: STYLES[s][0], color: num('color', COLORS), font: num('font', FONTS), roof: q.get('roof') !== '0', tag: (q.get('line') || '').slice(0, 30), color2: q.has('color2') ? Math.max(-1, Math.min(COLORS.length - 1, parseInt(q.get('color2')) || 0)) : -1, wall: num('wall', WALLS), logo: null, photo: null });
    $('name').value = state.text; $('roof').checked = state.roof;
    showState();
    return true;
  }
  // Make the controls match the design
  function showState() {
    const s = STYLES.findIndex(x => x[0] === state.style);
    $('tag').value = state.tag; $(`colors2-${state.color2 + 1}`).checked = $(`walls-${state.wall}`).checked = true;
    $(`styles-${s}`).checked = $(`colors-${state.color}`).checked = $(`fonts-${state.font}`).checked = true;
  }

  function update() {
    version++;
    const name = state.text.trim(), color = COLORS[state.color][0].toLowerCase();
    const style = STYLES.find(s => s[0] === state.style)[1].replace(/^[LH](?=[a-z])/, c => c.toLowerCase());
    const extra = `${state.tag.trim() ? `, with "${state.tag.trim()}" underneath` : ''}${state.color2 >= 0 && (state.tag.trim() || (state.roof && !state.photo)) ? `, roofline and small line in ${COLORS[state.color2][0].toLowerCase()}` : ''}`;
    const place = state.photo ? ' on a photo of my building' : '';
    const msg = state.logo ? `Hi Scotty, I turned my logo into a sign${place} on your website: ${style}${state.style === 'face' ? '' : ` in ${color}`}${extra}. I'll send the picture next. Can I get a quote?`
      : `Hi Scotty, I made a sign idea${place} on your website: ${name ? `"${name}", ` : ''}${style} in ${color}, ${FONTS[state.font][0].toLowerCase()} lettering${state.roof && !state.photo ? ', roofline lighting' : ''}${extra}. Can I get a quote?`;
    const full = state.logo || state.photo ? msg : `${msg}\n\nSee it here: ${link()}`;
    $('send').href = MOBILE ? `sms:${PHONE}?&body=${encodeURIComponent(full)}` : `mailto:scottybleds@gmail.com?subject=${encodeURIComponent('Sign idea' + (name ? ': ' + name : ''))}&body=${encodeURIComponent(full.replace(/\n/g, '\r\n'))}`;
    if (touched && MOBILE) $('bartext').href = $('send').href;
    $('copy').hidden = !!(state.logo || state.photo);
    canvas.setAttribute('aria-label', state.logo ? `Preview of your logo as a lit sign${place}` : `Preview of a sign reading ${name || 'Your Name'}, ${style} in ${color}${state.photo ? ' on your building' : state.roof ? ' with matching roofline lighting' : ''}, ${state.on ? 'lit at night' : 'switched off'}`);
    draw();
  }

  const radios = (id, list, html) => {
    $(id).innerHTML = list.map((x, i) => `<label><input type="radio" name="${id}" id="${id}-${i}" value="${i}"${i ? '' : ' checked'}>${html(x)}</label>`).join('');
  };
  radios('styles', STYLES, x => `<span>${x[1]}</span>`);
  radios('fonts', FONTS, x => `<span>${x[0]}</span>`);
  radios('colors', COLORS, x => `<span class="dot" style="--c:${x[1]}" title="${x[0]}"><i>${x[0]}</i></span>`);
  radios('walls', WALLS, x => `<span>${x}</span>`);
  radios('colors2', [['Match', '']].concat(COLORS), x => x[1] ? `<span class="dot" style="--c:${x[1]}" title="${x[0]}"><i>${x[0]}</i></span>` : '<span class="match">Match</span>');
  $('walls').onchange = e => { state.wall = +e.target.value; buildWall(); update(); };
  $('colors2').onchange = e => { state.color2 = e.target.value - 1; update(); };
  $('tag').oninput = e => { state.tag = e.target.value; update(); };
  let last = -1;
  $('surprise').onclick = async () => {
    // Pairs that look good together: style, color, second color, lettering, wall
    const looks = [[0, 7, 4, 1, 0], [1, 3, 1, 0, 0], [3, 2, -1, 3, 2], [0, 4, 7, 2, 3], [2, 0, 3, 3, 0], [3, 4, 3, 1, 1], [0, 6, 2, 0, 3], [1, 2, 0, 1, 1], [3, 5, 4, 0, 2], [0, 0, 2, 0, 0], [2, 3, 5, 0, 1]];
    let i; do i = Math.random() * looks.length | 0; while (i === last); last = i;
    const [s, color, color2, font, wallNo] = looks[i];
    Object.assign(state, { style: STYLES[s][0], color, color2, font, wall: wallNo, roof: !state.photo || state.roof, on: true });
    $('roof').checked = state.roof; $('power').setAttribute('aria-pressed', true); touched = true;
    showState(); await loadFont(); buildWall(); power = 0; update(); animatePower();
  };
  $('styles').onchange = e => { state.style = STYLES[e.target.value][0]; update(); };
  $('colors').onchange = e => { state.color = +e.target.value; update(); };
  $('fonts').onchange = async e => { state.font = +e.target.value; await loadFont(); update(); };
  $('name').oninput = e => { state.text = e.target.value; update(); };
  $('roof').onchange = e => { state.roof = e.target.checked; update(); };
  $('power').onclick = () => {
    state.on = !state.on; $('power').setAttribute('aria-pressed', state.on); update(); animatePower();
  };
  const say = t => { $('saved').textContent = t; };
  const canShare = (() => { try { return matchMedia('(pointer: coarse)').matches && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch { return false; } })();
  if (canShare) $('save').textContent = 'Share picture';
  $('save').onclick = () => canvas.toBlob(async b => {
    if (canShare) {
      try { await navigator.share({ files: [new File([b], 'my-sign-idea.png', { type: 'image/png' })] }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    if (IN_APP) { $('keep').querySelector('img').src = canvas.toDataURL('image/jpeg', .92); $('keep').showModal(); return; }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: 'my-sign-idea.png' });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say(`Picture saved. Attach it to your ${MOBILE ? 'text' : 'email'} to Scotty.`);
  }, 'image/png');

  // Pictures stay on the visitor's device: they are only drawn on this page
  async function readImage(file, max) {
    const url = URL.createObjectURL(file), img = new Image();
    try { img.src = url; await img.decode(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
    const w = img.naturalWidth || 600, h = img.naturalHeight || 600, k = Math.min(1, max / Math.max(w, h)), c = make(w * k, h * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
  }
  // Drop a flat background (from the edges in), trim, and light up all-dark logos in white
  function cutOut(c) {
    const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width, h = c.height;
    const far = (i, j) => Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]);
    const corners = [0, w - 1, (h - 1) * w, h * w - 1].map(i => i * 4);
    if (corners.every(i => d[i + 3] > 250 && far(i, 0) < 60)) {
      const ref = [d[0], d[1], d[2]], seen = new Uint8Array(w * h), q = [];
      const near = p => Math.abs(d[p * 4] - ref[0]) + Math.abs(d[p * 4 + 1] - ref[1]) + Math.abs(d[p * 4 + 2] - ref[2]) < 90;
      const visit = p => { if (!seen[p] && near(p)) { seen[p] = 1; q.push(p); } };
      for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
      for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
      while (q.length) { const p = q.pop(), x = p % w; if (x) visit(p - 1); if (x < w - 1) visit(p + 1); if (p >= w) visit(p - w); if (p < w * (h - 1)) visit(p + w); }
      for (let p = 0; p < w * h; p++) if (seen[p]) d[p * 4 + 3] = 0;
    }
    let sum = 0, n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let p = 0; p < w * h; p++) if (d[p * 4 + 3] > 40) {
      const x = p % w, y = (p / w) | 0; n++; sum += Math.max(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (!n) return null;
    if (sum / n < 80) for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 245;
    g.putImageData(im, 0, 0);
    const o = make(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(c, -x0, -y0); return o;
  }
  // The logo's outside shape with inner gaps filled, so the LED runs around it instead of through it
  function outside(c) {
    const o = make(c.width + 2, c.height + 2), g = o.getContext('2d'), w = o.width, h = o.height; g.drawImage(c, 1, 1);
    const im = g.getImageData(0, 0, w, h), d = im.data, seen = new Uint8Array(w * h), q = [0]; seen[0] = 1;
    const visit = p => { if (!seen[p] && d[p * 4 + 3] < 90) { seen[p] = 1; q.push(p); } };
    while (q.length) { const p = q.pop(), x = p % w; if (x) visit(p - 1); if (x < w - 1) visit(p + 1); if (p >= w) visit(p - w); if (p < w * (h - 1)) visit(p + w); }
    for (let p = 0; p < w * h; p++) if (!seen[p]) d[p * 4 + 3] = 255;
    g.putImageData(im, 0, 0);
    const out = make(c.width, c.height); out.getContext('2d').drawImage(o, -1, -1); return out;
  }
  function mode() {
    state.solid = state.logo && outside(state.logo);
    $('fonts').parentElement.disabled = !!state.logo;
    $('sizer').hidden = !state.photo; $('roofwrap').hidden = $('walls').parentElement.hidden = !!state.photo;
    $('reset').hidden = !state.photo && !state.logo;
    canvas.classList.toggle('drag', !!state.photo);
    buildWall(); update();
  }
  const pick = (id, fn) => { $(id).onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { await fn(f); touched = true; mode(); if (Math.abs($('design').getBoundingClientRect().top) > innerHeight) $('design').scrollIntoView(); } catch { say('That file would not open. Try a JPG or PNG.'); }
  }; };
  pick('logo', async f => { const l = cutOut(await readImage(f, 700)); if (!l) throw 0; state.logo = l; say('Your logo is a sign. It stays on your device until you send it.'); });
  pick('photo', async f => { state.photo = await readImage(f, 1800); say('Drag the sign into place. Your photo stays on your device.'); });
  $('size').oninput = e => { state.size = +e.target.value; draw(); };
  $('reset').onclick = () => { state.logo = state.photo = null; state.px = .5; state.py = .4; state.size = 1; $('size').value = 1; say(''); mode(); };
  $('name').addEventListener('input', () => { if (state.logo) { state.logo = null; mode(); } });
  const move = e => {
    if (!state.photo || !(e.buttons || e.type === 'pointerdown')) return;
    const r = canvas.getBoundingClientRect();
    state.px = Math.max(.05, Math.min(.95, (e.clientX - r.left) / r.width)); state.py = Math.max(.05, Math.min(.95, (e.clientY - r.top) / r.height)); draw();
  };
  canvas.onpointerdown = e => { if (state.photo) { canvas.setPointerCapture(e.pointerId); move(e); } };
  canvas.onpointermove = move;
  $('addlogo').onclick = () => $('logo').click();
  $('mine').onclick = async () => {
    try {
      state.logo = cutOut(await readImage(await (await fetch('images/logo-s.webp')).blob(), 700)); state.photo = null;
      say('That is my logo. Now add yours.'); mode(); $('design').scrollIntoView();
    } catch { $('design').scrollIntoView(); }
  };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link()); say('Link copied. Anyone who opens it sees this sign.'); }
    catch { history.replaceState(null, '', link()); say('Copy the address at the top of your browser to share this sign.'); }
  };
  document.querySelector('.panel').addEventListener('input', () => { touched = true; update(); });
  document.querySelector('#compare input').oninput = e => $('compare').style.setProperty('--x', e.target.value + '%');
  if (!MOBILE) $('send').textContent = 'Email Scotty this idea';

  const loadFont = () => Promise.race([document.fonts.load(FONTS[state.font][1]).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || (Math.round(r.width) === W && Math.round(r.height) === H)) return;
    W = Math.round(r.width); H = Math.round(r.height); S = Math.min(devicePixelRatio || 1, W > 900 ? 1.5 : 2);
    canvas.width = W * S; canvas.height = H * S; version++; buildWall(); draw();
  }
  // Browsers may restore typed text after going back
  state.text = $('name').value; state.tag = $('tag').value; state.roof = $('roof').checked;
  if (readLink()) $('design').scrollIntoView();
  addEventListener('hashchange', async () => { if (readLink()) { $('design').scrollIntoView(); await loadFont(); mode(); } });
  update();
  // Let the page appear first, then draw the sign
  const painted = new Promise(r => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 400); });
  Promise.all([loadFont(), painted]).then(() => { new ResizeObserver(resize).observe(canvas); resize(); animatePower(); });
})();
