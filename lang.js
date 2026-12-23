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
  const LATER = { struct: 'Your own structs', namespace: 'Namespaces', lock: 'lock', yield: 'yield', delegate: 'Your own delegates', event: 'Events with the event keyword', goto: 'goto' };
  const WORDS = new Set('if else for foreach while do return break continue new await async var true false null in is static void int double string bool this base throw try catch finally switch case default class interface enum public private protected internal readonly override virtual abstract const out ref'.split(' '));
  const BUILTIN = /^(var|void|int|double|string|bool)$/, strip = t => t.replace(/\?$/, '').replace(/<.*$/, '');
  const generics = t => { const m = /^[^<]*<(.*)>\??$/.exec(t); if (!m) return []; const r = []; let d = 0, c = ''; for (const x of m[1]) { if (x === '<') d++; if (x === '>') d--; if (x === ',' && !d) { r.push(c.trim()); c = ''; } else c += x; } return [...r, c.trim()]; };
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
    // plain: inside a pattern, where a ? belongs to the choice that follows.
    function type(plain) {
      const t = cur(); if (t.k !== 'id' || (WORDS.has(t.v) && !BUILTIN.test(t.v))) return null;
      p++; let s = t.v;
      if (at('<')) { p++; const g = []; do { const x = type(); if (!x) return null; g.push(x); } while (eat(',')); if (!eat('>')) return null; s += `<${g.join(', ')}>`; }
      if (at('?') && !plain) { const a = T[p + 1], b = T[p + 2]; if ((a.k === 'id' && ['=', ';', ',', ')', '(', '{', '=>', 'in'].includes(b?.v)) || (a.k === 'op' && ['>', ',', ')'].includes(a.v))) { p++; if (/^(int|double|bool)$/.test(s)) s += '?'; } }
      while (at('[') && T[p + 1].v === ']') { p += 2; s += '[]'; }
      return s;
    }
    const attempt = f => { const s = p, r = f(); if (!r) p = s; return r; };

    function params() {
      need('('); const ps = [];
      if (!at(')')) do { if (at('out') || at('ref')) throw new Err('Your own out and ref parameters are not part of this playground. Return a value instead.', cur().line); const ty = type(); if (!ty) throw new Err('A parameter needs a type and a name, like Ball who.', cur().line, 'CS1001'); const nm = name('a parameter name'); ps.push({ type: ty, name: nm, def: eat('=') ? expr() : null }); } while (eat(','));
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
    // What follows a method's name and brackets: { ... } or => something;
    function code(as, ty, line, own) {
      const mode = as || (ty === 'void' ? 'CS4033' : 'CS4032');
      if (as && !/^(Task(<.*>)?|void)$/.test(ty)) throw new Err(`An async method returns Task, not ${ty}.`, line, 'CS1983');
      if (eat('=>')) { const l = cur().line, e = body(mode, expr); need(';'); return { k: e.k !== 'throw' && !(/^(void|Task)$/.test(ty) && (as || ty === 'void')) ? 'return' : 'expr', e, line: own ? l : line, quiet: !own }; }
      return at('{') ? body(mode, block) : null;
    }
    const words = list => { const m = {}; while (cur().k === 'id' && list.includes(cur().v)) { m[cur().v] = true; p++; } return m; };
    const typeParams = () => { const g = []; if (eat('<')) { do g.push(name('a type name')); while (eat(',')); need('>'); } return g; };
    const where = () => { if (at('where') && T[p + 1].k === 'id') while (!at('{') && !at(';') && !at('=>') && cur().k !== 'eof') p++; };
    const generic = new Set();
    function typeDecl() {
      const s0 = p, line = cur().line, m = words(['public', 'internal', 'private', 'protected', 'sealed', 'abstract', 'static', 'partial', 'file']), kind = cur().v;
      if (cur().k !== 'id' || !/^(class|interface|record|enum)$/.test(kind) || T[p + 1].k !== 'id') { p = s0; return null; }
      p++; if (kind === 'record') { if (at('struct')) throw new Err('record struct is not part of this playground. A plain record works.', line); eat('class'); }
      const nm = name('a name'), d = { k: 'type', kind, name: nm, line, abstract: !!m.abstract, static: !!m.static, bases: [], baseArgs: null, primary: null, members: [] };
      if (KINDS.includes(nm) || nm === 'Shape') throw new Err(`${nm} is already a shape in this playground. Pick another name.`, line, 'CS0101');
      if (kind === 'enum') { need('{'); d.values = []; let v = 0; while (!at('}')) { const n = name('a name'); if (eat('=')) { const e = cur(); if (!isInt(e.v)) throw new Err('An enum value needs a whole number.', e.line, 'CS0266'); v = e.v; p++; } d.values.push({ enum: d, name: n, n: v++ }); if (!eat(',')) break; } need('}'); eat(';'); return d; }
      typeParams().forEach(g => generic.add(g)); if (at('(')) d.primary = params();
      if (eat(':')) do { const l = cur().line, b = type(); if (!b) throw new Err('A type name is missing after the colon.', l, 'CS1001'); d.bases.push(b); if (at('(')) d.baseArgs = body('CS4033', args); } while (eat(','));
      where(); if (kind === 'record') for (const q of d.primary || []) d.members.push({ k: 'prop', name: q.name, type: q.type, access: 'public', auto: true, setter: 'init', line, positional: true });
      if (!eat(';')) { need('{', 'after ' + nm); while (!at('}')) { if (cur().k === 'eof') throw new Err(`${nm} opens with a { that is never closed.`, line, 'CS1513'); member(d); } p++; eat(';'); }
      const seen = new Map(); for (const x of d.members) { if (x.k === 'ctor') continue; const o = seen.get(x.name); if (o && !(o.k === 'method' && x.k === 'method')) throw new Err(`${nm} already has something called ${x.name}.`, x.line, 'CS0102'); if (o && o.params.length === x.params.length && o.params.every((q, i) => q.type === x.params[i].type)) throw new Err(`${nm} already has this ${x.name} method.`, x.line, 'CS0111'); if (x.name === nm) throw new Err('A member cannot have the same name as its class.', x.line, 'CS0542'); seen.set(x.name, x); }
      return d;
    }
    function member(d) {
      const line = cur().line; if (at('[')) throw new Err('Attributes in [ ] are real C#, but this playground does not cover them.', line);
      const m = words(['public', 'private', 'protected', 'internal', 'static', 'readonly', 'async', 'virtual', 'override', 'abstract', 'sealed', 'const', 'required', 'new', 'partial']), access = ['public', 'private', 'protected', 'internal'].find(a => m[a]) || (d.kind === 'interface' ? 'public' : 'private');
      const base = { access, static: !!(m.static || m.const), line };
      if (LATER[cur().v]) throw new Err(`${LATER[cur().v]} cannot be used in this playground.`, line); if (['class', 'interface', 'enum'].includes(cur().v)) throw new Err('Write this type on its own, not inside another type.', line);
      if (at(d.name) && T[p + 1].v === '(') {
        p++; const ps = params(); let to = null, a = null; if (eat(':')) { to = cur().v; if (!eat('base') && !eat('this')) throw new Err('After the : of a constructor comes base or this.', line, 'CS1018'); a = body('CS4033', args); }
        const b = code(false, 'void', line, true); if (!b) need('{'); return d.members.push({ ...base, k: 'ctor', name: d.name, params: ps, to, args: a, body: b });
      }
      const ty = type(); if (!ty) throw new Err(`I did not expect ${show(cur())} inside ${d.name}. Code that runs has to be inside a method.`, cur().line, 'CS1519');
      if (at('(')) throw new Err(`This method has no return type. Write void or Task in front of ${ty}.`, line, 'CS1520');
      const nm = name(`a name after ${ty}`); if (at('<')) typeParams().forEach(g => generic.add(g));
      if (at('(')) {
        const ps = params(); where(); let b = null; if (at(';')) { if (d.kind !== 'interface' && !m.abstract) throw new Err(`${nm} has no body. Add { } with the steps.`, line, 'CS0501'); p++; } else { b = code(!!m.async, ty, line, true); if (!b) need('{'); }
        return d.members.push({ ...base, k: 'method', name: nm, params: ps, type: ty, async: !!m.async, body: b, abstract: !b, override: !!m.override });
      }
      const pr = { ...base, k: 'prop', name: nm, type: ty, required: !!m.required, abstract: !!m.abstract || (d.kind === 'interface') };
      if (eat('=>')) { const e = body('CS4032', expr); need(';'); return d.members.push({ ...pr, abstract: false, get: { k: 'return', e, line, quiet: true } }); }
      if (eat('{')) {
        let auto = false; while (!at('}')) {
          const a = words(['private', 'protected', 'internal']), w = cur().v; if (!eat('get') && !eat('set') && !eat('init')) throw new Err('A property has get and set in its { }, like { get; set; }.', cur().line, 'CS1014');
          if (w !== 'get') { pr.setter = w; pr.setAccess = Object.keys(a)[0]; }
          if (eat(';')) auto = true; else if (eat('=>')) { const l = cur().line, e = body('CS4033', expr); need(';'); pr[w === 'get' ? 'get' : 'set'] = { k: w === 'get' ? 'return' : 'expr', e, line: l, quiet: true }; } else { if (!at('{')) need(';'); pr[w === 'get' ? 'get' : 'set'] = body('CS4033', block); }
        } p++;
        if (d.kind === 'interface') pr.abstract = !pr.get; else if (!m.abstract) pr.auto = auto; if (eat('=')) { pr.init = body('CS4033', expr); need(';'); } return d.members.push(pr);
      }
      let n = nm, l = line; for (;;) { d.members.push({ ...base, k: 'field', name: n, type: ty, readonly: !!m.readonly, const: !!m.const, init: eat('=') ? body('CS4033', expr) : null, line: l }); if (!eat(',')) break; l = cur().line; n = name('a name'); }
      if (d.kind === 'interface') throw new Err('An interface cannot have fields. Use a property with { get; }.', line, 'CS0525'); need(';');
    }
    function func() {
      const line = cur().line;
      return attempt(() => {
        eat('static'); const as = !!eat('async'), ty = type(); if (!ty || cur().k !== 'id' || T[p + 1].v !== '(' || WORDS.has(cur().v)) return null;
        const nm = cur().v; p++; const ps = params(), b = code(as, ty, line, false); if (!b) return null;
        return { k: 'func', name: nm, params: ps, body: b, async: as, type: ty, line };
      });
    }
    const simple = () => { const line = cur().line, e = expr(); if (!['assign', 'call', 'inc', 'await', 'new', 'throw'].includes(e.k)) throw new Err('This line does nothing on its own. Did you forget = or ()?', line, 'CS0201'); return { k: 'expr', e, line }; };
    function stmt() {
      const t = cur(), line = t.line;
      if (at('{')) return block();
      if (eat(';')) return { k: 'block', list: [], line };
      if (t.k === 'id') {
        if (LATER[t.v] && T[p + 1].v !== '=' && T[p + 1].v !== '.') throw new Err(`${LATER[t.v]} are real C#, but this playground does not cover that yet.`.replace(/^(\S+ ?(and catch)?) are/, (m, a) => (/s$/.test(LATER[t.v]) && t.v !== 'switch' ? m : a.trim() + ' is')), line);
        if (/^(public|private|protected|internal)$/.test(t.v)) throw new Err(`${t.v} belongs inside a class. Leave it out here.`, line, 'CS0106');
        if (/^(class|interface|enum)$/.test(t.v)) throw new Err('A class or interface goes at the bottom, on its own, not inside other code.', line);
        if (t.v === 'using' && T[p + 1].v === '(') throw new Err('Write using var x = ...; here, without the brackets.', line);
        if (t.v === 'using' && T[p + 1].k === 'id' && T[p + 2]?.k === 'id') { p++; const d = decl(';'); if (d) return { ...d, using: true }; }
        if (eat('const')) { const d = decl(';'); if (!d) throw new Err('const needs a type, a name and a value.', line, 'CS1001'); return { ...d, const: true }; }
        if (eat('throw')) { const e = at(';') ? null : expr(); need(';'); return { k: 'throw', e, line }; }
        if (eat('try')) {
          const b = block(), cs = []; let fin = null;
          while (at('catch')) { const l = cur().line; p++; let ty = null, n = null, w = null; if (eat('(')) { ty = type(); if (!ty) throw new Err('catch needs a type, like catch (Exception ex).', l, 'CS1001'); if (!at(')')) n = name('a name'); need(')'); } if (eat('when')) { need('('); w = expr(); need(')'); } cs.push({ type: ty, name: n, when: w, body: block(), line: l }); }
          if (eat('finally')) fin = block(); if (!cs.length && !fin) throw new Err('try needs a catch or a finally after it.', line, 'CS1524'); return { k: 'try', body: b, catches: cs, fin, line };
        }
        if (at('switch')) {
          p++; need('(', 'after switch'); const e = expr(); need(')'); need('{'); const parts = [];
          while (!at('}')) { const pats = [], l = cur().line; while (at('case') || at('default')) { if (eat('default')) { pats.push({ pat: { k: 'any' } }); need(':'); } else { p++; const pat = pattern(), w = eat('when') ? expr() : null; pats.push({ pat, when: w }); need(':'); } } if (!pats.length) throw new Err('Inside switch, every part starts with case or default.', l, 'CS1003'); const list = []; while (!at('case') && !at('default') && !at('}')) { if (cur().k === 'eof') need('}'); list.push(stmt()); } if (!list.length || !/^(break|return|throw|continue)$/.test(list.at(-1).k === 'block' ? list.at(-1).list.at(-1)?.k : list.at(-1).k)) throw new Err('This case has to end with break; or return.', l, 'CS8070'); parts.push({ pats, body: { k: 'block', list, line: l } }); }
          p++; return { k: 'sw', a: e, parts, line };
        }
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
      if (at('throw') && cur().k === 'id') { const line = cur().line; p++; return { k: 'throw', e: expr(), line }; }
      const l = lambda(); if (l) { l.isBlock = l.body.k === 'block'; return l; }
      const a = tern(), t = cur();
      if (t.k === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '??='].includes(t.v)) { p++; if (!['name', 'member', 'index'].includes(a.k)) throw new Err('The left side of = must be a variable or a property.', t.line, 'CS0131'); return { k: 'assign', op: t.v, a, b: expr(), line: a.line }; }
      return a;
    }
    function tern() { const c = coal(); if (at('?') && cur().k === 'op') { const line = cur().line; p++; const a = expr(); need(':', 'in this ? : choice'); return { k: 'tern', c, a, b: expr(), line }; } return c; }
    const mul = bin(() => choose(), ['*', '/', '%']), add = bin(mul, ['+', '-']), rel0 = bin(add, ['<', '>', '<=', '>=']);
    const rel = () => { let a = rel0(); if (at('is')) { const line = cur().line; p++; a = { k: 'is', a, pat: pattern(), line }; } return a; };
    // Patterns: what comes after is, case, and before => in a switch.
    function pattern() { let a = patAnd(); while (at('or')) { p++; a = { k: 'or', a, b: patAnd() }; } return a; }
    function patAnd() { let a = patOne(); while (at('and')) { p++; a = { k: 'and', a, b: patOne() }; } return a; }
    function patOne() {
      const t = cur(); if (at('not')) { p++; return { k: 'not', a: patOne() }; }
      if (t.k === 'op' && ['<', '>', '<=', '>='].includes(t.v)) { p++; return { k: 'cmp', op: t.v, e: add(), line: t.line }; }
      if (t.k === 'op' && t.v === '(') { p++; const a = pattern(); need(')'); return a; } if (at('_')) { p++; return { k: 'any' }; }
      if (at('{') || at('[')) throw new Err('This kind of pattern is not part of this playground.', t.line);
      if (t.k === 'id' && !/^(true|false|null)$/.test(t.v)) { const s0 = p, ty = type(true); if (ty && !at('.')) { const n = cur(); if (n.k === 'id' && !WORDS.has(n.v) && !/^(and|or|when)$/.test(n.v)) { p++; return { k: 'type', type: ty, name: n.v, line: t.line }; } return { k: 'type', type: ty, line: t.line }; } p = s0; }
      return { k: 'val', e: add(), line: t.line };
    }
    const eq = bin(rel, ['==', '!=']), and = bin(eq, ['&&']), or = bin(and, ['||']);
    function coal() { const a = or(); if (at('??')) { const line = cur().line; p++; return { k: 'bin', op: '??', a, b: at('throw') ? expr() : coal(), line }; } return a; }
    function choose() {
      let e = unary();
      for (;;) {
        const line = cur().line;
        if (at('switch') && T[p + 1].v === '{') { p += 2; const arms = []; while (!at('}')) { const l = cur().line, pat = pattern(), w = eat('when') ? expr() : null; need('=>', 'in this switch'); arms.push({ pat, when: w, e: expr(), line: l }); if (!eat(',')) break; } need('}'); e = { k: 'switch', a: e, arms, line }; }
        else if (cur().k === 'id' && at('with') && T[p + 1].v === '{') { p += 2; const init = []; while (!at('}')) { const l = cur().line, n = name('a property name'); need('=', 'after ' + n); init.push({ name: n, e: expr(), line: l }); if (!eat(',')) break; } need('}'); e = { k: 'with', a: e, init, line }; }
        else return e;
      }
    }
    function unary() {
      const t = cur();
      if (t.k === 'op' && ['!', '-', '+'].includes(t.v)) { p++; return { k: 'un', op: t.v, a: unary(), line: t.line }; }
      if (t.k === 'op' && (t.v === '++' || t.v === '--')) { p++; return { k: 'inc', d: t.v === '++' ? 1 : -1, pre: true, a: unary(), line: t.line }; }
      if (at('await') && t.k === 'id') { p++; if (asyncs.at(-1) !== true) throw new Err('await only works inside an async method. Add async in front, like async Task Dance().', t.line, asyncs.at(-1)); return { k: 'await', a: unary(), line: t.line }; }
      if (at('(') && T[p + 1].k === 'id' && /^(int|double|string)$/.test(T[p + 1].v) && T[p + 2].v === ')') { const ty = T[p + 1].v; p += 3; return { k: 'cast', type: ty, a: unary(), line: t.line }; }
      return post();
    }
    function args() { const a = [], line = cur().line; need('('); if (!at(')')) do { let nm = null; if (cur().k === 'id' && T[p + 1].v === ':' && T[p + 1].k === 'op') { nm = cur().v; p += 2; } if (at('out')) { p++; const l = cur().line, ty = T[p + 1].k === 'id' ? type() : null, n = name('a name after out'); a.push({ name: nm, out: n, decl: !!ty, line: l, e: { k: 'lit', v: null, line: l } }); } else a.push({ name: nm, e: expr() }); } while (eat(',')); need(')'); a.line = line; return a; }
    function post() {
      let e = prim();
      for (;;) {
        const t = cur(); if (t.k !== 'op') return e;
        if (t.v === '.' || t.v === '?.') { p++; const line = cur().line, n = cur().k === 'id' ? (p++, T[p - 1].v) : name('a name after the dot'); let gen = null; if (at('<')) attempt(() => { p++; const g = []; do { const x = type(); if (!x) return null; g.push(x); } while (eat(',')); if (!eat('>') || !at('(')) return null; gen = g; return true; }); e = at('(') ? { k: 'call', obj: e, name: n, gen, args: args(), opt: t.v === '?.', line } : { k: 'member', obj: e, name: n, opt: t.v === '?.', line }; }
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
        if (t.v === 'this') return { k: 'this', line }; if (t.v === 'base') { if (!at('.')) throw new Err('base needs a dot and a name after it.', line, 'CS0175'); return { k: 'base', line }; }
        if (t.v === 'nameof' && at('(')) { p++; const e = expr(); need(')'); return { k: 'lit', v: e.name || '', line }; }
        if (t.v === 'new') {
          if (at('[')) { p++; need(']'); need('{'); return { k: 'list', arr: true, list: items('}'), line }; }
          const ty = at('(') || at('{') ? null : type(); if (ty === null && !at('(')) throw new Err('new needs a type, like new Ball().', line, 'CS1526');
          const a = at('(') ? args() : null; let init = null, list = null;
          if (ty && ty.endsWith('[]')) { need('{'); return { k: 'list', arr: true, list: items('}'), line }; }
          if (eat('{')) {
            if (ty && ty.startsWith('List')) list = items('}'); else if (ty ? ty.startsWith('Dictionary') : at('[')) { list = []; while (!at('}')) { let key; if (eat('[')) { key = expr(); need(']'); need('='); list.push([key, expr()]); } else { need('{'); key = expr(); need(','); list.push([key, expr()]); need('}'); } if (!eat(',')) break; } need('}'); }
            else { init = []; while (!at('}')) { const l = cur().line, n = name('a property name'); need('=', 'after ' + n); init.push({ name: n, e: expr(), line: l }); if (!eat(',') && !at('}')) throw new Err(`A comma is missing after ${n}.`, T[p - 1].line, 'CS1003'); } p++; }
          } else if (!a) throw new Err(`new ${ty} needs () or { } after it.`, line, 'CS1526');
          return { k: 'new', type: ty, args: a || [], init, list, line };
        }
        if (!WORDS.has(t.v) || /^(int|double|string)$/.test(t.v)) return { k: 'name', name: t.v, line };
      }
      p--; if (t.k === 'eof' || at(';') || at(')') || at('}')) throw new Err('Something is missing here. The line is not finished.', (T[p - 1] || t).line, 'CS1525');
      throw new Err(`I did not expect ${show(t)} here.`, line, 'CS1525');
    }
    const list = [], types = []; let start = null;
    while (cur().k !== 'eof') { const from = cur().pos, d = typeDecl(); if (d) { start ??= from; types.push(d); continue; } if (types.length) throw new Err('The main code comes first. Move this line above your classes.', cur().line, 'CS8803'); list.push(stmt()); }
    return { k: 'block', list, line: 1, types, generic, start };
  }

  // ---------- names: caught before anything runs, like the compiler does ----------
  const STATIC = ['Console', 'Math', 'Task', 'Random', 'Enumerable', 'Stage', 'string', 'int', 'double'];
  // The everyday exceptions, written in C# and read by the parser above.
  const PRELUDE = `class Exception { public string Message { get; } public Exception InnerException { get; } public Exception(string message = null, Exception innerException = null) { Message = message ?? $"Exception of type 'System.{GetType().Name}' was thrown."; InnerException = innerException; } }
${[['InvalidOperationException', 'Operation is not valid due to the current state of the object.'], ['NotImplementedException', 'The method or operation is not implemented.'], ['NotSupportedException', 'Specified method is not supported.'], ['KeyNotFoundException', 'The given key was not present in the dictionary.'], ['UnauthorizedAccessException', 'Attempted to perform an unauthorized operation.'], ['TimeoutException', 'The operation has timed out.'], ['NullReferenceException', 'Object reference not set to an instance of an object.'], ['ArithmeticException', 'Overflow or underflow in the arithmetic operation.'], ['IndexOutOfRangeException', 'Index was outside the bounds of the array.'], ['FormatException', 'One of the identified items was in an invalid format.']].map(([n, m]) => `class ${n} : Exception { public ${n}(string message = null, Exception innerException = null) : base(message ?? "${m}", innerException) { } }`).join('\n')}
class DivideByZeroException : ArithmeticException { public DivideByZeroException(string message = null) : base(message ?? "Attempted to divide by zero.") { } }
class ArgumentException : Exception { public string ParamName { get; } public ArgumentException(string message = null, string paramName = null) : base((message ?? "Value does not fall within the expected range.") + (paramName == null ? "" : $" (Parameter '{paramName}')")) { ParamName = paramName; } }
class ArgumentNullException : ArgumentException { public ArgumentNullException(string paramName = null, string message = null) : base(message ?? "Value cannot be null.", paramName) { } }
class ArgumentOutOfRangeException : ArgumentException { public ArgumentOutOfRangeException(string paramName = null, string message = null) : base(message ?? "Specified argument was out of the range of valid values.", paramName) { } }
interface IDisposable { void Dispose(); }`;
  let known = null; const prelude = () => (known ??= link(parse(PRELUDE).types.map(t => ({ ...t, native: true })), new Map()));
  // Puts the types in one map and connects each one to its base class and interfaces.
  function link(list, from) {
    const all = new Map(from); for (const t of list) { if (all.has(t.name) && !all.get(t.name).native) throw new Err(`There are two types called ${t.name}.`, t.line, 'CS0101'); all.set(t.name, t); }
    for (const t of list) { t.base = null; t.ifaces = []; for (const b of t.bases) { const u = all.get(strip(b)); if (!u) { if (KINDS.includes(b) || b === 'Shape') throw new Err(`${b} cannot be a base class here. Give your class a ${b === 'Shape' ? 'Ball' : b} as a field instead.`, t.line, 'CS0509'); throw new Err(`I don't know the type ${b}.${near(b, [...all.keys()])}`, t.line, 'CS0246'); } if (u.kind === 'interface') t.ifaces.push(u); else if (t.kind === 'interface') throw new Err(`${u.name} is not an interface.`, t.line, 'CS0527'); else if (t.base) throw new Err('A class can have only one base class. Interfaces can be many.', t.line, 'CS1721'); else t.base = u; } }
    for (const t of list) for (let b = t.base, i = 0; b; b = b.base) if (b === t || ++i > 50) throw new Err(`${t.name} cannot be its own base.`, t.line, 'CS0146'); return all;
  }
  const isA = (t, u) => { for (let x = t; x; x = x.base) if (x === u || x.ifaces?.some(i => isA(i, u))) return true; return false; };
  const look = (t, n, args) => { for (let x = t; x; x = x.base) { const all = x.members.filter(m => m.name === n && m.k !== 'ctor'), m = all.find(q => q.k !== 'method' || args === undefined || (args <= q.params.length && args >= q.params.filter(z => !z.def).length)) || all[0]; if (m) return { m, t: x }; } for (let x = t; x; x = x.base) for (const i of x.ifaces || []) { const r = look(i, n, args); if (r) return r; } return null; };
  function near(w, all) {
    const dist = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let q = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, q + (a[i - 1] === b[j - 1] ? 0 : 1)); q = t; } } return d[b.length]; };
    const best = all.map(x => [x, x.toLowerCase() === w.toLowerCase() ? 0 : dist(w, x)]).sort((a, b) => a[1] - b[1])[0]; return best && best[1] <= Math.max(1, w.length / 3) ? ` Did you mean ${best[0]}?` : '';
  }
  function check(root, types) {
    let top = null, inside = false;
    const lost = n => { if (inside && top.has(n)) throw new Err(`${n} belongs to the main code at the top. A class cannot see it, so pass it in.`, inside, 'CS8801'); };
    const names = s => { const a = []; for (; s; s = s.up) a.push(...s.v.keys()); return a; };
    const find = (s, n) => { for (; s; s = s.up) if (s.v.has(n)) return s.v.get(n); };
    const scope = (up, fn) => ({ v: new Map(), up, fn: fn || !up });
    const declare = (s, n, line, kind = 'var') => { for (let q = s; q; q = q.up) { if (q.v.has(n)) throw new Err(`The name ${n} is already used here. Pick another name.`, line, q === s ? 'CS0128' : 'CS0136'); if (q.fn) break; } s.v.set(n, { kind }); };
    const use = (s, n, line) => { const f = find(s, n); if (f) return f; if (STATIC.includes(n) || types.has(n)) return { kind: 'static' }; if (inside) { inside = line; lost(n); } if (KINDS.includes(n) || n === 'List') throw new Err(`${n} is a type. To make one, write new ${n === 'List' ? 'List<Ball>()' : n + '()'}.`, line, 'CS0119'); throw new Err(`There is nothing called ${n} here.${near(n, [...names(s), ...STATIC])}`, line, 'CS0103'); };
    function go(n, s) {
      if (!n) return;
      switch (n.k) {
        case 'this': case 'base': if (!inside) throw new Err(`${n.k} only works inside a class.`, n.line, 'CS0026'); return;
        case 'is': go(n.a, s); return pat(n.pat, s);
        case 'switch': go(n.a, s); return n.arms.forEach(a => { const q = scope(s); pat(a.pat, q); go(a.when, q); go(a.e, q); });
        case 'sw': go(n.a, s); return n.parts.forEach(a => { const q = scope(s); a.pats.forEach(x => { pat(x.pat, q); go(x.when, q); }); go(a.body, q); });
        case 'with': go(n.a, s); return n.init.forEach(x => go(x.e, s));
        case 'try': go(n.body, s); n.catches.forEach(c => { const q = scope(s); if (c.name) declare(q, c.name, c.line); if (c.type && !types.has(strip(c.type))) throw new Err(`I don't know the type ${c.type}.${near(c.type, [...types.keys()])}`, c.line, 'CS0246'); go(c.when, q); go(c.body, q); }); return go(n.fin, s);
        case 'block': { const q = n === root ? s : scope(s); for (const f of n.list) if (f.k === 'func') declare(q, f.name, f.line, 'func'); n.list.forEach(x => go(x, q)); return; }
        case 'decl': for (const v of n.vars) { go(v.init, s); declare(s, v.name, v.line, n.const ? 'const' : 'var'); } return;
        case 'func': { const q = scope(s, true); n.params.forEach(a => { go(a.def, q); declare(q, a.name, n.line); }); return go(n.body, q); }
        case 'lambda': { const q = scope(s, true); n.params.forEach(a => a !== '_' && declare(q, a, n.line)); return go(n.body, q); }
        case 'for': { const q = scope(s); go(n.a, q); go(n.c, q); n.step.forEach(x => go(x, q)); return go(n.body, scope(q)); }
        case 'foreach': { go(n.e, s); const q = scope(s); declare(q, n.name, n.line, 'each'); return go(n.body, q); }
        case 'assign': case 'inc': if (n.a.k === 'name' && find(s, n.a.name)?.kind === 'const') throw new Err(`${n.a.name} is a const, so it can never change.`, n.line, 'CS0131'); if (n.a.k === 'name' && find(s, n.a.name)?.kind === 'each') throw new Err(`${n.a.name} is the foreach variable, so it cannot be replaced. You can still change its properties.`, n.line, 'CS1656'); go(n.a, s); return go(n.b, s);
        case 'tern': go(n.c, s); go(n.a, s); return go(n.b, s);
        case 'if': go(n.c, s); go(n.a, scope(s)); return go(n.b, scope(s));
        case 'while': case 'do': go(n.c, s); return go(n.body, scope(s));
        case 'name': if (use(s, n.name, n.line).kind === 'func') throw new Err(`${n.name} is a method. Call it with (), like ${n.name}().`, n.line, 'CS0428'); return;
        case 'call':
          if (n.obj) go(n.obj, s); else if (!find(s, n.name)) { if (inside) { inside = n.line; lost(n.name); } const m = names(s).filter(x => find(s, x).kind === 'func'); if (METHODS[n.name]) throw new Err(`${n.name} belongs to a shape. Write its name first, like ball.${n.name}().`, n.line, 'CS0103'); throw new Err(`There is no method called ${n.name} here.${near(n.name, m)}`, n.line, 'CS0103'); }
          return n.args.forEach(a => (a.out ? (a.decl ? declare(s, a.out, a.line) : use(s, a.out, a.line)) : go(a.e, s)));
        case 'new': { const t = types.get(strip(n.type || '')); if (t && (t.kind === 'interface' || t.abstract)) throw new Err(`${t.name} is ${t.kind === 'interface' ? 'an interface' : 'abstract'}, so it cannot be made with new. Make a class that ${t.kind === 'interface' ? 'promises it' : 'builds on it'}.`, n.line, 'CS0144'); } n.args.forEach(a => go(a.e, s)); (n.list || []).forEach(x => (Array.isArray(x) ? x.forEach(y => go(y, s)) : go(x, s))); return (n.init || []).forEach(x => go(x.e, s));
        case 'list': return n.list.forEach(x => go(x, s));
        case 'istr': return n.parts.forEach(x => typeof x !== 'string' && go(x.e, s));
        default: for (const key of ['e', 'a', 'b', 'c', 'obj', 'i']) if (n[key] && n[key].k) go(n[key], s);
      }
    }
    function pat(x, s) { if (x.name) declare(s, x.name, x.line); for (const k of ['a', 'b']) if (x[k]) pat(x[k], s); if (x.e) go(x.e, s); if (x.k === 'type' && !x.name && !types.has(strip(x.type)) && !KINDS.includes(x.type) && !BUILTIN.test(x.type) && x.type !== 'Shape' && !/[<[]/.test(x.type)) use(s, x.type, x.line); }
    const q0 = scope(null); go({ ...root, k: 'top' }, q0); root.list.forEach(f => f.k === 'func' && declare(q0, f.name, f.line, 'func')); root.list.forEach(x => go(x, q0)); top = q0.v;
    for (const t of root.types) {
      inside = t.line; if (t.kind === 'enum') continue; const c = { v: new Map([['this', { kind: 'var' }]]), up: null, fn: true };
      for (let x = t; x; x = x.base) { for (const m of x.members) if (m.k !== 'ctor' && !c.v.has(m.name)) c.v.set(m.name, { kind: m.k === 'method' ? 'func' : m.const ? 'const' : 'var' }); if (x.kind === 'interface') break; } if (t.kind !== 'record') for (const q of t.primary || []) c.v.set(q.name, { kind: 'var' });
      c.v.set('GetType', { kind: 'func' }); c.v.set('ToString', { kind: 'func' }); (t.baseArgs || []).forEach(a => { const q = scope(c, true); (t.primary || []).forEach(x => q.v.set(x.name, { kind: 'var' })); go(a.e, q); });
      for (const m of t.members) { go(m.init, c); if (m.k === 'prop') { if (m.get) go(m.get, scope(c, true)); if (m.set) { const q = scope(c, true); q.v.set('value', { kind: 'var' }); go(m.set, q); } } else if (m.params) { const q = scope(c, true); m.params.forEach(a => { go(a.def, q); declare(q, a.name, m.line); }); (m.args || []).forEach(a => go(a.e, q)); go(m.body, q); } }
      if (t.kind === 'interface') continue; const want = new Set(), dig = i => { want.add(i); i.ifaces.forEach(dig); }; for (let x = t; x; x = x.base) x.ifaces.forEach(dig);
      const own = (n, m) => { for (let x = t; x; x = x.base) { const f = x.members.find(q => q.name === n && q.k !== 'ctor' && (q.k === 'method') === (m.k === 'method') && (m.k !== 'method' || q.params.length === m.params.length)); if (f) return f; } };
      for (const i of want) for (const m of i.members) if (m.abstract) { const f = own(m.name, m), like = own(m.name, { k: 'field' }) || t.members.find(q => q.name === m.name); if (!f) throw new Err(`${t.name} promises ${i.name}, but it has no ${m.name}${m.k === 'method' ? '()' : ''}${like ? ' that looks the same' : ''}. Add it, and make it public.`, t.line, 'CS0535'); if (f.access !== 'public') throw new Err(`${m.name} is part of ${i.name}, so it has to be public.`, f.line, 'CS0737'); if (f.type !== m.type && ![...root.generic].some(g => new RegExp(`\\b${g}\\b`).test(m.type))) throw new Err(`${i.name} says ${m.name} gives back ${m.type}, but here it gives back ${f.type}.`, f.line, 'CS0738'); }
      if (!t.abstract) for (let x = t.base; x; x = x.base) for (const m of x.members) if (m.abstract && own(m.name, m)?.abstract) throw new Err(`${t.name} has to fill in ${m.name}, because ${x.name} leaves it open.`, t.line, 'CS0534');
    }
  }

  // ---------- the shapes ----------
  const KINDS = ['Ball', 'Box', 'Star', 'Area'], PROPS = { X: 'double', Y: 'double', Size: 'double', Width: 'double', Height: 'double', Color: 'string', Rotation: 'double', Opacity: 'double', Text: 'string', Icon: 'string' };
  const START = { X: 450, Y: 250, Size: 80, Width: 0, Height: 0, Color: 'gold', Rotation: 0, Opacity: 1, Text: '', Icon: '', Lift: 0 }; // Width and Height follow Size while they are 0
  const METHODS = { MoveTo: [['x', 'double'], ['y', 'double'], ['seconds', 'double', 1]], GrowTo: [['size', 'double'], ['seconds', 'double', .6]], Spin: [['degrees', 'double', 360], ['seconds', 'double', .8]], FadeTo: [['opacity', 'double'], ['seconds', 'double', .6]], Jump: [['height', 'double', 110], ['seconds', 'double', .6]], Copy: [], Remove: [], SendTo: [['target', 'Shape'], ['text', 'string', ''], ['seconds', 'double', .7]], Say: [['text', 'string'], ['seconds', 'double', 1.2]] };
  const EASE = { move: x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2), grow: x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2, jump: x => Math.sin(Math.PI * x), line: x => x };
  const trackAt = (tr, t) => { if (tr.t1 <= tr.t0) return tr.to; const x = Math.max(0, Math.min(1, (t - tr.t0) / (tr.t1 - tr.t0))); return tr.ease === 'jump' ? tr.to * EASE.jump(x) : x === 1 ? tr.to : tr.from + (tr.to - tr.from) * EASE[tr.ease || 'line'](x); };

  class Shape { constructor(id, kind) { this.id = id; this.kind = kind; this.tracks = {}; for (const k in START) this.tracks[k] = [{ n: 0, t0: 0, t1: 0, from: START[k], to: START[k] }]; } }
  class List { constructor(a, arr) { this.a = a; this.arr = arr; this.ver = 0; } }
  class Seq { constructor(make) { this.make = make; } }
  class Rng { constructor(seed) { this.s = seed >>> 0 || 1; } next() { let t = (this.s += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } }
  class Task { constructor() { this.done = false; this.cbs = []; } finish(v, e) { if (this.done) return; this.done = true; this.value = v; this.err = e; const c = this.cbs; this.cbs = []; c.forEach(f => f()); } }
  class Fn { constructor(d, scope) { this.d = d; this.scope = scope; } }
  class Static { constructor(name) { this.name = name; } }
  class Obj { constructor(type) { this.type = type; this.f = new Map(); } }
  class TypeRef { constructor(t) { this.t = t; } }
  class Dict { constructor(kt, vt) { this.kt = kt; this.vt = vt; this.m = new Map(); this.ver = 0; } key(k) { return k instanceof Dbl ? 'd\0' + k.v : k instanceof Obj && k.type.kind === 'record' ? 'r\0' + objText(k) : k; } }
  class Pair { constructor(k, v) { this.Key = k; this.Value = v; } }
  class Group extends Seq { constructor(key, list) { super(() => list[Symbol.iterator]()); this.key = key; } }
  class Out { constructor(set) { this.set = set; } }
  class Services { constructor() { this.l = []; } }
  class Provider { constructor(l, root) { this.l = l; this.root = root || this; this.have = new Map(); this.made = []; } }
  class DiScope { constructor(p) { this.p = p; } }
  const isEnum = v => typeof v === 'object' && v !== null && !!v.enum; let objText = v => v.type.name;

  const typeName = v => (v === null || v === undefined ? 'null' : isInt(v) ? 'int' : v instanceof Dbl ? 'double' : typeof v === 'string' ? 'string' : typeof v === 'boolean' ? 'bool' : v instanceof Shape ? v.kind : v instanceof List ? (v.arr ? 'array' : 'List') : v instanceof Seq ? 'IEnumerable' : v instanceof Task ? 'Task' : v instanceof Fn ? 'lambda' : v instanceof Obj ? v.type.name : isEnum(v) ? v.enum.name : v instanceof Dict ? 'Dictionary' : v instanceof Services ? 'ServiceCollection' : v instanceof Provider ? 'ServiceProvider' : 'object');
  const text = v => (v === null || v === undefined ? '' : v === true ? 'True' : v === false ? 'False' : v instanceof Dbl ? (Number.isFinite(v.v) ? String(v.v) : Number.isNaN(v.v) ? 'NaN' : v.v > 0 ? '∞' : '-∞') : v instanceof Obj ? objText(v) : isEnum(v) ? v.name : v instanceof Pair ? `[${text(v.Key)}, ${text(v.Value)}]` : typeof v === 'object' ? typeName(v) : String(v));
  const same = (a, b) => (isNum(a) && isNum(b) ? N(a) === N(b) : a instanceof Obj && b instanceof Obj && a !== b && a.type.kind === 'record' ? a.type === b.type && [...a.f].every(([k, v]) => same(v, b.f.get(k))) : (a ?? null) === (b ?? null));

  function run(src, { seed = 7 } = {}) {
    const out = { ok: false, error: null, hints: [], lines: [], shapes: [], motions: [], binds: [], prints: [], caught: 0, total: 0, cut: false }; let types = prelude(), generic = new Set();
    let n = 0, clock = 0, steps = 0, order = 0, cells = 0; const queue = [], tasks = [], rng = new Rng(seed);
    const tick = line => { if (++steps > LIMIT.steps) throw new Err('This loop never ends. Check the condition that should stop it.', line); };
    const hint = (line, t) => { if (!out.hints.some(h => h.line === line && h.text === t)) out.hints.push({ line, text: t }); };
    const later = (sec, fn) => queue.push({ t: clock + Math.max(0, sec), o: order++, fn });

    // Coroutines: a method runs until it awaits something unfinished.
    function spawn(gen, line) {
      const task = new Task(); task.line = line; tasks.push(task);
      const step = first => { let w = first; for (;;) { let r; if (w && w.err) w.given = true; try { r = w && w.err ? gen.throw(w.err) : gen.next(w ? w.value : undefined); } catch (e) { return task.finish(undefined, e); } if (r.done) return task.finish(r.value); w = r.value; w.seen = true; if (!w.done) { const x = w; x.cbs.push(() => step(x)); return; } } };
      step(null); return task;
    }
    const sync = gen => { const r = gen.next(); if (!r.done) throw new Err('await is not possible in this spot.', 0, 'CS4034'); return r.value; };

    class Scope {
      constructor(up) { this.up = up; this.v = new Map(); }
      find(k) { for (let s = this; s; s = s.up) { if (s.v.has(k)) return s.v.get(k); if (s instanceof This) return s.find(k); } }
      add(k, v, type) { const c = { v: undefined, type, name: k, id: ++cells }; this.v.set(k, c); set(c, v); return c; }
      close() { for (const c of this.v.values()) if (c.on) out.binds.push({ cell: c.id, name: c.name, shape: null, n: ++n, t: clock }); }
    }
    let quiet = 0; // names inside the class Draw are not shown on the stage
    function set(c, v) { c.v = v; if (c.raw || quiet) return; const s = v instanceof Shape ? v.id : null; if (s !== null || c.on) { c.on = s !== null; out.binds.push({ cell: c.id, name: c.name, shape: s, n: ++n, t: clock }); } }

    function fit(v, type, line, what) {
      if (!type || type === 'var' || type === 'object' || generic.has(type.replace(/(\?|\[\])$/, ''))) return v; if (type.endsWith('?')) { if (v === null) return v; type = type.slice(0, -1); }
      const bad = () => { const has = typeName(v); if (type === 'int' && has === 'double') throw new Err(`${what} is an int (a whole number), but this value is a double. Use (int) in front to cut off the decimals.`, line, 'CS0266'); throw new Err(`${what} needs a ${type}, but this is ${has === 'null' ? 'null' : 'a ' + has}.`, line, 'CS0029'); };
      if (type === 'int') return isInt(v) ? v : bad(); if (type === 'double') return isInt(v) ? D(v) : v instanceof Dbl ? v : bad();
      if (type === 'bool') return typeof v === 'boolean' ? v : bad(); if (type === 'string') return typeof v === 'string' || v === null ? v : bad();
      if (KINDS.includes(type)) return v === null || (v instanceof Shape && v.kind === type) ? v : bad(); if (type === 'Shape') return v === null || v instanceof Shape ? v : bad();
      const own = types.get(strip(type)); if (own) {
        if (own.kind === 'enum') return isEnum(v) && v.enum === own ? v : bad(); if (v === null || (v instanceof Obj && isA(v.type, own))) return v;
        if (own.name === 'IDisposable' && (v instanceof DiScope || v instanceof Provider)) return v;
        if (own.kind === 'interface' && v instanceof Obj) throw new Err(`${what} needs an ${type}, but ${v.type.name} does not promise that. Write class ${v.type.name} : ${type}.`, line, 'CS0266'); return bad();
      }
      if (/^I?(ReadOnly)?Dictionary</.test(type)) return v === null || v instanceof Dict ? v : bad(); if (/^(IServiceCollection|ServiceCollection)$/.test(type)) return v instanceof Services ? v : bad(); if (/^I?ServiceProvider$/.test(type)) return v instanceof Provider ? v : bad(); if (type === 'IServiceScope') return v instanceof DiScope ? v : bad();
      if (/^(List|IEnumerable|IList|ICollection|IReadOnlyList|IReadOnlyCollection|IOrderedEnumerable)</.test(type) || type.endsWith('[]')) return v === null || v instanceof List || (v instanceof Seq && type.startsWith('IEnumerable')) ? v : bad();
      if (/^Task/.test(type)) return v instanceof Task ? v : bad();
      if (/^(Random|Func<|Action|Predicate<)/.test(type)) return v; throw new Err(`I don't know the type ${type}.${near(type, [...KINDS, ...types.keys(), 'Shape', 'int', 'double', 'string', 'bool'])}`, line, 'CS0246');
    }
    const zero = t => (t === 'int' ? 0 : t === 'double' ? D(0) : t === 'bool' ? false : types.get(t)?.kind === 'enum' ? types.get(t).values[0] : null);
    const kindOf = v => { const t = typeName(v); return ['int', 'double', 'bool', 'string'].includes(t) ? t : 'object'; };
    const bool = (v, line) => { if (typeof v !== 'boolean') throw new Err(`This needs to be true or false, but it is ${typeName(v) === 'null' ? 'null' : 'a ' + typeName(v)}. To compare, use == with two equal signs.`, line, 'CS0029'); return v; };

    // Shapes
    const latest = (s, k) => trackAt(s.tracks[k].at(-1), clock);
    function setProp(s, k, v, line, init) {
      if (!(k in PROPS)) throw new Err(`A ${s.kind} has no property called ${k}.${near(k, Object.keys(PROPS))}`, line, init ? 'CS0117' : 'CS1061');
      const val = N(fit(v, PROPS[k], line, k)), tr = { n: ++n, t0: clock, t1: clock, from: init ? val : latest(s, k) || (k === 'Width' || k === 'Height' ? latest(s, 'Size') : latest(s, k)), to: val, line }; if (init) s.tracks[k] = [tr]; else s.tracks[k].push(tr);
    }
    function make(kind, line, from) {
      if (out.shapes.length >= LIMIT.shapes) throw new Err(`That is more than ${LIMIT.shapes} shapes. The stage is full.`, line);
      const s = new Shape(out.shapes.length, kind); s.n = ++n; s.t = clock; s.line = line; out.shapes.push(s);
      for (const k in START) s.tracks[k] = [{ n, t0: clock, t1: clock, from: from ? latest(from, k) : START[k], to: from ? latest(from, k) : START[k] }]; if (kind === 'Area' && !from) for (const [k, v] of [['Width', 300], ['Height', 200], ['Color', 'gray']]) s.tracks[k][0].from = s.tracks[k][0].to = v; return s;
    }
    function shapeCall(s, name, args, line) {
      const spec = METHODS[name]; if (!spec) throw new Err(`A ${s.kind} has no method called ${name}.${near(name, Object.keys(METHODS))}`, line, 'CS1061');
      if (name === 'SendTo' && args.length === 2 && !args[1].name && isNum(args[1].v)) args = [args[0], { ...args[1], name: 'seconds' }]; // SendTo(target, 0.5)
      const v = bind(spec.map(([nm, type, def]) => ({ name: nm, type, def })), args, name, line).map(N);
      if (name === 'SendTo' && !v[0]) throw new Err('SendTo needs a shape to send to, and this is null.', line, 'NullReferenceException');
      if (name === 'Copy') return make(s.kind, line, s);
      if (name === 'Remove') { s.goneAt = { n: ++n, t: clock }; return undefined; }
      const sec = Math.max(0, name === 'MoveTo' || name === 'SendTo' ? v[2] : v[1]), t0 = clock, t1 = clock + sec, add = (k, to, ease) => s.tracks[k].push({ n: ++n, t0, t1, from: latest(s, k), to, ease, line });
      if (name === 'MoveTo') { add('X', v[0], 'move'); add('Y', v[1], 'move'); } else if (name === 'GrowTo') add('Size', v[0], 'grow'); else if (name === 'Spin') add('Rotation', latest(s, 'Rotation') + v[0], 'move'); else if (name === 'FadeTo') add('Opacity', v[0], 'line'); else if (name === 'Jump') add('Lift', v[0], 'jump');
      out.motions.push({ shape: s.id, name, t0, t1, n: ++n, line, ...(name === 'SendTo' && { to: v[0].id, text: v[1] || '' }), ...(name === 'Say' && { text: v[0] || '' }) }); const task = new Task(); task.native = true; later(sec, () => task.finish()); return task;
    }
    function bind(ps, args, name, line) {
      const v = Array(ps.length); let i = 0;
      for (const a of args) { let j = i; if (a.name) { j = ps.findIndex(q => q.name === a.name); if (j < 0) throw new Err(`${name} has no parameter called ${a.name}.`, line, 'CS1739'); } else i++; if (j >= ps.length) throw new Err(`${name} takes ${ps.length} value${ps.length === 1 ? '' : 's'}, but got ${args.length}.`, line, 'CS1501'); try { v[j] = fit(a.v, ps[j].type, line, ps[j].name); } catch (e) { if (/^CS0(029|266)$/.test(e.code)) e.code = 'CS1503'; throw e; } }
      ps.forEach((q, j) => { if (v[j] === undefined && args.every(a => a.name !== q.name)) { if (!q.opt && (q.def === undefined || q.def === null)) throw new Err(`${name} still needs a value for ${q.name}.`, line, 'CS7036'); v[j] = typeof q.def === 'number' && q.type === 'double' ? D(q.def) : q.def; } }); return v;
    }

    // Lists and LINQ
    const items = (v, line) => {
      if (v instanceof List) return (function* () { const ver = v.ver; for (let i = 0; i < v.a.length; i++) { if (v.ver !== ver) throw new Err('The list changed while a loop was still going through it.', line, 'InvalidOperationException'); yield v.a[i]; } if (v.ver !== ver) throw new Err('The list changed while a loop was still going through it.', line, 'InvalidOperationException'); })();
      if (v instanceof Dict) return (function* () { const ver = v.ver; for (const x of v.m.values()) { yield x; if (v.ver !== ver) throw new Err('The dictionary changed while a loop was still going through it.', line, 'InvalidOperationException'); } })();
      if (v instanceof Seq) return v.make(); if (typeof v === 'string') return v[Symbol.iterator]();
      throw new Err(v === null ? 'This list is null, so there is nothing to go through.' : `You can only loop over a list, and this is a ${typeName(v)}.`, line, v === null ? 'NullReferenceException' : 'CS1579');
    };
    const cmp = (a, b) => (isNum(a) ? N(a) - N(b) : isEnum(a) ? a.n - b.n : typeof a === 'string' ? a.localeCompare(b) : a === b ? 0 : a ? 1 : -1);
    const sorted = (it, by) => { const q = new Seq(function* () { yield* [...it()].map(x => [by.map(b => b.f(x)), x]).sort((a, b) => { for (let i = 0; i < by.length; i++) { const c = cmp(a[0][i], b[0][i]) * (by[i].down ? -1 : 1); if (c) return c; } return 0; }).map(x => x[1]); }); q.it = it; q.by = by; return q; };
    const LINQ = {
      Where: (it, f) => new Seq(function* () { let i = 0; for (const x of it()) if (f(x, i++)) yield x; }), Select: (it, f) => new Seq(function* () { let i = 0; for (const x of it()) yield f(x, i++); }),
      Take: (it, k) => new Seq(function* () { let i = 0; if (k > 0) for (const x of it()) { yield x; if (++i >= k) return; } }), Skip: (it, k) => new Seq(function* () { let i = 0; for (const x of it()) if (i++ >= k) yield x; }),
      Reverse: it => new Seq(function* () { yield* [...it()].reverse(); }), Distinct: it => new Seq(function* () { const s = new Set(); for (const x of it()) { const key = x instanceof Dbl ? 'd' + x.v : x; if (!s.has(key)) { s.add(key); yield x; } } }),
      Concat: (it, o) => new Seq(function* () { yield* it(); yield* o(); })
    };
    function linq(src2, name, args, line) {
      const it = () => items(src2, line), a = args.map(x => x.v), f = a[0] instanceof Fn ? (...v) => sync(callFn(a[0], v.slice(0, a[0].d.params.length), line)) : null, test = f ? (...v) => { const ok = bool(f(...v), line), s = face(v[0]); if (s) trace(a[0].d.line || line, { k: 'check', shape: s.id, ok }); return ok; } : null;
      const lam = () => { if (!f) throw new Err(`${name} needs a rule in the brackets, like ${name}(x => x.Size${/Where|Any|All/.test(name) ? ' > 50' : ''}).`, line, 'CS1501'); }, empty = () => { const e = new Err(`${name}() found nothing, because the list is empty${f ? ' or nothing matched' : ''}.`, line, 'InvalidOperationException'); e.net = f && !/Sum|Max|Min|Average/.test(name) ? 'Sequence contains no matching element' : 'Sequence contains no elements'; throw e; };
      switch (name) {
        case 'Where': lam(); return LINQ.Where(it, test); case 'Select': lam(); return LINQ.Select(it, f);
        case 'OrderBy': case 'OrderByDescending': lam(); return sorted(it, [{ f, down: name !== 'OrderBy' }]); case 'ThenBy': case 'ThenByDescending': lam(); if (!src2.by) throw new Err(`${name} only works right after OrderBy.`, line, 'CS1061'); return sorted(src2.it, [...src2.by, { f, down: name !== 'ThenBy' }]);
        case 'SelectMany': lam(); return new Seq(function* () { for (const x of it()) yield* items(f(x), line); });
        case 'GroupBy': lam(); return new Seq(function* () { const g = [], d = new Dict(); const by = new Map(); for (const x of it()) { const k = f(x), key = d.key(k); if (!by.has(key)) { by.set(key, []); g.push([k, by.get(key)]); } by.get(key).push(x); } for (const [k, l] of g) yield new Group(k, l); });
        case 'ToDictionary': { lam(); const d = new Dict(); const v = a[1] instanceof Fn ? x => sync(callFn(a[1], [x], line)) : x => x; for (const x of it()) dictAdd(d, f(x), v(x), line); return d; }
        case 'Single': case 'SingleOrDefault': { let r = null, k = 0; for (const x of it()) if (!f || test(x)) { r = x; k++; } if (k > 1) { const e = new Err(`${name}() expects one match, but there are ${k}.`, line, 'InvalidOperationException'); e.net = f ? 'Sequence contains more than one matching element' : 'Sequence contains more than one element'; throw e; } return k || name !== 'Single' ? r : empty(); }
        case 'Take': case 'Skip': return LINQ[name](it, fit(a[0], 'int', line, name)); case 'Reverse': case 'Distinct': return LINQ[name](it); case 'Concat': return LINQ.Concat(it, () => items(a[0], line));
        case 'ToList': return new List([...it()]); case 'ToArray': return new List([...it()], true); case 'Count': { let c = 0; for (const x of it()) if (!f || test(x)) c++; return c; }
        case 'Any': for (const x of it()) if (!f || test(x)) return true; return false; case 'All': lam(); for (const x of it()) if (!test(x)) return false; return true;
        case 'First': for (const x of it()) if (!f || test(x)) return x; return empty(); case 'FirstOrDefault': for (const x of it()) if (!f || test(x)) return x; return null;
        case 'Last': { let r, ok = false; for (const x of it()) if (!f || test(x)) { r = x; ok = true; } return ok ? r : empty(); }
        case 'Contains': for (const x of it()) if (same(x, a[0])) return true; return false;
        case 'Sum': case 'Max': case 'Min': case 'Average': { const v = [...it()].map(x => (f ? f(x) : x)); if (!v.length) return name === 'Sum' ? 0 : empty(); const d = v.some(x => x instanceof Dbl), q = v.map(N), r = name === 'Max' ? Math.max(...q) : name === 'Min' ? Math.min(...q) : q.reduce((x, y) => x + y, 0) / (name === 'Average' ? q.length : 1); return d || name === 'Average' ? D(r) : r; }
      }
    }
    const LINQS = 'Where Select SelectMany GroupBy ToDictionary Single SingleOrDefault OrderBy OrderByDescending ThenBy ThenByDescending Take Skip Reverse Distinct Concat ToList ToArray Count Any All First FirstOrDefault Last Contains Sum Max Min Average'.split(' ');
    function dictAdd(d, k, v, line) { k = fit(k, d.kt, line, 'The key'); if (k === null) throw new Err('A key cannot be null.', line, 'ArgumentNullException'); const key = d.key(k); if (d.m.has(key)) { const e = new Err(`The key ${text(k)} is already in this dictionary.`, line, 'ArgumentException'); e.net = `An item with the same key has already been added. Key: ${text(k)}`; throw e; } d.m.set(key, new Pair(k, fit(v, d.vt, line, 'The value'))); d.ver++; }
    function dictGet(d, k, line) { const q = d.m.get(d.key(k)); if (!q) { const e = new Err(`There is nothing under the key ${text(k)}. Use TryGetValue or ContainsKey first.`, line, 'KeyNotFoundException'); e.net = `The given key '${text(k)}' was not present in the dictionary.`; throw e; } return q.Value; }
    function dictCall(d, name, args, line) {
      const a = args.map(x => x.v), has = d.m.get(d.key(a[0])); if (['ContainsKey', 'TryGetValue', 'Remove', 'GetValueOrDefault'].includes(name)) fit(a[0], d.kt, line, 'The key');
      switch (name) {
        case 'Add': if (a.length !== 2) throw new Err('Add takes a key and a value.', line, 'CS7036'); return dictAdd(d, a[0], a[1], line); case 'ContainsKey': return !!has; case 'Clear': d.m.clear(); d.ver++; return;
        case 'Remove': if (has) { d.m.delete(d.key(a[0])); } return !!has; case 'GetValueOrDefault': return has ? has.Value : a[1] ?? zero(d.vt); case 'TryAdd': if (has) return false; dictAdd(d, a[0], a[1], line); return true;
        case 'TryGetValue': if (!(a[1] instanceof Out)) throw new Err('TryGetValue needs out in front of its second value, like out var item.', line, 'CS1620'); a[1].set(has ? has.Value : zero(d.vt)); return !!has;
      }
      if (LINQS.includes(name)) return linq(d, name, args, line); throw new Err(`A dictionary has no method called ${name}.${near(name, ['Add', 'ContainsKey', 'TryGetValue', 'Remove', 'Clear'])}`, line, 'CS1061');
    }
    function listCall(l, name, args, line) {
      const a = args.map(x => x.v), idx = i => { if (i < 0 || i >= l.a.length) throw new Err(`There is no item ${i}. This list has ${l.a.length} items, numbered from 0.`, line, 'ArgumentOutOfRangeException'); return i; };
      if (!l.arr) switch (name) {
        case 'Add': if (a.length !== 1) throw new Err('Add takes one item.', line, 'CS7036'); try { l.a.push(fit(a[0], l.el, line, 'This list')); } catch (e) { e.code = 'CS1503'; throw e; } l.ver++; return; case 'RemoveAll': { const k = l.a.length; l.a = l.a.filter(x => !bool(sync(callFn(a[0], [x], line)), line)); l.ver++; return k - l.a.length; } case 'Find': return linq(l, 'FirstOrDefault', args, line); case 'Exists': return linq(l, 'Any', args, line); case 'FindIndex': return l.a.findIndex(x => sync(callFn(a[0], [x], line))); case 'AddRange': l.a.push(...items(a[0], line)); l.ver++; return; case 'Clear': l.a = []; l.ver++; return;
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
        if (name === 'WhenAll' || name === 'WhenAny') { const l = a.length === 1 && !(a[0] instanceof Task) ? [...items(a[0], line)] : a, t = new Task(); t.native = true; if (l.some(x => !(x instanceof Task))) throw new Err(`Task.${name} needs tasks. Pass the calls themselves, without await.`, line, 'CS1503'); let left = l.length; if (!left) t.finish(); l.forEach(x => { x.seen = true; const f = () => { if (--left === 0 || name === 'WhenAny') { if (name === 'WhenAll') l.forEach(y => { y.given = true; }); t.finish(name === 'WhenAll' ? (l.every(y => y.value !== undefined) ? new List(l.map(y => y.value), true) : undefined) : l.find(y => y.done), name === 'WhenAll' ? (l.find(y => y.err) || {}).err : undefined); } }; x.done ? f() : x.cbs.push(f); }); return t; }
        if (name === 'FromResult') { const t = new Task(); t.native = true; t.finish(a[0]); return t; }
        no(['Delay', 'WhenAll', 'WhenAny', 'FromResult']);
      }
      if (c === 'string') { if (name === 'IsNullOrEmpty') return a[0] === null || a[0] === ''; if (name === 'IsNullOrWhiteSpace') return a[0] === null || !a[0].trim(); if (name === 'Join') return [...(a.length === 2 && typeof a[1] !== 'string' ? items(a[1], line) : a.slice(1))].map(text).join(a[0]); no(['IsNullOrEmpty', 'IsNullOrWhiteSpace', 'Join']); }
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

    // ---------- your own classes ----------
    const find = t => types.get(strip(t || '')), self = s => { for (; s; s = s.up) if (s instanceof This) return s; };
    class This extends Scope {
      constructor(o, t, ctor) { super(null); this.o = o; this.t = t; this.ctor = ctor; }
      find(k) {
        const raw = this.o?.f.get(`~${this.t.name}~${k}`); if (raw) return raw; const hit = look(this.o ? this.o.type : this.t, k); if (!hit) return undefined;
        const me = this; return { member: true, name: k, get v() { return hit.m.k === 'method' ? new Fn({ ...hit.m, own: true }, new This(me.o, hit.t)) : getM(me.o, me.t, k, 0, me); } };
      }
    }
    const allowed = (m, t, s) => { if (m.access === 'public' || m.access === 'internal') return true; const me = self(s); return !!me && (m.access === 'private' ? me.t === t : isA(me.t, t)); };
    const guard = (hit, s, line) => { if (!allowed(hit.m, hit.t, s)) throw new Err(`${hit.m.name} is ${hit.m.access} in ${hit.t.name}, so only that class can use it. Write public in front of it to open it up.`, line, 'CS0122'); };
    const missing = (t, name, what, line, code = 'CS1061') => { const all = []; for (let x = t; x; x = x.base) all.push(...x.members.filter(m => m.access === 'public' && m.k !== 'ctor').map(m => m.name)); throw new Err(`${t.name} has no ${what} called ${name}.${near(name, all)}`, line, code); };
    function statics(t) { if (!t.st) { t.st = new Map(); const mine = t.members.filter(m => m.static && (m.k === 'field' || m.auto)); for (const m of mine) t.st.set(m.name, zero(m.type)); for (const m of mine) if (m.init) t.st.set(m.name, fit(sync(evAs(m.init, new This(null, t, true), m.type)), m.type, m.line, m.name)); } return t.st; }
    // o is null for Type.Name; t is where the search starts.
    function getM(o, t, name, line, s, from) {
      const hit = look(from || (o ? o.type : t), name); if (!hit) return missing(o ? o.type : t, name, 'property', line, o ? 'CS1061' : 'CS0117'); guard(hit, s, line); const m = hit.m;
      if (m.k === 'method') throw new Err(`${name} is a method. Call it with (), like ${name}().`, line, 'CS0428'); if (m.static) return statics(hit.t).get(name) ?? (m.get ? sync(callFn({ d: { ...m, k: 'method', params: [], body: m.get }, scope: new This(null, hit.t) }, [], line)) : null);
      if (!o) throw new Err(`${name} belongs to one ${hit.t.name}, not to the class itself. Make one with new first.`, line, 'CS0120');
      if (m.get) return sync(callFn({ d: { ...m, k: 'method', params: [], body: m.get }, scope: new This(o, hit.t) }, [], line)); if (m.k === 'prop' && !m.auto && !o.f.has(name)) throw new Err(`${name} has no get, so it cannot be read.`, line, 'CS0154'); return o.f.get(name) ?? null;
    }
    function setM(o, t, name, v, line, s, init) {
      const hit = look(o ? o.type : t, name); if (!hit) { if (init) { try { missing(o.type, name, 'property', line); } catch (e) { e.code = 'CS0117'; throw e; } } return missing(o ? o.type : t, name, 'property', line, o ? 'CS1061' : 'CS0117'); } guard(hit, s, line); const m = hit.m, me = self(s), birth = !!me && me.ctor && me.t === hit.t && (m.static || me.o === o);
      if (m.k === 'method') throw new Err(`${name} is a method, so it cannot be set.`, line, 'CS1656'); if (m.const) throw new Err(`${name} is a const, so it can never change.`, line, 'CS0131');
      if (m.readonly && !birth) throw new Err(`${name} is readonly. It can only be set in the constructor.`, line, 'CS0191');
      if (m.k === 'prop') { if (!m.setter && !(birth && m.auto)) throw new Err(`${name} has no set, so it can only be read. Write { get; set; } to allow changes.`, line, 'CS0200'); if (m.setter === 'init' && !init && !birth) throw new Err(`${name} can only be set while the object is being made. To change a record, make a copy: x with { ${name} = ... }.`, line, 'CS8852'); if (m.setAccess && !allowed({ access: m.setAccess }, hit.t, s)) throw new Err(`Only ${hit.t.name} itself may change ${name}, because its set is ${m.setAccess}.`, line, 'CS0272'); }
      const val = fit(v, m.type, line, name); if (m.set) { const sc = new This(m.static ? null : o, hit.t), q = new Scope(sc); q.v.set('value', { v: val, raw: true }); sync(exec(m.set, q)); return val; }
      if (m.static) statics(hit.t).set(name, val); else if (!o) throw new Err(`${name} belongs to one ${hit.t.name}, not to the class itself.`, line, 'CS0120'); else o.f.set(name, val); return val;
    }
    function* build(t, args, line, o = new Obj(t)) {
      if (t.static) throw new Err(`${t.name} is static, so it cannot be made with new.`, line, 'CS0712'); if (++depth > 400) throw new Err(`Making a ${t.name} keeps making more of them.`, line, 'StackOverflowException');
      const me = new This(o, t, true), given = (ps, sc) => (function* () { const l = []; for (const q of ps) l.push({ name: q.name, type: q.type, opt: !!q.def, def: q.def ? yield* ev(q.def, sc) : undefined }); try { return bind(l, args, t.name, line); } catch (e) { if (e.code === 'CS1501') e.code = 'CS1729'; throw e; } })();
      const ctors = t.members.filter(m => m.k === 'ctor'), fits = c => args.length <= c.params.length && args.length >= c.params.filter(q => !q.def).length;
      const c = t.primary ? null : ctors.find(c => fits(c) && c.params.every((q, i) => { if (!args[i] || args[i].name) return true; try { fit(args[i].v, q.type, line, q.name); return true; } catch { return false; } })) || ctors.find(fits) || ctors[0]; let q = new Scope(me);
      for (const m of t.members) if (!m.static && (m.k === 'field' || m.auto)) o.f.set(m.name, zero(m.type));
      if (t.primary) (yield* given(t.primary, me)).forEach((v, i) => { const x = t.primary[i]; if (t.kind === 'record') o.f.set(x.name, v); else o.f.set(`~${t.name}~${x.name}`, { v, type: x.type, raw: true, name: x.name }); });
      else if (c) { const vals = yield* given(c.params, me); vals.forEach((v, i) => q.add(c.params[i].name, v, c.params[i].type)); }
      else if (args.length) throw new Err(`${t.name} takes no values in the brackets. Add a constructor if it should.`, line, 'CS1729');
      if (c?.to === 'this') { const a = yield* evArgs(c.args, q); depth--; yield* build(t, a, line, o); depth++; }
      else {
        for (const m of t.members) if (!m.static && m.init && (m.k === 'field' || m.auto)) { if (m.init.k === 'new' && KINDS.includes(m.init.type)) mark(m.line); o.f.set(m.name, fit(yield* evAs(m.init, me, m.type), m.type, m.line, m.name)); }
        if (t.base) yield* build(t.base, yield* evArgs((c ? c.args : t.baseArgs) || [], c ? q : me), line, o);
      }
      if (c) yield* exec(c.body, q); q.close(); depth--; return o;
    }
    // The shape that stands for an object on the stage: the first one it holds itself.
    const via = new WeakMap(), face = o => { if (o instanceof Shape) return o; if (!(o instanceof Obj)) return null; let area = null; for (const v of o.f.values()) if (v instanceof Shape && !v.goneAt) { if (v.kind !== 'Area') return v; area ??= v; } return area || via.get(o) || null; };
    const brief = (v, arg) => { const t = arg && v instanceof Obj && v.type.kind === 'record' ? `${v.type.name}(${[...v.f.values()].map(x => brief(x, true)).join(', ')})` : v instanceof Shape ? latest(v, 'Text') : v instanceof Fn || v instanceof Provider ? '' : v === null ? 'null' : typeof v === 'string' ? (arg ? `"${v}"` : v) : v instanceof List ? `${v.a.length} item${v.a.length === 1 ? '' : 's'}` : v instanceof Obj && v.type.kind !== 'record' && face(v) ? latest(face(v), 'Text') || v.type.name : text(v); return t.split('\n')[0]; };
    // Runs a method, and writes down the call and the answer so the stage can show them.
    function* invoke(o, t, name, args, line, s, from) {
      if (!o && t.name === 'Draw' && !quiet) { quiet++; try { return yield* invoke0(o, t, name, args, line, s, from); } finally { quiet--; } }
      const me = self(s)?.o || null, to = o && o !== me && !o.type.native ? face(o) : null, src = me ? face(me) : null; if (o && o !== me && !to && src) via.set(o, src);
      if (!to || to === src || look(o.type, name, args.length)?.m.k !== 'method') return yield* invoke0(o, t, name, args, line, s, from);
      const a = src ? src.id : null, cut = t => (t.length > 44 ? t.slice(0, 42) + '…' : t); trace(line, { k: 'call', from: a, to: to.id, text: cut(`${name}(${args.map(x => brief(x.v, true)).filter(Boolean).join(', ')})`) });
      const back = (v, e) => { if (e) { const x = e.obj?.type.name || e.code || ''; if (/Exception$/.test(x)) trace(line, { k: 'back', from: to.id, to: a, text: x, bad: true }); } else if (v !== undefined) trace(line, { k: 'back', from: to.id, to: a, text: cut(brief(v)) }); };
      let r; try { r = yield* invoke0(o, t, name, args, line, s, from); } catch (e) { back(undefined, e); throw e; }
      if (!(r instanceof Task)) back(r); else if (r.done) back(r.value, r.err); else if (!r.native) r.cbs.push(() => back(r.value, r.err)); return r;
    }
    // Finds the method for o.Name(...) or Type.Name(...), and runs it.
    function* invoke0(o, t, name, args, line, s, from) {
      const hit = look(from || (o ? o.type : t), name, args.length);
      if (!hit) { if (o && name === 'ToString') return objText(o); if (o && name === 'Equals') return same(o, args[0].v); if (o && name === 'GetType') return { Name: o.type.name, enum: { name: 'Type' }, name: o.type.name }; return missing(o ? o.type : t, name, 'method', line, o ? 'CS1061' : 'CS0117'); } guard(hit, s, line);
      if (hit.m.k !== 'method') { const v = getM(o, t, name, line, s, from); if (v instanceof Fn) return yield* callFn(v, v.d.k === 'lambda' ? args.map(x => x.v) : args, line); throw new Err(`${name} is not a method, so leave out the ().`, line, 'CS1955'); }
      if (!hit.m.static && !o) throw new Err(`${name} belongs to one ${hit.t.name}, not to the class itself. Make one with new first.`, line, 'CS0120'); if (!hit.m.body) throw new Err(`${name} has no steps to run.`, line, 'CS0205');
      return yield* callFn({ d: hit.m, scope: new This(hit.m.static ? null : o, hit.t) }, args, line);
    }
    objText = o => {
      const hit = look(o.type, 'ToString', 0); if (hit?.m.body) return text(sync(callFn({ d: hit.m, scope: new This(o, hit.t) }, [], hit.m.line)));
      if (o.type.kind === 'record') { const l = [], add = t => { if (t.base) add(t.base); for (const m of t.members) if (m.access === 'public' && !m.static && (m.k === 'prop' || m.k === 'field')) l.push(`${m.name} = ${text(getM(o, t, m.name, m.line, null))}`); }; add(o.type); return `${o.type.name} { ${l.join(', ')}${l.length ? ' ' : ''}}`; } return o.type.name;
    };
    // Exceptions: a friendly error from the playground turns into the real .NET object when code catches it.
    function thrown(v, line) { if (!(v instanceof Obj) || !isA(v.type, types.get('Exception'))) throw new Err('Only an exception can be thrown, like new Exception("why").', line, 'CS0155'); const e = new Err(`Nobody caught this exception: ${text(getM(v, v.type, 'Message', line, null))}`, line, v.type.name); e.obj = v; return e; }
    const asObj = e => { if (!e.obj) { const t = types.get(e.code) || types.get('Exception'); e.obj = sync(build(t, e.net || t.name === 'Exception' ? [{ name: 'message', v: e.net || e.message }] : [], e.line)); } return e.obj; };
    const dispose = v => { if (v instanceof DiScope) return dispose(v.p); if (v instanceof Provider) return v.made.splice(0).reverse().forEach(dispose); if (v instanceof Obj && look(v.type, 'Dispose', 0)?.m.body) sync(invoke(v, null, 'Dispose', [], 0, new This(v, v.type))); };

    // ---------- dependency injection, as in Microsoft.Extensions.DependencyInjection ----------
    function diCall(o, name, args, line, gen) {
      const a = args.map(x => x.v), oops = t => { throw new Err(t, line, 'InvalidOperationException'); };
      if (o instanceof Services) {
        const life = /^Add(Transient|Scoped|Singleton)$/.exec(name)?.[1]; if (name === 'BuildServiceProvider') return new Provider([...o.l]); if (!life) throw new Err(`A ServiceCollection has no method called ${name}.${near(name, ['AddTransient', 'AddScoped', 'AddSingleton', 'BuildServiceProvider'])}`, line, 'CS1061');
        if (!gen) throw new Err(`${name} needs to know the type, like ${name}<OrderService>().`, line, 'CS0411'); for (const g of gen) if (!find(g)) throw new Err(`I don't know the type ${g}.${near(g, [...types.values()].filter(t => !t.native).map(t => t.name))}`, line, 'CS0246');
        if (gen[1] && !isA(find(gen[1]), find(gen[0]))) throw new Err(`${gen[1]} does not promise ${gen[0]}. Write class ${gen[1]} : ${gen[0]}.`, line, 'CS0311'); const r = { life, svc: gen[0], impl: gen[1] || gen[0] }; if (a[0] instanceof Fn) r.make = a[0]; else if (a.length) { if (life !== 'Singleton') throw new Err('Only a singleton can be given a finished object.', line, 'CS1503'); r.inst = fit(a[0], gen[0], line, name); }
        if (!r.make && !r.inst && (find(r.impl).kind === 'interface' || find(r.impl).abstract)) { const e = new Err(`${r.impl} is an interface, so the container also needs the class: ${name}<${r.impl}, YourClass>().`, line, 'ArgumentException'); throw e; } o.l.push(r); return o;
      }
      if (o instanceof DiScope) { if (name === 'Dispose') return dispose(o); throw new Err(`A scope has no method called ${name}. Use scope.ServiceProvider.`, line, 'CS1061'); }
      if (name === 'CreateScope') return new DiScope(new Provider(o.l, o.root)); if (name === 'Dispose') return dispose(o); if (!['GetRequiredService', 'GetService', 'GetServices'].includes(name)) throw new Err(`A ServiceProvider has no method called ${name}.${near(name, ['GetRequiredService', 'GetService', 'GetServices', 'CreateScope'])}`, line, 'CS1061'); if (!gen) throw new Err(`${name} needs to know the type, like ${name}<OrderService>().`, line, 'CS0411');
      const v = resolve(o, name === 'GetServices' ? `IEnumerable<${gen[0]}>` : gen[0], line, 0); if (v === undefined) { if (name === 'GetService') return null; const e = new Err(`Nobody registered ${gen[0]}. Add a line like services.AddScoped<${gen[0]}${find(gen[0])?.kind === 'interface' ? ', YourClass' : ''}>();`, line, 'InvalidOperationException'); e.net = `No service for type '${gen[0]}' has been registered.`; throw e; } return v;
    }
    function resolve(prov, type, line, deep) {
      if (deep > 60) throw new Err(`${type} needs something that needs ${type} again. That circle never ends.`, line, 'InvalidOperationException'); if (type === 'IServiceProvider') return prov; const many = /^IEnumerable<(.*)>$/.exec(type);
      const give = r => {
        if (r.inst) return r.inst; const home = r.life === 'Singleton' ? prov.root : prov; if (r.life !== 'Transient' && home.have.has(r)) return home.have.get(r); let v;
        if (r.make) v = fit(sync(callFn(r.make, [home], line)), r.svc, line, r.svc);
        else { const t = find(r.impl), ps = t.primary || t.members.filter(m => m.k === 'ctor' && m.access === 'public').map(m => m.params).sort((a, b) => b.length - a.length).find(ps => ps.every(q => q.def || r.checking || canGive(home, q.type))) || t.members.find(m => m.k === 'ctor')?.params || [], args = []; for (const q of ps) { const x = resolve(home, q.type, line, deep + 1); if (x === undefined) { if (q.def) continue; const e = new Err(`${t.name} asks for ${q.type}, but nobody registered it. Add a line like services.AddScoped<${q.type}, ...>();`, line, 'InvalidOperationException'); e.net = `Unable to resolve service for type '${q.type}' while attempting to activate '${t.name}'.`; throw e; } args.push({ name: q.name, v: x }); } v = sync(build(t, args, line)); }
        if (r.life !== 'Transient') home.have.set(r, v); home.made.push(v); return v;
      };
      if (many) { const l = prov.l.filter(r => r.svc === many[1]).map(give); return new List(l, true); } const r = prov.l.findLast(r => r.svc === type); return r ? give(r) : undefined;
    }
    const canGive = (p, t) => t === 'IServiceProvider' || /^IEnumerable</.test(t) || p.l.some(r => r.svc === t);

    function call(o, name, args, line, gen) {
      if (o instanceof Services || o instanceof Provider || o instanceof DiScope) return diCall(o, name, args, line, gen); if (o instanceof Dict) return dictCall(o, name, args, line);
      if (o === null || o === undefined) throw new Err(`This is null, so ${name}() cannot be called on it.`, line, 'NullReferenceException');
      if (o instanceof Static) return staticCall(o.name, name, args, line); if (name === 'ToString') return fmt(o, args[0]?.v); if (name === 'Equals') return same(o, args[0].v);
      if (o instanceof Shape) return shapeCall(o, name, args, line); if (o instanceof List) return listCall(o, name, args, line); if (o instanceof Rng) return rngCall(o, name, args, line);
      if (o instanceof Seq) { if (!LINQS.includes(name)) throw new Err(`There is no method called ${name} here.${name === 'Add' ? ' Add only works on a list, so call ToList() first.' : near(name, LINQS)}`, line, 'CS1061'); return linq(o, name, args, line); }
      if (typeof o === 'string') { const a = args.map(x => x.v); switch (name) { case 'ToUpper': return o.toUpperCase(); case 'ToLower': return o.toLowerCase(); case 'Trim': return o.trim(); case 'Contains': return o.includes(a[0]); case 'StartsWith': return o.startsWith(a[0]); case 'EndsWith': return o.endsWith(a[0]); case 'Replace': return o.split(a[0]).join(a[1]); case 'Substring': return o.substr(a[0], a[1]); } }
      if (o instanceof Task) throw new Err(`This is a Task that is still running. Put await in front of it before using ${name}.`, line, 'CS1061');
      throw new Err(`A ${typeName(o)} has no method called ${name}.`, line, 'CS1061');
    }
    function member(o, name, line) {
      if (name === 'HasValue' && (o === null || isNum(o) || typeof o === 'boolean')) return o !== null; if (name === 'Value' && (isNum(o) || typeof o === 'boolean')) return o;
      if (o === null || o === undefined) throw new Err(`This is null, so it has no ${name}.`, line, 'NullReferenceException');
      if (o instanceof Static) { if (o.name === 'Math' && name === 'PI') return D(Math.PI); if (o.name === 'Stage' && name === 'Width') return 900; if (o.name === 'Stage' && name === 'Height') return 500; if (o.name === 'Random' && name === 'Shared') return rng; if (o.name === 'string' && name === 'Empty') return ''; if (o.name === 'Task' && name === 'CompletedTask') { const t = new Task(); t.native = true; t.finish(); return t; } throw new Err(`${o.name} has nothing called ${name}.`, line, 'CS0117'); }
      if (o instanceof Shape) { if (name in PROPS) { const v = latest(o, name) || (name === 'Width' || name === 'Height' ? latest(o, 'Size') : latest(o, name)); return PROPS[name] === 'double' ? D(v) : v; } throw new Err(METHODS[name] ? `${name} is a method. Call it with (), like .${name}().` : `A ${o.kind} has no property called ${name}.${near(name, Object.keys(PROPS))}`, line, METHODS[name] ? 'CS0428' : 'CS1061'); }
      if (o instanceof List) { if (name === (o.arr ? 'Length' : 'Count')) return o.a.length; if (name === 'Count' || name === 'Length') throw new Err(o.arr ? 'An array uses Length, not Count.' : 'A list uses Count, not Length.', line, 'CS1061'); }
      if (o instanceof Dict) { if (name === 'Count') return o.m.size; if (name === 'Keys' || name === 'Values') return new Seq(function* () { for (const q of items(o, line)) yield name === 'Keys' ? q.Key : q.Value; }); }
      if (o instanceof Pair && (name === 'Key' || name === 'Value')) return o[name]; if (o instanceof Group && name === 'Key') return o.key; if (o instanceof DiScope && name === 'ServiceProvider') return o.p; if (isEnum(o) && o.Name && name === 'Name') return o.Name;
      if (o instanceof Seq && name === 'Count') throw new Err('Here Count is a method, so write Count().', line, 'CS0428'); if (typeof o === 'string' && name === 'Length') return o.length;
      if (o instanceof Task) throw new Err(`This is a Task that is still running. Put await in front of it before using ${name}.`, line, 'CS1061');
      throw new Err(`A ${typeName(o)} has no property called ${name}.`, line, 'CS1061');
    }
    function fmt(v, f) { if (!f || !isNum(v)) return text(v); let m = /^[Ff](\d*)$/.exec(f), d = m ? +(m[1] || 2) : null; if (d === null && (m = /^0(?:\.(0+))?$/.exec(f))) d = (m[1] || '').length; if (d === null && (m = /^[Nn](\d*)$/.exec(f))) return N(v).toLocaleString('en-US', { minimumFractionDigits: +(m[1] || 2), maximumFractionDigits: +(m[1] || 2) }); return d === null ? text(v) : N(v).toFixed(d); }

    function* callFn(f, vals, line) {
      const d = f.d, s = new Scope(f.scope);
      if (d.k === 'lambda') { if (vals.length !== d.params.length) throw new Err(`This rule expects ${d.params.length} value${d.params.length === 1 ? '' : 's'}.`, line, 'CS1593'); d.params.forEach((q, i) => s.add(q, vals[i])); const go = function* () { if (!d.isBlock) { const v = yield* ev(d.body, s); s.close(); return v; } const r = yield* block(d.body, s); s.close(); return r && r.k === 'ret' ? r.v : undefined; }; return d.async ? spawn(go(), line) : yield* go(); }
      const ps = []; for (const q of d.params) ps.push({ name: q.name, type: q.type, opt: !!q.def, def: q.def ? yield* ev(q.def, f.scope) : undefined });
      bind(ps, vals, d.name, line).forEach((v, i) => s.add(ps[i].name, v, ps[i].type)); if (++depth > 400) throw new Err(`${d.name} keeps calling itself without an end.`, line, 'StackOverflowException');
      const go = function* () { const r = yield* exec(d.body, s); s.close(); const want = d.async ? /^Task<(.*)>$/.exec(d.type)?.[1] ?? 'void' : d.type; if (want === 'void' || (d.type === 'Task' && d.async)) return undefined; if (!r || r.k !== 'ret') throw new Err(`${d.name} promises to return a ${want}, but it ends without return.`, d.line, 'CS0161'); return fit(r.v, want, d.line, `The result of ${d.name}`); };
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
      const target = e.k === 'name' ? s.find(e.name) : null;
      if (target?.member) { const me = self(s), v = yield* f(() => target.v); return setM(me.o, me.t, e.name, v, e.line, s); }
      if (e.k === 'member' && e.obj.k === 'name' && !s.find(e.obj.name) && types.has(e.obj.name)) { const t = types.get(e.obj.name), v = yield* f(() => getM(null, t, e.name, e.line, s)); return setM(null, t, e.name, v, e.line, s); }
      if (e.k === 'name') { const c = target; if (!c) throw new Err(`${e.name} cannot be changed.`, e.line, 'CS0131'); if (c.ro) throw new Err(`${e.name} is the foreach variable, so it cannot be replaced. You can still change its properties.`, e.line, 'CS1656'); const v = fit(yield* f(() => c.v), c.type, e.line, e.name); set(c, v); return v; }
      const o = yield* ev(e.obj, s);
      if (e.k === 'member' && o instanceof Obj) { const v = yield* f(() => getM(o, null, e.name, e.line, s)); return setM(o, null, e.name, v, e.line, s); }
      if (e.k === 'index' && o instanceof Dict) { const k = fit(yield* ev(e.i, s), o.kt, e.line, 'The key'), v = fit(yield* f(() => dictGet(o, k, e.line)), o.vt, e.line, 'The value'), q = o.m.get(o.key(k)); if (q) q.Value = v; else { o.m.set(o.key(k), new Pair(k, v)); o.ver++; } return v; }
      if (e.k === 'member') { if (!(o instanceof Shape)) { member(o, e.name, e.line); throw new Err(`${e.name} can only be read, not changed.`, e.line, 'CS0200'); } const v = yield* f(() => member(o, e.name, e.line)); setProp(o, e.name, v, e.line); return PROPS[e.name] === 'double' ? D(N(v)) : v; }
      const i = fit(yield* ev(e.i, s), 'int', e.line, 'The number in [ ]'); if (!(o instanceof List)) throw new Err('Only a list can be used with [ ].', e.line, 'CS0021'); if (i < 0 || i >= o.a.length) throw new Err(`There is no item ${i}. This list has ${o.a.length} items, numbered from 0.`, e.line, o.arr ? 'IndexOutOfRangeException' : 'ArgumentOutOfRangeException'); const v = yield* f(() => o.a[i]); o.a[i] = v; if (!o.arr) o.ver++; return v;
    }
    function* evArgs(list, s) { const a = []; for (const x of list) a.push({ name: x.name, v: x.out ? new Out(v => { if (x.decl) s.add(x.out, v); else { const c = s.find(x.out); set(c, fit(v, c.type, x.line, x.out)); } }) : yield* ev(x.e, s) }); return a; }
    // new() and [ ] take their type from what they are put into.
    const evAs = (e, s, type) => ev(type && type !== 'var' ? (e.k === 'new' && !e.type ? { ...e, type: type.replace(/\?$/, '') } : e.k === 'list' && !e.arr && type.endsWith('[]') ? { ...e, arr: true } : e) : e, s);
    function matches(q, v, s, line) {
      switch (q.k) {
        case 'any': return true; case 'not': return !matches(q.a, v, s, line); case 'or': return matches(q.a, v, s, line) || matches(q.b, v, s, line); case 'and': return matches(q.a, v, s, line) && matches(q.b, v, s, line);
        case 'val': return same(v, sync(ev(q.e, s))); case 'cmp': return isNum(v) && math(q.op, v, sync(ev(q.e, s)), line);
      }
      const t = find(q.type), c = !t && !KINDS.includes(q.type) && !BUILTIN.test(q.type) && s.find(q.type); if (c && !q.name) return same(v, c.v);
      const ok = q.type === 'var' ? true : v === null ? false : t ? (t.kind === 'enum' ? isEnum(v) && v.enum === t : v instanceof Obj && isA(v.type, t)) : v instanceof Shape ? q.type === v.kind || q.type === 'Shape' : v instanceof List ? strip(q.type) === 'List' && !v.arr : typeName(v) === q.type; if (ok && q.name) s.add(q.name, v); return ok;
    }
    function* ev(e, s) {
      tick(e.line);
      switch (e.k) {
        case 'lit': return e.v;
        case 'istr': { let r = ''; for (const q of e.parts) r += typeof q === 'string' ? q : fmt(yield* ev(q.e, s), q.fmt); return r; }
        case 'this': return self(s).o; case 'base': return self(s).o;
        case 'throw': throw thrown(yield* ev(e.e, s), e.line);
        case 'switch': { const v = yield* ev(e.a, s); for (const a of e.arms) { const q = new Scope(s); if (matches(a.pat, v, q, a.line) && (!a.when || bool(yield* ev(a.when, q), a.line))) { const r = yield* ev(a.e, q); q.close(); return r; } } throw new Err(`No line of this switch matches ${text(v) || 'null'}. Add a last line: _ => ...`, e.line, 'SwitchExpressionException'); }
        case 'with': { const v = yield* ev(e.a, s); if (!(v instanceof Obj) || v.type.kind !== 'record') throw new Err('with only works on a record.', e.line, 'CS8858'); const o = new Obj(v.type); o.f = new Map(v.f); for (const q of e.init) setM(o, null, q.name, yield* ev(q.e, s), q.line, s, true); return o; }
        case 'name': { const c = s.find(e.name); if (!c) { if (types.has(e.name)) return new TypeRef(types.get(e.name)); if (STATIC.includes(e.name)) return new Static(e.name); throw new Err(`${e.name} is used before it is created.`, e.line, 'CS0841'); } if (c.unset) throw new Err(`${e.name} has no value yet.`, e.line, 'CS0165'); return c.v; }
        case 'list': { const a = []; for (const x of e.list) a.push(yield* ev(x, s)); if (a.some(x => x instanceof Dbl)) a.forEach((x, i) => { if (isInt(x)) a[i] = D(x); }); return new List(a, e.arr); }
        case 'lambda': return new Fn(e, s);
        case 'member': { const o = yield* ev(e.obj, s); if (e.opt && o === null) return null; if (o instanceof Obj) return getM(o, null, e.name, e.line, s, e.obj.k === 'base' ? self(s).t.base : null); if (o instanceof TypeRef) { if (o.t.kind === 'enum') { const v = o.t.values.find(x => x.name === e.name); if (!v) throw new Err(`${o.t.name} has no value called ${e.name}.${near(e.name, o.t.values.map(x => x.name))}`, e.line, 'CS0117'); return v; } return getM(null, o.t, e.name, e.line, s); } return member(o, e.name, e.line); }
        case 'index': { const o = yield* ev(e.obj, s); if (o instanceof Dict) return dictGet(o, fit(yield* ev(e.i, s), o.kt, e.line, 'The key'), e.line); const i = fit(yield* ev(e.i, s), 'int', e.line, 'The number in [ ]'); if (typeof o === 'string' && o[i] !== undefined) return o[i]; if (!(o instanceof List)) throw new Err(o === null ? 'This list is null.' : 'Only a list can be used with [ ].', e.line, 'CS0021'); if (i < 0 || i >= o.a.length) throw new Err(`There is no item ${i}. This list has ${o.a.length} items, numbered from 0.`, e.line, o.arr ? 'IndexOutOfRangeException' : 'ArgumentOutOfRangeException'); return o.a[i]; }
        case 'call': {
          if (e.obj) { const o = yield* ev(e.obj, s); if (e.opt && o === null) return null; const a = yield* evArgs(e.args, s); if (o instanceof Obj) return yield* invoke(o, null, e.name, a, e.line, s, e.obj.k === 'base' ? self(s).t.base : null); if (o instanceof TypeRef) return yield* invoke(null, o.t, e.name, a, e.line, s); if (o instanceof Fn && e.name === 'Invoke') return yield* callFn(o, o.d.k === 'lambda' ? a.map(x => x.v) : a, e.line); return call(o, e.name, a, e.line, e.gen); }
          const c = s.find(e.name), a = yield* evArgs(e.args, s), me = c?.member || (!c && self(s)) ? self(s) : null; if (me) return yield* invoke(me.o, me.t, e.name, a, e.line, s); if (!c || !(c.v instanceof Fn)) throw new Err(`${e.name} is not a method.`, e.line, 'CS0149'); return yield* callFn(c.v, c.v.d.k === 'lambda' ? a.map(x => x.v) : a, e.line);
        }
        case 'new': {
          if (KINDS.includes(e.type)) { if (e.args.length) throw new Err(`new ${e.type} takes its values in { }, like new ${e.type} { X = 100 }.`, e.line, 'CS1729'); const vals = []; for (const q of e.init || []) vals.push([q, yield* ev(q.e, s)]); const o = make(e.type, e.line); for (const [q, v] of vals) setProp(o, q.name, v, q.line, true); return o; }
          if (e.type === 'ServiceCollection') return new Services(); if (e.type === 'Shape') throw new Err('Shape is only the shared base. Make a Ball, a Box or a Star.', e.line, 'CS0144');
          const own = find(e.type); if (own) { const o = yield* build(own, yield* evArgs(e.args, s), e.line); for (const q of e.init || []) setM(o, null, q.name, yield* ev(q.e, s), q.line, s, true); for (let t = own; t; t = t.base) for (const m of t.members) if (m.required && !(e.init || []).some(q => q.name === m.name)) throw new Err(`${own.name} needs a value for ${m.name}. Add ${m.name} = ... in the { }.`, e.line, 'CS9035'); return o; }
          if (/^Dictionary</.test(e.type || '')) { const d = new Dict(...generics(e.type)); for (const [k, v] of e.list || []) dictAdd(d, yield* ev(k, s), yield* ev(v, s), e.line); return d; }
          if (/^List</.test(e.type || '')) { const a = [], el = e.type.slice(5, -1); for (const x of e.list || []) a.push(fit(yield* evAs(x, s, el), el, e.line, 'Each item')); if (e.args.length) { const v = yield* ev(e.args[0].e, s); if (!isInt(v)) a.unshift(...items(v, e.line)); } const l = new List(a); l.el = el; return l; }
          if (e.type === 'Random') return e.args.length ? new Rng(N(yield* ev(e.args[0].e, s))) : rng;
          throw new Err(e.type ? `I don't know the type ${e.type}.${near(e.type, [...KINDS, ...types.keys(), 'List', 'Dictionary'])}` : 'Write the type after new, because C# cannot guess it here.', e.line, 'CS0246');
        }
        case 'await': { const v = yield* ev(e.a, s); if (!(v instanceof Task)) throw new Err(`await works on a Task, and this is ${v === undefined ? 'nothing' : 'a ' + typeName(v)}.`, e.line, 'CS1061'); return yield v; }
        case 'un': { const v = yield* ev(e.a, s); if (e.op === '!') return !bool(v, e.line); if (!isNum(v)) throw new Err(`${e.op} needs a number.`, e.line, 'CS0023'); return e.op === '+' ? v : isInt(v) ? -v | 0 : D(-v.v); }
        case 'cast': { const v = yield* ev(e.a, s); if (e.type === 'string') return fit(v, 'string', e.line, 'This'); if (isEnum(v) && e.type === 'int') return v.n; if (!isNum(v)) throw new Err(`A ${typeName(v)} cannot be turned into ${e.type} this way.`, e.line, 'CS0030'); return e.type === 'int' ? Math.trunc(N(v)) | 0 : D(N(v)); }
        case 'is': return matches(e.pat, yield* ev(e.a, s), s, e.line);
        case 'tern': return bool(yield* ev(e.c, s), e.line) ? yield* ev(e.a, s) : yield* ev(e.b, s);
        case 'bin': { if (e.op === '&&') return bool(yield* ev(e.a, s), e.line) && bool(yield* ev(e.b, s), e.line); if (e.op === '||') return bool(yield* ev(e.a, s), e.line) || bool(yield* ev(e.b, s), e.line); const a = yield* ev(e.a, s); if (e.op === '??') return a ?? (yield* ev(e.b, s)); return math(e.op, a, yield* ev(e.b, s), e.line); }
        case 'inc': { let old; const v = yield* store(e.a, s, function* (get) { old = get(); if (!isNum(old)) throw new Err('++ and -- need a number.', e.line, 'CS0023'); return math('+', old, e.d, e.line); }); return e.pre ? v : old; }
        case 'assign': return yield* store(e.a, s, function* (get) { if (e.op === '=') return yield* evAs(e.b, s, e.a.k === 'name' ? s.find(e.a.name)?.type || look(self(s)?.o?.type, e.a.name)?.m.type : null); if (e.op === '??=') return get() ?? (yield* ev(e.b, s)); const was = get(), v = yield* ev(e.b, s); return math(e.op[0], was, v, e.line); });
      }
    }
    function* block(b, s) {
      for (const f of b.list) if (f.k === 'func') s.v.set(f.name, { v: new Fn(f, s), name: f.name });
      for (const x of b.list) { const r = yield* exec(x, s); if (r) return r; }
    }
    function* inner(b, up, prep) { const s = new Scope(up); if (prep) prep(s); try { const r = b.k === 'block' ? yield* block(b, s) : yield* exec(b, s); return r; } finally { if (s.using) s.using.reverse().forEach(dispose); s.close(); } }
    const mark = line => out.lines.push({ line, n: ++n, t: clock });
    let traced = 0; const trace = (line, e) => { if (traced++ < 90) out.lines.push({ line, n: ++n, t: clock, ev: e }); };
    function* exec(x, s) {
      tick(x.line); if (!['block', 'func'].includes(x.k) && !x.quiet) mark(x.line);
      switch (x.k) {
        case 'block': return yield* inner(x, s); case 'func': return; case 'break': return { k: 'brk' }; case 'continue': return { k: 'cont' };
        case 'return': return { k: 'ret', v: x.e ? yield* ev(x.e, s) : undefined };
        case 'decl': for (const d of x.vars) { if (!d.init) { s.add(d.name, null, x.type).unset = true; const c = s.find(d.name); Object.defineProperty(c, 'v', { get() { return this.w; }, set(v) { this.w = v; this.unset = false; } }); c.unset = true; continue; } let v = yield* evAs(d.init, s, x.type); if (v === undefined) throw new Err(`This gives nothing back, so ${d.name} would be empty.`, d.line, 'CS0815'); if (x.type === 'var' && d.init.k === 'lit' && v === null) throw new Err('var cannot start as null, because C# needs to know the type.', d.line, 'CS0815'); if (x.using) (s.using ??= []).push(v); s.add(d.name, fit(v, x.type, d.line, d.name), x.type === 'var' ? (v === null ? 'var' : v instanceof Shape ? v.kind : kindOf(v)) : x.type); } return;
        case 'expr': { const v = yield* ev(x.e, s); if (v instanceof Task && x.e.k === 'call' && !x.quiet) hint(x.line, `Line ${x.line} starts ${x.e.name} but does not wait for it. Add await if the next line should wait.`); return; }
        case 'throw': { if (x.e) throw thrown(yield* ev(x.e, s), x.line); const c = s.find('#ex'); if (!c) throw new Err('throw; on its own only works inside catch.', x.line, 'CS0156'); throw c.v; }
        case 'try': try { return yield* inner(x.body, s); } catch (e) {
          if (!(e instanceof Err) || (!e.obj && !/Exception$/.test(e.code || '')) || e.code === 'StackOverflowException') throw e; const o = asObj(e);
          for (const c of x.catches) if (!c.type || isA(o.type, find(c.type))) { const q = new Scope(s); q.v.set('#ex', { v: e }); if (c.name) q.add(c.name, o); if (c.when && !bool(yield* ev(c.when, q), c.line)) continue; out.caught++; mark(c.line); return yield* inner(c.body, q); } throw e;
        } finally { if (x.fin) yield* inner(x.fin, s); }
        case 'sw': { const v = yield* ev(x.a, s); let last = null; for (const part of x.parts) for (const a of part.pats) { if (a.pat.k === 'any') { last = part; continue; } const q = new Scope(s); if (matches(a.pat, v, q, x.line) && (!a.when || bool(yield* ev(a.when, q), x.line))) { const r = yield* inner(part.body, q); return r?.k === 'brk' ? undefined : r; } } if (last) { const r = yield* inner(last.body, s); return r?.k === 'brk' ? undefined : r; } return; }
        case 'if': if (bool(yield* ev(x.c, s), x.line)) return yield* inner(x.a, s); if (x.b) return yield* inner(x.b, s); return;
        case 'while': while (bool(yield* ev(x.c, s), x.line)) { const r = yield* inner(x.body, s); if (r?.k === 'brk') break; if (r?.k === 'ret') return r; mark(x.line); } return;
        case 'do': do { const r = yield* inner(x.body, s); if (r?.k === 'brk') break; if (r?.k === 'ret') return r; } while (bool(yield* ev(x.c, s), x.line)); return;
        case 'for': { const q = new Scope(s); if (x.a) { if (x.a.k === 'decl') { for (const d of x.a.vars) { const v = yield* ev(d.init, q); q.add(d.name, fit(v, x.a.type, d.line, d.name), x.a.type === 'var' ? kindOf(v) : x.a.type); } } else yield* ev(x.a.e, q); } while (!x.c || bool(yield* ev(x.c, q), x.line)) { const r = yield* inner(x.body, q); if (r?.k === 'brk') break; if (r?.k === 'ret') return r; for (const y of x.step) yield* ev(y.e, q); mark(x.line); } q.close(); return; }
        case 'foreach': { const list = yield* ev(x.e, s); let first = true; for (const v of items(list, x.line)) { tick(x.line); if (!first) mark(x.line); first = false; const r = yield* inner(x.body, s, q => { q.add(x.name, v).ro = true; }); if (r?.k === 'brk') break; if (r?.k === 'ret') return r; } return; }
      }
    }

    try {
      const ast = parse(src); types = link(ast.types, prelude()); generic = ast.generic; check(ast, types);
      const main = spawn((function* () { const s = new Scope(null); const r = yield* block(ast, s); return r; })(), 1); main.seen = true;
      while (queue.length) {
        let i = 0; for (let j = 1; j < queue.length; j++) if (queue[j].t < queue[i].t || (queue[j].t === queue[i].t && queue[j].o < queue[i].o)) i = j;
        const [q] = queue.splice(i, 1); if (q.t > LIMIT.seconds) { out.cut = true; break; } clock = Math.max(clock, q.t); q.fn();
      }
      if (main.err) throw main.err; const failed = tasks.find(t => t.err && !t.given); if (failed) throw failed.err;
      out.ok = true;
    } catch (e) {
      if (!(e instanceof Err)) { if (e instanceof RangeError) e = new Err('This code calls itself without an end.', 0); else throw e; }
      out.error = { text: e.message, line: e.line || 0, code: e.code || '' };
    }
    out.total = out.cut ? LIMIT.seconds : Math.max(clock, ...out.motions.map(m => m.t1), 0); return out;
  }
  // Where the classes start, so the test can hand both halves to the real compiler.
  const split = src => { const { start } = parse(src); return start === null ? [src, ''] : [src.slice(0, start), src.slice(start)]; };
  return { run, split, trackAt, lex, METHODS, PROPS, KINDS, START, LIMIT };
})();
if (typeof module !== 'undefined') module.exports = { CS };
