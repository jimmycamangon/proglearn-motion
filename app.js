{
  const $ = id => document.getElementById(id), KEY = 'motion.v1', calm = matchMedia('(prefers-reduced-motion: reduce)');
  let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} mem.code ??= {}; mem.done ??= {};
  // The lessons got new scenes. Code saved for the old ones does not fit them, so it is put aside in mem.old.
  const VERSION = 2; if ((mem.v || 1) < VERSION) { const { free, ...old } = mem.code; if (Object.keys(old).length) mem.old = old; mem.code = free === undefined ? {} : { free }; mem.v = VERSION; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const paint = s => s.replace(/(\/\/.*)|(\$?"(?:\\.|[^"\\])*"?)|\b(\d+(?:\.\d+)?)\b|\b(var|new|for|foreach|in|if|else|while|do|return|break|continue|async|await|int|double|string|bool|void|true|false|null|is|not|static|class|interface|record|enum|public|private|protected|internal|readonly|override|virtual|abstract|const|this|base|throw|try|catch|finally|switch|case|default|using|out|required|get|set|init|when|with|nameof|decimal)\b|[&<>]/g, (m, c, q, d, k) => (c ? `<q>${esc(m)}</q>` : q ? `<em>${esc(m)}</em>` : d ? `<s>${m}</s>` : k ? `<i>${m}</i>` : esc(m)));
  const stage = STAGE.make($('c'));
  let at = 0, phase = 'learn', show = null, P = 0, playing = false, prev = 0, raf = 0, seed = 7, mark = -1, errLine = 0, typing = 0, given = null, cheer = false, follow = false;
  const L = () => LESSONS[at], code = $('code'), cat = l => l.cat || 'basics', full = l => l.goals.length > 0 && l.goals.every((g, i) => mem.done[l.id]?.[i]);

  // ---------- keep the running code in view: under the stage on phones, beside it on wide screens ----------
  const stack = matchMedia('(max-width:600px),(max-width:900px) and (orientation:portrait)');
  let target = 0, since = 0; // where the page is sliding to, and since when
  const cover = () => (stack.matches ? $('show').offsetHeight : 0), under = e => e.getBoundingClientRect().top + scrollY - cover() - 4, listing = () => $(phase === 'learn' ? 'read' : 'ed');
  // On upright phones the buttons and the slider stay at the bottom of the screen.
  const floor = () => innerHeight - 16 - (stack.matches ? $('ctl').offsetHeight : 0);
  // While the keyboard is open there is only room for the stage and the code.
  const vv = window.visualViewport, typed = () => document.body.classList.toggle('typing', document.activeElement === $('code') && !!vv && innerHeight - vv.height * vv.scale > 120); vv?.addEventListener('resize', typed); for (const k of ['focus', 'blur']) $('code').addEventListener(k, typed);
  const clamp = y => Math.round(Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight)));
  function slide(y, smooth = true) { target = clamp(y); since = performance.now(); scrollTo({ top: target, behavior: smooth && !calm.matches ? 'smooth' : 'instant' }); }
  // While you play with long code the page does not chase the lines, because they run too fast to read there.
  function reveal() { follow = phase === 'learn' || (stack.matches && L().code.split('\n').length <= 24); if (stack.matches) slide(under(listing())); else target = scrollY; }
  // Called on every frame while playing. A slide on its way gets time to finish; if it hangs, jump there.
  function keep() {
    const e = $(phase === 'learn' ? 'lines' : 'hl').children[mark - 1]; if (!e) return; const moving = Math.abs(scrollY - target) > 2;
    if (moving && performance.now() - since > 700) slide(target, false);
    const b = e.getBoundingClientRect(), off = scrollY - target; if (b.top + off < cover() || b.bottom + off > floor()) slide(Math.max(under(listing()), under(e) - (stack.matches ? 60 : innerHeight * .3)));
  }
  // Dragging the slider walks through the code: the page glides to the line that did this part.
  // The place to go changes all the time, so this moves a bit every frame instead of using the browser's own smooth scroll.
  let chase = 0, goal = 0;
  function walk() {
    const e = $(phase === 'learn' ? 'lines' : 'hl').children[mark - 1]; if (!chase) goal = scrollY; follow = true;
    if (e) { const b = e.getBoundingClientRect(), top = b.top + scrollY - goal, room = stack.matches ? 0 : 70; if (top < cover() + room || top + b.height > floor() - room) goal = clamp(Math.max(under(listing()), under(e) - (stack.matches ? 60 : innerHeight * .3))); }
    if (chase) return; let y = scrollY, was = performance.now();
    const step = now => {
      if (!follow || playing) { chase = 0; return; } const k = calm.matches ? 1 : 1 - Math.exp(-Math.max(0, now - was) / 90); was = now; y += (goal - y) * k; const there = Math.abs(goal - y) < 1;
      scrollTo({ top: there ? goal : y, behavior: 'instant' }); chase = there ? 0 : requestAnimationFrame(step);
    }; chase = requestAnimationFrame(step);
  }
  for (const k of ['touchmove', 'wheel']) addEventListener(k, e => { if (e.target !== $('scrub')) follow = false; }, { passive: true });

  // ---------- playing ----------
  const extra = (e, slow) => (e.k === 'check' ? (slow ? .34 : .1) : slow ? (.75 + Math.min(.6, e.text.length * .02)) * (e.nth > 2 ? .6 : 1) : .32); // showing a call, an answer, or a rule looking at one item
  const guided = (line, seen, all, e) => { if (e) return extra(e, true); const note = L().notes[line - 1] || ''; return seen > 1 ? Math.min(.45, 6 / all) : note ? 1 + note.length * .034 : .3; };
  const quick = (line, seen, all, e) => e ? extra(e, false) : Math.min(.16, 1.8 / all);
  function frame() {
    if (!show) return; stage.seek(P); const s = show.seg(P), T = show.time(P), over = P >= show.end;
    $('scrub').value = Math.round(P / show.end * 1000); $('play').textContent = playing ? 'Pause' : over ? 'Replay' : 'Play';
    for (const u of $('tl').querySelectorAll('u')) u.style.left = show.r.total ? `${T / show.r.total * 100}%` : '0';
    const line = P <= 0 || (over && phase === 'work') ? 0 : s.line; if (line !== mark) { mark = line; for (const id of ['hl', 'lines']) [...$(id).children].forEach((e, i) => e.classList.toggle('now', i + 1 === line)); }
    if (follow && playing && line) keep();
    if (phase === 'learn') { let i = line; while (i > 1 && !L().notes[i - 1]) i--; $('say').textContent = !$('big').hidden ? 'Read about it first, or watch it run line by line.' : over ? 'That is the whole program. Now try changing it yourself.' : L().notes[i - 1] || ''; }
    const out = show.r.prints.filter(q => q.p <= P); $('con').hidden = !show.r.prints.length; if (out.length !== +$('con').dataset.n || !out.length) { $('con').dataset.n = out.length; $('con').innerHTML = '<b>Console</b>' + (esc(out.map(q => q.text).join('\n')) || ' '); $('con').scrollTop = 1e6; }
  }
  const speed = () => ($('slow').getAttribute('aria-pressed') === 'true' ? .35 : 1), finish = () => { P = show.end; playing = false; if (cheer) SOUND.fire({ name: 'goal', v: 1 }, 1); cheer = false; };
  function tick(now) { if (!playing) return; const from = P; P += Math.min(60, now - prev) / 1000 * speed(); prev = now; SOUND.step(from, P, speed()); if (P >= show.end) finish(); frame(); if (playing) raf = requestAnimationFrame(tick); }
  function play(on, from) { cancelAnimationFrame(raf); SOUND.hush(); playing = on; $('big').hidden = true; if (from !== undefined) P = from; if (on) { if (P >= show.end) P = 0; if (calm.matches && from === 0 && phase === 'work') finish(); else { SOUND.begin(show, P, speed()); prev = performance.now(); raf = requestAnimationFrame(tick); } } frame(); }

  function timeline(r) {
    const rows = new Map(), label1 = s => r.binds.find(b => b.shape === s.id)?.name || s.tracks.Text[0].to?.split('\n')[0] || s.kind.toLowerCase(), twice = {}; r.shapes.forEach(s => { const x = label1(s); (twice[x] ??= []).push(s.id); });
    for (const m of r.motions) { let key = 'delay', label = 'Delay', bg = 'var(--soft)'; if (m.shape !== null) { const s = r.shapes[m.shape], x = label1(s); key = m.shape; label = twice[x].length > 1 ? `${x} ${twice[x].indexOf(s.id) + 1}` : x; const c = s.tracks.Color; let i = c.length - 1; while (i > 0 && c[i].n > m.n) i--; bg = `rgb(${STAGE.rgb(c[i].to).join()})`; } if (!rows.has(key)) rows.set(key, { label, bars: [] }); rows.get(key).bars.push({ m, bg }); }
    $('sum').textContent = `${r.total.toFixed(1)} s in total${r.cut ? ' (stopped there)' : ''}`; const w = r.total || 1;
    $('tl').innerHTML = rows.size ? [...rows.values()].slice(0, 60).map(q => `<div class="tr"><span>${esc(q.label)}</span><div class="lane">${q.bars.slice(0, 200).map(({ m, bg }) => `<i style="left:${m.t0 / w * 100}%;width:${(m.t1 - m.t0) / w * 100}%;--c:${bg}" title="${m.name}, ${m.t0.toFixed(1)} to ${m.t1.toFixed(1)} s">${m.name}</i>`).join('')}<u></u></div></div>`).join('') : '<p class="note">No moves yet. Try await ball.Jump();</p>';
  }

  // ---------- running ----------
  function run({ still = false } = {}) {
    clearTimeout(typing); SOUND.hush(); const src = phase === 'learn' ? L().code : code.value, r = CS.run(src, { seed });
    errLine = r.error ? r.error.line : 0; $('err').hidden = !r.error; if (r.error) $('err').innerHTML = `${r.error.line ? `Line ${r.error.line}: ` : ''}${esc(r.error.text)} ${r.error.code ? `<small>${esc(r.error.code)}</small>` : ''}`;
    if (phase === 'work') { if (src === L().code) delete mem.code[L().id]; else mem.code[L().id] = src; save(); draw(); }
    if (r.error) { $('tips').hidden = true; playing = false; if (show) frame(); return r; }
    const unknown = new Set(); r.shapes.forEach(s => s.tracks.Color.forEach(t => !STAGE.rgb(t.to).ok && unknown.add(t.to)));
    const odd = new Set(); r.shapes.forEach(s => s.tracks.Icon.forEach(t => t.to && !Object.hasOwn(ICONS, t.to) && odd.add(t.to)));
    const tips = [...r.hints.map(h => h.text), ...[...odd].map(c => `There is no picture called "${c}". Click the word to see all of them.`), ...[...unknown].map(c => `I don't know the colour "${c}". Try gold, rose, teal, sky or lilac.`)]; if (r.cut) tips.push('This would go on forever, so the stage stops after 30 seconds.');
    $('tips').hidden = !tips.length || phase === 'learn'; $('tips').textContent = tips.slice(0, 3).join(' ');
    const wasEnd = show && P >= show.end; show = STAGE.plan(r, phase === 'learn' ? guided : quick); stage.load(show); timeline(r); mark = -1;
    if (phase === 'work') goals(r, src);
    if (still) { P = show.end; playing = false; frame(); } return r;
  }
  function goals(r, src) {
    const l = L(), d = mem.done[l.id] ??= []; let fresh = -1;
    if (r) l.goals.forEach((g, i) => { if (!d[i] && src !== given && g.ok(r, U(r))) { d[i] = 1; fresh = i; } }); if (fresh >= 0) { save(); cheer = true; bars(); }
    const left = l.goals.filter((g, i) => !d[i]).length; $('gbox').hidden = !l.goals.length;
    $('say').textContent = phase !== 'work' ? $('say').textContent : r && src === given ? "This is one way to do it. Change something to make it yours." : fresh >= 0 ? (left ? 'You reached a goal. Try the next one.' : 'You reached every goal in this topic.') : l.goals.length ? 'Change the code and watch what happens.' : 'Change anything you like.';
    const keep = [...$('goals').querySelectorAll('.hint:not([hidden])')].map(e => e.dataset.i);
    $('goals').innerHTML = l.goals.map((g, i) => `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="${d[i] ? 'ok' : ''}" aria-label="${d[i] ? 'Reached' : 'Not yet'}"><circle cx="12" cy="12" r="10"/>${d[i] ? '<path d="M7.5 12.5l3 3 6-6.5"/>' : ''}</svg><div><span class="${d[i] ? 'ok' : ''}">${esc(g.text)}</span><p class="hint" data-i="${i}" ${keep.includes(String(i)) ? '' : 'hidden'}>${esc(g.hint)}</p><div class="row"><button class="link" data-hint="${i}">Hint</button><button class="link" data-ans="${i}">Show the answer</button></div></div></li>`).join('');
  }

  // ---------- editor ----------
  function draw() { $('hl').innerHTML = code.value.split('\n').map((l, i) => `<span class="${i + 1 === errLine ? 'err' : ''}">${paint(l) || ' '}</span>`).join(''); mark = -1; }
  const put = (from, to, text, a = from + text.length, b = a) => { code.setRangeText(text, from, to); code.setSelectionRange(a, b); };
  const type = text => { if (!document.execCommand('insertText', false, text)) { put(code.selectionStart, code.selectionEnd, text); changed(); } };
  function changed() { follow = false; errLine = 0; draw(); knob(); clearTimeout(typing); typing = setTimeout(() => { const r = run(); if (!r.error) play(true, 0); }, 800); }
  code.addEventListener('input', changed);
  let leave = false;
  code.addEventListener('keydown', e => {
    if (e.key === 'Escape') { leave = true; return; }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); }
    else if (e.key === 'Tab' && !leave) { e.preventDefault(); if (e.shiftKey) { const s = code.value.lastIndexOf('\n', code.selectionStart - 1) + 1, n = /^ {0,4}/.exec(code.value.slice(s))[0].length, c = code.selectionStart; if (n) { put(s, s + n, '', Math.max(s, c - n)); changed(); } } else type('    '); }
    else if (e.key === 'Enter') { e.preventDefault(); const s = code.value.slice(code.value.lastIndexOf('\n', code.selectionStart - 1) + 1, code.selectionStart), pad = /^ */.exec(s)[0]; type('\n' + pad + (s.trimEnd().endsWith('{') ? '    ' : '')); }
    else if (e.key === '}' && /^ {4,}$/.test(code.value.slice(code.value.lastIndexOf('\n', code.selectionStart - 1) + 1, code.selectionStart)) && code.selectionStart === code.selectionEnd) { e.preventDefault(); const c = code.selectionStart; code.setSelectionRange(c - 4, c); type('}'); }
    if (e.key !== 'Tab') leave = false;
  });

  // A number or a colour under the cursor gets a slider or swatches.
  const RANGE = { X: [0, 900, 5], Y: [0, 500, 5], Size: [10, 300, 2], Width: [10, 900, 5], Height: [10, 500, 5], Rotation: [0, 360, 5], Opacity: [0, 1, .05] };
  let spot = null;
  function knob() {
    const c = code.selectionStart, src = code.value; let t = null;
    for (const m of src.matchAll(/\/\/.*|"[^"\n]*"|\b\d+(?:\.\d+)?\b/g)) if (m.index <= c && c <= m.index + m[0].length && !m[0].startsWith('//')) t = { from: m.index, to: m.index + m[0].length, v: m[0] };
    const box = $('knob'); if (!t) { spot = null; box.innerHTML = '<span class="note">Click a number, a colour or a picture name in the code to change it.</span>'; return; }
    const before = src.slice(src.lastIndexOf('\n', t.from - 1) + 1, t.from), prop = /(\w+)\s*=\s*$/.exec(before)?.[1];
    if (t.v[0] === '"') { const now = t.v.slice(1, -1); if (prop === 'Icon' || (Object.hasOwn(ICONS, now) && prop !== 'Text' && prop !== 'Color')) { spot = { ...t, kind: 'icon' }; box.innerHTML = Object.keys(ICONS).map(n => `<button data-c="${n}" class="pic" title="${n}" aria-label="${n}" aria-pressed="${n === now}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n].map(d => `<path d="${d.replace(/^-/, '')}"/>`).join('')}</svg></button>`).join(''); return; }
      if (!(now.toLowerCase() in COLORS) && prop !== 'Color') { spot = null; box.innerHTML = '<span class="note">This is text. You can type anything between the quotes.</span>'; return; }
      spot = { ...t, kind: 'color' }; box.innerHTML = ['gold', 'orange', 'rose', 'red', 'lilac', 'blue', 'sky', 'teal', 'green', 'white'].map(n => `<button data-c="${n}" title="${n}" aria-label="${n}" aria-pressed="${n === now}" style="background:${COLORS[n]}"></button>`).join(''); return; }
    const real = t.v.includes('.'), v = +t.v; let [lo, hi, st] = RANGE[prop] || (real ? [0, Math.max(3, v * 2.5), .1] : [0, v <= 12 ? 24 : Math.min(2000, Math.ceil(v * 2.5 / 10) * 10), v > 100 ? 5 : 1]); hi = Math.max(hi, v); spot = { ...t, kind: 'num', real };
    box.innerHTML = `<label for="dial">${esc(RANGE[prop] ? prop : 'Value')}</label><input id="dial" type="range" min="${lo}" max="${hi}" step="${st}" value="${v}"><output>${t.v}</output>`;
  }
  const swap = text => { put(spot.from, spot.to, text, spot.from + 1); spot.to = spot.from + text.length; };
  $('knob').addEventListener('input', e => { const v = spot.real ? String(+(+e.target.value).toFixed(2)) : e.target.value, s = spot.real && !v.includes('.') ? v + '.0' : v; swap(s); $('knob').querySelector('output').textContent = s; run({ still: true }); });
  $('knob').addEventListener('change', () => { if (!errLine) play(true, 0); });
  $('knob').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; swap(`"${b.dataset.c}"`); for (const x of $('knob').children) x.setAttribute('aria-pressed', x === b); if (!run().error) play(true, 0); });
  document.addEventListener('selectionchange', () => { if (document.activeElement === code) knob(); });

  // ---------- topics ----------
  // Two rows: the groups, and under them the topics of the group you are in.
  function bars() {
    const now = cat(L()), tick = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Done"><path d="M5 12.5l5 5 9-11"/></svg>', mine = c => LESSONS.filter(l => cat(l) === c), mid = (n, b) => { n.scrollLeft = b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; };
    $('cats').innerHTML = CATS.map(([id, name]) => `<button data-cat="${id}" aria-current="${id === now}">${name}${mine(id).every(full) ? tick : ''}</button>`).join('');
    $('tabs').innerHTML = mine(now).map(x => `<button id="t-${x.id}" data-i="${LESSONS.indexOf(x)}" aria-current="${x === L()}">${esc(x.tab)}${full(x) ? tick : ''}</button>`).join('');
    $('tabs').hidden = mine(now).length < 2; mid($('cats'), $('cats').querySelector('[aria-current=true]')); if (!$('tabs').hidden) mid($('tabs'), $('t-' + L().id));
    const next = LESSONS[at + 1]; $('next').hidden = !next; if (next) $('next').textContent = `Next: ${next.tab}`;
  }
  const go = () => { seed = 1 + Math.floor(Math.random() * 1e6); if (!run().error) play(true, 0); reveal(); };
  function open(i, ph) {
    at = i; phase = ph; cheer = false; const l = L(); mem.last = l.id; save(); playing = false; clearTimeout(typing);
    bars();
    $('learn').hidden = ph !== 'learn'; $('work').hidden = ph !== 'work'; $('pA').setAttribute('aria-selected', ph === 'learn'); $('pB').setAttribute('aria-selected', ph === 'work');
    if (ph === 'learn') {
      $('title').textContent = l.title; $('what').textContent = l.what; $('im').innerHTML = `<b>Imagine</b> ${esc(l.imagine)}`; $('on').innerHTML = `<b>On the stage:</b> ${esc(l.stage)}`;
      $('job').hidden = $('proj').hidden = !l.real; $('proj').open = false; if (l.real) { $('job').innerHTML = `<b>At work:</b> ${esc(l.job)}`; $('real').innerHTML = l.real.split('\n').map(paint).join('\n'); }
      $('lines').innerHTML = l.code.split('\n').map((x, j) => `<span>${paint(x) || ' '}${l.notes[j] ? `<small style="padding-left:${/^ */.exec(x)[0].length}ch">${esc(l.notes[j])}</small>` : ''}</span>`).join('');
      run({ still: true }); $('big').hidden = false; $('big').textContent = 'Watch it run'; frame();
    } else { code.value = mem.code[l.id] ?? l.code; errLine = 0; goals(null); draw(); knob(); $('big').hidden = true; const r = run({ still: true }); if (r.error) { const ok = CS.run(l.code); show = STAGE.plan(ok, quick); stage.load(show); timeline(ok); P = show.end; frame(); }
      if (stack.matches) slide(under($('phase')) - 8, false); }
  }
  const jump = (i, ph = 'learn') => { const h = '#' + LESSONS[i].id + (ph === 'work' ? '-play' : ''); follow = false; cancelAnimationFrame(chase); chase = 0; scrollTo(0, 0); if (location.hash !== h) location.hash = h; else open(i, ph); };
  const fromHash = () => { const m = /^#(\w+?)(-play)?$/.exec(location.hash), i = m ? LESSONS.findIndex(l => l.id === m[1]) : -1; return i < 0 ? null : [i, m[2] ? 'work' : 'learn']; };
  addEventListener('hashchange', () => { const h = fromHash(); if (h) open(...h); });

  $('cats').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.cat === cat(L())) return; const l = LESSONS.filter(x => cat(x) === b.dataset.cat); jump(LESSONS.indexOf(l.find(x => !full(x)) || l[0])); $('cats').querySelector('[aria-current=true]').focus({ preventScroll: true }); };
  $('next').onclick = () => { jump(at + 1); $('pA').focus({ preventScroll: true }); };
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) jump(+b.dataset.i); };
  $('pA').onclick = () => jump(at); $('pB').onclick = $('ready').onclick = () => jump(at, 'work');
  $('big').onclick = () => { play(true, 0); $('play').focus({ preventScroll: true }); reveal(); }; $('run').onclick = go;
  $('play').onclick = () => { if ($('big').hidden) play(!playing); else play(true, 0); if (playing) reveal(); };
  $('scrub').oninput = e => { play(false, e.target.value / 1000 * show.end); walk(); };
  $('slow').onclick = () => $('slow').setAttribute('aria-pressed', $('slow').getAttribute('aria-pressed') !== 'true');
  const sound = on => { SOUND.on = on; if (!on) SOUND.hush(); $('snd').setAttribute('aria-pressed', on); $('snd').title = on ? 'Sound is on' : 'Sound is off'; };
  $('snd').onclick = () => { mem.mute = SOUND.on; save(); sound(!mem.mute); SOUND.wake(); }; sound(!mem.mute);
  $('reset').onclick = () => { given = null; code.value = L().code; changed(); go(); };
  $('goals').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.hint) { const h = $('goals').querySelector(`.hint[data-i="${b.dataset.hint}"]`); h.hidden = !h.hidden; } else { code.value = given = L().goals[b.dataset.ans].answer; changed(); go(); if (!stack.matches) $('ed').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); } };
  const theme = m => { document.documentElement.dataset.mode = m; document.documentElement.style.setProperty('color-scheme', m, 'important'); $('mode').title = `Switch to ${m === 'dark' ? 'light' : 'dark'} theme`; $('mode').setAttribute('aria-label', $('mode').title); stage.theme(); };
  $('mode').onclick = () => { mem.mode = document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark'; save(); theme(mem.mode); };
  theme(document.documentElement.dataset.mode);

  // A new version of the page puts you back where you were, with your code.
  const OLD = ['loops', 'references', 'methods', 'linq', 'await', 'free'];
  const start = d => { if (d) d = { ...d, at: LESSONS.findIndex(l => l.id === (d.id || OLD[d.at])) }; const h = fromHash(); if (d && LESSONS[d.at]) { if (d.phase === 'work' && d.v === VERSION) mem.code[LESSONS[d.at].id] = d.code; open(d.at, d.phase); } else if (h) open(...h); else open(Math.max(0, LESSONS.findIndex(l => l.id === mem.last)), 'learn'); };
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ id: L().id, phase, v: VERSION, code: code.value })); if (hot?.ready) hot.ready(start); else start(hot?.data);
}
