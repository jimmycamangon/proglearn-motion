// Turns the recording from CS.run into moving pictures. Program time (T) stands
// still for a moment on every line so you can see which line did what; P is the
// time on screen. Everything is worked out from P alone, so scrubbing just works.
const COLORS = { gold: '#ecd08a', orange: '#e3a98a', rose: '#e694a2', red: '#e07a7a', pink: '#e9b9cd', lilac: '#bba6e0', purple: '#9a80c8', blue: '#8fa6ea', sky: '#9cc3ea', teal: '#82cdbf', green: '#a5cf98', white: '#f4f4f6', gray: '#8f8f96', grey: '#8f8f96', black: '#46464d', yellow: '#f0e2a0' };
// Small line drawings on a 24 by 24 grid. A path with a dash in front is only a line, the others are filled.
const ICONS = (() => {
  const teeth = Array.from({ length: 32 }, (_, i) => { const a = (i - .5) * Math.PI / 16, r = i % 4 < 2 ? 10 : 7.6; return `${i ? 'L' : 'M'}${(12 + Math.cos(a) * r).toFixed(2)} ${(12 + Math.sin(a) * r).toFixed(2)}`; }).join('') + 'z';
  return {
    person: ['M4 21.500a8 8 0 0 1 16 0z', 'M12 2.500a4.500 4.500 0 1 0 0 9a4.500 4.500 0 1 0 0-9z'],
    database: ['M4 5.500c0-1.700 3.600-3 8-3s8 1.300 8 3v13c0 1.700-3.600 3-8 3s-8-1.300-8-3z', '-M4 5.500c0 1.700 3.600 3 8 3s8-1.300 8-3M4 10c0 1.700 3.600 3 8 3s8-1.300 8-3M4 14.500c0 1.700 3.600 3 8 3s8-1.300 8-3'],
    server: ['M3.500 3h17v8h-17z', 'M3.500 13h17v8h-17z', '-M7 7h.01M7 17h.01M11.500 7h5.500M11.500 17h5.500'],
    browser: ['M2.500 4h19v16h-19z', '-M2.500 8.500h19M5.500 6.300h.01M8 6.300h.01'],
    gear: [teeth, '-M12 8.800a3.200 3.200 0 1 0 0 6.400a3.200 3.200 0 1 0 0-6.400z'],
    door: ['M6 2.500h12v19H6z', '-M3 21.500h18M14.500 12.500h.01'],
    cabinet: ['M4 2.500h16v19H4z', '-M4 8.800h16M4 15.200h16M10.500 5.700h3M10.500 12h3M10.500 18.400h3'],
    shield: ['M12 2.500l8 3v6c0 5-3.500 8.500-8 10.500c-4.500-2-8-5.500-8-10.500v-6z', '-M8.500 12l2.500 2.500l4.500-5'],
    lock: ['-M7.500 10.500V7a4.500 4.500 0 0 1 9 0v3.500', 'M5 10.500h14v11H5z', '-M12 14.500v3'],
    key: ['M7.500 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z', '-M11.500 12h10v3.500M18 12v3'],
    bolt: ['M13 2L4.500 14H11l-1.500 8L19 10h-6.500z'],
    mail: ['M2.500 5h19v14h-19z', '-M3 5.500l9 7.500l9-7.500'],
    phone: ['M7 2h10v20H7z', '-M10.500 19h3'],
    form: ['M5 2.500h10l4 4v15H5z', '-M15 2.500v4h4M8 11h8M8 14.500h8M8 18h5'],
    card: ['M2.500 5h19v14h-19z', '-M2.500 9.500h19M6 15h4'],
    bell: ['M12 3a6 6 0 0 0-6 6v5l-2 3.500h16l-2-3.500v-5a6 6 0 0 0-6-6z', '-M10 20.500a2 2 0 0 0 4 0'],
    package: ['M12 2.500l9 4.500v10l-9 4.500l-9-4.500v-10z', '-M3 7l9 4.500l9-4.500M12 11.500v10M7.500 4.750l9 4.500'],
    truck: ['M1.500 6h13v11h-13z', 'M14.500 9.500h4.500l3.500 4v3.500h-8z', 'M6 14.800a2.200 2.200 0 1 0 0 4.400a2.200 2.200 0 1 0 0-4.400z', 'M18 14.800a2.200 2.200 0 1 0 0 4.400a2.200 2.200 0 1 0 0-4.400z'],
    plane: ['M22 12c0 1-1.500 1.500-3.500 1.500h-3.500l-5 8h-2l2.500-8h-4.500l-2 2.500h-1.500l1-4l-1-4h1.500l2 2.500h4.500l-2.500-8h2l5 8h3.500c2 0 3.500.500 3.500 1.500z'],
    boat: ['M12 3l7 9h-7z', '-M12 3v11', 'M3 14h18l-3 6H6z'],
    house: ['M5 10.500v11h14v-11L12 4z', '-M2.500 12L12 3l9.500 9M10 21.500v-6h4v6'],
    cup: ['-M17 10h1.500a2.500 2.500 0 0 1 0 5H17M8 2.500v2.500M12.500 2.500v2.500', 'M4 8h13v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z'],
    sandwich: ['M3 10.500a9 6.500 0 0 1 18 0z', 'M3 17h18v1.500a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 18.500z', '-M3.500 13.800c2 1.800 4-1.600 6 0s4-1.600 6 0s3.500-.600 5 0'],
    pen: ['M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19z', '-M14 6.500l3.500 3.500'],
    bag: ['M4.500 8h15l1 13h-17z', '-M8.500 11V7a3.500 3.500 0 0 1 7 0v4'],
    basket: ['-M8 9l3-6M16 9l-3-6', 'M3 9h18l-2.500 11h-13z', '-M9 12.500v4M12 12.500v4M15 12.500v4'],
    ticket: ['M2.500 6h19v4a2 2 0 0 0 0 4v4h-19v-4a2 2 0 0 0 0-4z', '-M14.500 8.500v1M14.500 11.500v1M14.500 14.500v1'],
    clock: ['M12 2.500a9.500 9.500 0 1 0 0 19a9.500 9.500 0 1 0 0-19z', '-M12 7v5l3.500 2'],
    chef: ['M7 20.500v-6.500a4.500 4.500 0 0 1-1-8.500a6.300 6.300 0 0 1 12 0a4.500 4.500 0 0 1-1 8.500v6.500z', '-M7 17h10'],
    stamp: ['M9 3h6v4l-1.500 6h-3L9 7z', 'M4 13h16v5H4z', '-M4 21h16'],
    search: ['M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14z', '-M15 15l6 6'],
    trash: ['M5 7h14l-1.500 14.500h-11z', '-M3 7h18M9 7V3.500h6V7M10 11v7M14 11v7']
  };
})();
const STAGE = (() => {
  const drawn = {}, icon = name => (drawn[name] ??= Object.hasOwn(ICONS, name) ? ICONS[name].map(d => ({ line: d[0] === '-', path: new Path2D(d.replace(/^-/, '')) })) : null);
  const probe = document.createElement('canvas').getContext('2d'), known = {};
  function rgb(name) {
    if (known[name]) return known[name]; let c = COLORS[String(name).toLowerCase()] || name;
    probe.fillStyle = '#010203'; probe.fillStyle = c; let h = probe.fillStyle, ok = h !== '#010203'; if (!ok || h[0] !== '#') h = COLORS.gray;
    const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); v.ok = ok; return known[name] = v;
  }

  // hold(line, seen) says how long to rest on a line. A long rest is for reading: the first r seconds of it nothing
  // happens on the stage. After a move or a new shape in front of such a line there is a short rest too, to take in the result.
  function plan(r, hold, max = Infinity) {
    const segs = [], L = r.lines.filter(l => l.line <= max), seen = {}, heard = {}; let P = 0;
    for (let i = 0; i < L.length; i++) {
      const e = L[i].ev; if (e) e.nth = heard[e.text] = (heard[e.text] || 0) + 1; const h = hold(L[i].line, seen[L[i].line] = (seen[L[i].line] || 0) + (e ? 0 : 1), L.length, e), t1 = i + 1 < L.length ? L[i + 1].t : r.total;
      const read = !e && h > .9; if (read && i) { const b = segs[i - 1]; if (b.ev || b.t1 > b.t0 || !b.read) P += .6; }
      segs.push({ line: L[i].line, n0: L[i].n, n1: i + 1 < L.length ? L[i + 1].n : Infinity, t0: L[i].t, t1, p: P, h, r: read ? h - .5 : Math.min(.9, h / 2), read, ev: !!e }); if (e) { e.p = P; e.q = P + h; } P += h + (t1 - L[i].t);
    }
    if (!segs.length) segs.push({ line: 0, n0: 0, n1: Infinity, t0: 0, t1: r.total, p: 0, h: 0 }), P = r.total;
    const segN = n => { let a = 0, b = segs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; segs[m].n0 <= n ? a = m : b = m - 1; } return segs[a]; };
    const at = (n, t) => { const s = segN(n); return t <= s.t0 ? s.p + s.r : s.p + s.h + (t - s.t0); };
    for (const s of r.shapes) { s.p = at(s.n, s.t); s.gone = s.goneAt ? at(s.goneAt.n, s.goneAt.t) : Infinity; for (const k in s.tracks) for (const tr of s.tracks[k]) tr.p = at(tr.n, tr.t0); }
    for (const b of r.binds) b.p = at(b.n, b.t); for (const q of r.prints) q.p = at(q.n, q.t);
    // When a move starts (p) and ends (q) on screen; it stands still while a line is being shown.
    const until = (t, p) => { const s = segs.find(s => s.p + s.h + s.t1 - s.t0 >= p && s.t1 >= t); return s ? Math.max(p, s.p + s.h + Math.max(0, t - s.t0)) : P; };
    for (const m of r.motions) { m.p = at(m.n, m.t0); m.q = until(m.t1, m.p); }
    // When each shape is doing something, and how much light it gets (1 is full, for real moves).
    for (const s of r.shapes) { s.busy = [[s.p, s.p + .3, .5], ...Object.values(s.tracks).flatMap(l => l.slice(1).filter(tr => !tr.ease).map(tr => [tr.p, tr.p + .4, .8]))]; s.turns = s.tracks.Rotation.length > 1 || s.tracks.Rotation[0].to !== 0; }
    for (const b of r.binds) if (b.shape !== null) r.shapes[b.shape].busy.push([b.p, b.p + .1, .4]); for (const m of r.motions) if (m.shape !== null) { r.shapes[m.shape].busy.push([m.p, m.q, 1]); if (m.to !== undefined) r.shapes[m.to].busy.push([m.q, m.q + .15, .7]); }
    const calls = [], checks = []; for (const l of L) if (l.ev) { const e = l.ev; if (e.k === 'check') { checks.push(e); r.shapes[e.shape].busy.push([e.p, e.q, .7]); } else { calls.push(e); if (e.from !== null) r.shapes[e.from].busy.push([e.p, e.q - .1, .7]); if (e.to !== null) r.shapes[e.to].busy.push([e.q - .1, e.q + .2, .9]); } }
    for (const s of r.shapes) s.busy.sort((a, b) => a[0] - b[0]);
    return { r, segs, stops: segs.filter((s, i) => s.read || !i).map(s => s.p), sends: r.motions.filter(m => m.to !== undefined), says: r.motions.filter(m => m.name === 'Say' && m.text), calls, checks, end: P + .45, seg(P) { let a = 0, b = segs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; segs[m].p <= P ? a = m : b = m - 1; } return segs[a]; }, time(P) { const s = this.seg(P); return Math.min(s.t1, s.t0 + Math.max(0, P - s.p - s.h)); } };
  }

  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function val(s, k, P, T) {
    const l = s.tracks[k]; let i = l.length - 1; while (i > 0 && l[i].p > P) i--; const tr = l[i];
    if (tr.t1 > tr.t0) return CS.trackAt(tr, T);
    if (!i || typeof tr.to !== 'number') return tr.to; const x = smooth((P - tr.p) / .3); return tr.from + (tr.to - tr.from) * x;
  }
  function color(s, P) { const l = s.tracks.Color; let i = l.length - 1; while (i > 0 && l[i].p > P) i--; const b = rgb(l[i].to); if (!i) return b; const a = rgb(l[i].from), x = smooth((P - l[i].p) / .3); return a.map((v, j) => v + (b[j] - v) * x); }
  const pose = (s, P, T) => ({ w: val(s, 'Width', P, T), h: val(s, 'Height', P, T), x: val(s, 'X', P, T), y: val(s, 'Y', P, T), lift: val(s, 'Lift', P, T), size: val(s, 'Size', P, T), rot: val(s, 'Rotation', P, T), op: val(s, 'Opacity', P, T) });

  function path(g, kind, w, h) {
    g.beginPath(); const r = w / 2, k = h / w;
    if (kind === 'Ball') g.ellipse(0, 0, r, h / 2, 0, 0, 7); else if (kind === 'Box' || kind === 'Area') g.roundRect(-r, -h / 2, w, h, kind === 'Area' ? 14 : Math.min(w, h) * .06);
    else { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .56 : r * 1.08; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q * k); } g.closePath(); }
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
      g.rotate(p.rot * Math.PI / 180); g.lineJoin = 'round'; g.lineCap = 'round'; const tint = css(c, .035 + .09 * act), wide = (1.4 + .7 * act) * px; g.strokeStyle = css(lit(c, .35 * act));
      if (o.icon) { const k = z / 24; g.save(); g.scale(k, k); g.translate(-12, -12); g.lineWidth = wide / k; for (const q of o.icon) { if (!q.line) { g.fillStyle = BACK; g.fill(q.path); g.fillStyle = tint; g.fill(q.path); } g.stroke(q.path); } g.restore(); }
      else if (s.kind === 'Area') { path(g, 'Area', o.w, o.h); g.fillStyle = css(c, .03 + .03 * act); g.fill(); g.strokeStyle = css(c, .55); g.lineWidth = px; g.setLineDash([5 * px, 5 * px]); g.stroke(); g.setLineDash([]); }
      else { path(g, s.kind, o.w, o.h); g.fillStyle = BACK; g.fill(); g.fillStyle = tint; g.fill(); g.lineWidth = wide; g.stroke(); }
      const l = s.tracks.Text; let i = l.length - 1; while (i > 0 && l[i].p > P) i--; const tx = l[i].to || '', rows = tx.split('\n'), fresh = i ? 1 + .14 * (1 - smooth((P - l[i].p) / .5)) : 1; o.under = '';
      // Text that would be too small to read inside goes under the shape instead.
      if (tx && (o.icon || s.kind === 'Area')) o.under = tx;
      else if (tx) {
        const full = s.kind === 'Star' ? .55 : .84; g.font = '400 100px Outfit, sans-serif'; const most = Math.max(...rows.map(q => g.measureText(q).width)) / 100, f = Math.min(Math.max(o.w === o.h ? o.w * .3 : 40, 12.5 * px), Math.max(p.size, 13 * px), o.h * .82 / rows.length / 1.2, o.w * full / most);
        if (f < 12 * px && o.born >= 1 && o.gone >= 1) o.under = tx; else { g.font = `400 ${f * fresh}px Outfit, sans-serif`; g.fillStyle = css(lit(c, fresh > 1 ? 1 : .6)); g.textAlign = 'center'; g.textBaseline = 'middle'; rows.forEach((q, j) => g.fillText(q, 0, (j - (rows.length - 1) / 2) * f * 1.25 + f * .06)); }
      }
      else if (!o.icon && s.kind === 'Ball') { const r = Math.max(2.2 * px, Math.min(z * .22, z * .1 + 1.5 * px)); if (act > .02) glow(0, 0, r * 4.5, lit(c, .5), .45 * act); g.fillStyle = css(lit(c, .35 + .5 * act)); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
      // A plain circle would hide a spin, so a small dot rides on its edge.
      if (s.kind === 'Ball' && s.turns && !o.icon) { g.fillStyle = css(lit(c, .6)); g.beginPath(); g.arc(0, -z / 2, 2.6 * px, 0, 7); g.fill(); }
      g.restore();
    }
    // SendTo: a small light travels along a thin line, and the line stays.
    const edge = (o, dx, dy, len) => (o.icon ? o.z * .56 : o.s.kind === 'Ball' ? o.z / 2 : Math.min(o.w / 2 / Math.max(1e-6, Math.abs(dx)), o.h / 2 / Math.max(1e-6, Math.abs(dy))) * len);
    function sends(live, on, T, px) {
      const seen = new Set();
      const since = show.forget ? show.stops.filter(p => p <= P).at(-1) || 0 : 0; // a story drops the lines of the steps before
      for (let i = show.sends.length - 1; i >= 0; i--) {
        const m = show.sends[i]; if (m.p > P || m.p < since) continue; const a = on.get(m.shape), b = on.get(m.to); if (!a || !b || a === b) continue;
        const ax = a.p.x, ay = a.p.y - a.p.lift, dx = b.p.x - ax, dy = b.p.y - b.p.lift - ay, len = Math.hypot(dx, dy) || 1, e0 = edge(a, dx, dy, len) + 6 * px, e1 = edge(b, dx, dy, len) + 6 * px; if (e0 + e1 >= len) continue;
        const x = smooth(m.q > m.p ? (P - m.p) / (m.q - m.p) : 1), pt = k => { const d = (e0 + (len - e0 - e1) * k) / len; return [ax + dx * d, ay + dy * d]; }, c = lit(a.c, .5), key = m.shape + '>' + m.to, going = P <= m.q;
        if (!seen.has(key)) { seen.add(key); g.strokeStyle = css(a.c, .4 * Math.min(1, a.p.op, b.p.op)); g.lineWidth = px; g.beginPath(); g.moveTo(...pt(0)); g.lineTo(...pt(x)); g.stroke(); }
        if (going) { const q = pt(x); glow(q[0], q[1], 26, c, .5); g.fillStyle = css(c); g.beginPath(); g.arc(q[0], q[1], Math.max(4.5, 3 * px), 0, 7); g.fill(); if (m.text) pills.push({ t: m.text, x: q[0], y: q[1], c: a.c, by: Math.abs(dx) > Math.abs(dy) ? [a, b] : [] }); }
      }
    }
    // Calls between objects: the name travels there, the answer travels back.
    function calls(on, px) {
      const seen = new Set();
      for (let i = show.calls.length - 1; i >= 0; i--) {
        const e = show.calls[i]; if (e.p > P) continue; const a = e.from === null ? null : on.get(e.from), b = e.to === null ? null : on.get(e.to); if ((e.from !== null && !a) || (e.to !== null && !b) || (!a && !b)) continue;
        const one = a || b, home = o => { const x = o.p.x - o.w / 2 - 120; return x > 8 ? [x, o.p.y - o.p.lift] : [o.p.x, o.p.y - o.p.lift - o.h / 2 - 100]; }, A = a ? [a.p.x, a.p.y - a.p.lift] : home(b), B = b ? [b.p.x, b.p.y - b.p.lift] : home(a);
        const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1, e0 = a ? edge(a, dx, dy, len) + 6 * px : 0, e1 = b ? edge(b, dx, dy, len) + 6 * px : 0; const span = len - e0 - e1; if (span <= 4) { if (P < e.q + .3) pills.push({ t: e.text, x: (A[0] + B[0]) / 2, y: Math.min(A[1], B[1]) - one.h / 2, c: one.c }); continue; }
        const x = smooth((P - e.p) / Math.max(.05, (e.q - e.p) * .85)), pt = k => { const d = (e0 + span * k) / len; return [A[0] + dx * d, A[1] + dy * d]; }, c = e.bad ? rgb('red') : one.c, key = [e.from, e.to].sort().join(), late = Math.max(0, 1 - Math.max(0, P - e.q) / .3);
        if (a && b && !seen.has(key)) { seen.add(key); g.strokeStyle = css(one.c, .38 * Math.min(1, a.p.op, b.p.op)); g.lineWidth = px; g.beginPath(); g.moveTo(...pt(0)); g.lineTo(...pt(e.k === 'back' || P > e.q ? 1 : x)); g.stroke(); }
        if (late > 0) { const q = pt(x); g.globalAlpha = late; if (!a || !b) { g.strokeStyle = css(c, .4); g.lineWidth = px; g.beginPath(); g.moveTo(...pt(0)); g.lineTo(...q); g.stroke(); } glow(q[0], q[1], 28, lit(c, .5), .55); g.fillStyle = css(lit(c, .5)); g.beginPath(); g.arc(q[0], q[1], Math.max(5, 3.4 * px), 0, 7); g.fill(); g.globalAlpha = 1; pills.push({ t: e.text, x: q[0], y: q[1], c, a: late, by: Math.abs(dx) > Math.abs(dy) ? [a, b].filter(Boolean) : [] }); }
      }
    }
    // A line of text in a small rounded frame. Bubbles get a tail that points at the one who speaks.
    let pills = [];
    const halo = (t, x, y, px) => { g.strokeStyle = BACK; g.lineWidth = 6 * px; g.lineJoin = 'round'; g.strokeText(t, x, y); }; // keeps lines away from the letters
    const wrap = (t, max) => { const out = ['']; for (const w of String(t).split(' ')) { const q = out.at(-1) ? out.at(-1) + ' ' + w : w; if (out.at(-1) && g.measureText(q).width > max) out.push(w); else out[out.length - 1] = q; } return out; };
    function pill({ t, x, y, c, a = 1, tail = 0, by = [] }, px) {
      if (!t) return; const f = Math.max(17, 13 * px); g.font = `400 ${f}px ${tail ? 'Outfit, sans-serif' : '"JetBrains Mono", Consolas, monospace'}`; const rows = wrap(t, Math.max(330, f * 13)), w = Math.max(...rows.map(q => g.measureText(q).width)) + f * 1.1, h = rows.length * f * 1.25 + f * .55; if (!tail) y -= h / 2 + f * .55; else y += tail < 0 ? -h / 2 : h / 2;
      x = Math.max(w / 2 + 4, Math.min(896 - w / 2, x));
      // A text that travels past a picture goes over it, not in front of it.
      let top = y; for (const o of by) { const cut = Math.min(x + w / 2, o.p.x + o.w / 2) - Math.max(x - w / 2, o.p.x - o.w / 2); if (cut > 0) top = Math.min(top, y + (Math.min(y, o.p.y - o.p.lift - o.h / 2 - h / 2 - 6 * px) - y) * smooth(cut / 26)); } y = Math.max(h / 2 + 3, Math.min(497 - h / 2, top)); g.globalAlpha = a; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, f * .5); g.fillStyle = BACK; g.fill(); g.fillStyle = css(c, .1); g.fill(); g.strokeStyle = css(c, tail ? .9 : .5); g.lineWidth = px; g.stroke();
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; rows.forEach((q, i) => g.fillText(q, x, y + (i - (rows.length - 1) / 2) * f * 1.25 + f * .05)); g.globalAlpha = 1;
    }
    function draw() {
      const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      const k = canvas.width / 900, px = 900 / w; g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.fillStyle = BACK; g.fillRect(0, 0, 900, 500 + px);
      if (show?.axis) { g.fillStyle = DIM; g.globalAlpha = mouse ? .9 : .5; g.font = `400 ${12 * px}px Outfit, sans-serif`; g.textBaseline = 'top'; g.textAlign = 'center'; const step = w < 560 ? 200 : 100; for (let x = step; x < 900; x += step) g.fillText(x, x, 7 * px); g.textAlign = 'left'; g.textBaseline = 'middle'; for (let y = step; y < 500; y += step) g.fillText(y, 8 * px, y); g.globalAlpha = 1; }
      if (mouse && show?.axis) { g.strokeStyle = night ? '#ffffff26' : '#17171a26'; g.lineWidth = px; g.beginPath(); g.moveTo(mouse[0], 0); g.lineTo(mouse[0], 500); g.moveTo(0, mouse[1]); g.lineTo(900, mouse[1]); g.stroke(); }
      if (show) {
        const T = show.time(P), T0 = show.time(Math.max(0, P - .03)), tags = new Map(), last = new Map();
        for (const b of show.r.binds) { if (b.p > P) break; last.set(b.cell, b); } for (const b of last.values()) if (b.shape !== null) tags.set(b.shape, [...(tags.get(b.shape) || []), b]);
        const live = show.r.shapes.filter(s => s.p <= P && P < s.gone + .25).map(s => { const p = pose(s, P, T), q = pose(s, Math.max(s.p, P - .03), Math.max(T0, 0)), born = Math.min(1, (P - s.p) / .4), pop = 1 - (1 - born) ** 3, out = P > s.gone ? Math.max(0, 1 - (P - s.gone) / .25) : 1; let ic = null; if (s.tracks.Icon.some(t => t.to)) { const l = s.tracks.Icon; let i = l.length - 1; while (i > 0 && l[i].p > P) i--; ic = l[i].to ? icon(l[i].to) : null; } const d = Math.max(.001, Math.min(.03, P - s.p)); return { s, p, born, gone: out, icon: ic, w: Math.max(0, (ic ? p.size : p.w || p.size) * pop * out), h: Math.max(0, (ic ? p.size : p.h || p.size) * pop * out), act: P >= show.end ? 0 : busy(s), z: Math.max(0, p.size * pop * out), c: color(s, P).map(v => night ? v : v * .6), vel: born < 1 ? [0, 0] : [(p.x - q.x) / d, (p.y - p.lift - q.y + q.lift) / d] }; });
        live.sort((a, b) => (b.s.kind === 'Area') - (a.s.kind === 'Area')); const on = new Map(live.map(o => [o.s.id, o])); pills = [];
        const spot = Math.max(0, ...live.map(o => o.act)), moving = live.filter(o => o.act > .5 && o.s.kind !== 'Area').length, light = o => o.s.kind === 'Area' ? .85 : .9 - (night ? .5 : .32) * spot * (1 - o.act) + .1 * o.act;
        for (const o of live) {
          if (o.s.kind === 'Area') continue; const { s, p, c, act, born } = o, z = Math.max(o.w, o.h), y = p.y - p.lift, op = Math.max(0, Math.min(1, p.op));
          if (act > .02 && live.length <= 80) { trail(s, lit(c, .3), act * op, px); if (moving <= 8) glow(p.x, y, z * .5 + 70, c, .13 * act * op); }
          if (p.lift > 1) { g.strokeStyle = css(c, .35 * op); g.lineWidth = px; g.beginPath(); g.ellipse(p.x, p.y + o.h * .5, z * .4 * (1 - Math.min(.5, p.lift / 300)), z * .05, 0, 0, 7); g.stroke(); }
          if (born < 1) { g.strokeStyle = css(lit(c, .4), .5 * (1 - born)); g.lineWidth = px; g.beginPath(); g.arc(p.x, p.y, z * .5 + 46 * born, 0, 7); g.stroke(); }
        }
        for (const o of live) if (o.s.kind === 'Area') shape(o, light(o), px); sends(live, on, T, px); calls(on, px); for (const o of live) if (o.s.kind !== 'Area') shape(o, light(o), px);
        g.textAlign = 'center'; g.textBaseline = 'middle'; const fl = Math.max(17, 13 * px); g.font = `400 ${fl}px Outfit, sans-serif`; for (const o of live) if (o.under && P < o.s.gone) { const area = o.s.kind === 'Area'; g.textAlign = area ? 'left' : 'center'; g.globalAlpha = Math.min(1, o.born) * Math.max(0, Math.min(1, o.p.op)) * light(o); g.fillStyle = css(lit(o.c, .6)); const x = area ? o.p.x - o.w / 2 + fl * .6 : o.p.x, y0 = area ? o.p.y - o.h / 2 + fl * .95 : o.p.y - o.p.lift + o.h / 2 + fl * (o.icon ? .95 : .8); o.under.split('\n').forEach((q, i) => { halo(q, x, y0 + i * fl * 1.15, px); g.fillText(q, x, y0 + i * fl * 1.15); }); } g.globalAlpha = 1;
        if (moving <= 6) for (const o of live) if (o.act > .5 && o.s.kind !== 'Area' && !o.icon) dust(o.s, o.p.x, o.p.y - o.p.lift, Math.max(o.w, o.h), (o.act * 2 - 1) * Math.max(0, Math.min(1, o.p.op)), px);
        const fs = Math.max(16, 13 * px); g.font = `400 ${fs}px "JetBrains Mono", Consolas, monospace`; g.textBaseline = 'middle'; g.textAlign = 'left';
        for (const o of live) {
          const t = tags.get(o.s.id)?.filter((b, i, l) => l.findIndex(q => q.name === b.name) === i); if (!t || P > o.s.gone || o.s.kind === 'Area') continue; const gap = fs * 1.6, ws = t.map(b => g.measureText(b.name).width), sum = ws.reduce((a, b) => a + b, 0) + gap * (t.length - 1), mid = o.p.y - o.p.lift;
          let up = true, y = mid - o.h / 2 - fs * 1.5; if (y < fs * .6) { up = false; y = mid + o.h / 2 + fs * (o.under ? 2.6 : 1.5); } o.top = up ? y - fs * .8 : 0; let x = Math.max(6, Math.min(894 - sum, o.p.x - sum / 2)); let a0 = .55 + .45 * light(o); for (const q of live) if (q !== o && q.s.kind !== 'Area') { const cut = Math.min(o.p.x + sum / 2, q.p.x + q.w / 2) - Math.max(o.p.x - sum / 2, q.p.x - q.w / 2), deep = Math.min(y + fs * .7, q.p.y - q.p.lift + q.h / 2) - Math.max(y - fs * .7, q.p.y - q.p.lift - q.h / 2); if (cut > 0 && deep > 0) a0 *= Math.max(0, 1 - Math.min(cut, deep) / 8); } if (a0 < .02) { o.top = 0; continue; }
          // Every name has its own line, so two names for one object look like two ways to reach it.
          g.lineWidth = px; const many = t.length > 1; t.forEach((b, i) => { const a = smooth((P - b.p) / .3), mx = x + ws[i] / 2, ex = t.length > 1 ? o.p.x + (mx - o.p.x) * .3 : Math.max(mx - ws[i] / 2, Math.min(mx + ws[i] / 2, o.p.x)); g.strokeStyle = INK; g.globalAlpha = (many ? .6 : .3) * a0 * a; g.beginPath(); g.moveTo(many ? mx : ex, up ? y + fs * .72 : y - fs * .72); g.lineTo(ex, up ? mid - o.h / 2 - 3 * px : mid + o.h / 2 + 3 * px); g.stroke(); if (many) { g.beginPath(); g.roundRect(mx - ws[i] / 2 - fs * .45, y - fs * .72, ws[i] + fs * .9, fs * 1.4, fs * .35); g.fillStyle = BACK; g.fill(); g.stroke(); } g.globalAlpha = a * a0; g.fillStyle = INK; if (!many) halo(b.name, x, y - (1 - a) * 18, px); g.fillText(b.name, x, y - (1 - a) * 18); x += ws[i] + gap; }); g.globalAlpha = 1;
        }
        // Which items the rule looked at: a tick when it fits, a cross when it does not.
        const looked = new Map(); for (const e of show.checks) { if (e.p > P) break; looked.set(e.shape, e); }
        for (const [id, e] of looked) { const o = on.get(id), a = Math.min(1, (P - e.p) / .12) * Math.max(0, 1 - Math.max(0, P - e.p - 1.5) / .4); if (!o || a <= 0) continue; const r = Math.max(13, 9 * px), x = o.p.x + o.w * .38, y = o.p.y - o.p.lift - o.h * .42, k = r / 13; g.globalAlpha = a; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = BACK; g.fill(); g.strokeStyle = css(rgb(e.ok ? 'green' : 'red').map(v => night ? v : v * .6)); g.lineWidth = 1.8 * px; g.stroke(); g.beginPath(); if (e.ok) { g.moveTo(x - 5.5 * k, y + .5 * k); g.lineTo(x - 1.5 * k, y + 4.5 * k); g.lineTo(x + 6 * k, y - 4.5 * k); } else { g.moveTo(x - 4.5 * k, y - 4.5 * k); g.lineTo(x + 4.5 * k, y + 4.5 * k); g.moveTo(x + 4.5 * k, y - 4.5 * k); g.lineTo(x - 4.5 * k, y + 4.5 * k); } g.stroke(); g.globalAlpha = 1; }
        for (const p of pills) pill(p, px);
        const said = new Map(); for (const m of show.says) if (m.p <= P) said.set(m.shape, m);
        for (const [id, m] of said) { const o = on.get(id), a = Math.min(1, (P - m.p) / .15) * Math.max(0, 1 - Math.max(0, P - m.q - .9) / .3); if (!o || a <= 0 || P > o.s.gone) continue; const fs = Math.max(17, 13 * px), up = Math.min(o.p.y - o.p.lift - o.h / 2, o.top || 1e9) - fs * .5, low = up < fs * 1.9; pill({ t: m.text, x: o.p.x, y: low ? o.p.y - o.p.lift + o.h / 2 + fs * (o.under ? 1.9 : .6) : up, c: o.c, a, tail: low ? 1 : -1 }, px); }
      }
      if (mouse && show?.axis) { g.font = `400 ${13 * px}px Outfit, sans-serif`; const s = `X ${Math.round(mouse[0])}, Y ${Math.round(mouse[1])}`, right = mouse[0] > 700; g.fillStyle = INK; g.textAlign = right ? 'right' : 'left'; g.textBaseline = 'bottom'; g.fillText(s, mouse[0] + (right ? -10 : 12) * px, Math.max(40, mouse[1] - 6 * px)); }
    }
    canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = canvas.getBoundingClientRect(); mouse = [(e.clientX - b.left) / b.width * 900, (e.clientY - b.top) / b.height * 500]; draw(); });
    canvas.addEventListener('pointerleave', () => { mouse = null; draw(); });
    const ro = new ResizeObserver(draw); ro.observe(canvas); document.fonts?.ready.then(draw);
    [BACK, INK, DIM] = ['#060607', '#f4f4f6', '#8b8b93'];
    return { theme, draw, load(s) { show = s; }, seek(p) { P = p; draw(); } };
  }
  return { plan, make, rgb };
})();
