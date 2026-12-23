// Sound effects, made on the spot with Web Audio (no audio files). Each kind of
// animation has its own sound. Left and right follow the shape across the stage,
// bigger shapes sound deeper, and things that run together are heard together.
const SOUND = (() => {
  let ctx = null, master = null, bus = null, events = [], rate = 1;
  const STEPS = [0, 2, 4, 7, 9], note = i => 220 * 2 ** ((12 * Math.floor(i / 5) + STEPS[((i % 5) + 5) % 5]) / 12);
  const pitch = size => note(Math.round(12 - 12 * Math.log(Math.max(10, Math.min(300, size)) / 10) / Math.log(30)));
  const side = x => Math.max(-.7, Math.min(.7, (x - 450) / 640)), noises = new WeakMap();

  function noise(c) {
    if (!noises.has(c)) { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noises.set(c, b); }
    return noises.get(c);
  }
  function out(c, dest, t, dur, pan, pan2 = pan) {
    const g = c.createGain(), p = c.createStereoPanner(); g.gain.setValueAtTime(0, t); p.pan.setValueAtTime(side(pan), t); p.pan.linearRampToValueAtTime(side(pan2), t + dur); g.connect(p).connect(dest); return g;
  }
  // A plucked note that can slide from f to f2.
  function tone(c, dest, t, { type = 'sine', f, f2 = f, dur, slide = dur, peak, attack = .008, x = 450 }) {
    const o = c.createOscillator(), g = out(c, dest, t, dur, x); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + slide);
    g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0005, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .02); o.connect(g); o.start(t); o.stop(t + dur + .03);
  }
  // Moving air: swells up and dies away again.
  function air(c, dest, t, { f, f2, dur, peak, top = .45, q = 1.1, x = 450, x2 = x, beat = 0 }) {
    const n = c.createBufferSource(), b = c.createBiquadFilter(), g = out(c, dest, t, dur, x, x2); n.buffer = noise(c); n.loop = true; b.type = 'bandpass'; b.Q.value = q;
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur * top); b.frequency.exponentialRampToValueAtTime(f, t + dur);
    g.gain.linearRampToValueAtTime(peak, t + dur * top); g.gain.linearRampToValueAtTime(0, t + dur); let last = n.connect(b);
    if (beat) { const m = c.createGain(), l = c.createOscillator(), a = c.createGain(); m.gain.value = .55; a.gain.value = .45; l.frequency.value = beat; l.connect(a).connect(m.gain); l.start(t); l.stop(t + dur); last = last.connect(m); }
    last.connect(g); n.start(t, Math.random() * .5); n.stop(t + dur + .02);
  }

  const WAVE = { Ball: 'sine', Box: 'triangle', Star: 'sine', Area: 'sine' };
  const VOICES = {
    make(c, d, t, e) { const f = pitch(e.size); tone(c, d, t, { type: WAVE[e.kind], f: f * .55, f2: f, slide: .07, dur: .2, peak: .3 * e.v, x: e.x }); if (e.kind === 'Star') tone(c, d, t + .05, { f: f * 3, dur: .25, peak: .07 * e.v, x: e.x }); },
    Remove(c, d, t, e) { air(c, d, t, { f: 300, f2: 1500, top: .15, dur: .28, peak: .5 * e.v, x: e.x }); },
    MoveTo(c, d, t, e) { const far = Math.min(1, .35 + e.far / 700); air(c, d, t, { f: 260, f2: 520 + 420 * far, dur: e.dur, peak: .62 * far * e.v, x: e.x, x2: e.x2 }); },
    GrowTo(c, d, t, e) { const up = e.to >= e.from; tone(c, d, t, { type: 'triangle', f: up ? 240 : 500, f2: up ? 500 : 240, dur: e.dur + .12, slide: e.dur, attack: e.dur * .4, peak: .17 * e.v, x: e.x }); },
    Spin(c, d, t, e) { air(c, d, t, { f: 500, f2: 1300, q: 2.4, dur: e.dur, peak: .85 * e.v, x: e.x, beat: Math.min(24, Math.max(3, e.turns * 5 / e.dur)) }); },
    FadeTo(c, d, t, e) { const up = e.to >= e.from; for (const k of [1, 1.503]) tone(c, d, t, { f: (up ? 440 : 660) * k, f2: (up ? 660 : 440) * k, dur: e.dur + .3, slide: e.dur, attack: e.dur * .3, peak: .08 * e.v, x: e.x }); },
    Jump(c, d, t, e) { const f = pitch(e.size) * .8; tone(c, d, t, { type: WAVE[e.kind], f, f2: f * 1.9, slide: Math.min(.3, e.dur * .5), dur: Math.max(.12, e.dur * .75), peak: .24 * e.v, x: e.x }); },
    SendTo(c, d, t, e) { air(c, d, t, { f: 900, f2: 2100, q: 3, dur: e.dur, peak: .5 * e.v, x: e.x, x2: e.x2 }); tone(c, d, t + e.dur * .92, { f: note(11), dur: .4, peak: .17 * e.v, x: e.x2 }); },
    Say(c, d, t, e) { const n = Math.min(5, 2 + Math.floor(e.len / 12)); for (let i = 0; i < n; i++) tone(c, d, t + i * .075, { type: 'triangle', f: note(8 + (i * 3 + e.len) % 5), dur: .07, peak: .13 * e.v, x: e.x }); },
    call(c, d, t, e) { air(c, d, t, { f: 700, f2: 1700, q: 3, dur: e.dur, peak: .4 * e.v, x: e.x, x2: e.x2 }); tone(c, d, t + e.dur * .8, { f: note(9), dur: .25, peak: .14 * e.v, x: e.x2 }); },
    back(c, d, t, e) { air(c, d, t, { f: 600, f2: 1300, q: 3, dur: e.dur, peak: .36 * e.v, x: e.x, x2: e.x2 }); tone(c, d, t + e.dur * .8, { f: note(e.bad ? 1 : 7), dur: .3, peak: .15 * e.v, x: e.x2 }); },
    check(c, d, t, e) { tone(c, d, t, { type: 'triangle', f: e.ok ? 990 : 330, dur: e.ok ? .12 : .08, peak: .15 * e.v, x: e.x }); },
    land(c, d, t, e) { const low = 1.5 - Math.min(1, e.size / 200); tone(c, d, t, { f: 230 * low, f2: 105 * low, dur: .18, peak: .42 * e.v, x: e.x }); air(c, d, t, { f: 240, f2: 420, top: .1, dur: .07, peak: .3 * e.v, x: e.x }); },
    Color(c, d, t, e) { const f = note(10 + e.key % 7); tone(c, d, t, { f, dur: .5, peak: .13 * e.v, x: e.x }); tone(c, d, t + .07, { f: f * 1.5, dur: .6, peak: .1 * e.v, x: e.x }); },
    set(c, d, t, e) { tone(c, d, t, { type: 'triangle', f: 520, f2: 380, dur: .1, peak: .24 * e.v, x: e.x }); },
    name(c, d, t, e) { tone(c, d, t, { type: 'triangle', f: 980, f2: 880, dur: .07, peak: .2 * e.v, x: e.x }); },
    print(c, d, t, e) { for (const k of [0, .055, .11]) tone(c, d, t + k, { type: 'triangle', f: k === .11 ? 1320 : 990, dur: .05, peak: .14 * e.v }); },
    Delay(c, d, t, e) { const n = Math.min(40, Math.max(1, Math.floor(e.dur / .25))); for (let i = 0; i < n; i++) tone(c, d, t + i * e.dur / n, { type: 'triangle', f: i % 2 ? 620 : 780, dur: .06, peak: .16 * e.v }); },
    goal(c, d, t, e) { [5, 7, 9, 10].forEach((k, i) => tone(c, d, t + i * .1, { type: 'triangle', f: note(k), dur: i === 3 ? .8 : .3, peak: .2 * e.v })); }
  };

  // The list of sounds for one run, in screen time (see STAGE.plan).
  function score(show) {
    const { r } = show, ev = [], keys = Object.keys(COLORS), add = (p, name, o) => ev.push({ p, name, v: 1, q: p, x: 450, ...o });
    const was = (s, k, n) => { const l = s.tracks[k]; let i = l.length - 1; while (i > 0 && l[i].n > n) i--; return l[i]; }, look = (s, n) => ({ kind: s.kind, size: was(s, 'Size', n).to, x: was(s, 'X', n).to });
    for (const s of r.shapes) {
      if (s.kind !== 'Area') add(s.p, 'make', { kind: s.kind, size: s.tracks.Size[0].to, x: s.tracks.X[0].to }); if (s.goneAt) add(s.gone, 'Remove', look(s, s.goneAt.n));
      for (const k in s.tracks) s.tracks[k].forEach((tr, i) => { if (i && !tr.ease && tr.from !== tr.to) add(tr.p, k === 'Color' ? 'Color' : 'set', { ...look(s, tr.n), key: Math.max(0, keys.indexOf(String(tr.to).toLowerCase())) }); });
    }
    // A name reaching a shape ticks softly, unless there are so many that it would rattle.
    const names = r.binds.filter(b => b.shape !== null && b.p - r.shapes[b.shape].p > .05); if (names.length <= 12) for (const b of names) add(b.p, 'name', look(r.shapes[b.shape], b.n));
    for (const m of r.prints) add(m.p, 'print', {});
    const spot = (id, p) => { if (id === null) return 100; const l = r.shapes[id].tracks.X; let i = l.length - 1; while (i > 0 && l[i].p > p) i--; return l[i].to; };
    for (const e of show.calls) add(e.p, e.k, { q: e.q, x: spot(e.from, e.p), x2: spot(e.to, e.p), bad: e.bad }); for (const e of show.checks) add(e.p, 'check', { x: spot(e.shape, e.p), ok: e.ok });
    for (const m of r.motions) {
      if (m.shape === null) { add(m.p, 'Delay', { q: m.q }); continue; } const s = r.shapes[m.shape], o = { ...look(s, m.n), q: m.q }, tr = k => was(s, k, m.n);
      if (m.name === 'MoveTo') { const X = tr('X'), Y = tr('Y'); Object.assign(o, { x: X.from, x2: X.to, far: Math.hypot(X.to - X.from, Y.to - Y.from) }); if (o.far < 1) continue; }
      if (m.name === 'Say') o.len = m.text.length;
      if (m.name === 'SendTo') o.x2 = look(r.shapes[m.to], m.n).x;
      if (m.name === 'GrowTo' || m.name === 'FadeTo') { const T = tr(m.name === 'GrowTo' ? 'Size' : 'Opacity'); o.from = T.from; o.to = T.to; } if (m.name === 'Spin') { const T = tr('Rotation'); o.turns = Math.abs(T.to - T.from) / 360; }
      add(m.p, m.name, o); if (m.name === 'Jump') add(m.q, 'land', { ...o, q: m.q });
    }
    // Many of the same at one moment become at most three, so a crowd is not a roar.
    ev.sort((a, b) => a.p - b.p); const groups = [], open = {};
    for (const e of ev) { const g = open[e.name]; if (g && e.p - g[0].p < .04) g.push(e); else groups.push(open[e.name] = [e]); }
    return groups.flatMap(g => { const k = Math.min(3, g.length); return Array.from({ length: k }, (_, i) => ({ ...g[k === 1 ? 0 : Math.round(i * (g.length - 1) / (k - 1))], v: 1 / Math.sqrt(k) })); });
  }

  function chain(c) { const m = c.createGain(), l = c.createDynamicsCompressor(); m.gain.value = 1.55; l.threshold.value = -14; l.ratio.value = 6; l.attack.value = .004; m.connect(l).connect(c.destination); return m; }
  const api = {
    on: true, voices: Object.keys(VOICES), score, chain,
    voice(c, dest, t, e) { VOICES[e.name](c, dest, t, e); },
    // Browsers only allow sound after a click or a key press.
    wake() { if (!api.on) return; try { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = chain(ctx); } if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch { ctx = null; } },
    fire(e, dur) {
      if (!api.on || !ctx || ctx.state !== 'running') return; if (!bus) { bus = ctx.createGain(); bus.connect(master); }
      try { api.voice(ctx, e.name === 'goal' ? master : bus, ctx.currentTime + .005, { ...e, dur: Math.max(.08, dur) }); } catch (x) { console.warn('sound', x); }
    },
    hush() { if (!bus) return; const b = bus; bus = null; b.gain.setTargetAtTime(0, ctx.currentTime, .015); setTimeout(() => b.disconnect(), 150); },
    begin(show, P, r) { api.wake(); events = score(show); for (const e of events) if (e.p < P && e.q > P + .05 && P > 0) api.fire({ ...e, x: e.x2 === undefined ? e.x : e.x + (e.x2 - e.x) * (P - e.p) / (e.q - e.p) }, (e.q - P) / r); },
    step(a, b, r) { for (const e of events) { if (e.p > b) break; if (e.p > a || (a === 0 && e.p === 0)) api.fire(e, (e.q - e.p) / r); } }
  };
  for (const k of ['pointerdown', 'pointerup', 'keydown']) addEventListener(k, api.wake, true);
  return api;
})();
