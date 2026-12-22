// A small C# interpreter for the playground. It covers the everyday part of the
// language and runs the whole program at once on a pretend clock, recording what
// happens and when, so the stage can play it back, pause it and scrub it.
// tests/compare.mjs checks it against the real compiler.
const CS = (() => {
  class Err extends Error { constructor(text, line, code) { super(text); this.line = line; this.code = code; } }
  class Dbl { constructor(v) { this.v = v; } }
  const D = v => new Dbl(v), isInt = v => typeof v === 'number', isNum = v => isInt(v) || v instanceof Dbl, N = v => (v instanceof Dbl ? v.v : v);
  const LIMIT = { steps: 150000, seconds: 30, shapes: 300 };

  // ---------- words ----------
  const OPS = ['??=', '=>', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '&&', '||', ...'{}()[];,.<>+-*/%=!?:'];
  function lex(src, line = 1, base = 0) {
    const out = []; let i = 0;
    const push = (k, v, from) => out.push({ k, v, line, pos: base + from, end: base + i });
    while (i < src.length) {
      const c = src[i], s = i;
      if (c === '\n') { line++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (src.startsWith('/*', i)) { while (i < src.length && !src.startsWith('*/', i)) { if (src[i] === '\n') line++; i++; } i += 2; continue; }
      if (/[A-Za-z_@]/.test(c)) { i++; while (/\w/.test(src[i] || '')) i++; push('id', src.slice(s, i), s); continue; }
      if (/\d/.test(c)) {
        const m = /^(\d[\d_]*)(\.\d+)?([eE][+-]?\d+)?([fFdDmM])?/.exec(src.slice(i)); i += m[0].length;
        if (/m/i.test(m[4] || '')) throw new Err('decimal numbers (ending in m) are not part of this playground. Use 1.5 instead.', line);
        const v = parseFloat((m[1] + (m[2] || '') + (m[3] || '')).replace(/_/g, '')), real = m[2] || m[3] || m[4];
        if (!real && v > 2147483647) throw new Err('That number is too big for an int.', line, 'CS1021');
        push('num', real ? D(v) : v, s); continue;
      }
      if (c === '"' || src.startsWith('$"', i)) {
        const inter = c === '$', parts = []; let t = ''; i += inter ? 2 : 1;
        for (;;) {
          const q = src[i];
          if (q === undefined || q === '\n') throw new Err('This text never ends. Add a closing " to the line.', line, 'CS1010');
          if (q === '"') { i++; break; }
          if (q === '\\') { const e = src[i + 1]; t += { n: '\n', t: '\t' }[e] ?? e; i += 2; continue; }
          if (inter && (src.startsWith('{{', i) || src.startsWith('}}', i))) { t += q; i += 2; continue; }
          if (inter && q === '{') {
            let depth = 1, j = i + 1, str = false; const from = j;
            for (; j < src.length && depth; j++) { const x = src[j]; if (x === '\n') break; if (x === '"') str = !str; else if (!str && '{(['.includes(x)) depth++; else if (!str && '})]'.includes(x)) depth--; }
            if (depth) throw new Err('A { in this text has no matching }.', line, 'CS8076');
            let body = src.slice(from, j - 1), fmt = null; const f = /^([^:?"]*):([A-Za-z0#.,]+\d*)$/.exec(body); if (f) { body = f[1]; fmt = f[2]; }
            if (t) parts.push(t); t = ''; parts.push({ toks: lex(body, line, base + from), fmt }); i = j; continue;
          }
          t += q; i++;
        }
        if (inter) { if (t) parts.push(t); push('istr', parts, s); } else push('str', t, s);
        continue;
      }
      if (c === "'") throw new Err('Use double quotes for text, like "gold".', line, 'CS1012');
      const op = OPS.find(o => src.startsWith(o, i));
      if (!op) throw new Err(`I don't know the character ${c} here.`, line, 'CS1056');
      i += op.length; push('op', op, s);
    }
    out.push({ k: 'eof', v: 'the end', line, pos: base + i, end: base + i });
    return out;
  }

  // ---------- grammar ----------
  const LATER = { class: 'Your own classes', struct: 'Your own structs', record: 'Your own records', interface: 'Interfaces', enum: 'Enums', switch: 'switch', try: 'try and catch', throw: 'throw', namespace: 'Namespaces', lock: 'lock', yield: 'yield' };
  const WORDS = new Set('if else for foreach while do return break continue new await async var true false null in is static void int double string bool'.split(' '));
  function parse(src) {
    let T = lex(src), p = 0; const asyncs = [true];
    const cur = () => T[p], at = v => cur().k !== 'str' && cur().k !== 'istr' && cur().v === v, eat = v => at(v) && ++p;
    const show = t => (t.k === 'eof' ? 'the end of the code' : t.k === 'str' || t.k === 'istr' ? 'text' : t.v instanceof Dbl ? t.v.v : t.v);
    function need(v, why) {
      if (eat(v)) return;
      const before = T[p - 1] || cur();
      if (v === ';') throw new Err('A ; is missing at the end of this line.', before.line, 'CS1002');
      if (v === '}') throw new Err('A closing } is missing.', before.line, 'CS1513');
      if (v === ')') throw new Err('A closing ) is missing.', before.line, 'CS1026');
      throw new Err(`I expected ${v}${why ? ' ' + why : ''}, but found ${show(cur())}.`, cur().line, 'CS1003');
    }
    const name = what => { const t = cur(); if (t.k !== 'id' || WORDS.has(t.v)) throw new Err(`I expected ${what}, but found ${show(t)}.`, t.line, 'CS1001'); p++; return t.v; };
    function type() {
      const t = cur(); if (t.k !== 'id' || (WORDS.has(t.v) && !/^(var|void|int|double|string|bool)$/.test(t.v))) return null;
      p++; let s = t.v;
      if (at('<')) { p++; const g = []; do { const x = type(); if (!x) return null; g.push(x); } while (eat(',')); if (!eat('>')) return null; s += `<${g.join(', ')}>`; }
      if (at('?') && T[p + 1].k === 'id' && ['=', ';', ',', ')'].includes(T[p + 2]?.v)) p++;
      while (at('[') && T[p + 1].v === ']') { p += 2; s += '[]'; }
      return s;
    }
    const attempt = f => { const s = p, r = f(); if (!r) p = s; return r; };

    function params() {
      need('('); const ps = [];
      if (!at(')')) do { const ty = type(); if (!ty) throw new Err('A parameter needs a type and a name, like Ball who.', cur().line, 'CS1001'); const nm = name('a parameter name'); ps.push({ type: ty, name: nm, def: eat('=') ? expr() : null }); } while (eat(','));
      need(')'); return ps;
    }
    function body(isAsync, block) { asyncs.push(isAsync); try { return block(); } finally { asyncs.pop(); } }
    function block() { const line = cur().line; need('{'); const list = []; while (!at('}')) { if (cur().k === 'eof') throw new Err('A { on this line has no matching }.', line, 'CS1513'); list.push(stmt()); } p++; return { k: 'block', list, line }; }
    function decl(end) {
      const line = cur().line;
      return attempt(() => {
        const ty = type(); if (!ty || cur().k !== 'id' || WORDS.has(cur().v) || !['=', ';', ','].includes(T[p + 1].v)) return null;
        const vars = []; do { const l = cur().line, n = name('a variable name'); vars.push({ name: n, line: l, init: eat('=') ? expr() : null }); } while (eat(','));
        if (ty === 'var' && vars.some(v => !v.init)) throw new Err('var needs a starting value, like var x = 5;', line, 'CS0818');
        if (end) need(end); return { k: 'decl', type: ty, vars, line };
      });
    }
    function func() {
      const line = cur().line;
      return attempt(() => {
        eat('static'); const as = !!eat('async'), ty = type(); if (!ty || cur().k !== 'id' || T[p + 1].v !== '(' || WORDS.has(cur().v)) return null;
        const nm = cur().v; p++; const ps = params(), mode = as || (ty === 'void' ? 'CS4033' : 'CS4032');
        if (as && !/^(Task(<.*>)?|void)$/.test(ty)) throw new Err(`An async method returns Task, not ${ty}.`, line, 'CS1983');
        let b; if (eat('=>')) { const e = body(mode, expr); need(';'); b = { k: /^(void|Task)$/.test(ty) && (as || ty === 'void') ? 'expr' : 'return', e, line, quiet: true }; } else { if (!at('{')) return null; b = body(mode, block); }
        return { k: 'func', name: nm, params: ps, body: b, async: as, type: ty, line };
      });
    }
    const simple = () => { const line = cur().line, e = expr(); if (!['assign', 'call', 'inc', 'await', 'new'].includes(e.k)) throw new Err('This line does nothing on its own. Did you forget = or ()?', line, 'CS0201'); return { k: 'expr', e, line }; };
    function stmt() {
      const t = cur(), line = t.line;
      if (at('{')) return block();
      if (eat(';')) return { k: 'block', list: [], line };
      if (t.k === 'id') {
        if (LATER[t.v] && T[p + 1].v !== '=' && T[p + 1].v !== '.') throw new Err(`${LATER[t.v]} are real C#, but this playground does not cover that yet.`.replace(/^(\S+ ?(and catch)?) are/, (m, a) => (/s$/.test(LATER[t.v]) && t.v !== 'switch' ? m : a.trim() + ' is')), line);
        if (t.v === 'using') { while (!at(';') && cur().k !== 'eof') p++; need(';'); return { k: 'block', list: [], line }; }
        if (eat('if')) { need('(', 'after if'); const c = expr(); need(')'); const a = stmt(), b = eat('else') ? stmt() : null; return { k: 'if', c, a, b, line }; }
        if (eat('while')) { need('(', 'after while'); const c = expr(); need(')'); return { k: 'while', c, body: stmt(), line }; }
        if (eat('do')) { const b = stmt(); if (!eat('while')) throw new Err('do needs a while at the end.', cur().line, 'CS1003'); need('('); const c = expr(); need(')'); need(';'); return { k: 'do', c, body: b, line }; }
        if (eat('for')) {
          need('(', 'after for'); let a = null; if (!eat(';')) { a = decl(';'); if (!a) { a = simple(); need(';'); } }
          const c = at(';') ? null : expr(); need(';'); const step = []; if (!at(')')) do step.push(simple()); while (eat(',')); need(')');
          return { k: 'for', a, c, step, body: stmt(), line };
        }
        if (eat('foreach')) { need('(', 'after foreach'); if (!type()) throw new Err('foreach needs a name, like foreach (var ball in balls).', line, 'CS0230'); const n = name('a variable name'); if (!eat('in')) throw new Err('foreach needs the word in, like foreach (var ball in balls).', line, 'CS1515'); const e = expr(); need(')'); return { k: 'foreach', name: n, e, body: stmt(), line }; }
        if (eat('return')) { const e = at(';') ? null : expr(); need(';'); return { k: 'return', e, line }; }
        if (eat('break')) { need(';'); return { k: 'break', line }; }
        if (eat('continue')) { need(';'); return { k: 'continue', line }; }
        if (at('else')) throw new Err('This else has no if before it.', line, 'CS8641');
        const f = func() || decl(';'); if (f) return f;
      }
      if (at('}')) throw new Err('There is one } too many.', line, 'CS1022');
      const s = simple(); need(';'); return s;
    }

    const bin = (next, ops) => () => { let a = next(); while (cur().k === 'op' && ops.includes(cur().v)) { const { v, line } = cur(); p++; a = { k: 'bin', op: v, a, b: next(), line }; } return a; };
    function lambda() {
      const line = cur().line, s = p; let as = false;
      if (at('async') && (T[p + 1].v === '(' || T[p + 2]?.v === '=>')) { as = true; p++; }
      let ps = null;
      if (cur().k === 'id' && !WORDS.has(cur().v) && T[p + 1].v === '=>') { ps = [cur().v]; p += 2; }
      else if (at('(')) {
        let d = 0, j = p; do { if (T[j].k === 'op' && T[j].v === '(') d++; if (T[j].k === 'op' && T[j].v === ')') d--; j++; } while (d && T[j] && T[j].k !== 'eof');
        if (T[j]?.k === 'op' && T[j].v === '=>') { p++; ps = []; while (!at(')')) { if (T[p + 1].v !== ',' && T[p + 1].v !== ')') type(); ps.push(name('a name')); eat(','); } p += 2; }
      }
      if (!ps) { p = s; return null; }
      return { k: 'lambda', params: ps, async: as, body: body(as || 'CS4034', () => (at('{') ? block() : expr())), isBlock: false, line };
    }
    function expr() {
      const l = lambda(); if (l) { l.isBlock = l.body.k === 'block'; return l; }
      const a = tern(), t = cur();
      if (t.k === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '??='].includes(t.v)) { p++; if (!['name', 'member', 'index'].includes(a.k)) throw new Err('The left side of = must be a variable or a property.', t.line, 'CS0131'); return { k: 'assign', op: t.v, a, b: expr(), line: a.line }; }
      return a;
    }
    function tern() { const c = coal(); if (at('?') && cur().k === 'op') { const line = cur().line; p++; const a = expr(); need(':', 'in this ? : choice'); return { k: 'tern', c, a, b: expr(), line }; } return c; }
    const mul = bin(() => unary(), ['*', '/', '%']), add = bin(mul, ['+', '-']), rel0 = bin(add, ['<', '>', '<=', '>=']);
    const rel = () => { let a = rel0(); if (at('is')) { const line = cur().line; p++; const not = at('not') && ++p; if (eat('null')) a = { k: 'bin', op: not ? '!=' : '==', a, b: { k: 'lit', v: null, line }, line }; else a = { k: 'is', a, type: type(), not: !!not, line }; } return a; };
    const eq = bin(rel, ['==', '!=']), and = bin(eq, ['&&']), or = bin(and, ['||']);
    function coal() { const a = or(); if (at('??')) { const line = cur().line; p++; return { k: 'bin', op: '??', a, b: coal(), line }; } return a; }
    function unary() {
      const t = cur();
      if (t.k === 'op' && ['!', '-', '+'].includes(t.v)) { p++; return { k: 'un', op: t.v, a: unary(), line: t.line }; }
      if (t.k === 'op' && (t.v === '++' || t.v === '--')) { p++; return { k: 'inc', d: t.v === '++' ? 1 : -1, pre: true, a: unary(), line: t.line }; }
      if (at('await') && t.k === 'id') { p++; if (asyncs.at(-1) !== true) throw new Err('await only works inside an async method. Add async in front, like async Task Dance().', t.line, asyncs.at(-1)); return { k: 'await', a: unary(), line: t.line }; }
      if (at('(') && T[p + 1].k === 'id' && /^(int|double|string)$/.test(T[p + 1].v) && T[p + 2].v === ')') { const ty = T[p + 1].v; p += 3; return { k: 'cast', type: ty, a: unary(), line: t.line }; }
      return post();
    }
    function args() { const a = [], line = cur().line; need('('); if (!at(')')) do { let nm = null; if (cur().k === 'id' && T[p + 1].v === ':' && T[p + 1].k === 'op') { nm = cur().v; p += 2; } a.push({ name: nm, e: expr() }); } while (eat(',')); need(')'); a.line = line; return a; }
    function post() {
      let e = prim();
      for (;;) {
        const t = cur(); if (t.k !== 'op') return e;
        if (t.v === '.' || t.v === '?.') { p++; const line = cur().line, n = cur().k === 'id' ? (p++, T[p - 1].v) : name('a name after the dot'); if (at('<')) attempt(() => { p++; const g = type(); return g && eat('>') && at('('); }); e = at('(') ? { k: 'call', obj: e, name: n, args: args(), opt: t.v === '?.', line } : { k: 'member', obj: e, name: n, opt: t.v === '?.', line }; }
        else if (t.v === '(') { if (e.k !== 'name') throw new Err('Only a method can be called with ().', t.line, 'CS0149'); e = { k: 'call', obj: null, name: e.name, args: args(), line: e.line }; }
        else if (t.v === '[') { p++; const i = expr(); need(']'); e = { k: 'index', obj: e, i, line: t.line }; }
        else if (t.v === '++' || t.v === '--') { p++; e = { k: 'inc', d: t.v === '++' ? 1 : -1, pre: false, a: e, line: t.line }; }
        else return e;
      }
    }
    function items(close) { const list = []; while (!at(close)) { list.push(expr()); if (!eat(',')) break; } need(close); return list; }
    function prim() {
      const t = cur(), line = t.line; p++;
      if (t.k === 'num' || t.k === 'str') return { k: 'lit', v: t.v, line };
      if (t.k === 'istr') return { k: 'istr', line, parts: t.v.map(x => { if (typeof x === 'string') return x; const save = [T, p]; T = x.toks; p = 0; const e = expr(); if (cur().k !== 'eof') throw new Err('I cannot read the part between { } in this text.', line, 'CS1003'); [T, p] = save; return { e, fmt: x.fmt }; }) };
      if (t.k === 'op' && t.v === '(') { const e = expr(); need(')'); return e; }
      if (t.k === 'op' && t.v === '[') return { k: 'list', list: items(']'), line };
      if (t.k === 'id') {
        if (t.v === 'true' || t.v === 'false') return { k: 'lit', v: t.v === 'true', line };
        if (t.v === 'null') return { k: 'lit', v: null, line };
        if (t.v === 'new') {
          if (at('[')) { p++; need(']'); need('{'); return { k: 'list', arr: true, list: items('}'), line }; }
          const ty = at('(') || at('{') ? null : type(); if (ty === null && !at('(')) throw new Err('new needs a type, like new Ball().', line, 'CS1526');
          const a = at('(') ? args() : null; let init = null, list = null;
          if (ty && ty.endsWith('[]')) { need('{'); return { k: 'list', arr: true, list: items('}'), line }; }
          if (eat('{')) {
            if (ty && ty.startsWith('List')) list = items('}');
            else { init = []; while (!at('}')) { const l = cur().line, n = name('a property name'); need('=', 'after ' + n); init.push({ name: n, e: expr(), line: l }); if (!eat(',') && !at('}')) throw new Err(`A comma is missing after ${n}.`, T[p - 1].line, 'CS1003'); } p++; }
          } else if (!a) throw new Err(`new ${ty} needs () or { } after it.`, line, 'CS1526');
          return { k: 'new', type: ty, args: a || [], init, list, line };
        }
        if (!WORDS.has(t.v) || /^(int|double|string)$/.test(t.v)) return { k: 'name', name: t.v, line };
      }
      p--; if (t.k === 'eof' || at(';') || at(')') || at('}')) throw new Err('Something is missing here. The line is not finished.', (T[p - 1] || t).line, 'CS1525');
      throw new Err(`I did not expect ${show(t)} here.`, line, 'CS1525');
    }
    const list = []; while (cur().k !== 'eof') list.push(stmt());
    return { k: 'block', list, line: 1 };
  }

  // ---------- names: caught before anything runs, like the compiler does ----------
  const STATIC = ['Console', 'Math', 'Task', 'Random', 'Enumerable', 'Stage', 'string', 'int', 'double'];
  function near(w, all) {
    const dist = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let q = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, q + (a[i - 1] === b[j - 1] ? 0 : 1)); q = t; } } return d[b.length]; };
    const best = all.map(x => [x, x.toLowerCase() === w.toLowerCase() ? 0 : dist(w, x)]).sort((a, b) => a[1] - b[1])[0]; return best && best[1] <= Math.max(1, w.length / 3) ? ` Did you mean ${best[0]}?` : '';
  }
  function check(root) {
    const names = s => { const a = []; for (; s; s = s.up) a.push(...s.v.keys()); return a; };
    const find = (s, n) => { for (; s; s = s.up) if (s.v.has(n)) return s.v.get(n); };
    const scope = (up, fn) => ({ v: new Map(), up, fn: fn || !up });
    const declare = (s, n, line, kind = 'var') => { for (let q = s; q; q = q.up) { if (q.v.has(n)) throw new Err(`The name ${n} is already used here. Pick another name.`, line, q === s ? 'CS0128' : 'CS0136'); if (q.fn) break; } s.v.set(n, { kind }); };
    const use = (s, n, line) => { const f = find(s, n); if (f) return f; if (STATIC.includes(n)) return { kind: 'static' }; if (KINDS.includes(n) || n === 'List') throw new Err(`${n} is a type. To make one, write new ${n === 'List' ? 'List<Ball>()' : n + '()'}.`, line, 'CS0119'); throw new Err(`There is nothing called ${n} here.${near(n, [...names(s), ...STATIC])}`, line, 'CS0103'); };
    function go(n, s) {
      if (!n) return;
      switch (n.k) {
        case 'block': { const q = n === root ? s : scope(s); for (const f of n.list) if (f.k === 'func') declare(q, f.name, f.line, 'func'); n.list.forEach(x => go(x, q)); return; }
        case 'decl': for (const v of n.vars) { go(v.init, s); declare(s, v.name, v.line); } return;
        case 'func': { const q = scope(s, true); n.params.forEach(a => { go(a.def, q); declare(q, a.name, n.line); }); return go(n.body, q); }
        case 'lambda': { const q = scope(s, true); n.params.forEach(a => a !== '_' && declare(q, a, n.line)); return go(n.body, q); }
        case 'for': { const q = scope(s); go(n.a, q); go(n.c, q); n.step.forEach(x => go(x, q)); return go(n.body, scope(q)); }
        case 'foreach': { go(n.e, s); const q = scope(s); declare(q, n.name, n.line, 'each'); return go(n.body, q); }
        case 'assign': case 'inc': if (n.a.k === 'name' && find(s, n.a.name)?.kind === 'each') throw new Err(`${n.a.name} is the foreach variable, so it cannot be replaced. You can still change its properties.`, n.line, 'CS1656'); go(n.a, s); return go(n.b, s);
        case 'if': go(n.c, s); go(n.a, scope(s)); return go(n.b, scope(s));
        case 'while': case 'do': go(n.c, s); return go(n.body, scope(s));
        case 'name': if (use(s, n.name, n.line).kind === 'func') throw new Err(`${n.name} is a method. Call it with (), like ${n.name}().`, n.line, 'CS0428'); return;
        case 'call':
          if (n.obj) go(n.obj, s); else if (!find(s, n.name)) { const m = names(s).filter(x => find(s, x).kind === 'func'); if (METHODS[n.name]) throw new Err(`${n.name} belongs to a shape. Write its name first, like ball.${n.name}().`, n.line, 'CS0103'); throw new Err(`There is no method called ${n.name} here.${near(n.name, m)}`, n.line, 'CS0103'); }
          return n.args.forEach(a => go(a.e, s));
        case 'new': n.args.forEach(a => go(a.e, s)); (n.list || []).forEach(x => go(x, s)); return (n.init || []).forEach(x => go(x.e, s));
        case 'list': return n.list.forEach(x => go(x, s));
        case 'istr': return n.parts.forEach(x => typeof x !== 'string' && go(x.e, s));
        default: for (const key of ['e', 'a', 'b', 'c', 'obj', 'i']) if (n[key] && n[key].k) go(n[key], s);
      }
    }
    go(root, scope(null));
  }

  // ---------- the shapes ----------
  const KINDS = ['Ball', 'Box', 'Star'], PROPS = { X: 'double', Y: 'double', Size: 'double', Color: 'string', Rotation: 'double', Opacity: 'double', Text: 'string' };
  const START = { X: 450, Y: 250, Size: 80, Color: 'gold', Rotation: 0, Opacity: 1, Text: '', Lift: 0 };
  const METHODS = { MoveTo: [['x', 'double'], ['y', 'double'], ['seconds', 'double', 1]], GrowTo: [['size', 'double'], ['seconds', 'double', .6]], Spin: [['degrees', 'double', 360], ['seconds', 'double', .8]], FadeTo: [['opacity', 'double'], ['seconds', 'double', .6]], Jump: [['height', 'double', 110], ['seconds', 'double', .6]], Copy: [], Remove: [] };
  const EASE = { move: x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2), grow: x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2, jump: x => Math.sin(Math.PI * x), line: x => x };
  const trackAt = (tr, t) => { if (tr.t1 <= tr.t0) return tr.to; const x = Math.max(0, Math.min(1, (t - tr.t0) / (tr.t1 - tr.t0))); return tr.ease === 'jump' ? tr.to * EASE.jump(x) : x === 1 ? tr.to : tr.from + (tr.to - tr.from) * EASE[tr.ease || 'line'](x); };

  class Shape { constructor(id, kind) { this.id = id; this.kind = kind; this.tracks = {}; for (const k in START) this.tracks[k] = [{ n: 0, t0: 0, t1: 0, from: START[k], to: START[k] }]; } }
  class List { constructor(a, arr) { this.a = a; this.arr = arr; this.ver = 0; } }
  class Seq { constructor(make) { this.make = make; } }
  class Rng { constructor(seed) { this.s = seed >>> 0 || 1; } next() { let t = (this.s += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } }
  class Task { constructor() { this.done = false; this.cbs = []; } finish(v, e) { if (this.done) return; this.done = true; this.value = v; this.err = e; const c = this.cbs; this.cbs = []; c.forEach(f => f()); } }
  class Fn { constructor(d, scope) { this.d = d; this.scope = scope; } }
  class Static { constructor(name) { this.name = name; } }

  const typeName = v => (v === null || v === undefined ? 'null' : isInt(v) ? 'int' : v instanceof Dbl ? 'double' : typeof v === 'string' ? 'string' : typeof v === 'boolean' ? 'bool' : v instanceof Shape ? v.kind : v instanceof List ? (v.arr ? 'array' : 'List') : v instanceof Seq ? 'IEnumerable' : v instanceof Task ? 'Task' : v instanceof Fn ? 'lambda' : 'object');
  const text = v => (v === null || v === undefined ? '' : v === true ? 'True' : v === false ? 'False' : v instanceof Dbl ? (Number.isFinite(v.v) ? String(v.v) : Number.isNaN(v.v) ? 'NaN' : v.v > 0 ? '∞' : '-∞') : typeof v === 'object' ? typeName(v) : String(v));
  const same = (a, b) => (isNum(a) && isNum(b) ? N(a) === N(b) : (a ?? null) === (b ?? null));

  function run(src, { seed = 7 } = {}) {
    const out = { ok: false, error: null, hints: [], lines: [], shapes: [], motions: [], binds: [], prints: [], total: 0, cut: false };
    let n = 0, clock = 0, steps = 0, order = 0, cells = 0; const queue = [], tasks = [], rng = new Rng(seed);
    const tick = line => { if (++steps > LIMIT.steps) throw new Err('This loop never ends. Check the condition that should stop it.', line); };
    const hint = (line, t) => { if (!out.hints.some(h => h.line === line && h.text === t)) out.hints.push({ line, text: t }); };
    const later = (sec, fn) => queue.push({ t: clock + Math.max(0, sec), o: order++, fn });

    // Coroutines: a method runs until it awaits something unfinished.
    function spawn(gen, line) {
      const task = new Task(); task.line = line; tasks.push(task);
      const step = first => { let w = first; for (;;) { let r; try { r = w && w.err ? gen.throw(w.err) : gen.next(w ? w.value : undefined); } catch (e) { if (w && w.err === e) task.passed = true; return task.finish(undefined, e); } if (r.done) return task.finish(r.value); w = r.value; w.seen = true; if (!w.done) { const x = w; x.cbs.push(() => step(x)); return; } } };
      step(null); return task;
    }
    const sync = gen => { const r = gen.next(); if (!r.done) throw new Err('await is not possible in this spot.', 0, 'CS4034'); return r.value; };

    class Scope {
      constructor(up) { this.up = up; this.v = new Map(); }
      find(k) { for (let s = this; s; s = s.up) if (s.v.has(k)) return s.v.get(k); }
      add(k, v, type) { const c = { v: undefined, type, name: k, id: ++cells }; this.v.set(k, c); set(c, v); return c; }
      close() { for (const c of this.v.values()) if (c.on) out.binds.push({ cell: c.id, name: c.name, shape: null, n: ++n, t: clock }); }
    }
    function set(c, v) { c.v = v; const s = v instanceof Shape ? v.id : null; if (s !== null || c.on) { c.on = s !== null; out.binds.push({ cell: c.id, name: c.name, shape: s, n: ++n, t: clock }); } }

    function fit(v, type, line, what) {
      if (!type || type === 'var' || type === 'object') return v;
      const bad = () => { const has = typeName(v); if (type === 'int' && has === 'double') throw new Err(`${what} is an int (a whole number), but this value is a double. Use (int) in front to cut off the decimals.`, line, 'CS0266'); throw new Err(`${what} needs a ${type}, but this is ${has === 'null' ? 'null' : 'a ' + has}.`, line, 'CS0029'); };
      if (type === 'int') return isInt(v) ? v : bad(); if (type === 'double') return isInt(v) ? D(v) : v instanceof Dbl ? v : bad();
      if (type === 'bool') return typeof v === 'boolean' ? v : bad(); if (type === 'string') return typeof v === 'string' || v === null ? v : bad();
      if (KINDS.includes(type)) return v === null || (v instanceof Shape && v.kind === type) ? v : bad(); if (type === 'Shape') return v === null || v instanceof Shape ? v : bad();
      if (/^(List|IEnumerable|IList|ICollection|IReadOnlyList)</.test(type) || type.endsWith('[]')) return v === null || v instanceof List || (v instanceof Seq && type.startsWith('IEnumerable')) ? v : bad();
      if (/^Task/.test(type)) return v instanceof Task ? v : bad();
      if (/^(Random|Func<|Action)/.test(type)) return v; throw new Err(`I don't know the type ${type}.${near(type, [...KINDS, 'Shape', 'int', 'double', 'string', 'bool'])}`, line, 'CS0246');
    }
    const kindOf = v => { const t = typeName(v); return ['int', 'double', 'bool', 'string'].includes(t) ? t : 'object'; };
    const bool = (v, line) => { if (typeof v !== 'boolean') throw new Err(`This needs to be true or false, but it is ${typeName(v) === 'null' ? 'null' : 'a ' + typeName(v)}. To compare, use == with two equal signs.`, line, 'CS0029'); return v; };

    // Shapes
    const latest = (s, k) => trackAt(s.tracks[k].at(-1), clock);
    function setProp(s, k, v, line, init) {
      if (!(k in PROPS)) throw new Err(`A ${s.kind} has no property called ${k}.${near(k, Object.keys(PROPS))}`, line, init ? 'CS0117' : 'CS1061');
      const val = N(fit(v, PROPS[k], line, k)), tr = { n: ++n, t0: clock, t1: clock, from: init ? val : latest(s, k), to: val, line }; if (init) s.tracks[k] = [tr]; else s.tracks[k].push(tr);
    }
    function make(kind, line, from) {
      if (out.shapes.length >= LIMIT.shapes) throw new Err(`That is more than ${LIMIT.shapes} shapes. The stage is full.`, line);
      const s = new Shape(out.shapes.length, kind); s.n = ++n; s.t = clock; s.line = line; out.shapes.push(s);
      for (const k in START) s.tracks[k] = [{ n, t0: clock, t1: clock, from: from ? latest(from, k) : START[k], to: from ? latest(from, k) : START[k] }]; return s;
    }
    function shapeCall(s, name, args, line) {
      const spec = METHODS[name]; if (!spec) throw new Err(`A ${s.kind} has no method called ${name}.${near(name, Object.keys(METHODS))}`, line, 'CS1061');
      const v = bind(spec.map(([nm, type, def]) => ({ name: nm, type, def })), args, name, line).map(N);
      if (name === 'Copy') return make(s.kind, line, s);
      if (name === 'Remove') { s.goneAt = { n: ++n, t: clock }; return undefined; }
      const sec = Math.max(0, name === 'MoveTo' ? v[2] : v[1]), t0 = clock, t1 = clock + sec, add = (k, to, ease) => s.tracks[k].push({ n: ++n, t0, t1, from: latest(s, k), to, ease, line });
      if (name === 'MoveTo') { add('X', v[0], 'move'); add('Y', v[1], 'move'); } else if (name === 'GrowTo') add('Size', v[0], 'grow'); else if (name === 'Spin') add('Rotation', latest(s, 'Rotation') + v[0], 'move'); else if (name === 'FadeTo') add('Opacity', v[0], 'line'); else add('Lift', v[0], 'jump');
      out.motions.push({ shape: s.id, name, t0, t1, n: ++n, line }); const task = new Task(); task.native = true; later(sec, () => task.finish()); return task;
    }
    function bind(ps, args, name, line) {
      const v = Array(ps.length); let i = 0;
      for (const a of args) { let j = i; if (a.name) { j = ps.findIndex(q => q.name === a.name); if (j < 0) throw new Err(`${name} has no parameter called ${a.name}.`, line, 'CS1739'); } else i++; if (j >= ps.length) throw new Err(`${name} takes ${ps.length} value${ps.length === 1 ? '' : 's'}, but got ${args.length}.`, line, 'CS1501'); v[j] = fit(a.v, ps[j].type, line, ps[j].name); }
      ps.forEach((q, j) => { if (v[j] === undefined && args.every(a => a.name !== q.name)) { if (q.def === undefined || q.def === null) throw new Err(`${name} still needs a value for ${q.name}.`, line, 'CS7036'); v[j] = typeof q.def === 'number' && q.type === 'double' ? D(q.def) : q.def; } }); return v;
    }

    // Lists and LINQ
    const items = (v, line) => {
      if (v instanceof List) return (function* () { const ver = v.ver; for (let i = 0; i < v.a.length; i++) { if (v.ver !== ver) throw new Err('The list changed while a loop was still going through it.', line, 'InvalidOperationException'); yield v.a[i]; } if (v.ver !== ver) throw new Err('The list changed while a loop was still going through it.', line, 'InvalidOperationException'); })();
      if (v instanceof Seq) return v.make(); if (typeof v === 'string') return v[Symbol.iterator]();
      throw new Err(v === null ? 'This list is null, so there is nothing to go through.' : `You can only loop over a list, and this is a ${typeName(v)}.`, line, v === null ? 'NullReferenceException' : 'CS1579');
    };
    const cmp = (a, b) => (isNum(a) ? N(a) - N(b) : typeof a === 'string' ? a.localeCompare(b) : a === b ? 0 : a ? 1 : -1);
    const LINQ = {
      Where: (it, f) => new Seq(function* () { let i = 0; for (const x of it()) if (f(x, i++)) yield x; }), Select: (it, f) => new Seq(function* () { let i = 0; for (const x of it()) yield f(x, i++); }),
      OrderBy: (it, f) => new Seq(function* () { yield* [...it()].map(x => [f(x), x]).sort((a, b) => cmp(a[0], b[0])).map(x => x[1]); }), OrderByDescending: (it, f) => new Seq(function* () { yield* [...it()].map(x => [f(x), x]).sort((a, b) => cmp(b[0], a[0])).map(x => x[1]); }),
      Take: (it, k) => new Seq(function* () { let i = 0; if (k > 0) for (const x of it()) { yield x; if (++i >= k) return; } }), Skip: (it, k) => new Seq(function* () { let i = 0; for (const x of it()) if (i++ >= k) yield x; }),
      Reverse: it => new Seq(function* () { yield* [...it()].reverse(); }), Distinct: it => new Seq(function* () { const s = new Set(); for (const x of it()) { const key = x instanceof Dbl ? 'd' + x.v : x; if (!s.has(key)) { s.add(key); yield x; } } }),
      Concat: (it, o) => new Seq(function* () { yield* it(); yield* o(); })
    };
    function linq(src2, name, args, line) {
      const it = () => items(src2, line), a = args.map(x => x.v), f = a[0] instanceof Fn ? (...v) => sync(callFn(a[0], v.slice(0, a[0].d.params.length), line)) : null, test = f ? (...v) => bool(f(...v), line) : null;
      const lam = () => { if (!f) throw new Err(`${name} needs a rule in the brackets, like ${name}(x => x.Size${/Where|Any|All/.test(name) ? ' > 50' : ''}).`, line, 'CS1501'); }, empty = () => { throw new Err(`${name}() found nothing, because the list is empty${f ? ' or nothing matched' : ''}.`, line, 'InvalidOperationException'); };
      switch (name) {
        case 'Where': lam(); return LINQ.Where(it, test); case 'Select': case 'OrderBy': case 'OrderByDescending': lam(); return LINQ[name](it, f);
        case 'Take': case 'Skip': return LINQ[name](it, fit(a[0], 'int', line, name)); case 'Reverse': case 'Distinct': return LINQ[name](it); case 'Concat': return LINQ.Concat(it, () => items(a[0], line));
        case 'ToList': return new List([...it()]); case 'ToArray': return new List([...it()], true); case 'Count': { let c = 0; for (const x of it()) if (!f || test(x)) c++; return c; }
        case 'Any': for (const x of it()) if (!f || test(x)) return true; return false; case 'All': lam(); for (const x of it()) if (!test(x)) return false; return true;
        case 'First': for (const x of it()) if (!f || test(x)) return x; return empty(); case 'FirstOrDefault': for (const x of it()) if (!f || test(x)) return x; return null;
        case 'Last': { let r, ok = false; for (const x of it()) if (!f || test(x)) { r = x; ok = true; } return ok ? r : empty(); }
        case 'Contains': for (const x of it()) if (same(x, a[0])) return true; return false;
        case 'Sum': case 'Max': case 'Min': case 'Average': { const v = [...it()].map(x => (f ? f(x) : x)); if (!v.length) return name === 'Sum' ? 0 : empty(); const d = v.some(x => x instanceof Dbl), q = v.map(N), r = name === 'Max' ? Math.max(...q) : name === 'Min' ? Math.min(...q) : q.reduce((x, y) => x + y, 0) / (name === 'Average' ? q.length : 1); return d || name === 'Average' ? D(r) : r; }
      }
    }
    const LINQS = 'Where Select OrderBy OrderByDescending Take Skip Reverse Distinct Concat ToList ToArray Count Any All First FirstOrDefault Last Contains Sum Max Min Average'.split(' ');
    function listCall(l, name, args, line) {
      const a = args.map(x => x.v), idx = i => { if (i < 0 || i >= l.a.length) throw new Err(`There is no item ${i}. This list has ${l.a.length} items, numbered from 0.`, line, 'ArgumentOutOfRangeException'); return i; };
      if (!l.arr) switch (name) {
        case 'Add': if (a.length !== 1) throw new Err('Add takes one item.', line, 'CS7036'); l.a.push(a[0]); l.ver++; return; case 'AddRange': l.a.push(...items(a[0], line)); l.ver++; return; case 'Clear': l.a = []; l.ver++; return;
        case 'Remove': { const i = l.a.findIndex(x => same(x, a[0])); if (i >= 0) { l.a.splice(i, 1); l.ver++; } return i >= 0; } case 'RemoveAt': l.a.splice(idx(a[0]), 1); l.ver++; return; case 'Insert': l.a.splice(a[0], 0, a[1]); l.ver++; return;
        case 'IndexOf': return l.a.findIndex(x => same(x, a[0])); case 'Reverse': l.a.reverse(); l.ver++; return; case 'ForEach': for (const x of items(l, line)) sync(callFn(a[0], [x], line)); return;
      }
      if (LINQS.includes(name)) return linq(l, name, args, line);
      throw new Err(`A list has no method called ${name}.${near(name, [...LINQS, 'Add', 'Remove', 'Clear', 'Insert', 'RemoveAt'])}`, line, 'CS1061');
    }
    function staticCall(c, name, args, line) {
      const a = args.map(x => x.v), num = i => { if (!isNum(a[i])) throw new Err(`${c}.${name} needs a number.`, line, 'CS1503'); return N(a[i]); }, no = all => { throw new Err(`${c} has no method called ${name}.${near(name, all)}`, line, 'CS0117'); };
      if (c === 'Console') { if (name !== 'WriteLine' && name !== 'Write') no(['WriteLine']); if (out.prints.length < 300) out.prints.push({ text: text(a[0]), n: ++n, t: clock, line }); return; }
      if (c === 'Task') {
        if (name === 'Delay') { const t = new Task(); t.native = true; if (!isInt(a[0])) throw new Err('Task.Delay takes whole milliseconds: 1000 is one second.', line, 'CS1503'); later(a[0] / 1000, () => t.finish()); out.motions.push({ shape: null, name: 'Delay', t0: clock, t1: clock + Math.max(0, a[0]) / 1000, n: ++n, line }); return t; }
        if (name === 'WhenAll' || name === 'WhenAny') { const l = a.length === 1 && !(a[0] instanceof Task) ? [...items(a[0], line)] : a, t = new Task(); t.native = true; if (l.some(x => !(x instanceof Task))) throw new Err(`Task.${name} needs tasks. Pass the calls themselves, without await.`, line, 'CS1503'); let left = l.length; if (!left) t.finish(); l.forEach(x => { x.seen = true; const f = () => { if (--left === 0 || name === 'WhenAny') t.finish(undefined, (l.find(y => y.err) || {}).err); }; x.done ? f() : x.cbs.push(f); }); return t; }
        no(['Delay', 'WhenAll', 'WhenAny']);
      }
      if (c === 'Enumerable') { if (name !== 'Range') no(['Range']); const [s, k] = [num(0), num(1)]; return new Seq(function* () { for (let i = 0; i < k; i++) { tick(line); yield s + i; } }); }
      if (c === 'Math') {
        const int = a.every(isInt), keep = v => (int ? v : D(v)); switch (name) {
          case 'Abs': return keep(Math.abs(num(0))); case 'Max': return keep(Math.max(num(0), num(1))); case 'Min': return keep(Math.min(num(0), num(1))); case 'Clamp': return keep(Math.min(num(2), Math.max(num(1), num(0))));
          case 'Round': { const d = a.length > 1 ? 10 ** num(1) : 1, x = num(0) * d, f = Math.floor(x), r = x - f; return D((r > .5 || (r === .5 && f % 2) ? f + 1 : f) / d); } case 'Sin': case 'Cos': case 'Tan': case 'Sqrt': case 'Floor': return D(Math[name.toLowerCase()](num(0))); case 'Ceiling': return D(Math.ceil(num(0))); case 'Pow': return D(num(0) ** num(1)); case 'Atan2': return D(Math.atan2(num(0), num(1)));
        } no(['Abs', 'Max', 'Min', 'Clamp', 'Round', 'Sin', 'Cos', 'Sqrt', 'Floor', 'Ceiling', 'Pow']);
      }
      throw new Err(`${c} has no method called ${name}.`, line, 'CS0117');
    }
    const rngCall = (r, name, a, line) => { if (name === 'NextDouble') return D(r.next()); if (name === 'Next') { const v = a.map(x => fit(x.v, 'int', line, 'Next')), lo = v.length > 1 ? v[0] : 0, hi = v.length > 1 ? v[1] : v[0] ?? 2147483647; return lo + Math.floor(r.next() * (hi - lo)); } throw new Err(`Random has no method called ${name}.`, line, 'CS1061'); };

    function call(o, name, args, line) {
      if (o === null || o === undefined) throw new Err(`This is null, so ${name}() cannot be called on it.`, line, 'NullReferenceException');
      if (o instanceof Static) return staticCall(o.name, name, args, line); if (name === 'ToString') return fmt(o, args[0]?.v); if (name === 'Equals') return same(o, args[0].v);
      if (o instanceof Shape) return shapeCall(o, name, args, line); if (o instanceof List) return listCall(o, name, args, line); if (o instanceof Rng) return rngCall(o, name, args, line);
      if (o instanceof Seq) { if (!LINQS.includes(name)) throw new Err(`There is no method called ${name} here.${name === 'Add' ? ' Add only works on a list, so call ToList() first.' : near(name, LINQS)}`, line, 'CS1061'); return linq(o, name, args, line); }
      if (typeof o === 'string') { const a = args.map(x => x.v); switch (name) { case 'ToUpper': return o.toUpperCase(); case 'ToLower': return o.toLowerCase(); case 'Trim': return o.trim(); case 'Contains': return o.includes(a[0]); case 'StartsWith': return o.startsWith(a[0]); case 'EndsWith': return o.endsWith(a[0]); case 'Replace': return o.split(a[0]).join(a[1]); case 'Substring': return o.substr(a[0], a[1]); } }
      if (o instanceof Task) throw new Err(`This is a Task that is still running. Put await in front of it before using ${name}.`, line, 'CS1061');
      throw new Err(`A ${typeName(o)} has no method called ${name}.`, line, 'CS1061');
    }
    function member(o, name, line) {
      if (o === null || o === undefined) throw new Err(`This is null, so it has no ${name}.`, line, 'NullReferenceException');
      if (o instanceof Static) { if (o.name === 'Math' && name === 'PI') return D(Math.PI); if (o.name === 'Stage' && name === 'Width') return 900; if (o.name === 'Stage' && name === 'Height') return 500; if (o.name === 'Random' && name === 'Shared') return rng; if (o.name === 'string' && name === 'Empty') return ''; throw new Err(`${o.name} has nothing called ${name}.`, line, 'CS0117'); }
      if (o instanceof Shape) { if (name in PROPS) { const v = latest(o, name); return PROPS[name] === 'double' ? D(v) : v; } throw new Err(METHODS[name] ? `${name} is a method. Call it with (), like .${name}().` : `A ${o.kind} has no property called ${name}.${near(name, Object.keys(PROPS))}`, line, METHODS[name] ? 'CS0428' : 'CS1061'); }
      if (o instanceof List) { if (name === (o.arr ? 'Length' : 'Count')) return o.a.length; if (name === 'Count' || name === 'Length') throw new Err(o.arr ? 'An array uses Length, not Count.' : 'A list uses Count, not Length.', line, 'CS1061'); }
      if (o instanceof Seq && name === 'Count') throw new Err('Here Count is a method, so write Count().', line, 'CS0428'); if (typeof o === 'string' && name === 'Length') return o.length;
      if (o instanceof Task) throw new Err(`This is a Task that is still running. Put await in front of it before using ${name}.`, line, 'CS1061');
      throw new Err(`A ${typeName(o)} has no property called ${name}.`, line, 'CS1061');
    }
    function fmt(v, f) { if (!f || !isNum(v)) return text(v); let m = /^[Ff](\d*)$/.exec(f), d = m ? +(m[1] || 2) : null; if (d === null && (m = /^0(?:\.(0+))?$/.exec(f))) d = (m[1] || '').length; if (d === null && (m = /^[Nn](\d*)$/.exec(f))) return N(v).toLocaleString('en-US', { minimumFractionDigits: +(m[1] || 2), maximumFractionDigits: +(m[1] || 2) }); return d === null ? text(v) : N(v).toFixed(d); }

    function* callFn(f, vals, line) {
      const d = f.d, s = new Scope(f.scope);
      if (d.k === 'lambda') { if (vals.length !== d.params.length) throw new Err(`This rule expects ${d.params.length} value${d.params.length === 1 ? '' : 's'}.`, line, 'CS1593'); d.params.forEach((q, i) => s.add(q, vals[i])); const go = function* () { if (!d.isBlock) { const v = yield* ev(d.body, s); s.close(); return v; } const r = yield* block(d.body, s); s.close(); return r && r.k === 'ret' ? r.v : undefined; }; return d.async ? spawn(go(), line) : yield* go(); }
      const ps = []; for (const q of d.params) ps.push({ name: q.name, type: q.type, def: q.def ? yield* ev(q.def, f.scope) : undefined });
      bind(ps, vals, d.name, line).forEach((v, i) => s.add(ps[i].name, v, ps[i].type)); if (++depth > 400) throw new Err(`${d.name} keeps calling itself without an end.`, line, 'StackOverflowException');
      const go = function* () { const r = yield* exec(d.body, s); s.close(); const want = /^Task<(.*)>$/.exec(d.type)?.[1] ?? (d.async ? 'void' : d.type); if (want === 'void' || (d.type === 'Task' && d.async)) return undefined; if (!r || r.k !== 'ret') throw new Err(`${d.name} promises to return a ${want}, but it ends without return.`, d.line, 'CS0161'); return fit(r.v, want, d.line, `The result of ${d.name}`); };
      try { return d.async ? spawn(go(), line) : yield* go(); } finally { depth--; }
    }
    let depth = 0;

    function math(op, a, b, line) {
      if (op === '+' && (typeof a === 'string' || typeof b === 'string')) return text(a) + text(b); if (op === '==') return same(a, b); if (op === '!=') return !same(a, b);
      if (!isNum(a) || !isNum(b)) throw new Err(a instanceof Task || b instanceof Task ? 'One side is a Task that is still running. Put await in front of it.' : `${op} does not work between ${typeName(a)} and ${typeName(b)}.`, line, 'CS0019');
      const x = N(a), y = N(b), int = isInt(a) && isInt(b);
      switch (op) { case '<': return x < y; case '>': return x > y; case '<=': return x <= y; case '>=': return x >= y; }
      if (int && y === 0 && (op === '/' || op === '%')) throw new Err('You cannot divide a whole number by zero.', line, 'DivideByZeroException');
      const r = op === '+' ? x + y : op === '-' ? x - y : op === '*' ? (int ? Math.imul(x, y) : x * y) : op === '/' ? x / y : x % y; return int ? r | 0 : D(r);
    }
    function* store(e, s, f) {
      if (e.k === 'name') { const c = s.find(e.name); if (!c) throw new Err(`${e.name} cannot be changed.`, e.line, 'CS0131'); if (c.ro) throw new Err(`${e.name} is the foreach variable, so it cannot be replaced. You can still change its properties.`, e.line, 'CS1656'); const v = fit(yield* f(() => c.v), c.type, e.line, e.name); set(c, v); return v; }
      const o = yield* ev(e.obj, s);
      if (e.k === 'member') { if (!(o instanceof Shape)) { member(o, e.name, e.line); throw new Err(`${e.name} can only be read, not changed.`, e.line, 'CS0200'); } const v = yield* f(() => member(o, e.name, e.line)); setProp(o, e.name, v, e.line); return PROPS[e.name] === 'double' ? D(N(v)) : v; }
      const i = fit(yield* ev(e.i, s), 'int', e.line, 'The number in [ ]'); if (!(o instanceof List)) throw new Err('Only a list can be used with [ ].', e.line, 'CS0021'); if (i < 0 || i >= o.a.length) throw new Err(`There is no item ${i}. This list has ${o.a.length} items, numbered from 0.`, e.line, o.arr ? 'IndexOutOfRangeException' : 'ArgumentOutOfRangeException'); const v = yield* f(() => o.a[i]); o.a[i] = v; if (!o.arr) o.ver++; return v;
    }
    function* evArgs(list, s) { const a = []; for (const x of list) a.push({ name: x.name, v: yield* ev(x.e, s) }); return a; }
    function* ev(e, s) {
      tick(e.line);
      switch (e.k) {
        case 'lit': return e.v;
        case 'istr': { let r = ''; for (const q of e.parts) r += typeof q === 'string' ? q : fmt(yield* ev(q.e, s), q.fmt); return r; }
        case 'name': { const c = s.find(e.name); if (!c) { if (STATIC.includes(e.name)) return new Static(e.name); throw new Err(`${e.name} is used before it is created.`, e.line, 'CS0841'); } if (c.unset) throw new Err(`${e.name} has no value yet.`, e.line, 'CS0165'); return c.v; }
        case 'list': { const a = []; for (const x of e.list) a.push(yield* ev(x, s)); if (a.some(x => x instanceof Dbl)) a.forEach((x, i) => { if (isInt(x)) a[i] = D(x); }); return new List(a, e.arr); }
        case 'lambda': return new Fn(e, s);
        case 'member': { const o = yield* ev(e.obj, s); if (e.opt && o === null) return null; return member(o, e.name, e.line); }
        case 'index': { const o = yield* ev(e.obj, s), i = fit(yield* ev(e.i, s), 'int', e.line, 'The number in [ ]'); if (typeof o === 'string' && o[i] !== undefined) return o[i]; if (!(o instanceof List)) throw new Err(o === null ? 'This list is null.' : 'Only a list can be used with [ ].', e.line, 'CS0021'); if (i < 0 || i >= o.a.length) throw new Err(`There is no item ${i}. This list has ${o.a.length} items, numbered from 0.`, e.line, o.arr ? 'IndexOutOfRangeException' : 'ArgumentOutOfRangeException'); return o.a[i]; }
        case 'call': {
          if (e.obj) { const o = yield* ev(e.obj, s); if (e.opt && o === null) return null; return call(o, e.name, yield* evArgs(e.args, s), e.line); }
          const c = s.find(e.name), a = yield* evArgs(e.args, s); if (!c || !(c.v instanceof Fn)) throw new Err(`${e.name} is not a method.`, e.line, 'CS0149'); return yield* callFn(c.v, c.v.d.k === 'lambda' ? a.map(x => x.v) : a, e.line);
        }
        case 'new': {
          if (KINDS.includes(e.type)) { if (e.args.length) throw new Err(`new ${e.type} takes its values in { }, like new ${e.type} { X = 100 }.`, e.line, 'CS1729'); const vals = []; for (const q of e.init || []) vals.push([q, yield* ev(q.e, s)]); const o = make(e.type, e.line); for (const [q, v] of vals) setProp(o, q.name, v, q.line, true); return o; }
          if (/^List</.test(e.type || '')) { const a = [], el = e.type.slice(5, -1); for (const x of e.list || []) a.push(fit(yield* ev(x, s), el, e.line, 'Each item')); if (e.args.length) { const v = yield* ev(e.args[0].e, s); if (!isInt(v)) a.unshift(...items(v, e.line)); } return new List(a); }
          if (e.type === 'Random') return e.args.length ? new Rng(N(yield* ev(e.args[0].e, s))) : rng;
          if (e.type === 'Shape') throw new Err('Shape is only the shared base. Make a Ball, a Box or a Star.', e.line, 'CS0144'); throw new Err(`I don't know the type ${e.type}.${near(e.type || '', [...KINDS, 'List'])}`, e.line, 'CS0246');
        }
        case 'await': { const v = yield* ev(e.a, s); if (!(v instanceof Task)) throw new Err(`await works on a Task, and this is ${v === undefined ? 'nothing' : 'a ' + typeName(v)}.`, e.line, 'CS1061'); return yield v; }
        case 'un': { const v = yield* ev(e.a, s); if (e.op === '!') return !bool(v, e.line); if (!isNum(v)) throw new Err(`${e.op} needs a number.`, e.line, 'CS0023'); return e.op === '+' ? v : isInt(v) ? -v | 0 : D(-v.v); }
        case 'cast': { const v = yield* ev(e.a, s); if (e.type === 'string') return fit(v, 'string', e.line, 'This'); if (!isNum(v)) throw new Err(`A ${typeName(v)} cannot be turned into ${e.type} this way.`, e.line, 'CS0030'); return e.type === 'int' ? Math.trunc(N(v)) | 0 : D(N(v)); }
        case 'is': { const v = yield* ev(e.a, s), r = v instanceof Shape ? e.type === v.kind || e.type === 'Shape' : typeName(v) === e.type; return e.not ? !r : r; }
        case 'tern': return bool(yield* ev(e.c, s), e.line) ? yield* ev(e.a, s) : yield* ev(e.b, s);
        case 'bin': { if (e.op === '&&') return bool(yield* ev(e.a, s), e.line) && bool(yield* ev(e.b, s), e.line); if (e.op === '||') return bool(yield* ev(e.a, s), e.line) || bool(yield* ev(e.b, s), e.line); const a = yield* ev(e.a, s); if (e.op === '??') return a ?? (yield* ev(e.b, s)); return math(e.op, a, yield* ev(e.b, s), e.line); }
        case 'inc': { let old; const v = yield* store(e.a, s, function* (get) { old = get(); if (!isNum(old)) throw new Err('++ and -- need a number.', e.line, 'CS0023'); return math('+', old, e.d, e.line); }); return e.pre ? v : old; }
        case 'assign': return yield* store(e.a, s, function* (get) { if (e.op === '=') return yield* ev(e.b, s); if (e.op === '??=') return get() ?? (yield* ev(e.b, s)); const was = get(), v = yield* ev(e.b, s); return math(e.op[0], was, v, e.line); });
      }
    }
    function* block(b, s) {
      for (const f of b.list) if (f.k === 'func') s.v.set(f.name, { v: new Fn(f, s), name: f.name });
      for (const x of b.list) { const r = yield* exec(x, s); if (r) return r; }
    }
    function* inner(b, up, prep) { const s = new Scope(up); if (prep) prep(s); const r = b.k === 'block' ? yield* block(b, s) : yield* exec(b, s); s.close(); return r; }
    const mark = line => out.lines.push({ line, n: ++n, t: clock });
    function* exec(x, s) {
      tick(x.line); if (!['block', 'func'].includes(x.k) && !x.quiet) mark(x.line);
      switch (x.k) {
        case 'block': return yield* inner(x, s); case 'func': return; case 'break': return { k: 'brk' }; case 'continue': return { k: 'cont' };
        case 'return': return { k: 'ret', v: x.e ? yield* ev(x.e, s) : undefined };
        case 'decl': for (const d of x.vars) { if (!d.init) { s.add(d.name, null, x.type).unset = true; const c = s.find(d.name); Object.defineProperty(c, 'v', { get() { return this.w; }, set(v) { this.w = v; this.unset = false; } }); c.unset = true; continue; } let v = yield* ev(d.init, s); if (v === undefined) throw new Err(`This gives nothing back, so ${d.name} would be empty.`, d.line, 'CS0815'); if (x.type === 'var' && v === null) throw new Err('var cannot start as null, because C# needs to know the type.', d.line, 'CS0815'); if (x.type.startsWith('List<') && d.init.k === 'new' && !d.init.type) v = new List([]); s.add(d.name, fit(v, x.type, d.line, d.name), x.type === 'var' ? (v instanceof Shape ? v.kind : kindOf(v)) : x.type); } return;
        case 'expr': { const v = yield* ev(x.e, s); if (v instanceof Task && x.e.k === 'call' && !x.quiet) hint(x.line, `Line ${x.line} starts ${x.e.name} but does not wait for it. Add await if the next line should wait.`); return; }
        case 'if': if (bool(yield* ev(x.c, s), x.line)) return yield* inner(x.a, s); if (x.b) return yield* inner(x.b, s); return;
        case 'while': while (bool(yield* ev(x.c, s), x.line)) { const r = yield* inner(x.body, s); if (r?.k === 'brk') break; if (r?.k === 'ret') return r; mark(x.line); } return;
        case 'do': do { const r = yield* inner(x.body, s); if (r?.k === 'brk') break; if (r?.k === 'ret') return r; } while (bool(yield* ev(x.c, s), x.line)); return;
        case 'for': { const q = new Scope(s); if (x.a) { if (x.a.k === 'decl') { for (const d of x.a.vars) { const v = yield* ev(d.init, q); q.add(d.name, fit(v, x.a.type, d.line, d.name), x.a.type === 'var' ? kindOf(v) : x.a.type); } } else yield* ev(x.a.e, q); } while (!x.c || bool(yield* ev(x.c, q), x.line)) { const r = yield* inner(x.body, q); if (r?.k === 'brk') break; if (r?.k === 'ret') return r; for (const y of x.step) yield* ev(y.e, q); mark(x.line); } q.close(); return; }
        case 'foreach': { const list = yield* ev(x.e, s); let first = true; for (const v of items(list, x.line)) { tick(x.line); if (!first) mark(x.line); first = false; const r = yield* inner(x.body, s, q => { q.add(x.name, v).ro = true; }); if (r?.k === 'brk') break; if (r?.k === 'ret') return r; } return; }
      }
    }

    try {
      const ast = parse(src); check(ast);
      const main = spawn((function* () { const s = new Scope(null); const r = yield* block(ast, s); return r; })(), 1); main.seen = true;
      while (queue.length) {
        let i = 0; for (let j = 1; j < queue.length; j++) if (queue[j].t < queue[i].t || (queue[j].t === queue[i].t && queue[j].o < queue[i].o)) i = j;
        const [q] = queue.splice(i, 1); if (q.t > LIMIT.seconds) { out.cut = true; break; } clock = Math.max(clock, q.t); q.fn();
      }
      const failed = tasks.find(t => t.err && !t.passed); if (failed) throw failed.err;
      out.ok = true;
    } catch (e) {
      if (!(e instanceof Err)) { if (e instanceof RangeError) e = new Err('This code calls itself without an end.', 0); else throw e; }
      out.error = { text: e.message, line: e.line || 0, code: e.code || '' };
    }
    out.total = out.cut ? LIMIT.seconds : Math.max(clock, ...out.motions.map(m => m.t1), 0); return out;
  }
  return { run, trackAt, lex, METHODS, PROPS, KINDS, START, LIMIT };
})();
if (typeof module !== 'undefined') module.exports = { CS };
