// Live sign designer: draws a lit sign on a building at night.
// The wall is shaded by the light the sign gives off, so colour, style and size all change the scene.
(() => {
  // The home page shows a shorter version of this tool. Controls it leaves out get a stand-in that is never seen
  const spare = {}, $ = id => document.getElementById(id) || spare[id] || (() => { const i = document.createElement('input'); document.createElement('fieldset').append(i); return spare[id] = i; })();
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
  const SAMPLE = "Scotty B's"; // shown until a name is typed
  const WALLS = ['Dark wood', 'Brick', 'Light block', 'Metal'];
  // color2 is for the small line and the roofline; -1 means match the sign
  const state = { tag: '', color2: -1, wall: 0, text: '', style: 'halo', color: 2, font: 0, roof: true, on: true, logo: null, brand: false, photo: null, px: .5, py: .4, size: 1 };
  let W = 0, H = 0, S = 1, wall = null, night = 1, box = null, power = 0, raf = 0;

  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (hex, to, t) => { const a = rgb(hex), b = rgb(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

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
      g.globalCompositeOperation = 'lighter'; for (let a = weights[i]; a > 0; a--) { g.globalAlpha = Math.min(1, a); g.drawImage(l, 0, 0); }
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
    const text = state.text.trim() || SAMPLE, words = text.split(/\s+/), options = [[text]];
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
    if (!W || !wall) return;
    // With a logo, the LED can take the logo's own colours, shape by shape
    const logo = state.logo, brand = !!logo && state.brand, color = brand ? logo.main : COLORS[state.color][1], hot = brand ? mix(color, '#ffffff', .62) : HOT[state.color], tint = brand ? '' : color, traced = state.style === 'outline' || state.style === 'panel', second = state.color2 < 0 ? color : COLORS[state.color2][1], own = !!state.photo;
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
      const f = z => `700 ${z}px "SB Sans", Arial, sans-serif`; ctx.font = f(100);
      const z = Math.min(room * .23, maxW * .94 / ctx.measureText(small).width * 100), tall = logo ? box[3] : L.tall;
      const pad = em * (traced ? .2 : .1) + z * .3, lift = (z * .72 + pad) / 2;
      if (logo) box[1] -= lift; else L.rows.forEach(r => { r[2] -= lift; });
      tag = { z, y: cy - lift + tall / 2 + pad + z * .72, paint: (g, x = 0, y = 0) => { g.font = f(z); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.fillText(small, cx + x, tag.y + y); } };
    }
    const each = (g, fn) => { setFont(g, em); L.rows.forEach(r => fn(r[0], r[1], r[2])); };
    const layer = fn => { const c = make(W * S, H * S), g = c.getContext('2d'); g.scale(S, S); fn(g); return c; };
    const gap = em * .05, fit = logo ? box[2] / logo.width : 1;
    // One layer of the logo, in its own colours or tinted
    const stamp = (c, col, x = 0, y = 0) => layer(g => {
      g.imageSmoothingQuality = 'high'; g.drawImage(c, box[0] - logo.pad * fit + x, box[1] - logo.pad * fit + y, c.width * fit, c.height * fit);
      if (col) { g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, W, H); }
    });
    const lettersLit = () => { const c = stamp(logo.face(!!tint)); if (tint) { const g = c.getContext('2d'); g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-in'; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(stamp(logo.face(true)), 0, 0); } return c; };
    // A ring around the letters: from distance a to distance b outside the edge
    const ring = (a, b, col) => layer(g => {
      g.strokeStyle = g.fillStyle = col; g.lineWidth = b * 2; each(g, (t, x, y) => g.strokeText(t, x, y));
      g.globalCompositeOperation = 'destination-out';
      each(g, (t, x, y) => g.fillText(t, x, y));
      if (a > 0) { g.lineWidth = a * 2; each(g, (t, x, y) => g.strokeText(t, x, y)); }
    });
    const lit = logo ? (state.style === 'face' ? lettersLit() : stamp(state.style === 'outline' ? logo.led('line') : traced ? logo.ring(gap / fit, (gap + tube) / fit) : logo.ring(0, em * .045 / fit), tint))
      : traced ? ring(0, tube, color) : state.style === 'halo' ? ring(0, em * .045, color)
      : layer(g => { g.fillStyle = color; each(g, (t, x, y) => g.fillText(t, x, y)); });

    // Everything that gives off light
    const extras = g => { g.globalAlpha = power; g.fillStyle = second; if (roof_) g.fillRect(0, roofY - 2, W, 5); if (tag) tag.paint(g); };
    const glow = make(W, H), e = glow.getContext('2d');
    e.globalAlpha = power; e.drawImage(lit, 0, 0, W, H);
    if (second === color) extras(e);
    // Bigger scenes need wider light to fill the wall the same way
    const wide = src => bloom(src, W > 800 ? [0, .06, .14, .32, .7, 1, 1, 1] : [0, .06, .16, .36, .7, 1, 1]);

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
    cast(glow, logo && (state.style === 'face' || (brand && logo.colors > 1)) ? null : mix(color, '#000000', traced ? 0 : .3), gain + boost);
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
    const put = (c, a = 1) => { ctx.globalAlpha = a; ctx.drawImage(c, 0, 0, W, H); ctx.globalAlpha = 1; };
    const skin = (body, weights, a) => { const c = make(W * S, H * S), g = c.getContext('2d'); g.drawImage(bloom(lit, weights), 0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(body, 0, 0); add(c, a); };
    const tracedSign = () => {
      const panel = state.style === 'panel', out = logo ? edge * 1.15 + (panel ? gap + tube : 0) : edge;
      const plate = (r, col, dx = 0, dy = 0) => logo ? stamp(logo.plate(r / fit), col, dx, dy) : layer(g => {
        g.translate(dx, dy); g.strokeStyle = g.fillStyle = col; g.lineWidth = r * 2; each(g, (t, x, y) => { g.strokeText(t, x, y); g.fillText(t, x, y); });
      });
      put(bloom(plate(out, '#000000', em * .03, em * .06), [0, .3, .5, .3]), .8);
      const mixed = brand && logo.colors > 1 && !panel;
      put(plate(out, '#1b1819', em * .012, em * .028)); put(plate(out, mix(color, '#141213', mixed ? .72 : .45), em * .012, em * .028), power);
      const body = plate(out, '#0b090a'); put(body);
      if (panel) { put(plate(out, '#8b8786')); put(plate(out, mix(color, '#2a2729', .3)), power); }
      const px = logo && !panel ? [0, .06, .12, .2, .26, .2] : [0, .1, .22, .4, .6, .55, .3], rim = Math.max(1, em * .009);
      skin(body, px, (panel ? .5 : 1) * power); if (!panel && !logo) skin(body, px, .5 * power);
      if (logo) {
        if (panel) { put(stamp(logo.art), .5 + .5 * power); add(near, .1); }
        put(stamp(logo.rim(out / fit, rim / fit), mixed ? '#6b6664' : color), .12 + (mixed ? .3 : .5) * power);
        if (panel) { put(stamp(logo.ring(gap / fit, (gap + tube) / fit), '#77716f')); put(lit, power); put(stamp(logo.ring((gap + tube * .12) / fit, (gap + tube * .88) / fit), hot), power); }
        else { put(stamp(logo.led('line'), '#77716f')); put(lit, power); put(stamp(logo.led('core'), tint && hot), power); }
      } else {
        if (panel) { put(layer(g => { g.fillStyle = '#0d0b0d'; each(g, (t, x, y) => g.fillText(t, x, y)); })); add(near, .1); }
        put(ring(out - rim, out, color), .12 + .5 * power);
        put(ring(0, tube, '#77716f')); put(lit, power); put(ring(tube * .12, tube * .88, hot), power);
      }
      add(near, logo && !panel ? .85 : .55);
    };

    // Acrylic faces lit from inside: strongest along the middle of each stroke, a little deeper at the edge
    const litFace = (src, middle = .55) => {
      const inside = (r, white, spread, a) => {
        const c = make(W * S, H * S), g = c.getContext('2d'), n = Math.max(1, Math.round(Math.log2(Math.max(2, em * S * spread))));
        g.drawImage(src, 0, 0); g.globalCompositeOperation = 'destination-in';
        for (let k = 0; k < 12; k++) g.drawImage(src, Math.cos(k * Math.PI / 6) * r * S, Math.sin(k * Math.PI / 6) * r * S);
        g.globalCompositeOperation = 'source-atop'; g.globalAlpha = white; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        const o = make(W * S, H * S), q = o.getContext('2d');
        q.drawImage(bloom(c, Array.from({ length: n + 2 }, (_, i) => i < n - 1 ? 0 : i === n ? .5 : .25)), 0, 0, o.width, o.height);
        q.globalCompositeOperation = 'destination-in'; q.drawImage(src, 0, 0); put(o, a * power);
      };
      const deep = make(W * S, H * S), d = deep.getContext('2d'); d.drawImage(src, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(14,8,10,.3)'; d.fillRect(0, 0, deep.width, deep.height);
      put(deep, power); inside(em * .018, 0, .022, 1); inside(em * .055, middle, .045, .85);
    };
    // Halo: light thrown back on the wall. Brightest where it leaves the letter, then it fades, with the wall's own surface in it
    const halo = () => {
      const px = em * S, fall = i => { const q = 2 ** i / px, x = (q / .085) ** 1.5; return q < .012 ? 0 : 1.05 * x / (1 + x) ** 2 * Math.max(1, q / .045); };
      const c = make(W * S, H * S), g = c.getContext('2d'), levels = Math.ceil(Math.log2(px)) + 1;
      g.drawImage(bloom(lit, Array.from({ length: levels }, (_, i) => fall(i))), 0, 0);
      const core = make(W * S, H * S), k = core.getContext('2d'); k.drawImage(lit, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; g.drawImage(bloom(core, Array.from({ length: levels }, (_, i) => 2 ** i / px < .05 ? fall(i) : 0)), 0, 0); g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'multiply'; g.drawImage(wall, 0, 0);
      add(c, power); add(c, .6 * power); add(near, .08);
    };
    if (traced) tracedSign();
    else if (logo) {
      if (state.style === 'face') {
        for (let d = em * .07; d > 0; d -= 1) put(stamp(logo.art, '#0c0a0b', d * .35, d));
        put(stamp(logo.art, '#4a4648')); litFace(lit, .12); add(near, .3);
      } else {
        halo();
        put(stamp(logo.art, '#050405', em * .012, em * .03)); put(stamp(logo.art)); put(stamp(logo.art, '#0d0b0d'), .5);
      }
    } else if (state.style === 'face') {
      put(bloom(layer(g => each(g, (t, x, y) => g.fillText(t, x + em * .04, y + em * .1))), [0, 0, .3, .4, .3]), .6);
      shade(em * .065, '#0c0a0b');
      ctx.strokeStyle = '#080708'; ctx.lineWidth = em * .035; each(ctx, (t, x, y) => ctx.strokeText(t, x, y));
      ctx.fillStyle = '#8d8785'; each(ctx, (t, x, y) => ctx.fillText(t, x, y));
      litFace(lit); add(near, .1);
    } else {
      halo();
      shade(em * .035, '#050405');
      const f = ctx.createLinearGradient(0, L.rows[0][2] - em * .8, 0, L.rows.at(-1)[2]);
      f.addColorStop(0, '#39343a'); f.addColorStop(1, '#141214');
      ctx.fillStyle = f; each(ctx, (t, x, y) => ctx.fillText(t, x, y));
    }

    if (tag) {
      ctx.strokeStyle = '#0b090b'; ctx.lineWidth = tag.z * .3; ctx.font = `700 ${tag.z}px "SB Sans", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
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
  // Redraw once, right after the screen has shown the tap or the typed letter
  let due = false, rewall = false;
  const settle = () => { if (due) { due = false; if (rewall) { rewall = false; buildWall(); } draw(); } };
  const redraw = () => { if (!due) { due = true; requestAnimationFrame(() => setTimeout(settle, 0)); } };
  function animatePower() {
    cancelAnimationFrame(raf);
    const from = power, to = state.on ? 1 : 0, ms = to ? 900 : 250;
    if (calm.matches) { power = to; redraw(); return; }
    // Draw the sign unlit and lit once each, then fade between the two: far lighter work for phones
    const copy = () => { const c = make(canvas.width, canvas.height); c.getContext('2d').drawImage(canvas, 0, 0); return c; };
    const snap = v => {
      const before = copy(); if (power === v) return before;
      const was = power; power = v; draw(); const c = copy(); power = was;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(before, 0, 0); return c;
    };
    const mine = ++version; let dark = null, lit = null, begun = 0;
    const step = now => {
      if (mine !== version) { power = to; redraw(); return; }
      if (!dark) { settle(); dark = snap(0); raf = requestAnimationFrame(step); return; }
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

  // A link that reopens this exact design. It sits after the #, so it is never sent to a server. Whatever readLink would assume anyway is left out, to keep it short in a text
  const link = () => {
    const usual = { sign: '', color: 0, font: 0, roof: 1, line: '', color2: -1, wall: 0 }, now = { sign: state.text.trim(), style: state.style, color: state.color, font: state.font, roof: +state.roof, line: state.tag.trim(), color2: state.color2, wall: state.wall };
    return `${new URL('design.html', location.href.split('#')[0])}#${new URLSearchParams(Object.entries(now).filter(([k, v]) => v !== usual[k]))}`;
  };
  function readLink() {
    const q = new URLSearchParams(location.hash.slice(1));
    if (!q.has('sign') && !q.has('style')) return false;
    const num = (k, list) => Math.max(0, Math.min(list.length - 1, parseInt(q.get(k)) || 0));
    const s = Math.max(0, STYLES.findIndex(x => x[0] === q.get('style')));
    Object.assign(state, { text: (q.get('sign') || '').slice(0, 28), style: STYLES[s][0], color: num('color', COLORS), font: num('font', FONTS), roof: q.get('roof') !== '0', tag: (q.get('line') || '').slice(0, 30), color2: q.has('color2') ? Math.max(-1, Math.min(COLORS.length - 1, parseInt(q.get('color2')) || 0)) : -1, wall: num('wall', WALLS), logo: null, brand: false, photo: null });
    $('name').value = state.text; $('roof').checked = state.roof;
    showState();
    return true;
  }
  // Make the controls match the design
  function showState() {
    const s = STYLES.findIndex(x => x[0] === state.style);
    $('tag').value = state.tag; $(`colors2-${state.color2 + 1}`).checked = $(`walls-${state.wall}`).checked = true;
    $(`styles-${s}`).checked = $(state.brand ? 'colors-own' : `colors-${state.color}`).checked = $(`fonts-${state.font}`).checked = true;
  }

  function update() {
    version++;
    const name = state.text.trim(), color = COLORS[state.color][0].toLowerCase();
    const style = STYLES.find(s => s[0] === state.style)[1].replace(/^[LH](?=[a-z])/, c => c.toLowerCase());
    const also = [state.roof && !state.photo && 'roofline', state.tag.trim() && 'small line'].filter(Boolean).join(' and ');
    const extra = `${state.tag.trim() ? `, with "${state.tag.trim()}" underneath` : ''}${state.color2 >= 0 && also ? `, ${also} in ${COLORS[state.color2][0].toLowerCase()}` : ''}`;
    const place = state.photo ? ' on a photo of my building' : '';
    const lined = state.roof && !state.photo && !$('roof').hidden;  // the short sign maker has no roofline switch, so its message does not ask for one
    const words = state.logo ? `${style} in ${state.brand ? 'my logo\'s colors' : color}${extra}` : `${name ? `"${name}", ` : ''}${style} in ${color}, ${FONTS[state.font][0].toLowerCase()} lettering${lined ? ', roofline lighting' : ''}${extra}`;
    const msg = state.logo ? `Hi Scotty, I turned my logo into a sign${place} on your website: ${words}. I'll send the picture next. Can I get a quote?`
      : `Hi Scotty, I made a sign idea${place} on your website: ${words}. Can I get a quote?`;
    const full = state.logo || state.photo ? msg : `${msg}\n\nSee it here: ${link()}`;
    $('send').href = MOBILE ? `sms:${PHONE}?&body=${encodeURIComponent(full)}` : `mailto:scottybleds@gmail.com?subject=${encodeURIComponent('Sign idea' + (name ? ': ' + name : ''))}&body=${encodeURIComponent(full.replace(/\n/g, '\r\n'))}`;
    if (touched && MOBILE) { $('bartext').href = $('send').href; $('bartext').dataset.own = 1; }
    $('copy').hidden = !!(state.logo || state.photo); $('more').href = link();
    // The drawn buildings and the name in lights around the site wear the same color
    const glow = COLORS[state.color2 < 0 ? state.color : state.color2][1]; document.documentElement.style.setProperty('--lc', glow);
    // The contact form and every text button on this page include the design. It is newer than a color picked elsewhere, so that color goes
    if (touched) { try { sessionStorage.setItem('glow', glow); sessionStorage.setItem('design', state.logo ? `my logo as a sign, ${words}.` : `${words}.${state.photo ? '' : ` ${link()}`}`); sessionStorage.removeItem('tone'); } catch {} dispatchEvent(new Event('sketch')); }
    canvas.setAttribute('aria-label', state.logo ? `Preview of your logo as a lit sign${place}` : `Preview of a sign reading ${name || SAMPLE}, ${style} in ${color}${state.photo ? ' on your building' : state.roof ? ' with matching roofline lighting' : ''}, ${state.on ? 'lit at night' : 'switched off'}`);
    redraw();
  }

  const radios = (id, list, html) => {
    $(id).innerHTML = list.map((x, i) => `<label><input type="radio" name="${id}" id="${id}-${i}" value="${i}"${i ? '' : ' checked'}>${html(x)}</label>`).join('');
  };
  radios('styles', STYLES, x => `<span>${x[1]}</span>`);
  radios('fonts', FONTS, x => `<span>${x[0]}</span>`);
  radios('colors', COLORS, x => `<span class="dot" style="--c:${x[1]}" title="${x[0]}"><i>${x[0]}</i></span>`);
  // Only offered once there is a logo
  $('colors').insertAdjacentHTML('afterbegin', '<label id="brand" hidden><input type="radio" name="colors" id="colors-own" value="own"><span class="match">My logo\'s colors</span></label>');
  radios('walls', WALLS, x => `<span>${x}</span>`);
  radios('colors2', [['Match', '']].concat(COLORS), x => x[1] ? `<span class="dot" style="--c:${x[1]}" title="${x[0]}"><i>${x[0]}</i></span>` : '<span class="match">Match</span>');
  $('walls').onchange = e => { state.wall = +e.target.value; rewall = true; update(); };
  $('colors2').onchange = e => { state.color2 = e.target.value - 1; update(); };
  $('tag').oninput = e => { state.tag = e.target.value; update(); };
  let last = -1;
  $('surprise').onclick = async () => {
    // Pairs that look good together: style, color, second color, lettering, wall
    const looks = [[0, 7, 4, 1, 0], [1, 3, 1, 0, 0], [3, 2, -1, 3, 2], [0, 4, 7, 2, 3], [2, 0, 3, 3, 0], [3, 4, 3, 1, 1], [0, 6, 2, 0, 3], [1, 2, 0, 1, 1], [3, 5, 4, 0, 2], [0, 0, 2, 0, 0], [2, 3, 5, 0, 1]];
    let i; do i = Math.random() * looks.length | 0; while (i === last); last = i;
    const [s, color, color2, font, wallNo] = looks[i];
    Object.assign(state, { style: STYLES[s][0], color, brand: !!state.logo && Math.random() < .5, color2, font, wall: wallNo, roof: !state.photo || state.roof, on: true });
    $('roof').checked = state.roof; $('power').setAttribute('aria-pressed', true); touched = true;
    showState(); await loadFont(); buildWall(); power = 0; update(); animatePower();
  };
  $('styles').onchange = e => { state.style = STYLES[e.target.value][0]; update(); };
  $('colors').onchange = e => { state.brand = e.target.value === 'own'; if (!state.brand) state.color = +e.target.value; update(); };
  $('fonts').onchange = async e => { state.font = +e.target.value; await loadFont(); update(); };
  $('name').oninput = e => { state.text = e.target.value; update(); };
  $('roof').onchange = e => { state.roof = e.target.checked; update(); };
  $('power').onclick = () => {
    state.on = !state.on; $('power').setAttribute('aria-pressed', state.on); update(); animatePower();
  };
  const say = t => { $('saved').textContent = t; };
  const canShare = (() => { try { return matchMedia('(pointer: coarse)').matches && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch { return false; } })();
  if (canShare) $('save').textContent = 'Share picture';
  $('save').onclick = () => (settle(), canvas).toBlob(async b => {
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
  async function openImage(file) {
    const url = URL.createObjectURL(file), img = new Image();
    try { img.src = url; await img.decode(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
    return img;
  }
  async function readImage(file, max) {
    const img = await openImage(file), w = img.naturalWidth || 600, h = img.naturalHeight || 600, k = Math.min(1, max / Math.max(w, h)), c = make(w * k, h * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
  }
  async function readLogo(file) {
    say('Lighting your logo\u2026'); await new Promise(r => setTimeout(r, 40));
    const img = await openImage(file), logo = studyLogo(img, img.naturalWidth || 600, img.naturalHeight || 600);
    if (!logo) throw 0;
    state.logo = logo; state.brand = true;
  }

  // ---------- Logos ----------
  // Scotty turns a logo into a sign by running LED around every shape in it, in that shape's own colour.
  // So: find the flat shapes, measure how far each pixel sits from an edge, and light a thin band along the edges.

  // Distance from every pixel to the nearest marked one, plus which one that was
  function distances(mark, w, h) {
    const n = w * h, up = new Int32Array(n), dist = new Float32Array(n), near = new Int32Array(n), none = 1e6;
    for (let x = 0; x < w; x++) {
      let last = -none;
      for (let y = 0, p = x; y < h; y++, p += w) { if (mark[p]) last = y; up[p] = last; }
      last = none;
      for (let y = h - 1, p = x + (h - 1) * w; y >= 0; y--, p -= w) { if (mark[p]) last = y; if (last - y < y - up[p]) up[p] = last; }
    }
    const v = new Int32Array(w), z = new Float64Array(w + 1), f = new Float64Array(w);
    for (let y = 0, row = 0; y < h; y++, row += w) {
      let k = -1;
      for (let q = 0; q < w; q++) {
        const d = up[row + q] - y; if (d > none / 2 || d < -none / 2) continue;
        f[q] = d * d; let s = -Infinity;
        while (k >= 0) { s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k])); if (s <= z[k]) { k--; s = -Infinity; } else break; }
        v[++k] = q; z[k] = s; z[k + 1] = Infinity;
      }
      if (k < 0) { dist.fill(none, row, row + w); continue; }
      for (let q = 0, j = 0; q < w; q++) { while (z[j + 1] < q) j++; const c = v[j]; dist[row + q] = Math.sqrt((q - c) * (q - c) + f[c]); near[row + q] = up[row + c] * w + c; }
    }
    return { dist, near };
  }

  // The LED colour nearest to a colour in the artwork. Black, grey and white all become white light.
  function ledColor([r, g, b]) {
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), c = hi - lo;
    if (hi < 62 || c < 34 || c / hi < .2) return [238, 243, 255];
    let hue = 60 * (hi === r ? ((g - b) / c + 6) % 6 : hi === g ? (b - r) / c + 2 : (r - g) / c + 4);
    hue += .7 * ([2, 22, 46, 122, 188, 226, 276, 330, 362].reduce((a, v) => Math.abs(v - hue) < Math.abs(a - hue) ? v : a) - hue);
    const floor = .04 + lo / hi * .22;
    return [5, 3, 1].map(n => { const k = (n + hue / 60) % 6; return Math.round(255 * (floor + (1 - floor) * (1 - Math.max(0, Math.min(k, 4 - k, 1))))); });
  }

  function studyLogo(img, natW, natH) {
    const off = (d, i, c) => Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]), apart = (a, b) => off(a, 0, b), clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
    // First look, small: is there a flat background, and where does the artwork sit?
    const k0 = Math.min(1, 360 / Math.max(natW, natH)), a = make(natW * k0, natH * k0), ag = a.getContext('2d', { willReadFrequently: true });
    ag.imageSmoothingQuality = 'high'; ag.drawImage(img, 0, 0, a.width, a.height);
    const aw = a.width, ah = a.height, ad = ag.getImageData(0, 0, aw, ah).data;
    // Sampled a little way in, because exported files often have a soft outer edge
    const corners = [[2, 2], [aw - 3, 2], [2, ah - 3], [aw - 3, ah - 3]].map(([x, y]) => (Math.max(0, y) * aw + Math.max(0, x)) * 4), back = [...ad.slice(corners[0], corners[0] + 3)], flat = corners.every(i => ad[i + 3] > 250 && off(ad, i, back) < 60);
    const TOL = 66, dark = back[0] + back[1] + back[2] < 190;
    let x0 = aw, x1 = -1, y0 = ah, y1 = -1;
    for (let p = 0, i = 0; p < aw * ah; p++, i += 4) if (ad[i + 3] > 40 && !(flat && off(ad, i, back) < TOL)) { const x = p % aw, y = p / aw | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 - x0 < 3 || y1 - y0 < 3) return null;

    // Second look, large: only the artwork, scaled so thin lines come out smooth
    const m = 2 / k0, sx = Math.max(0, x0 / k0 - m), sy = Math.max(0, y0 / k0 - m), sw = Math.min(natW, (x1 + 1) / k0 + m) - sx, sh = Math.min(natH, (y1 + 1) / k0 + m) - sy;
    const k = Math.min((MOBILE ? 820 : 1100) / Math.max(sw, sh), Math.sqrt((MOBILE ? 46e4 : 9e5) / (sw * sh))), iw = Math.round(sw * k), ih = Math.round(sh * k), pad = Math.round(Math.max(26, Math.min(ih, iw * .7) * .17)), w = iw + pad * 2, h = ih + pad * 2, n = w * h;
    const c = make(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, sy, sw, sh, pad, pad, iw, ih);
    const im = g.getImageData(0, 0, w, h), d = im.data, stack = new Int32Array(n), soft = Math.max(1, k), reach = Math.ceil(soft * 1.3) + 2;
    const clear = new Uint8Array(n); for (let p = 0; p < n; p++) if (d[p * 4 + 3] < (flat ? 250 : 128)) clear[p] = 1;
    if (flat) {
      // Background, worked in from the outside. On a dark background, the same colour shut inside a letter is background too.
      let top = 0; const visit = p => { if (!clear[p] && off(d, p * 4, back) < TOL) { clear[p] = 1; stack[top++] = p; } };
      for (let x = pad; x < pad + iw; x++) { visit(pad * w + x); visit((pad + ih - 1) * w + x); }
      for (let y = pad; y < pad + ih; y++) { visit(y * w + pad); visit(y * w + pad + iw - 1); }
      while (top) { const p = stack[--top]; visit(p - 1); visit(p + 1); visit(p - w); visit(p + w); }
      if (dark) for (let p = 0; p < n; p++) if (!clear[p] && off(d, p * 4, back) < TOL) clear[p] = 1;
    }

    // The handful of colours the logo is made of, taken from its flat areas
    const bins = new Map(), pal = flat && !dark ? [back] : [];
    for (let y = pad + 1; y < pad + ih - 2; y += 2) for (let x = pad + 1; x < pad + iw - 2; x += 2) {
      const p = y * w + x, i = p * 4; if (clear[p] || clear[p + 2] || clear[p + 2 * w]) continue;
      if (off(d, i, [d[i + 8], d[i + 9], d[i + 10]]) > 26 || off(d, i, [d[i + 8 * w], d[i + 8 * w + 1], d[i + 8 * w + 2]]) > 26) continue;
      const key = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4, b = bins.get(key) || [0, 0, 0, 0]; b[0]++; b[1] += d[i]; b[2] += d[i + 1]; b[3] += d[i + 2]; bins.set(key, b);
    }
    const ranked = [...bins.values()].sort((p, q) => q[0] - p[0]), all = ranked.reduce((s, b) => s + b[0], 0);
    for (const b of ranked) { if (pal.length > 8 || b[0] < all * .004) break; const q = [b[1] / b[0], b[2] / b[0], b[3] / b[0]]; if (pal.every(o => apart(o, q) > 84)) pal.push(q); }
    if (pal.length < (flat && !dark ? 2 : 1)) { const s = [0, 0, 0]; let t = 0; for (let p = 0; p < n; p += 3) if (!clear[p]) { t++; for (let j = 0; j < 3; j++) s[j] += d[p * 4 + j]; } pal.push(s.map(v => v / (t || 1))); }

    // Give each pixel its nearest colour, then settle the soft edges: a blend of two neighbours belongs to the closer one
    const raw = new Int16Array(n).fill(-1);
    for (let p = 0, i = 0; p < n; p++, i += 4) if (!clear[p]) { let best = 1e9; for (let j = 0; j < pal.length; j++) { const o = off(d, i, pal[j]); if (o < best) { best = o; raw[p] = j; } } }
    const lab = raw.slice(), tone = l => l < 0 ? back : pal[l];
    let miss = 0;
    const blend = (i, A, B, d = im.data) => { let vv = 0, cv = 0; for (let j = 0; j < 3; j++) { const v = B[j] - A[j]; vv += v * v; cv += v * (d[i + j] - A[j]); } const t = clamp(cv / (vv || 1)); miss = 0; for (let j = 0; j < 3; j++) miss += Math.abs(d[i + j] - A[j] - t * (B[j] - A[j])); return t; };
    for (let y = reach; y < h - reach; y++) for (let x = reach, p = y * w + reach; x < w - reach; x++, p++) {
      const l = raw[p]; if (l < 0 || (raw[p - reach] === l && raw[p + reach] === l && raw[p - reach * w] === l && raw[p + reach * w] === l)) continue;
      let best = 60, to = l;
      for (const s of [1, w, w + 1, w - 1]) {
        const A = raw[p - reach * s], B = raw[p + reach * s]; if (!flat && (A < 0 || B < 0)) continue;
        if (A !== B) { const t = blend(p * 4, tone(A), tone(B)), cost = A !== l && B !== l ? miss / 2 : miss; if (cost < best) { best = cost; to = t < .5 ? A : B; } }
        // A thin line or slit: which colour, seen against its surroundings, explains this pixel?
        else if (A !== l) for (let j = flat && dark ? -1 : 0; j < pal.length; j++) if (j !== A) { const t = blend(p * 4, tone(A), tone(j)), cost = miss + (1 - t) * 24; if (cost < best) { best = cost; to = t < .45 ? A : j; } }
      }
      lab[p] = to;
    }

    // Join pixels into shapes
    const id = new Int32Array(n).fill(-1), shapes = [];
    for (let s = 0; s < n; s++) if (lab[s] >= 0 && id[s] < 0) {
      const l = lab[s], me = shapes.length, o = { lab: l, area: 0, x0: w, x1: 0, y0: h, y1: 0, sum: [0, 0, 0] }; let top = 0; stack[top++] = s; id[s] = me;
      while (top) {
        const p = stack[--top], x = p % w, y = p / w | 0; o.area++; o.sum[0] += d[p * 4]; o.sum[1] += d[p * 4 + 1]; o.sum[2] += d[p * 4 + 2];
        if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x; if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y;
        if (lab[p - 1] === l && id[p - 1] < 0) { id[p - 1] = me; stack[top++] = p - 1; } if (lab[p + 1] === l && id[p + 1] < 0) { id[p + 1] = me; stack[top++] = p + 1; }
        if (lab[p - w] === l && id[p - w] < 0) { id[p - w] = me; stack[top++] = p - w; } if (lab[p + w] === l && id[p + w] < 0) { id[p + w] = me; stack[top++] = p + w; }
      }
      shapes.push(o);
    }
    const root = shapes.map((_, i) => i), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, kin = pal.map((_, i) => i);
    // Two touching shapes with no real edge between them are one shape with a gradient
    const touch = new Map();
    for (let y = reach; y < h - reach - 1; y++) for (let x = reach, p = y * w + reach; x < w - reach - 1; x++, p++) for (const s of [1, w]) {
      const A = id[p], B = id[p + s]; if (A < 0 || B < 0 || A === B) continue;
      const i = p - reach * s, j = p + reach * s, key = A < B ? A * 65536 + B : B * 65536 + A, t = touch.get(key) || [0, 0];
      const inside = id[i] === A && id[j] === B, e = (inside ? i : p) * 4, f = (inside ? j : p + s) * 4;
      if (off(d, e, [d[f], d[f + 1], d[f + 2]]) * (inside ? 1 : 2 * reach) < 46) t[0]++; t[1]++; touch.set(key, t);
    }
    const mass = pal.map((_, l) => shapes.reduce((s, o) => s + (o.lab === l ? o.area : 0), 0)), joined = {};
    for (const [key, t] of touch) if (t[0] > t[1] * .45) {
      const A = find(Math.floor(key / 65536)), B = find(key % 65536); if (A === B) continue;
      const [P, Q] = shapes[A].area > shapes[B].area ? [A, B] : [B, A], o = shapes[P], q = shapes[Q]; root[Q] = P; o.blended = true; if (o.lab !== q.lab) { const j = [o.lab, q.lab].sort().join(); joined[j] = (joined[j] || 0) + q.area; } o.area += q.area; o.sum = o.sum.map((v, j) => v + q.sum[j]);
      o.x0 = Math.min(o.x0, q.x0); o.x1 = Math.max(o.x1, q.x1); o.y0 = Math.min(o.y0, q.y0); o.y1 = Math.max(o.y1, q.y1);
    }
    // Only when most of a colour runs into another are the two really one
    for (const key in joined) { const [A, B] = key.split(',').map(Number); if (joined[key] > .4 * Math.min(mass[A], mass[B]) && kin[A] !== kin[B]) { const from = kin[B]; kin.forEach((v, j) => { if (v === from) kin[j] = kin[A]; }); } }
    const speck = Math.max(10, iw * ih * .00004);
    for (let p = 0; p < n; p++) if (id[p] >= 0) id[p] = find(id[p]);
    for (let p = 1; p < n; p++) if (id[p] >= 0 && shapes[id[p]].area < speck) id[p] = id[p - 1]; // dust takes on whatever is beside it
    let count = 0; shapes.forEach((o, i) => { o.on = root[i] === i && o.area >= speck; o.rgb = o.blended ? o.sum.map(v => v / o.area) : pal[o.lab]; if (o.on) count++; });
    // Photographs and very busy art have no clean shapes: trace the outline only
    if (count > 420) { const one = shapes.findIndex(o => o.on); for (let p = 0; p < n; p++) if (id[p] >= 0) id[p] = one; shapes.forEach((o, i) => { o.on = i === one; }); }

    // How thick each shape is, and what it borders
    const rimOf = new Uint8Array(n), measure = () => {
      shapes.forEach(o => { o.thick = o.side = o.open = 0; o.next = {}; });
      for (let p = w; p < n - w; p++) {
        const s = id[p]; rimOf[p] = 0; if (s < 0 || (id[p - 1] === s && id[p + 1] === s && id[p - w] === s && id[p + w] === s)) continue;
        const o = shapes[s]; rimOf[p] = 1; for (const q of [p - 1, p + 1, p - w, p + w]) { const t = id[q]; if (t !== s) { o.side++; if (t < 0) o.open++; else o.next[t] = (o.next[t] || 0) + 1; } }
      }
    };
    measure();
    // Slivers between two areas are soft edges, not artwork (screenshots of logos are full of them): split them between the two
    const sliver = new Map();
    shapes.forEach((o, i) => {
      if (!o.on || 2 * o.area / o.side > 1.6 * soft + .5) return;
      const by = Object.entries(o.next).map(([t, c]) => [+t, c]); if (flat) by.push([-1, o.open]); by.sort((a, b) => b[1] - a[1]);
      if (!by[1] || by[1][1] < o.side * .2) return;
      // Only when its colour really lies between the two
      const tint = t => t < 0 ? back : shapes[t].rgb, A = tint(by[0][0]), B = tint(by[1][0]); blend(0, A, B, o.sum.map(v => v / o.area));
      if (apart(A, B) > 84 && miss < 100) sliver.set(i, [by[0][0], by[1][0], A, B]);
    });
    if (sliver.size) {
      const to = t => { for (let j = 0; j < 4 && sliver.has(t); j++) t = sliver.get(t)[0]; return sliver.has(t) ? -1 : t; };
      for (let p = 0; p < n; p++) { const v = id[p] >= 0 && sliver.get(id[p]); if (v) id[p] = to(blend(p * 4, v[2], v[3]) < .5 ? v[0] : v[1]); }
      sliver.forEach((_, i) => { shapes[i].on = false; }); measure();
    }
    let field = distances(rimOf, w, h); for (let p = 0; p < n; p++) if (id[p] >= 0 && field.dist[p] > shapes[id[p]].thick) shapes[id[p]].thick = field.dist[p];
    // On a light background, paper shut inside a letter or a ring is background, but paper-coloured lettering on a badge is artwork.
    // The holes in letters are compact, and the space inside a ring is wider than the ring; lettering is long and thin.
    if (flat && !dark) {
      const groups = {}, gone = new Set(); shapes.forEach((o, i) => { if (!o.on || o.lab) return; if (o.open) gone.add(i); else { const by = Object.entries(o.next).sort((p, q) => q[1] - p[1])[0]; if (by) (groups[by[0]] = groups[by[0]] || []).push(i); } });
      for (const e in groups) {
        const list = groups[e], o = shapes[e], long = list.map(i => Object.keys(shapes[i].next).length > 1 ? 9 : shapes[i].area / (Math.PI * (shapes[i].thick + .7) ** 2)).sort((p, q) => p - q)[list.length >> 1];
        const holes = long < 4.5 || (list.length < 3 && (o.x1 - o.x0) * (o.y1 - o.y0) < iw * ih * .35);
        list.forEach(i => { if (holes || shapes[i].thick > o.thick * .9) gone.add(i); });
      }
      if (gone.size) { for (let p = 0; p < n; p++) if (gone.has(id[p])) id[p] = -1; gone.forEach(i => { shapes[i].on = false; }); measure(); }
    }

    // Black next to colour is the unlit panel. Black on its own is lettering, and gets white LED.
    const total = {}; shapes.forEach(o => { if (o.on) { o.kin = kin[o.lab]; total[o.kin] = (total[o.kin] || 0) + o.area; o.dark = Math.max(...o.rgb) < 70; } });
    shapes.forEach(o => { if (o.on) { let lit = 0; for (const t in o.next) if (!shapes[t].dark) lit += o.next[t]; o.unlit = o.dark && lit > o.side * .3; o.led = ledColor(o.rgb); } });
    // Where two lit colours meet, one line is enough: it goes to the rarer colour, usually the lettering.
    // A shape that only brushes another keeps its line whole. A colour left with no line at all gets one around its outside.
    const has = {};
    shapes.forEach(o => {
      if (!o.on) return; const meets = {}; for (const t in o.next) { const b = shapes[t]; meets[b.kin] = (meets[b.kin] || 0) + o.next[t]; }
      o.seeds = {}; const v = has[o.kin] = has[o.kin] || [0, 0]; v[0] += o.open; v[1] += o.side;
      for (const t in o.next) { const b = shapes[t]; if (o.seeds[t] = b.unlit || total[b.kin] > total[o.kin] || (b.kin === o.kin && b.area > o.area) || meets[b.kin] < o.side * .12) v[0] += o.next[t]; }
    });
    shapes.forEach(o => { if (o.on && has[o.kin][0] < has[o.kin][1] * .2) for (const t in o.next) { const b = shapes[t]; o.seeds[t] = o.seeds[t] || b.x0 <= o.x0 && b.x1 >= o.x1 && b.y0 <= o.y0 && b.y1 >= o.y1; } });

    // Clean soft edges: keep each shape's own colour and turn the blend with its neighbour into coverage
    const cover = new Float32Array(n).fill(1), mark = new Uint8Array(n), clean = new Uint8ClampedArray(d);
    const inner = (p, q, s) => { const r = p + (p - q) * reach; return id[r] === s ? [d[r * 4], d[r * 4 + 1], d[r * 4 + 2]] : pal[shapes[s].lab]; };
    const sharp = t => clamp((t - .5) * soft + .5);
    for (let p = w; p < n - w; p++) {
      const s = id[p], i = p * 4;
      if (s < 0) {
        clean[i + 3] = 0; const q = id[p + 1] >= 0 ? p + 1 : id[p - 1] >= 0 ? p - 1 : id[p + w] >= 0 ? p + w : id[p - w] >= 0 ? p - w : -1; if (q < 0) continue;
        const own = inner(q, p, id[q]), t = flat ? blend(i, back, own) : d[i + 3] / 255; clean[i] = own[0]; clean[i + 1] = own[1]; clean[i + 2] = own[2]; clean[i + 3] = 255 * sharp(t); continue;
      }
      if (!rimOf[p] && id[p - 1] === s && id[p + 1] === s && id[p - w] === s && id[p + w] === s) { clean[i + 3] = 255; continue; }
      const o = shapes[s]; let seed = 0, hole = -1, beside = -1;
      for (const q of [p - 1, p + 1, p - w, p + w]) { const t = id[q]; if (t === s) continue; if (t < 0) { hole = q; seed = 1; } else { beside = q; if (o.seeds[t]) seed = 1; } }
      clean[i + 3] = 255;
      if (hole >= 0) { const own = inner(p, hole, s); cover[p] = Math.max(.1, sharp(flat ? blend(i, back, own) : d[i + 3] / 255)); clean[i] = own[0]; clean[i + 1] = own[1]; clean[i + 2] = own[2]; clean[i + 3] = 255 * cover[p]; }
      else if (beside >= 0) cover[p] = Math.max(.1, sharp(blend(i, pal[shapes[id[beside]].lab], pal[o.lab])));
      mark[p] = o.unlit ? 0 : seed;
    }

    // LED lines: a band just inside each lit edge. Big shapes get a fatter tube, small lettering a finer one.
    field = distances(mark, w, h); shapes.forEach(o => { o.deep = 0; });
    const mine = p => { const s = id[p]; return s >= 0 && !shapes[s].unlit && id[field.near[p]] === s; };
    for (let p = 0; p < n; p++) if (id[p] >= 0 && mine(p)) { const o = shapes[id[p]]; if (field.dist[p] > o.deep) o.deep = field.dist[p]; }
    const u = Math.max(iw, ih * 1.3);
    shapes.forEach(o => { o.tube = Math.max(u * .0038, Math.min(u * .0088, o.deep * .42)); o.inset = o.tube * .3; });
    const line = new Uint8Array(n), core = new Uint8Array(n);
    for (let p = 0; p < n; p++) if (id[p] >= 0 && field.dist[p] < u * .02 && mine(p)) {
      const o = shapes[id[p]], e = field.dist[p] + cover[field.near[p]] - .5, a = e - o.inset, b = o.inset + o.tube - e, q = o.tube * .22;
      line[p] = 255 * clamp(a + .5) * clamp(b + .5); core[p] = 255 * clamp((a - q) / 1.3 + .5) * clamp((b - q) / 1.3 + .5);
    }
    im.data.set(clean); g.putImageData(im, 0, 0);

    // How far each empty pixel is from the artwork, for panels, halos and shadows
    const solid = new Uint8Array(n); for (let p = 0; p < n; p++) solid[p] = id[p] >= 0 ? 1 : 0;
    const around = distances(solid, w, h), out = around.dist; for (let p = 0; p < n; p++) out[p] = solid[p] ? 0 : Math.max(.01, out[p] + .5 - cover[around.near[p]]);
    const paint = (test, col) => { const q = make(w, h), t = q.getContext('2d'), o = t.createImageData(w, h), e = o.data, fn = typeof col === 'function'; for (let p = 0, i = 0; p < n; p++, i += 4) { const v = test(p); if (v > 0) { const r = fn ? col(p) : col; e[i] = r[0]; e[i + 1] = r[1]; e[i + 2] = r[2]; e[i + 3] = 255 * v; } } t.putImageData(o, 0, 0); return q; };
    const kept = new Map(), keep = (key, fn) => { if (!kept.has(key)) { if (kept.size > 17) kept.delete(kept.keys().next().value); kept.set(key, fn()); } return kept.get(key); };
    // A panel cut to the artwork: grown by r, pockets filled, inside corners eased the way a router leaves them.
    // Worked out on a coarse grid with room to spare, then read back smoothly.
    const board = r => {
      const q = r * 4.5, z = 3, e = Math.max(0, Math.ceil((r + q + 9 - pad) / z)), bw = Math.ceil(w / z) + 2 * e + 2, bh = Math.ceil(h / z) + 2 * e + 2, on = new Uint8Array(bw * bh), seen = new Uint8Array(bw * bh);
      for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) if (solid[p]) on[((y / z | 0) + e) * bw + (x / z | 0) + e] = 1;
      const far = distances(on, bw, bh).dist; let top = 0;
      const visit = p => { if (p >= 0 && p < bw * bh && !seen[p] && far[p] * z > r + q) { seen[p] = 1; stack[top++] = p; } };
      visit(0); visit(bw - 1); visit(bw * bh - bw); visit(bw * bh - 1);
      while (top) { const p = stack[--top], x = p % bw; if (x) visit(p - 1); if (x < bw - 1) visit(p + 1); visit(p - bw); visit(p + bw); }
      const f = distances(seen, bw, bh).dist;
      return p => { const x = (p % w - 1) / z + e, y = ((p / w | 0) - 1) / z + e, i = Math.max(0, x | 0), j = Math.max(0, y | 0), u = Math.max(0, x - i), v = Math.max(0, y - j), o = j * bw + i; return ((f[o] * (1 - u) + f[o + 1] * u) * (1 - v) + (f[o + bw] * (1 - u) + f[o + bw + 1] * u) * v) * z - q; }; // above zero is inside the panel
    };
    const lits = shapes.filter(o => o.on && !o.unlit), white = o => o.led[2] > 230 && o.led[0] > 230 && o.led[1] > 230, hex = r => '#' + r.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const main = lits.filter(o => !white(o)).sort((p, q) => q.area - p.area)[0] || lits[0], base = main ? main.led : [238, 243, 255];
    const glowOf = p => { const o = shapes[id[around.near[p]]]; return !o || o.unlit ? base : o.led; };
    return {
      width: iw, height: ih, pad, art: c, main: hex(base), colors: new Set(lits.map(o => hex(o.led))).size,
      plate: r => keep(`p${r.toFixed(1)}`, () => { const f = board(r); return paint(p => clamp(f(p) + .5), [255, 255, 255]); }),
      rim: (r, wide) => keep(`e${r.toFixed(1)}-${wide.toFixed(1)}`, () => { const f = board(r); return paint(p => { const v = f(p); return clamp(v + .5) * clamp(wide - v + .5); }, [255, 255, 255]); }),
      // Light in the gap around the artwork, in the colour of the shape beside it
      ring: (from, to) => keep(`r${from.toFixed(1)}-${to.toFixed(1)}`, () => paint(p => out[p] ? clamp(out[p] - from + .5) * clamp(to - out[p] + .5) : 0, glowOf)),
      // The LED itself, or its hotter middle
      led: part => keep('l' + part, () => paint(part === 'core' ? p => core[p] / 255 : p => line[p] / 255, p => { const r = shapes[id[p]].led; return part === 'core' ? r.map(v => v + (255 - v) * .62) : r; })),
      // The artwork lit from inside, with black lettering turned white. Grey is the version a chosen colour tints.
      face: grey => keep('f' + !!grey, () => paint(p => clean[p * 4 + 3] / 255, p => { const i = p * 4, o = shapes[id[p] < 0 ? id[around.near[p]] : id[p]]; let r = clean[i], y = clean[i + 1], b = clean[i + 2]; if (o && o.dark && !o.unlit) r = y = b = 244; else if (o && !o.dark) { const k = Math.max(1, Math.min(2.4, 210 / Math.max(...o.rgb))); r *= k; y *= k; b *= k; } if (grey) r = y = b = 50 + .8 * (.35 * r + .5 * y + .15 * b); return [r, y, b]; }))
    };
  }

  function mode() {
    if (!state.logo) state.brand = false;
    $('brand').hidden = !state.logo; $(state.brand ? 'colors-own' : `colors-${state.color}`).checked = true;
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
  pick('logo', async f => { await readLogo(f); say('Your logo is a sign. It stays on your device until you send it.'); });
  pick('photo', async f => { state.photo = await readImage(f, 1800); say('Drag the sign into place. Your photo stays on your device.'); });
  $('size').oninput = e => { state.size = +e.target.value; redraw(); };
  $('reset').onclick = () => { state.logo = state.photo = null; state.px = .5; state.py = .4; state.size = 1; $('size').value = 1; say(''); mode(); };
  $('name').addEventListener('input', () => { if (state.logo) { state.logo = null; mode(); } });
  const move = e => {
    if (!state.photo || !(e.buttons || e.type === 'pointerdown')) return;
    const r = canvas.getBoundingClientRect();
    state.px = Math.max(.05, Math.min(.95, (e.clientX - r.left) / r.width)); state.py = Math.max(.05, Math.min(.95, (e.clientY - r.top) / r.height)); redraw();
  };
  canvas.onpointerdown = e => { if (state.photo) { canvas.setPointerCapture(e.pointerId); move(e); } };
  canvas.onpointermove = move;
  $('addlogo').onclick = () => $('logo').click();
  $('mine').onclick = async () => {
    try {
      await readLogo(await (await fetch('images/logo-s.webp')).blob()); state.photo = null;
      say('That is my logo. Now add yours.'); mode(); $('design').scrollIntoView();
    } catch { $('design').scrollIntoView(); }
  };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link()); say('Link copied. Anyone who opens it sees this sign.'); }
    catch { history.replaceState(null, '', link()); say('Copy the address at the top of your browser to share this sign.'); }
  };
  document.querySelector('.panel').addEventListener('input', () => { touched = true; update(); });
  const slide = document.querySelector('#compare input');
  if (slide) slide.oninput = e => $('compare').style.setProperty('--x', e.target.value + '%');
  if (!MOBILE) $('send').textContent = 'Email Scotty this idea';

  const loadFont = () => Promise.race([document.fonts.load(FONTS[state.font][1]).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  function measure() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || r.height < 60 || (Math.round(r.width) === W && Math.round(r.height) === H)) return false; // squeezed shut for a moment: keep the last picture
    W = Math.round(r.width); H = Math.round(r.height); S = Math.min(devicePixelRatio || 1, W > 900 ? 1.5 : 2);
    canvas.width = W * S; canvas.height = H * S; version++; return true;
  }
  const resize = () => { if (measure()) { buildWall(); draw(); } };
  // Browsers may restore typed text after going back
  try { $('name').value = $('name').value || sessionStorage.getItem('sign') || ''; } catch {}
  const first = $('make').dataset.style; if (first) state.style = first; // a page can open on its own style
  try { const c = COLORS.findIndex(x => x[1] === sessionStorage.getItem('glow')); if (c >= 0) state.color = c; } catch {}
  state.text = $('name').value; state.tag = $('tag').value; state.roof = $('roof').checked;
  if (readLink()) $('design').scrollIntoView(); else showState();
  addEventListener('hashchange', async () => { if (readLink()) { $('design').scrollIntoView(); await loadFont(); mode(); } });
  update();
  // Let the page appear first, then draw the sign
  const painted = new Promise(r => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 400); });
  // Short steps with a breath between them, so scrolling and taps never wait
  const breath = () => new Promise(r => setTimeout(r, 0));
  Promise.all([loadFont(), painted]).then(async () => {
    measure(); await breath(); buildWall(); await breath(); draw(); await breath();
    new ResizeObserver(resize).observe(canvas); animatePower();
  });
})();
