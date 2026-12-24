{
  const $ = id => document.getElementById(id), KEY = 'motion.v1', calm = matchMedia('(prefers-reduced-motion: reduce)');
  let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} mem.code ??= {}; mem.done ??= {}; mem.draw ??= {}; mem.quiz ??= {}; mem.rev ??= {};
  // Eight topics got an easy challenge in front, so what you did there moves up one place.
  if (!mem.g) { for (const id of ['await', 'create', 'delete', 'inject', 'container', 'repository', 'clean', 'cqrs']) if (mem.done[id]?.length) mem.done[id].unshift(0); mem.g = 1; }
  // T gives the text in the chosen language. {0} and {1} are filled in. What has no translation stays English.
  mem.lang ??= /^(tl|fil)/i.test(navigator.language) ? 'tl' : 'en';
  const T = (s, ...v) => ((mem.lang === 'tl' && TL[s]) || s).replace(/\{(\d)\}/g, (m, i) => v[i]);
  // The lessons got new scenes. Code saved for the old ones does not fit them, so it is put aside in mem.old (from version 1) or mem.old2.
  const VERSION = 3; if ((mem.v || 1) < VERSION) { const { free, ...old } = mem.code; if (Object.keys(old).length) mem[(mem.v || 1) < 2 ? 'old' : 'old2'] = old; mem.code = free === undefined ? {} : { free }; mem.v = VERSION; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const paint = s => s.replace(/(\/\/.*)|(\$?"(?:\\.|[^"\\])*"?)|\b(\d+(?:\.\d+)?)\b|\b(var|new|for|foreach|in|if|else|while|do|return|break|continue|async|await|int|double|string|bool|void|true|false|null|is|not|static|class|interface|record|enum|public|private|protected|internal|readonly|override|virtual|abstract|const|this|base|throw|try|catch|finally|switch|case|default|using|out|required|get|set|init|when|with|nameof|decimal)\b|[&<>]/g, (m, c, q, d, k) => (c ? `<q>${esc(m)}</q>` : q ? `<em>${esc(m)}</em>` : d ? `<s>${m}</s>` : k ? `<i>${m}</i>` : esc(m)));
  const stage = STAGE.make($('c'));
  let at = 0, phase = 'learn', show = null, P = 0, playing = false, prev = 0, raf = 0, seed = 7, mark = -1, errLine = 0, typing = 0, given = null, cheer = false, follow = false;
  let stop = Infinity, asks = [], ask = null, review = null; const passed = new Set(); // stop: where a single step ends. asks: the questions in this run. ask: the one on screen now.
  const L = () => LESSONS[at], code = $('code'), cat = l => l.cat || 'basics', full = l => l.goals.length > 0 && l.goals.every((g, i) => mem.done[l.id]?.[i]);

  const name = l => T(l.about ? CATS.find(c => c[0] === cat(l))[1] : l.tab); // a story about a category goes by the name of that category

  // ---------- keep the running code in view: under the stage on phones, beside it on wide screens ----------
  const stack = matchMedia('(max-width:600px),(max-width:900px) and (orientation:portrait)');
  let target = 0, since = 0; // where the page is sliding to, and since when
  const cover = () => (stack.matches ? $('show').offsetHeight : 0), under = e => e.getBoundingClientRect().top + scrollY - cover() - 4, listing = () => $(L().about ? 'title' : phase === 'learn' ? 'read' : L().goals.length ? 'gbox' : 'ed');
  // On upright phones the buttons and the slider stay at the bottom of the screen.
  const floor = () => innerHeight - 16 - (stack.matches ? $('ctl').offsetHeight : 0);
  // While the keyboard is open there is only room for the stage and the code.
  const vv = window.visualViewport, typed = () => document.body.classList.toggle('typing', document.activeElement === $('code') && !!vv && innerHeight - vv.height * vv.scale > 120); vv?.addEventListener('resize', typed); for (const k of ['focus', 'blur']) $('code').addEventListener(k, typed);
  const clamp = y => Math.round(Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight)));
  function slide(y, smooth = true, sure = false) {
    const to = target = clamp(y); since = performance.now(); scrollTo({ top: to, behavior: smooth && !calm.matches ? 'smooth' : 'instant' });
    if (smooth) setTimeout(() => { if ((follow || sure) && target === to && !chase && Math.abs(scrollY - to) > 2) scrollTo({ top: to, behavior: 'instant' }); }, 900); // in case the slide got stuck
  }
  // While you play with long code the page does not chase the lines, because they run too fast to read there.
  function reveal() { follow = phase === 'learn' || (stack.matches && parts()[0].split('\n').length <= 24); if (stack.matches) slide(under(listing())); else target = scrollY; }
  // Called on every frame while playing. A slide on its way gets time to finish; if it hangs, jump there.
  function keep() {
    const e = $(phase === 'learn' ? 'lines' : 'hl').children[mark - 1]; if (!e) return; const moving = Math.abs(scrollY - target) > 2;
    if (moving && performance.now() - since > 700) slide(target, false);
    const b = e.getBoundingClientRect(), off = scrollY - target; if (b.top + off < cover() || b.bottom + off > floor()) slide(Math.max(under(listing()), under(e) - (stack.matches ? (ask ? 8 : 60) : innerHeight * .3)));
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
  const guided = (line, seen, all, e) => { if (e) return extra(e, true); const note = T(L().notes[line - 1] || ''); return seen > 1 ? Math.min(.45, 6 / all) : note ? 1 + note.length * .034 : .3; };
  const quick = (line, seen, all, e) => e ? extra(e, false) : Math.min(.16, 1.8 / all);
  let wasOver = false;
  function frame() {
    if (!show) return; stage.seek(P); const idle = !$('big').hidden, s = show.seg(P), learn = phase === 'learn', sec = idle ? 0 : show.time(P), over = P >= show.end;
    $('scrub').value = idle ? 0 : Math.round(P / show.end * 1000); const is = playing ? 'pause' : over && !idle ? 'replay' : 'play'; if ($('play').dataset.is !== is || !$('play').title) { $('play').dataset.is = is; $('play').title = T({ pause: 'Pause', replay: 'Replay', play: 'Play' }[is]); $('play').setAttribute('aria-label', $('play').title); }
    const last = over && !idle && !review; if (last !== $('fwd').disabled) { const had = document.activeElement === $('fwd'); $('fwd').disabled = last; if (last && had) setTimeout(() => $(learn ? 'ready' : 'play').focus({ preventScroll: true })); }
    const done = learn && over && !idle && !review; if (document.body.classList.toggle('over', done) !== wasOver) { wasOver = done; if (done && L().about) $('used').open = true; } document.body.classList.toggle('started', learn && !idle);
    for (const u of $('tl').querySelectorAll('u')) u.style.left = show.r.total ? `${sec / show.r.total * 100}%` : '0';
    $('scrub').setAttribute('aria-valuetext', `${Math.round(P / show.end * 100)}%`);
    const line = idle || (over && !review) || (P <= 0 && !learn) ? 0 : s.line; if (line !== mark) { mark = line; $('cur').innerHTML = learn && line ? paint(L().code.split('\n')[line - 1].trim()) : ''; $('cur').hidden = !learn || !line || !!L().about; for (const id of ['hl', 'lines']) [...$(id).children].forEach((e, i) => e.classList.toggle('now', i + 1 === line)); }
    // First the line is lit and the stage is dim, then the other way round. So there is one thing to look at.
    const free = learn && !idle && !ask && !review && !over && !drag, read = free && s.read && P < s.p + s.r; document.body.classList.toggle('reading', read); document.body.classList.toggle('watching', free && playing && !read);
    $('fwd').classList.toggle('go', free && !playing);
    if (follow && playing && line) keep();
    if (phase === 'learn') { let i = line; while (i > 1 && !L().notes[i - 1]) i--; $('say').textContent = T(ask && !(review && ask.told) ? 'Your guess first. This line has not run yet.' : idle ? (L().about ? 'See what it is for. Press Start and go one step at a time.' : 'Read about it first. Then press Start and go one line at a time.') : over && !review ? L().about ? 'That is the idea. Now pick a topic.' : 'That is the whole program. Now try changing it yourself.' : L().notes[i - 1] || ''); }
    const out = show.r.prints.filter(q => q.p <= P); $('con').hidden = !out.length || learn && idle; if (out.length !== +$('con').dataset.n || !out.length) { $('con').dataset.n = out.length; $('con').innerHTML = `<b>${T('Console')}</b>` + (esc(out.map(q => q.text).join('\n')) || ' '); $('con').scrollTop = 1e6; }
  }
  // The code line and its note get as much room as the longest one needs, so the buttons under them stay in place. On phones the buttons have their own place.
  function fit() {
    const u = $('under'); u.style.minHeight = ''; if (phase !== 'learn' || stack.matches) return frame(); const c = L().code.split('\n'); let h = 0; $('cur').hidden = !!L().about;
    L().notes.forEach((n, i) => { if (n) { $('cur').innerHTML = paint(c[i].trim()); $('say').textContent = T(n); h = Math.max(h, u.offsetHeight); } }); u.style.minHeight = `${h}px`; mark = -1; frame();
  }
  let wide = 0; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; if (show && !ask) fit(); } });
  const speed = () => ($('slow').getAttribute('aria-pressed') === 'true' ? .35 : 1), finish = () => { P = show.end; playing = false; if (cheer) SOUND.fire({ name: 'goal', v: 1 }, 1); cheer = false; };
  function tick(now) {
    if (!playing) return; const from = P;
    P = Math.min(stop, P + Math.min(60, now - prev) / 1000 * speed()); prev = now; const a = asks.find(a => a.p >= from && a.p < P && !passed.has(a.key)); if (a) P = a.p + .0005;
    SOUND.step(from, P, speed()); if (a) { pose(a); return; } if (P >= show.end) finish(); else if (P >= stop) { playing = false; frame(); if (follow) keep(); return; } frame(); if (playing) raf = requestAnimationFrame(tick);
  }
  function play(on, from, until = Infinity) { cancelAnimationFrame(raf); SOUND.hush(); if (!(review && ask?.told)) shut(); playing = on; stop = until; drag = false; $('big').hidden = true; if (from !== undefined) P = from; if (on) { if (P >= show.end) P = 0; if (calm.matches && from === 0 && phase === 'work' && until === Infinity) finish(); else { SOUND.begin(show, P, speed()); prev = performance.now(); raf = requestAnimationFrame(tick); } } frame(); }

  // Step by step: the run waits at a new line until you have read it. Next plays what it does and waits at the line after it.
  // Lines that come by again, as in a loop, do not wait.
  let steps = false, drag = false; // steps: going line by line, not with Play. drag: the slider was moved, so nothing is dimmed
  const seen = () => { const s = show.seg(P); return s.read && P < s.p + s.r ? s.p + s.r : P; }; // past the reading time
  function land(e) { steps = true; play(false); if (e >= show.end) { finish(); return frame(); } P = e + .0005; const a = asks.find(a => Math.abs(a.p - e) < .002 && !passed.has(a.key)); if (a) return pose(a); frame(); if (follow) keep(); }
  const curtain = () => { $('big').hidden = true; if (phase === 'learn') document.body.classList.add('started'); document.body.classList.remove('over'); }; // from the explanation to the code, before the page slides there
  function next() {
    if (!$('big').hidden || P >= show.end) { curtain(); reveal(); const top = $('left').parentElement.getBoundingClientRect().top; if (!stack.matches && top > 0) slide(scrollY + top); return land(0); } // the stage goes to the top, so the buttons stay in place from here on
    if (!follow) { follow = true; target = scrollY; } steps = true; if (ask && !ask.told) passed.add(ask.key); if (playing && stop < Infinity) return land(stop);
    const e = show.stops.find(e => e > P + .01); play(true, seen(), e === undefined ? show.end : e + .0005);
  }
  function back() { if (!$('big').hidden) return; const e = show.stops.filter(e => e < P - .01).at(-1) || 0; follow = true; land(e); walk(); }

  // ---------- questions: the run stops before an important line and asks what will happen ----------
  function pose(a) {
    playing = false; ask = a; const q = a.q, mix = q.a.map((text, i) => ({ text, i, r: Math.random() })).sort((x, y) => x.r - y.r); document.body.classList.add('asking');
    $('ask').innerHTML = `${review ? `<div class="top"><span>${esc(T('Review {0} of {1}', review.k + 1, review.list.length))}: ${esc(name(L()))}</span><button class="link" data-home>${T('Stop')}</button></div>` : ''}<div class="q"><p id="askq" tabindex="-1">${esc(T(q.q))}</p>${review ? '' : `<button class="link" data-skip>${T('Skip')}</button>`}</div><div class="opts">${mix.map(o => `<button data-a="${o.i}">${esc(T(o.text))}</button>`).join('')}${review ? `<button class="link" data-a="x">${T('I am not sure')}</button>` : ''}</div><div role="status"></div>`;
    $('ask').classList.remove('new'); $('ask').hidden = false; $('ask').offsetWidth; $('ask').classList.add('new'); frame(); SOUND.fire({ name: 'name', v: 1, x: 450 }, .1); $('askq').focus({ preventScroll: true }); if (follow) keep(); if (!stack.matches) $('ctl').scrollIntoView({ block: 'nearest' });
  }
  function shut() { if (!ask) return; const had = $('ask').contains(document.activeElement); ask = null; $('ask').hidden = true; document.body.classList.remove('asking'); if (had) $('play').focus({ preventScroll: true }); }
  $('ask').onclick = e => {
    const b = e.target.closest('button'); if (!b || !ask) return; if ('next' in b.dataset) return ++review.k < review.list.length ? turn() : sum(); if ('home' in b.dataset) return open(...review.home); if ('more' in b.dataset) return recall(pick()); if (b.dataset.see) return jump(+b.dataset.see);
    if ('skip' in b.dataset || 'on' in b.dataset) { if ('skip' in b.dataset) passed.add(ask.key); return steps ? next() : play(true, seen()); }
    const right = b.dataset.a === '0', id = L().id; if (right) { (mem.quiz[id] ??= [])[ask.i] = 1; passed.add(ask.key); } if (!review || review.said !== review.k) note(ask.key, right); save(); ask.told = true;
    $('ask').classList.remove('new'); for (const x of $('ask').querySelectorAll('[data-a]')) { x.disabled = true; x.classList.add(x.dataset.a === '0' ? 'yes' : x === b ? 'no' : 'other'); }
    const skip = $('ask').querySelector('[data-skip]'); if (skip) skip.hidden = true; $('ask').querySelector('[role=status]').innerHTML = `<p><b class="${right ? 'good' : 'bad'}">${T(right ? 'Right.' : b.dataset.a === 'x' ? 'No problem.' : 'Not quite.')}</b> ${esc(T(ask.q.why))}</p>${review ? `<button class="go" data-next>${T(review.k + 1 < review.list.length ? 'Next question' : 'See how it went')}</button>` : `<button class="go" data-on>${T('Watch it happen')}</button>`}`;
    $('say').textContent = T(right ? 'You saw it coming.' : 'Now watch what really happens.'); SOUND.fire(right ? { name: 'goal', v: .7 } : { name: 'check', v: 1.4, ok: false, x: 450 }, .2); $('ask').querySelector('[role=status] button').focus({ preventScroll: true });
    if (review) { if (!right && review.said !== review.k) review.miss.push(at); review.said = review.k; document.body.classList.remove('asking'); play(true, seen()); } if (follow) keep(); // in a review the answer plays behind the card
  };

  // ---------- review: questions come back after 1 day, then after 3, 7, 16 and 35 days; a miss starts over ----------
  const GAPS = [1, 3, 7, 16, 35], today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  for (const id in mem.quiz) mem.quiz[id].forEach((x, i) => { if (x) mem.rev[`${id}.${i}`] ??= { n: 0, d: today() }; }); // answered before reviews existed
  function note(key, right) { const c = mem.rev[key]; if (c && right && !review) return; const n = review && right ? Math.min(GAPS.length - 1, (c?.n || 0) + 1) : 0; mem.rev[key] = { n, d: today() + GAPS[n] }; }
  const due = () => Object.entries(mem.rev).map(([key, c]) => { const [id, i] = key.split('.'); return { id, i: +i, d: c.d }; }).filter(x => x.d <= today() && ASKS[x.id]?.[x.i] && LESSONS.some(l => l.id === x.id));
  // The three that have waited longest, from three different topics if possible.
  function pick() { const all = due().map(x => ({ ...x, r: Math.random() })).sort((a, b) => a.d - b.d || a.r - b.r), out = []; for (const x of [...all.filter((x, i) => all.findIndex(y => y.id === x.id) === i), ...all]) if (out.length < 3 && !out.includes(x)) out.push(x); return out; }
  const place = id => LESSONS.findIndex(l => l.id === id);
  function recall(list) { if (!list.length) return; review = { list, k: 0, miss: [], home: review?.home || [at, phase] }; turn(); }
  function turn() { const x = review.list[review.k]; open(place(x.id), 'learn', true); const a = questions(L(), true).find(a => a.i === x.i); asks = []; if (!a) return sum(); curtain(); reveal(); P = a.p + .0005; pose(a); }
  function sum() {
    play(false); ask = { told: true }; $('ask').classList.remove('new'); $('ask').hidden = false; const n = review.list.length, miss = [...new Set(review.miss)], more = Math.min(3, due().length); bars();
    $('ask').innerHTML = `<p id="askq" tabindex="-1">${esc(T('{0} of {1} right.', n - review.miss.length, n))} ${T(review.miss.length ? 'Nice work. What you missed comes back tomorrow.' : 'You still know it. These come back after a longer break.')}</p><div class="opts">${miss.map(i => `<button data-see="${i}">${esc(T('Watch {0} again', T(LESSONS[i].tab)))}</button>`).join('')}${more ? `<button data-more>${esc(T('{0} more questions', more))}</button>` : ''}<button class="go" data-home>${esc(T('Go on with {0}', name(LESSONS[review.home[0]])))}</button></div>`;
    $('askq').focus({ preventScroll: true }); if (!review.miss.length) SOUND.fire({ name: 'goal', v: 1 }, 1);
  }
  let again = [];
  function greet() { again = mem.rest === today() || review ? [] : pick(); $('again').hidden = !again.length; if (again.length) $('hello').innerHTML = `<b>${T('Welcome back.')}</b> ${esc(T(again.length > 1 ? 'Do you still know it? {0} short questions from: {1}.' : 'Do you still know it? One short question from: {1}.', again.length, [...new Set(again.map(x => T(LESSONS[place(x.id)].tab)))].join(', ')))}`; }
  $('again').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'yes') recall(again); else { mem.rest = today(); save(); $('again').hidden = true; } };

  function questions(l, all) {
    const src = l.code.split('\n'); return (ASKS[l.id] || []).map((q, i) => { const line = src.map((x, j) => (x.includes(q.at) ? j + 1 : 0)).filter(Boolean)[(q.pick || 1) - 1], s = show.segs.filter(s => !s.ev && s.line === line)[(q.on || 1) - 1]; return s && { q, i, key: `${l.id}.${i}`, p: s.p }; }).filter(a => a && (all || !mem.quiz[l.id]?.[a.i])).sort((a, b) => a.p - b.p);
  }

  function timeline(r) {
    const rows = new Map(), label1 = s => r.binds.find(b => b.shape === s.id)?.name || s.tracks.Text[0].to?.split('\n')[0] || s.kind.toLowerCase(), twice = {}; r.shapes.forEach(s => { const x = label1(s); (twice[x] ??= []).push(s.id); });
    for (const m of r.motions) { let key = 'delay', label = 'Delay', bg = 'var(--soft)'; if (m.shape !== null) { const s = r.shapes[m.shape], x = label1(s); key = m.shape; label = twice[x].length > 1 ? `${x} ${twice[x].indexOf(s.id) + 1}` : x; const c = s.tracks.Color; let i = c.length - 1; while (i > 0 && c[i].n > m.n) i--; bg = `rgb(${STAGE.rgb(c[i].to).join()})`; } if (!rows.has(key)) rows.set(key, { label, bars: [] }); rows.get(key).bars.push({ m, bg }); }
    $('sum').textContent = T(r.cut ? '{0} s in total (stopped there)' : '{0} s in total', r.total.toFixed(1)); const w = r.total || 1;
    $('tl').innerHTML = rows.size ? [...rows.values()].slice(0, 60).map(q => `<div class="tr"><span>${esc(q.label)}</span><div class="lane">${q.bars.slice(0, 200).map(({ m, bg }) => `<i style="left:${m.t0 / w * 100}%;width:${(m.t1 - m.t0) / w * 100}%;--c:${bg}" title="${m.name}, ${m.t0.toFixed(1)} to ${m.t1.toFixed(1)} s">${m.name}</i>`).join('')}<u></u></div></div>`).join('') : `<p class="note">${T('No moves yet. Try await ball.Jump();')}</p>`;
  }

  // ---------- the drawing code: part of every program, but out of sight until you ask for it ----------
  let shown = false, hid = '';
  function parts() { if (phase === 'learn') return [L().code, L().draw || '']; if (!shown) return [code.value, hid]; const i = code.value.indexOf(MARK); return i < 0 ? [code.value, ''] : [code.value.slice(0, i).trimEnd(), code.value.slice(i)]; }
  function fill(c, d) { hid = d; code.value = shown ? whole(L(), c, d) : c; $('dtog').hidden = !L().draw; $('dtog').textContent = T(shown ? 'Hide drawing code' : 'Show drawing code'); $('dtog').setAttribute('aria-pressed', shown); }
  $('dtog').onclick = () => { const p = parts(); shown = !shown; fill(...p); errLine = 0; draw(); knob(); run({ still: true }); };

  // ---------- running ----------
  function run({ still = false } = {}) {
    clearTimeout(typing); SOUND.hush(); shut(); const [mine, art] = parts(), src = whole(L(), mine, art), size = mine.split('\n').length, r = CS.run(src, { seed }); if (L().about) r.binds = []; // no name tags: the story does not show its code
    errLine = r.error ? r.error.line : 0; $('err').hidden = !r.error; if (r.error) $('err').innerHTML = `${r.error.line ? `${T(r.error.line > size ? 'Line {0} (in the drawing code):' : 'Line {0}:', r.error.line)} ` : ''}${esc(r.error.text)} ${r.error.code ? `<small>${esc(r.error.code)}</small>` : ''}`;
    if (phase === 'work') { const id = L().id; if (mine === L().code) delete mem.code[id]; else mem.code[id] = mine; if (art === (L().draw || '')) delete mem.draw[id]; else mem.draw[id] = art; save(); draw(); }
    if (r.error) { $('tips').hidden = true; playing = false; if (show) frame(); return r; }
    const unknown = new Set(); r.shapes.forEach(s => s.tracks.Color.forEach(t => !STAGE.rgb(t.to).ok && unknown.add(t.to)));
    const odd = new Set(); r.shapes.forEach(s => s.tracks.Icon.forEach(t => t.to && !Object.hasOwn(ICONS, t.to) && odd.add(t.to)));
    const tips = [...r.hints.map(h => h.text), ...[...odd].map(c => T('There is no picture called "{0}". Click the word to see all of them.', c)), ...[...unknown].map(c => T('I don\'t know the colour "{0}". Try gold, rose, teal, sky or lilac.', c))]; if (r.cut) tips.push(T('This would go on forever, so the stage stops after 30 seconds.'));
    $('tips').hidden = !tips.length || phase === 'learn'; $('tips').textContent = tips.slice(0, 3).join(' ');
    const wasEnd = show && P >= show.end; show = STAGE.plan(r, phase === 'learn' ? guided : quick, size); show.forget = L().about; show.axis = phase === 'work'; stage.load(show); asks = phase === 'learn' ? questions(L()) : []; timeline(r); mark = -1;
    if (phase === 'work') goals(r, src);
    if (still) { P = show.end; playing = false; frame(); } return r;
  }
  function goals(r, src) {
    const l = L(), d = mem.done[l.id] ??= []; let fresh = -1;
    if (r) l.goals.forEach((g, i) => { if (!d[i] && src !== given && g.ok(r, U(r))) { d[i] = 1; fresh = i; } }); if (fresh >= 0) { sel = fresh; save(); cheer = true; bars(); }
    const left = l.goals.filter((g, i) => !d[i]).length;
    $('say').textContent = phase !== 'work' ? $('say').textContent : T(r && src === given ? 'This is one way to do it. Change something to make it yours.' : fresh >= 0 ? (left ? 'You did it. Ready for the next challenge?' : 'You did every challenge in this topic.') : l.goals.length ? 'Change the code and watch what happens.' : 'Change anything you like.');
    card();
  }
  // One challenge at a time, above the code. The numbered circles lead to the others.
  let sel = 0; const hinted = new Set();
  function card() {
    const l = L(), n = l.goals.length, d = mem.done[l.id] || []; $('gbox').hidden = !n; if (!n) return; const more = LESSONS[at + 1];
    $('ghead').firstElementChild.textContent = T('Challenge {0} of {1}', sel + 1, n); $('gtext').textContent = T(l.goals[sel].text); $('ghint').textContent = T(l.goals[sel].hint); $('ghint').hidden = !hinted.has(sel);
    $('dots').innerHTML = l.goals.map((g, i) => `<button data-go="${i}" class="${d[i] ? 'ok' : ''}" aria-current="${i === sel}" aria-label="${T(d[i] ? 'Challenge {0}, done' : 'Challenge {0}', i + 1)}"><span>${d[i] ? '✓' : i + 1}</span></button>`).join('');
    $('gact').innerHTML = d[sel] ? `<span class="ok">✓ ${T('You did it')}</span>${!full(l) ? `<button data-more>${T('Next challenge')}</button>` : more ? `<button data-onward>${T('Next topic:')} ${esc(name(more))}</button>` : ''}` : `<button class="link" data-hint aria-expanded="${hinted.has(sel)}">${T(hinted.has(sel) ? 'Hide the hint' : 'Hint')}</button>${l.goals[sel].start ? `<button class="link" data-start>${T('Help me start')}</button>` : ''}<button class="link" data-ans aria-label="${T('Show the answer')}">${T('Answer')}</button>`;
  }

  // ---------- editor ----------
  function draw() { $('hl').innerHTML = code.value.split('\n').map((l, i) => `<span class="${i + 1 === errLine ? 'err' : /\/\/ (Your turn|Ikaw naman):/.test(l) ? 'turn' : ''}">${paint(l) || ' '}</span>`).join(''); mark = -1; }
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
    const box = $('knob'); if (!t) { spot = null; box.innerHTML = `<span class="note">${T('Click a number, a colour or a picture name in the code to change it.')}</span>`; return; }
    const before = src.slice(src.lastIndexOf('\n', t.from - 1) + 1, t.from), prop = /(\w+)\s*=\s*$/.exec(before)?.[1];
    if (t.v[0] === '"') { const now = t.v.slice(1, -1); if (prop === 'Icon' || (Object.hasOwn(ICONS, now) && prop !== 'Text' && prop !== 'Color')) { spot = { ...t, kind: 'icon' }; box.innerHTML = Object.keys(ICONS).map(n => `<button data-c="${n}" class="pic" title="${n}" aria-label="${n}" aria-pressed="${n === now}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n].map(d => `<path d="${d.replace(/^-/, '')}"/>`).join('')}</svg></button>`).join(''); return; }
      if (!(now.toLowerCase() in COLORS) && prop !== 'Color') { spot = null; box.innerHTML = `<span class="note">${T('This is text. You can type anything between the quotes.')}</span>`; return; }
      spot = { ...t, kind: 'color' }; box.innerHTML = ['gold', 'orange', 'rose', 'red', 'lilac', 'blue', 'sky', 'teal', 'green', 'white'].map(n => `<button data-c="${n}" title="${n}" aria-label="${n}" aria-pressed="${n === now}" style="background:${COLORS[n]}"></button>`).join(''); return; }
    const real = t.v.includes('.'), v = +t.v; let [lo, hi, st] = RANGE[prop] || (real ? [0, Math.max(3, v * 2.5), .1] : [0, v <= 12 ? 24 : Math.min(2000, Math.ceil(v * 2.5 / 10) * 10), v > 100 ? 5 : 1]); hi = Math.max(hi, v); spot = { ...t, kind: 'num', real };
    box.innerHTML = `<label for="dial">${esc(RANGE[prop] ? prop : T('Value'))}</label><input id="dial" type="range" min="${lo}" max="${hi}" step="${st}" value="${v}"><output>${t.v}</output>`;
  }
  const swap = text => { put(spot.from, spot.to, text, spot.from + 1); spot.to = spot.from + text.length; };
  $('knob').addEventListener('input', e => { const v = spot.real ? String(+(+e.target.value).toFixed(2)) : e.target.value, s = spot.real && !v.includes('.') ? v + '.0' : v; swap(s); $('knob').querySelector('output').textContent = s; run({ still: true }); });
  $('knob').addEventListener('change', () => { if (!errLine) play(true, 0); });
  $('knob').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; swap(`"${b.dataset.c}"`); for (const x of $('knob').children) x.setAttribute('aria-pressed', x === b); if (!run().error) play(true, 0); });
  document.addEventListener('selectionchange', () => { if (document.activeElement === code) knob(); });

  // ---------- topics ----------
  // The button at the top says where you are. Its list has the groups, and one of them is unfolded.
  let unfold = null;
  function bars() {
    const now = cat(L()), tick = '<svg class="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="✓"><path d="M5 12.5l5 5 9-11"/></svg>', arrow = '<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';
    const topic = (l, title) => `<button data-i="${LESSONS.indexOf(l)}" aria-current="${l === L()}"><span>${esc(title)}</span>${full(l) ? tick : ''}</button>`, wait = review ? 0 : due().length;
    $('wtop').textContent = T(L().tab); $('wcat').textContent = T(CATS.find(c => c[0] === now)[1]); $('wcat').hidden = $('wcat').textContent === $('wtop').textContent;
    $('menu').innerHTML = (wait ? `<button data-rev class="rev"><span>${T('Review')}</span>${wait}</button>` : '') + CATS.map(([id, title]) => {
      const all = LESSONS.filter(l => cat(l) === id), real = all.filter(l => !l.about), n = real.filter(full).length; if (all.length < 2) return topic(all[0], T(title));
      return `<button data-cat="${id}" aria-expanded="${unfold === id}"><span>${T(title)}</span>${n === real.length ? tick : `<small>${n}/${real.length}</small>`}${arrow}</button>${unfold === id ? `<div class="sub">${all.map(l => topic(l, T(l.tab))).join('')}</div>` : ''}`;
    }).join('');
    const next = LESSONS[at + 1]; $('next').hidden = !next; if (next) $('next').textContent = `${T('Next topic:')} ${name(next)}`; const n = L().goals.length; $('cnt').textContent = n ? `${L().goals.filter((g, i) => mem.done[L().id]?.[i]).length}/${n}` : '';
  }
  const go = () => { seed = 1 + Math.floor(Math.random() * 1e6); if (!run().error) play(true, 0); reveal(); };
  function open(i, ph, inside = false) {
    if (!inside) review = null; document.body.classList.toggle('reviewing', inside); if (inside) $('again').hidden = true;
    shut(); at = i; if (LESSONS[i].about) ph = 'learn'; document.body.classList.toggle('about', !!LESSONS[i].about); phase = ph; cheer = false; const l = L(); if (!inside) mem.last = l.id; save(); playing = false; clearTimeout(typing);
    bars();
    $('learn').hidden = ph !== 'learn'; $('work').hidden = ph !== 'work'; $('pA').setAttribute('aria-selected', ph === 'learn'); $('pB').setAttribute('aria-selected', ph === 'work');
    if (ph === 'learn') {
      $('title').textContent = T(l.title); $('what').textContent = T(l.what); $('im').innerHTML = `<b>${T('Imagine')}</b> ${esc(T(l.imagine))}`; $('on').innerHTML = l.about ? '' : `<b>${T('On the stage:')}</b> ${esc(T(l.stage))}`;
      $('job').hidden = !l.job; $('proj').hidden = !l.real; $('proj').open = false; if (l.job) $('job').innerHTML = `<b>${T('At work:')}</b> ${esc(T(l.job))}`; if (l.real) { $('real').innerHTML = l.real.split('\n').map(paint).join('\n'); }
      $('uses').innerHTML = l.about ? `${Object.keys(l.uses).map(id => `<button data-i="${place(id)}"><b>${esc(name(LESSONS[place(id)]))}</b><span>${esc(T(l.uses[id]))}</span></button>`).join('')}` : ''; $('ready').textContent = l.about ? T('Start with {0}', name(LESSONS[i + 1])) : T('I get it, let me play with the code');
      $('used').open = $('extra').open = false; $('lines').innerHTML = l.about ? '' : l.code.split('\n').map((x, j) => `<span style="--in:${/^ */.exec(x)[0].length + 2}ch">${paint(x) || ' '}</span>`).join('');
      $('dbox').hidden = !l.draw; $('dbox').open = false; $('dlines').innerHTML = (l.draw || '').split('\n').map(paint).join('\n');
      run({ still: true }); $('big').hidden = false; $('big').textContent = T('Start'); if (asks.length) P = Math.max(0, asks[0].p - .001); fit(); // the picture must not give away the answers
    } else { fill(mem.code[l.id] ?? l.code, mem.draw[l.id] ?? l.draw ?? ''); hinted.clear(); sel = Math.max(0, l.goals.findIndex((g, i) => !mem.done[l.id]?.[i])); errLine = 0; fit(); goals(null); draw(); knob(); $('big').hidden = true; const r = run({ still: true }); if (r.error) { const ok = CS.run(whole(l)); show = STAGE.plan(ok, quick, l.code.split('\n').length); show.axis = true; stage.load(show); timeline(ok); P = show.end; frame(); }
      if (stack.matches) slide(under($('phase')) - 8, false); }
  }
  const jump = (i, ph = 'learn') => { const h = '#' + LESSONS[i].id + (ph === 'work' ? '-play' : ''); follow = false; cancelAnimationFrame(chase); chase = 0; scrollTo(0, 0); if (location.hash !== h) location.hash = h; else open(i, ph); };
  const fromHash = () => { const m = /^#(\w+?)(-play)?$/.exec(location.hash), i = m ? LESSONS.findIndex(l => l.id === m[1]) : -1; return i < 0 ? null : [i, m[2] ? 'work' : 'learn']; };
  addEventListener('hashchange', () => { const h = fromHash(); if (h) open(...h); });

  function menu(on) { if (on) { unfold = cat(L()); bars(); } $('menu').hidden = !on; $('where').setAttribute('aria-expanded', on); if (on) { const b = $('menu').querySelector('[aria-current=true]'); $('menu').scrollTop = b ? b.offsetTop - 160 : 0; } }
  $('where').onclick = () => menu($('menu').hidden);
  $('menu').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    if (b.dataset.cat) { unfold = unfold === b.dataset.cat ? null : b.dataset.cat; bars(); $('menu').querySelector(`[data-cat="${b.dataset.cat}"]`).focus({ preventScroll: true }); return; }
    menu(false); if ('rev' in b.dataset) return recall(pick()); jump(+b.dataset.i); $('where').focus({ preventScroll: true });
  };
  addEventListener('click', e => { if (!$('menu').hidden && !$('where').contains(e.target)) menu(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !$('menu').hidden) { menu(false); $('where').focus({ preventScroll: true }); } });
  $('retell').onclick = () => { follow = false; open(at, 'learn'); scrollTo(0, 0); $('big').focus({ preventScroll: true }); };
  const onward = () => { jump(at + 1); $('pA').focus({ preventScroll: true }); }; $('next').onclick = onward; $('fwd').onclick = next; $('back').onclick = back;
  $('uses').onclick = e => { const b = e.target.closest('button'); if (b) jump(+b.dataset.i); };
  $('pA').onclick = () => jump(at); $('pB').onclick = $('ready').onclick = () => (L().about ? jump(at + 1) : jump(at, 'work'));
  $('big').onclick = () => { next(); $('fwd').focus({ preventScroll: true }); }; $('run').onclick = go;
  $('play').onclick = () => { steps = false; if (!$('big').hidden) play(true, 0); else play(!playing, playing || P >= show.end ? undefined : seen()); if (playing) reveal(); };
  $('scrub').oninput = e => { const to = e.target.value / 1000 * show.end; play(false); P = to; drag = true; frame(); walk(); };
  $('slow').onclick = () => { const on = $('slow').getAttribute('aria-pressed') !== 'true'; $('slow').setAttribute('aria-pressed', on); $('slow').textContent = on ? '⅓×' : '1×'; };
  const sound = on => { SOUND.on = on; if (!on) SOUND.hush(); $('snd').setAttribute('aria-pressed', on); $('snd').title = T(on ? 'Sound is on' : 'Sound is off'); };
  $('snd').onclick = () => { mem.mute = SOUND.on; save(); sound(!mem.mute); SOUND.wake(); }; sound(!mem.mute);
  $('reset').onclick = () => { given = null; fill(L().code, L().draw || ''); changed(); go(); };
  $('gbox').onclick = e => {
    const b = e.target.closest('button'), l = L(), n = l.goals.length; if (!b) return;
    if (b.dataset.go) { sel = +b.dataset.go; card(); $('dots').children[sel].focus({ preventScroll: true }); }
    else if ('more' in b.dataset) { do sel = (sel + 1) % n; while (mem.done[l.id][sel]); card(); $('gtext').focus({ preventScroll: true }); }
    else if ('onward' in b.dataset) onward();
    else if ('hint' in b.dataset) { if (!hinted.delete(sel)) hinted.add(sel); card(); $('gact').firstElementChild.focus({ preventScroll: true }); }
    else if ('start' in b.dataset) {
      const todo = [...l.goals[sel].start.matchAll(/\/\/ Your turn: (.*)/g)].map(m => T(m[1])).join(' '); given = null; fill(l.goals[sel].start.replace(/\/\/ Your turn: (.*)/g, (m, x) => `// ${T('Your turn')}: ${T(x)}`), l.draw || ''); changed(); go(); $('say').textContent = `${T('Your turn')}: ${todo}`;
      const row = $('hl').querySelector('.turn'); follow = false; if (row) slide(under(row) - (stack.matches ? 60 : innerHeight * .3), true, true);
    } else { fill(l.goals[sel].answer, l.draw || ''); given = whole(l, l.goals[sel].answer); changed(); go(); }
  };
  const theme = m => { document.documentElement.dataset.mode = m; document.documentElement.style.setProperty('color-scheme', m, 'important'); $('mode').title = T(m === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); $('mode').setAttribute('aria-label', $('mode').title); stage.theme(); };
  $('mode').onclick = () => { mem.mode = document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark'; save(); theme(mem.mode); };
  // The words that stand in the page itself. data-t is the text, data-l the label for screen readers.
  function words() {
    document.documentElement.lang = mem.lang; for (const e of document.querySelectorAll('[data-t]')) { e.en ??= e.innerHTML; e.innerHTML = T(e.en); } for (const e of document.querySelectorAll('[data-l]')) { e.setAttribute('aria-label', T(e.dataset.l)); if (e.title) e.title = T(e.dataset.l); }
    $('play').title = ''; for (const e of $('lang').children) e.classList.toggle('on', e.textContent.toLowerCase() === mem.lang); $('lang').setAttribute('aria-label', mem.lang === 'tl' ? 'Switch to English' : 'Lumipat sa Tagalog'); theme(document.documentElement.dataset.mode); sound(!mem.mute);
  }
  $('lang').onclick = () => { mem.lang = mem.lang === 'tl' ? 'en' : 'tl'; save(); words(); const y = scrollY; if (review && ask?.q) turn(); else if (review) sum(); else { open(at, phase); scrollTo({ top: y, behavior: 'instant' }); } if (!$('again').hidden) greet(); };
  words();

  // A new version of the page puts you back where you were, with your code.
  const OLD = ['loops', 'references', 'methods', 'linq', 'await', 'free'];
  const start = d => { if (d) d = { ...d, at: LESSONS.findIndex(l => l.id === (d.id || OLD[d.at])) }; const h = fromHash(); if (d && LESSONS[d.at]) { if (d.phase === 'work' && d.v === VERSION) { mem.code[LESSONS[d.at].id] = d.code; mem.draw[LESSONS[d.at].id] = d.draw ?? LESSONS[d.at].draw ?? ''; } open(d.at, d.phase); } else if (h) open(...h); else open(Math.max(0, LESSONS.findIndex(l => l.id === mem.last)), 'learn'); greet(); };
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ id: L().id, phase, v: VERSION, code: parts()[0], draw: parts()[1] })); if (hot?.ready) hot.ready(start); else start(hot?.data);
}
