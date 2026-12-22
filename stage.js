// Turns the recording from CS.run into moving pictures. Program time (T) stands
// still for a moment on every line so you can see which line did what; P is the
// time on screen. Everything is worked out from P alone, so scrubbing just works.
const COLORS = { gold: '#e6c35c', orange: '#dd9460', rose: '#d9798b', red: '#cf6161', pink: '#e2a3bd', lilac: '#a78bd0', purple: '#8566b5', blue: '#6a86d8', sky: '#7fb0e0', teal: '#5fb3a5', green: '#86b872', white: '#ece4ee', gray: '#94879a', grey: '#94879a', black: '#241a29', yellow: '#ecd77a' };
const STAGE = (() => {
  const probe = document.createElement('canvas').getContext('2d'), known = {};
  function rgb(name) {
    if (known[name]) return known[name]; let c = COLORS[String(name).toLowerCase()] || name;
    probe.fillStyle = '#010203'; probe.fillStyle = c; let h = probe.fillStyle, ok = h !== '#010203'; if (!ok || h[0] !== '#') h = ok ? '#94879a' : COLORS.gray;
    const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); v.ok = ok; return known[name] = v;
  }

  // hold(line, seen) says how long to rest on a line.
  function plan(r, hold) {
    const segs = [], L = r.lines, seen = {}; let P = 0;
    for (let i = 0; i < L.length; i++) {
      const h = hold(L[i].line, seen[L[i].line] = (seen[L[i].line] || 0) + 1, L.length), t1 = i + 1 < L.length ? L[i + 1].t : r.total;
      segs.push({ line: L[i].line, n0: L[i].n, n1: i + 1 < L.length ? L[i + 1].n : Infinity, t0: L[i].t, t1, p: P, h }); P += h + (t1 - L[i].t);
    }
    if (!segs.length) segs.push({ line: 0, n0: 0, n1: Infinity, t0: 0, t1: r.total, p: 0, h: 0 }), P = r.total;
    const segN = n => { let a = 0, b = segs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; segs[m].n0 <= n ? a = m : b = m - 1; } return segs[a]; };
    const at = (n, t) => { const s = segN(n); return t <= s.t0 ? s.p + Math.min(.9, s.h / 2) : s.p + s.h + (t - s.t0); };
    for (const s of r.shapes) { s.p = at(s.n, s.t); s.gone = s.goneAt ? at(s.goneAt.n, s.goneAt.t) : Infinity; for (const k in s.tracks) for (const tr of s.tracks[k]) tr.p = at(tr.n, tr.t0); }
    for (const b of r.binds) b.p = at(b.n, b.t); for (const q of r.prints) q.p = at(q.n, q.t);
    // When a move starts (p) and ends (q) on screen; it stands still while a line is being shown.
    const until = (t, p) => { const s = segs.find(s => s.p + s.h + s.t1 - s.t0 >= p && s.t1 >= t); return s ? Math.max(p, s.p + s.h + Math.max(0, t - s.t0)) : P; };
    for (const m of r.motions) { m.p = at(m.n, m.t0); m.q = until(m.t1, m.p); }
    return { r, segs, end: P + .45, seg(P) { let a = 0, b = segs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; segs[m].p <= P ? a = m : b = m - 1; } return segs[a]; }, time(P) { const s = this.seg(P); return Math.min(s.t1, s.t0 + Math.max(0, P - s.p - s.h)); } };
  }

  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function val(s, k, P, T) {
    const l = s.tracks[k]; let i = l.length - 1; while (i > 0 && l[i].p > P) i--; const tr = l[i];
    if (tr.t1 > tr.t0) return CS.trackAt(tr, T);
    if (!i || typeof tr.to !== 'number') return tr.to; const x = smooth((P - tr.p) / .3); return tr.from + (tr.to - tr.from) * x;
  }
  function color(s, P) { const l = s.tracks.Color; let i = l.length - 1; while (i > 0 && l[i].p > P) i--; const b = rgb(l[i].to); if (!i) return b; const a = rgb(l[i].from), x = smooth((P - l[i].p) / .3); return a.map((v, j) => v + (b[j] - v) * x); }
  const pose = (s, P, T) => ({ x: val(s, 'X', P, T), y: val(s, 'Y', P, T), lift: val(s, 'Lift', P, T), size: val(s, 'Size', P, T), rot: val(s, 'Rotation', P, T), op: val(s, 'Opacity', P, T) });

  function path(g, kind, z) {
    g.beginPath(); const r = z / 2;
    if (kind === 'Ball') g.arc(0, 0, r, 0, 7); else if (kind === 'Box') g.roundRect(-r, -r, z, z, z * .16);
    else { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .56 : r * 1.08; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }
  }

  function make(canvas) {
    const g = canvas.getContext('2d'); let W = 900, ink = '#fff', soft = '#999', show = null, P = 0, mouse = null;
    function theme() { const c = getComputedStyle(canvas); ink = c.color; soft = getComputedStyle(document.querySelector('.note')).color; draw(); }
    function shape(s, p, z, rgbv, vel, alpha, live) {
      const cx = p.x, cy = p.y - p.lift;
      g.save(); g.globalAlpha = alpha * Math.max(0, Math.min(1, p.op)); g.translate(cx, cy);
      const sp = Math.hypot(vel[0], vel[1]), k = Math.min(.2, sp / 7000); if (k > .01) { const a = Math.atan2(vel[1], vel[0]); g.rotate(a); g.scale(1 + k, 1 - k * .8); g.rotate(-a); }
      g.rotate(p.rot * Math.PI / 180); g.fillStyle = `rgb(${rgbv.map(Math.round)})`; g.lineJoin = 'round'; path(g, s.kind, z); g.fill(); if (s.kind === 'Star') { g.strokeStyle = g.fillStyle; g.lineWidth = z * .1; g.stroke(); }
      if (live) {
        g.save(); path(g, s.kind, z); g.clip(); g.fillStyle = '#ffffff2e'; g.beginPath(); g.ellipse(-z * .2, -z * .34, z * .34, z * .2, -.5, 0, 7); g.fill(); g.fillStyle = '#2a103024'; g.beginPath(); g.rect(-z, z * .28, z * 2, z); g.fill(); g.restore();
        const l = s.tracks.Text; let i = l.length - 1; while (i > 0 && l[i].p > P) i--; const tx = l[i].to, dark = rgbv[0] * .3 + rgbv[1] * .59 + rgbv[2] * .11 > 95;
        if (tx) { g.fillStyle = dark ? '#2a1030' : '#fff'; let f = z * .34; g.font = `700 ${f}px Gabarito, sans-serif`; const w = g.measureText(tx).width; if (w > z * .86) g.font = `700 ${f * z * .86 / w}px Gabarito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tx, 0, z * .03); }
        else if (z >= 44) { const lx = Math.max(-1, Math.min(1, vel[0] / 500)) * z * .05, ly = Math.max(-1, Math.min(1, vel[1] / 500)) * z * .05; g.fillStyle = dark ? '#2a1030' : '#fff'; const blink = (P + s.id * .7) % 3.4 < .12 ? .15 : 1; for (const e of [-1, 1]) { g.beginPath(); g.ellipse(e * z * .13 + lx, -z * .02 + ly, z * .042, z * .062 * blink, 0, 0, 7); g.fill(); } }
      }
      g.restore();
    }
    function draw() {
      const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      const k = canvas.width / 900, px = 900 / w; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 900, 500);
      g.fillStyle = soft; g.globalAlpha = .3; for (let x = 50; x < 900; x += 50) for (let y = 50; y < 500; y += 50) { const r = (x % 100 || y % 100 ? .7 : 1.3) * Math.min(1.6, px); g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.globalAlpha = .75; g.font = `${13 * px}px Gabarito, sans-serif`; g.textBaseline = 'top'; g.textAlign = 'center'; const step = w < 560 ? 200 : 100; for (let x = step; x < 900; x += step) g.fillText(x, x, 6 * px); g.textAlign = 'left'; g.textBaseline = 'middle'; for (let y = step; y < 500; y += step) g.fillText(y, 7 * px, y); g.globalAlpha = 1;
      if (show) {
        const T = show.time(P), T0 = show.time(Math.max(0, P - .03)), many = show.r.shapes.length > 60, tags = new Map(), last = new Map();
        for (const b of show.r.binds) { if (b.p > P) break; last.set(b.cell, b); } for (const b of last.values()) if (b.shape !== null) tags.set(b.shape, [...(tags.get(b.shape) || []), b]);
        const live = show.r.shapes.filter(s => s.p <= P && P < s.gone + .25).map(s => { const p = pose(s, P, T), q = pose(s, Math.max(s.p, P - .03), Math.max(T0, 0)), born = Math.min(1, (P - s.p) / .35), pop = born < 1 ? 1 + 2.7 * (born - 1) ** 3 + 1.7 * (born - 1) ** 2 : 1, out = P > s.gone ? Math.max(0, 1 - (P - s.gone) / .25) : 1; const d = Math.max(.001, Math.min(.03, P - s.p)); return { s, p, born, z: Math.max(0, p.size * pop * out), c: color(s, P), vel: born < 1 ? [0, 0] : [(p.x - q.x) / d, (p.y - p.lift - q.y + q.lift) / d] }; });
        for (const o of live) { const { p, z } = o; g.globalAlpha = .22 * Math.max(0, Math.min(1, p.op)) * (1 - Math.min(.6, p.lift / 300)); g.fillStyle = '#000'; g.beginPath(); g.ellipse(p.x, p.y + z * .54, z * .42 * (1 - Math.min(.4, p.lift / 400)), z * .085, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
        for (const o of live) {
          const { s, p, z, c, vel, born } = o, sp = Math.hypot(...vel);
          if (sp > 60 && !many) for (let i = 5; i > 0; i--) { const P2 = P - i * .035; if (P2 < s.p) continue; const q = pose(s, P2, show.time(P2)); shape(s, q, z * (1 - i * .06), c, [0, 0], .07 * (6 - i) / 2, false); }
          if (born < 1) { g.globalAlpha = .5 * (1 - born); g.strokeStyle = `rgb(${c.map(Math.round)})`; g.lineWidth = 5 * (1 - born) + 1; g.beginPath(); g.arc(p.x, p.y, z * .5 + 60 * born, 0, 7); g.stroke(); g.globalAlpha = 1; }
          shape(s, p, z, c, vel, 1, true);
        }
        g.font = `600 ${Math.max(17, 13 * px)}px "JetBrains Mono", Consolas, monospace`; g.textBaseline = 'middle'; g.textAlign = 'center';
        for (const o of live) {
          const t = tags.get(o.s.id); if (!t || P > o.s.gone) continue; const fs = Math.max(17, 13 * px), hh = fs * 1.6, gap = 6, ws = t.map(b => g.measureText(b.name).width + fs), sum = ws.reduce((a, b) => a + b, 0) + gap * (t.length - 1);
          let y = o.p.y - o.p.lift - o.z / 2 - hh * .95 - 8; if (y < hh * .5) y = o.p.y - o.p.lift + o.z / 2 + hh * .95 + 6; let x = Math.max(6, Math.min(894 - sum, o.p.x - sum / 2));
          t.forEach((b, i) => { const a = smooth((P - b.p) / .25), dy = (1 - a) * -26; g.globalAlpha = a; g.fillStyle = ink; g.beginPath(); g.roundRect(x, y - hh / 2 + dy, ws[i], hh, hh * .3); g.fill(); g.fillStyle = getComputedStyle(document.body).backgroundColor; g.fillText(b.name, x + ws[i] / 2, y + 1 + dy); x += ws[i] + gap; }); g.globalAlpha = 1;
        }
      }
      if (mouse) { g.font = `${14 * px}px Gabarito, sans-serif`; const s = `X ${Math.round(mouse[0])}, Y ${Math.round(mouse[1])}`, right = mouse[0] > 700; g.fillStyle = ink; g.textAlign = right ? 'right' : 'left'; g.textBaseline = 'bottom'; g.fillText(s, mouse[0] + (right ? -10 : 12) * px, Math.max(40, mouse[1] - 6 * px)); }
    }
    canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = canvas.getBoundingClientRect(); mouse = [(e.clientX - b.left) / b.width * 900, (e.clientY - b.top) / b.height * 500]; draw(); });
    canvas.addEventListener('pointerleave', () => { mouse = null; draw(); });
    const ro = new ResizeObserver(draw); ro.observe(canvas); document.fonts?.ready.then(draw);
    return { theme, draw, load(s) { show = s; }, seek(p) { P = p; draw(); } };
  }
  return { plan, make, rgb };
})();
