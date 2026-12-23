// Turns the recording from CS.run into moving pictures. Program time (T) stands
// still for a moment on every line so you can see which line did what; P is the
// time on screen. Everything is worked out from P alone, so scrubbing just works.
const COLORS = { gold: '#ecd08a', orange: '#e3a98a', rose: '#e694a2', red: '#e07a7a', pink: '#e9b9cd', lilac: '#bba6e0', purple: '#9a80c8', blue: '#8fa6ea', sky: '#9cc3ea', teal: '#82cdbf', green: '#a5cf98', white: '#f4f4f6', gray: '#8f8f96', grey: '#8f8f96', black: '#46464d', yellow: '#f0e2a0' };
const STAGE = (() => {
  const probe = document.createElement('canvas').getContext('2d'), known = {};
  function rgb(name) {
    if (known[name]) return known[name]; let c = COLORS[String(name).toLowerCase()] || name;
    probe.fillStyle = '#010203'; probe.fillStyle = c; let h = probe.fillStyle, ok = h !== '#010203'; if (!ok || h[0] !== '#') h = COLORS.gray;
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
    // When each shape is doing something, and how much light it gets (1 is full, for real moves).
    for (const s of r.shapes) { s.busy = [[s.p, s.p + .3, .5], ...Object.values(s.tracks).flatMap(l => l.slice(1).filter(tr => !tr.ease).map(tr => [tr.p, tr.p + .4, .8]))]; s.turns = s.tracks.Rotation.length > 1 || s.tracks.Rotation[0].to !== 0; }
    for (const b of r.binds) if (b.shape !== null) r.shapes[b.shape].busy.push([b.p, b.p + .1, .4]); for (const m of r.motions) if (m.shape !== null) { r.shapes[m.shape].busy.push([m.p, m.q, 1]); if (m.to !== undefined) r.shapes[m.to].busy.push([m.q, m.q + .15, .7]); } for (const s of r.shapes) s.busy.sort((a, b) => a[0] - b[0]);
    return { r, segs, sends: r.motions.filter(m => m.to !== undefined), end: P + .45, seg(P) { let a = 0, b = segs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; segs[m].p <= P ? a = m : b = m - 1; } return segs[a]; }, time(P) { const s = this.seg(P); return Math.min(s.t1, s.t0 + Math.max(0, P - s.p - s.h)); } };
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
    if (kind === 'Ball') g.arc(0, 0, r, 0, 7); else if (kind === 'Box') g.roundRect(-r, -r, z, z, z * .04);
    else { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .56 : r * 1.08; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); }
  }

  function make(canvas) {
    const g = canvas.getContext('2d'); let show = null, P = 0, mouse = null, night = true, BACK, INK, DIM;
    // Dark: light lines on black. Light: the same drawing in dark lines on soft grey.
    function theme() { night = document.documentElement.dataset.mode !== 'light'; [BACK, INK, DIM] = night ? ['#060607', '#f4f4f6', '#8b8b93'] : ['#e2e2e6', '#17171a', '#6a6a73']; draw(); }
    const css = (c, a = 1) => `rgba(${c.map(Math.round).join()},${a})`, lit = (c, k) => c.map(v => night ? v + (255 - v) * k : v * (1 - k * .6)), rnd = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
    // How much a shape is in the spotlight right now: 1 while it does something, then fading out.
    function busy(s) { let m = 0; for (const [p, q, w] of s.busy) { if (p > P) break; m = Math.max(m, w * Math.min(1, (P - p) / .1) * (P <= q ? 1 : Math.max(0, 1 - (P - q) / .45))); } return smooth(m); }

    function glow(x, y, r, c, a) { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, css(c, a)); f.addColorStop(1, css(c, 0)); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    function trail(s, c, a, px) {
      let q = null; g.lineCap = 'butt'; g.lineWidth = 1.5 * px;
      for (let i = 0; i <= 14; i++) { const P2 = P - i * .035; if (P2 < s.p) break; const o = pose(s, P2, show.time(P2)), y = o.y - o.lift; if (q && Math.hypot(o.x - q[0], y - q[1]) > .4) { g.strokeStyle = css(c, a * .55 * (1 - i / 15)); g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(o.x, y); g.stroke(); } q = [o.x, y]; }
    }
    function dust(s, x, y, z, a, px) {
      for (let i = 0; i < 16; i++) { const r = rnd(s.id + 1, i), t = rnd(i + 3, s.id + 7), w = r * 6.283 + P * (t - .5) * 1.1, d = z / 2 + (10 + 44 * rnd(i, s.id + 2)) * (.7 + .3 * a) + 4 * Math.sin(P * 2 + i); if (Math.sin(w) * d < -z * .4 && Math.abs(Math.cos(w) * d) < 48 * px) continue; // keep the name above it clear
        g.fillStyle = css(night ? [255, 255, 255] : [23, 23, 26], a * (.25 + .65 * Math.abs(Math.sin(P * 2.4 + i * 1.7)))); g.beginPath(); g.arc(x + Math.cos(w) * d, y + Math.sin(w) * d, (.6 + 1.1 * t) * px, 0, 7); g.fill(); }
    }
    function shape(o, light, px) {
      const { s, p, z, c, vel, act } = o; if (z < .5) return;
      g.save(); g.globalAlpha = light * Math.max(0, Math.min(1, p.op)); g.translate(p.x, p.y - p.lift);
      const sp = Math.hypot(vel[0], vel[1]), k = Math.min(.035, sp / 30000); if (k > .01) { const a = Math.atan2(vel[1], vel[0]); g.rotate(a); g.scale(1 + k, 1 - k * .8); g.rotate(-a); }
      g.rotate(p.rot * Math.PI / 180); g.lineJoin = 'round'; path(g, s.kind, z); g.fillStyle = BACK; g.fill(); g.fillStyle = css(c, .035 + .09 * act); g.fill(); g.strokeStyle = css(lit(c, .35 * act)); g.lineWidth = (1.4 + .7 * act) * px; g.stroke();
      const l = s.tracks.Text; let i = l.length - 1; while (i > 0 && l[i].p > P) i--; const tx = l[i].to;
      // Text that would be too small to read inside goes under the shape instead.
      let f = z * .3; if (tx) { g.font = `400 ${f}px Outfit, sans-serif`; o.under = Math.min(f, f * z * .8 / g.measureText(tx).width) < 12 * px && p.size === s.tracks.Size.at(-1).to ? tx : ''; }
      if (tx && !o.under) { g.font = `400 ${f}px Outfit, sans-serif`; const w = g.measureText(tx).width; if (w > z * .8) g.font = `400 ${f * z * .8 / w}px Outfit, sans-serif`; g.fillStyle = css(lit(c, .6)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tx, 0, z * .02); }
      else if (s.kind === 'Ball') { const r = Math.max(2.2 * px, Math.min(z * .22, z * .1 + 1.5 * px)); if (act > .02) glow(0, 0, r * 4.5, lit(c, .5), .45 * act); g.fillStyle = css(lit(c, .35 + .5 * act)); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
      // A plain circle would hide a spin, so a small dot rides on its edge.
      if (s.kind === 'Ball' && s.turns) { g.fillStyle = css(lit(c, .6)); g.beginPath(); g.arc(0, -z / 2, 2.6 * px, 0, 7); g.fill(); }
      g.restore();
    }
    // SendTo: a small light travels along a thin line, and the line stays.
    function sends(live, T, px) {
      const on = new Map(live.map(o => [o.s.id, o])), seen = new Set();
      for (let i = show.sends.length - 1; i >= 0; i--) {
        const m = show.sends[i]; if (m.p > P) continue; const a = on.get(m.shape), b = on.get(m.to); if (!a || !b || a === b) continue;
        const ax = a.p.x, ay = a.p.y - a.p.lift, dx = b.p.x - ax, dy = b.p.y - b.p.lift - ay, len = Math.hypot(dx, dy) || 1, edge = o => (o.s.kind === 'Box' ? o.z / 2 / Math.max(Math.abs(dx), Math.abs(dy)) * len : o.z / 2) + 6 * px, e0 = edge(a), e1 = edge(b); if (e0 + e1 >= len) continue;
        const x = smooth(m.t1 > m.t0 ? (T - m.t0) / (m.t1 - m.t0) : 1), pt = k => { const d = (e0 + (len - e0 - e1) * k) / len; return [ax + dx * d, ay + dy * d]; }, c = lit(a.c, .5), key = m.shape + '>' + m.to, going = P <= m.q;
        if (!seen.has(key)) { seen.add(key); g.strokeStyle = css(a.c, .4 * Math.min(1, a.p.op, b.p.op)); g.lineWidth = px; g.beginPath(); g.moveTo(...pt(0)); g.lineTo(...pt(x)); g.stroke(); }
        if (going) { const q = pt(x); glow(q[0], q[1], 26, c, .5); g.fillStyle = css(c); g.beginPath(); g.arc(q[0], q[1], Math.max(4.5, 3 * px), 0, 7); g.fill(); }
      }
    }
    function draw() {
      const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      const k = canvas.width / 900, px = 900 / w; g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.fillStyle = BACK; g.fillRect(0, 0, 900, 500 + px);
      g.fillStyle = DIM; g.globalAlpha = mouse ? .9 : .5; g.font = `400 ${12 * px}px Outfit, sans-serif`; g.textBaseline = 'top'; g.textAlign = 'center'; const step = w < 560 ? 200 : 100; for (let x = step; x < 900; x += step) g.fillText(x, x, 7 * px); g.textAlign = 'left'; g.textBaseline = 'middle'; for (let y = step; y < 500; y += step) g.fillText(y, 8 * px, y); g.globalAlpha = 1;
      if (mouse) { g.strokeStyle = night ? '#ffffff26' : '#17171a26'; g.lineWidth = px; g.beginPath(); g.moveTo(mouse[0], 0); g.lineTo(mouse[0], 500); g.moveTo(0, mouse[1]); g.lineTo(900, mouse[1]); g.stroke(); }
      if (show) {
        const T = show.time(P), T0 = show.time(Math.max(0, P - .03)), tags = new Map(), last = new Map();
        for (const b of show.r.binds) { if (b.p > P) break; last.set(b.cell, b); } for (const b of last.values()) if (b.shape !== null) tags.set(b.shape, [...(tags.get(b.shape) || []), b]);
        const live = show.r.shapes.filter(s => s.p <= P && P < s.gone + .25).map(s => { const p = pose(s, P, T), q = pose(s, Math.max(s.p, P - .03), Math.max(T0, 0)), born = Math.min(1, (P - s.p) / .4), pop = 1 - (1 - born) ** 3, out = P > s.gone ? Math.max(0, 1 - (P - s.gone) / .25) : 1; const d = Math.max(.001, Math.min(.03, P - s.p)); return { s, p, born, act: P >= show.end ? 0 : busy(s), z: Math.max(0, p.size * pop * out), c: color(s, P).map(v => night ? v : v * .6), vel: born < 1 ? [0, 0] : [(p.x - q.x) / d, (p.y - p.lift - q.y + q.lift) / d] }; });
        const spot = Math.max(0, ...live.map(o => o.act)), moving = live.filter(o => o.act > .5).length, light = o => .9 - (night ? .5 : .32) * spot * (1 - o.act) + .1 * o.act;
        for (const o of live) {
          const { s, p, z, c, act, born } = o, y = p.y - p.lift, op = Math.max(0, Math.min(1, p.op));
          if (act > .02 && live.length <= 80) { trail(s, lit(c, .3), act * op, px); if (moving <= 8) glow(p.x, y, z * .5 + 70, c, .13 * act * op); }
          if (p.lift > 1) { g.strokeStyle = css(c, .35 * op); g.lineWidth = px; g.beginPath(); g.ellipse(p.x, p.y + z * .5, z * .4 * (1 - Math.min(.5, p.lift / 300)), z * .05, 0, 0, 7); g.stroke(); }
          if (born < 1) { g.strokeStyle = css(lit(c, .4), .5 * (1 - born)); g.lineWidth = px; g.beginPath(); g.arc(p.x, p.y, z * .5 + 46 * born, 0, 7); g.stroke(); }
        }
        sends(live, T, px); for (const o of live) shape(o, light(o), px);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${13 * px}px Outfit, sans-serif`; for (const o of live) if (o.under && P < o.s.gone) { g.globalAlpha = Math.min(1, o.born) * Math.max(0, Math.min(1, o.p.op)) * light(o); g.fillStyle = css(lit(o.c, .6)); g.fillText(o.under, o.p.x, o.p.y - o.p.lift + o.z / 2 + 10 * px); } g.globalAlpha = 1;
        if (moving <= 6) for (const o of live) if (o.act > .5) dust(o.s, o.p.x, o.p.y - o.p.lift, o.z, (o.act * 2 - 1) * Math.max(0, Math.min(1, o.p.op)), px);
        const fs = Math.max(16, 13 * px); g.font = `400 ${fs}px "JetBrains Mono", Consolas, monospace`; g.textBaseline = 'middle'; g.textAlign = 'left';
        for (const o of live) {
          const t = tags.get(o.s.id)?.filter((b, i, l) => l.findIndex(q => q.name === b.name) === i); if (!t || P > o.s.gone) continue; const gap = fs * .9, ws = t.map(b => g.measureText(b.name).width), sum = ws.reduce((a, b) => a + b, 0) + gap * (t.length - 1), mid = o.p.y - o.p.lift;
          let up = true, y = mid - o.z / 2 - fs * 1.5; if (y < fs * .6) { up = false; y = mid + o.z / 2 + fs * 1.5; } let x = Math.max(6, Math.min(894 - sum, o.p.x - sum / 2)); const a0 = .55 + .45 * light(o);
          g.strokeStyle = INK; g.globalAlpha = .3 * a0; g.lineWidth = px; g.beginPath(); g.moveTo(o.p.x, up ? y + fs * .72 : y - fs * .72); g.lineTo(o.p.x, up ? mid - o.z / 2 - 3 * px : mid + o.z / 2 + 3 * px); g.stroke();
          t.forEach((b, i) => { const a = smooth((P - b.p) / .3); g.globalAlpha = a * a0; g.fillStyle = INK; g.fillText(b.name, x, y - (1 - a) * 18); x += ws[i] + gap; }); g.globalAlpha = 1;
        }
      }
      if (mouse) { g.font = `400 ${13 * px}px Outfit, sans-serif`; const s = `X ${Math.round(mouse[0])}, Y ${Math.round(mouse[1])}`, right = mouse[0] > 700; g.fillStyle = INK; g.textAlign = right ? 'right' : 'left'; g.textBaseline = 'bottom'; g.fillText(s, mouse[0] + (right ? -10 : 12) * px, Math.max(40, mouse[1] - 6 * px)); }
    }
    canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = canvas.getBoundingClientRect(); mouse = [(e.clientX - b.left) / b.width * 900, (e.clientY - b.top) / b.height * 500]; draw(); });
    canvas.addEventListener('pointerleave', () => { mouse = null; draw(); });
    const ro = new ResizeObserver(draw); ro.observe(canvas); document.fonts?.ready.then(draw);
    [BACK, INK, DIM] = ['#060607', '#f4f4f6', '#8b8b93'];
    return { theme, draw, load(s) { show = s; }, seek(p) { P = p; draw(); } };
  }
  return { plan, make, rgb };
})();
