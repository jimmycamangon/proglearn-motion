// Compiles every lesson, every answer and a set of tricky snippets with the real
// C# compiler, runs them, and compares what they print, which moves they start and
// where the shapes end up with the playground's own engine.
// Usage: node tests/compare.mjs
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
const run = promisify(execFile), here = new URL('..', import.meta.url);
const box = vm.createContext({ console, module: undefined });
for (const f of ['lang.js', 'lessons.js']) vm.runInContext(readFileSync(new URL(f, here), 'utf8') + (f === 'lang.js' ? ';globalThis.CS=CS' : ';globalThis.LESSONS=LESSONS;globalThis.U=U'), box);
const { CS, LESSONS, U } = box;

const SNIPPETS = {
  'whole number division': 'Console.WriteLine(7 / 2); Console.WriteLine(7 / 2.0); Console.WriteLine(-7 / 2); Console.WriteLine(-7 % 3); Console.WriteLine(1 / 3.0); Console.WriteLine(0.1 + 0.2);',
  'number to text': 'double d = 3; Console.WriteLine(d); Console.WriteLine($"{d:0.00} {1.5} {true} {10:F1}"); Console.WriteLine("a" + 1 + 2); Console.WriteLine(1 + 2 + "a"); Console.WriteLine((int)3.99);',
  'int overflow wraps': 'int big = 2147483647; big = big + 1; Console.WriteLine(big); int m = 100000; Console.WriteLine(m * m);',
  'rounding': 'Console.WriteLine(Math.Round(2.5)); Console.WriteLine(Math.Round(3.5)); Console.WriteLine(Math.Round(2.345, 1)); Console.WriteLine(Math.Max(3, 4.5)); Console.WriteLine(Math.Abs(-4));',
  'for shares its variable': 'var f = new List<Func<int>>(); for (int i = 0; i < 3; i++) { f.Add(() => i); } foreach (var g in f) Console.WriteLine(g());',
  'foreach does not': 'var f = new List<Func<int>>(); foreach (var i in new[] { 1, 2, 3 }) { f.Add(() => i); } foreach (var g in f) Console.WriteLine(g());',
  'Where is lazy': 'var n = new List<int> { 5, 20, 30 }; var big = n.Where(x => x > 10); n.Add(40); Console.WriteLine(big.Count()); var now = n.Where(x => x > 10).ToList(); n.Add(50); Console.WriteLine(now.Count);',
  'LINQ chain': 'var n = Enumerable.Range(1, 10); Console.WriteLine(n.Where(x => x % 2 == 0).Select(x => x * x).Sum()); Console.WriteLine(n.Average()); Console.WriteLine(n.Skip(2).Take(3).Last()); Console.WriteLine(n.Any(x => x > 9)); Console.WriteLine(n.All(x => x > 1)); foreach (var x in n.OrderByDescending(x => x).Take(3)) Console.WriteLine(x);',
  'order is stable': 'var w = new List<string> { "bb", "a", "cc", "d" }; foreach (var x in w.OrderBy(x => x.Length)) Console.WriteLine(x); Console.WriteLine(w[1].ToUpper() + w.Count + w.IndexOf("cc")); w.RemoveAt(0); w.Insert(1, "z"); foreach (var x in w) Console.WriteLine(x);',
  'one object two names': 'var a = new Ball { X = 10 }; var b = a; b.X = 50; Console.WriteLine(a.X); Console.WriteLine(a == b); var c = a.Copy(); c.X = 7; Console.WriteLine(a.X); Console.WriteLine(a == c);',
  'numbers are copied': 'int a = 1; int b = a; b++; Console.WriteLine($"{a} {b}"); int c = b++ + ++b; Console.WriteLine(c); c += 5; c *= 2; c -= 1; Console.WriteLine(c);',
  'methods': 'int Add(int a, int b = 10) { return a + b; } double Half(double x) => x / 2; Console.WriteLine(Add(1)); Console.WriteLine(Add(1, 2)); Console.WriteLine(Half(5)); Console.WriteLine(Add(b: 1, a: 5)); int Fact(int n) => n <= 1 ? 1 : n * Fact(n - 1); Console.WriteLine(Fact(6));',
  'async returns a value': 'async Task<int> Slow(int x) { await Task.Delay(300); return x * 2; } var t = Slow(4); Console.WriteLine("started"); Console.WriteLine(await t); Console.WriteLine(await Slow(1) + await Slow(2));',
  'async order': 'async Task Say(string s, int ms) { Console.WriteLine("go " + s); await Task.Delay(ms); Console.WriteLine("done " + s); } var a = Say("a", 900); var b = Say("b", 300); Console.WriteLine("both"); await Task.WhenAll(a, b); Console.WriteLine("end");',
  'loops': 'int i = 0; while (true) { i++; if (i == 2) continue; if (i > 4) break; Console.WriteLine(i); } do { i--; } while (i > 0); Console.WriteLine(i); for (int a = 0, b = 5; a < b; a++, b--) Console.WriteLine(a + " " + b);',
  'null and choices': 'string s = null; Console.WriteLine(s ?? "none"); s ??= "set"; Console.WriteLine(s?.Length); Ball q = null; Console.WriteLine(q?.X == null); Console.WriteLine(5 > 3 ? "yes" : "no"); Console.WriteLine(!(1 == 2) && (true || false));',
  'type checks': 'Shape s = new Star { Size = 10 }; Console.WriteLine(s is Star); Console.WriteLine(s is Ball); double z = s.Size; Console.WriteLine(z); var l = new List<Ball> { new Ball(), new Ball() }; l[0].Color = "teal"; Console.WriteLine(l.Count(b => b.Color == "teal"));',
  'overlapping moves': 'var a = new Ball(); var b = new Box(); var t = a.MoveTo(100, 100, 2); await b.Jump(); await b.Spin(); await t; await b.GrowTo(200); await a.FadeTo(0.5); await Task.WhenAll(new List<Shape> { a, b }.Select(s => s.MoveTo(300, 50, 0.5)));',
  'inner scopes': 'int total = 0; for (int i = 0; i < 3; i++) { int sq = i * i; total += sq; } { int sq = 100; total += sq; } Console.WriteLine(total); Func<int, int> twice = x => x * 2; Console.WriteLine(twice(21));'
};
// Code the real compiler refuses: the playground must refuse it with the same code.
const BROKEN = {
  CS1002: 'var a = 5', CS0103: 'Console.WriteLine(ball);', CS0266: 'int a = 2.5;', CS0029: 'int a = 5; if (a = 6) { }', CS0128: 'int a = 1; int a = 2;', CS0136: 'int a = 1; { int a = 2; Console.WriteLine(a); }', CS1061: 'var b = new Ball(); b.Colour = "gold";', CS0117: 'var b = new Ball { Colour = "gold" };', CS4033: 'void F() { await Task.Delay(1); } F();', CS4032: 'Task F() { await Task.Delay(1); return null; } F();', CS0201: 'int a = 5; a + 1;', CS7036: 'var b = new Ball(); await b.MoveTo(5);', CS1656: 'foreach (var b in new List<Ball>()) { b = new Ball(); }', CS1513: 'if (true) { Console.WriteLine(1);', CS0818: 'var a;'
};

const STUB = `#nullable disable
using System; using System.Collections.Generic; using System.Linq; using System.Threading.Tasks; using System.Globalization;
public class Shape {
  public static List<Shape> All = new(); public static List<string> Log = new(); public int Id;
  public double X { get; set; } = 450; public double Y { get; set; } = 250; public double Size { get; set; } = 80; public string Color { get; set; } = "gold"; public double Rotation { get; set; } public double Opacity { get; set; } = 1; public string Text { get; set; } = "";
  protected Shape() { Id = All.Count; All.Add(this); }
  async Task Do(string n, double s, Action end) { lock (Log) Log.Add(Id + "." + n); await Task.Delay((int)(s * 1000 * 0.2)); end(); }
  public Task MoveTo(double x, double y, double seconds = 1) => Do("MoveTo", seconds, () => { X = x; Y = y; });
  public Task GrowTo(double size, double seconds = 0.6) => Do("GrowTo", seconds, () => Size = size);
  public Task Spin(double degrees = 360, double seconds = 0.8) { var to = Rotation + degrees; return Do("Spin", seconds, () => Rotation = to); }
  public Task FadeTo(double opacity, double seconds = 0.6) => Do("FadeTo", seconds, () => Opacity = opacity);
  public Task Jump(double height = 110, double seconds = 0.6) => Do("Jump", seconds, () => { });
  protected T Fill<T>(T o) where T : Shape { o.X = X; o.Y = Y; o.Size = Size; o.Color = Color; o.Rotation = Rotation; o.Opacity = Opacity; o.Text = Text; return o; }
  public string End() => FormattableString.Invariant($"{Id} {GetType().Name} {X:0.0} {Y:0.0} {Size:0.0} {Color} {Rotation:0.0} {Opacity:0.0}");
}
public class Ball : Shape { public Ball Copy() => Fill(new Ball()); } public class Box : Shape { public Box Copy() => Fill(new Box()); } public class Star : Shape { public Star Copy() => Fill(new Star()); }
public static class Task2 { public static Task Delay(int ms) => System.Threading.Tasks.Task.Delay(ms / 5); }
public static class Main0 { public static async Task Main() { CultureInfo.CurrentCulture = CultureInfo.InvariantCulture; foreach (var (n, f) in P.All) { Shape.All.Clear(); Shape.Log.Clear(); Console.WriteLine("@@" + n); await f(); Console.WriteLine("@log " + string.Join(",", Shape.Log)); foreach (var s in Shape.All) Console.WriteLine("@end " + s.End()); } } }`;

const cases = [...LESSONS.flatMap(l => [[`${l.id}: lesson`, l.code], ...l.goals.map((g, i) => [`${l.id}: answer ${i + 1}`, g.answer])]), ...Object.entries(SNIPPETS)];
const engine = code => { const r = CS.run(code), u = U(r); return { r, text: r.error ? `ERROR line ${r.error.line}: ${r.error.code} ${r.error.text}` : [...r.prints.map(p => p.text), '@log ' + r.motions.filter(m => m.shape !== null).map(m => m.shape + '.' + m.name).join(','), ...r.shapes.map(s => `@end ${s.id} ${s.kind} ${['X', 'Y', 'Size'].map(k => u.end(s, k).toFixed(1)).join(' ')} ${u.end(s, 'Color')} ${u.end(s, 'Rotation').toFixed(1)} ${u.end(s, 'Opacity').toFixed(1)}`)].join('\n') }; };
let bad = 0; const say = (ok, name, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok ' : 'BAD'} ${name}${ok ? '' : '\n' + more}`); };

const root = mkdtempSync(join(tmpdir(), 'motion-'));
try {
  const proj = '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net9.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings><UseAppHost>false</UseAppHost><InvariantGlobalization>true</InvariantGlobalization><NoWarn>CS4014;CS8321;CS0219;CS1998;CS0642</NoWarn></PropertyGroup></Project>';
  const src = `#nullable disable\nusing System; using System.Collections.Generic; using System.Linq; using System.Threading.Tasks;\npublic static class P { public static (string, Func<Task>)[] All = { ${cases.map(([n], i) => `(${JSON.stringify(n)}, C${i})`).join(', ')} };\n${cases.map(([, c], i) => `static async Task C${i}() {\n${c.replace(/Task\.Delay/g, 'Task2.Delay')}\n}`).join('\n')}\n}`;
  const { mkdirSync } = await import('node:fs'); const good = join(root, 'good'), broke = join(root, 'broke'); mkdirSync(good); mkdirSync(broke);
  writeFileSync(join(good, 'v.csproj'), proj); writeFileSync(join(good, 'Stub.cs'), STUB); writeFileSync(join(good, 'P.cs'), src);
  writeFileSync(join(broke, 'v.csproj'), proj); writeFileSync(join(broke, 'Stub.cs'), STUB.replace(/public static class Main0[\s\S]*/, 'public static class M { public static void Main() { } }'));
  // Syntax errors hide the type errors of other files, so they get their own pass.
  const syntax = ['CS1002', 'CS1513'], build = d => run('dotnet', ['build', d, '-o', join(d, 'out'), '-v', 'q', '-nologo', '-m:1', '-nodeReuse:false']).then(x => x.stdout, x => x.stdout || x.message);
  const brokeS = join(root, 'syntax'); mkdirSync(brokeS); writeFileSync(join(brokeS, 'v.csproj'), proj); writeFileSync(join(brokeS, 'Stub.cs'), 'public static class M { public static void Main() { } }');
  for (const [code, c] of Object.entries(BROKEN)) writeFileSync(join(syntax.includes(code) ? brokeS : broke, code + '.cs'), `#nullable disable\nusing System; using System.Collections.Generic; using System.Linq; using System.Threading.Tasks;\nstatic class X${code} { static async Task T() {\n${c}\n} }`);
  const [b1, b2, b3] = await Promise.all([build(good), build(broke), build(brokeS)]);
  let real; try { real = (await run('dotnet', [join(good, 'out', 'v.dll')], { maxBuffer: 1e7 })).stdout.replace(/\r/g, ''); } catch (e) { console.log(b1.slice(0, 3000)); throw e; }
  const parts = Object.fromEntries(real.split('@@').slice(1).map(x => { const i = x.indexOf('\n'); return [x.slice(0, i), x.slice(i + 1).trim()]; }));
  // Moves that start at the very same moment may come in any order in .NET.
  const tidy = (t, r) => t.replace(/^@log (.*)$/m, (m, l) => { const have = l.split(','), res = []; for (const t0 of [...new Set(r.motions.filter(q => q.shape !== null).map(q => q.t0.toFixed(3)))]) res.push(...have.splice(0, r.motions.filter(q => q.shape !== null && q.t0.toFixed(3) === t0).length).sort()); return '@log ' + [...res, ...have].join(','); });
  for (const [n, c] of cases) { const e = engine(c); say(tidy(parts[n], e.r) === tidy(e.text.trim(), e.r), n, `--- .NET\n${parts[n]}\n--- playground\n${e.text}`); }
  for (const [code, c] of Object.entries(BROKEN)) { const e = CS.run(c), net = b2 + b3, has = new RegExp(`${code}\\.cs\\(\\d+,\\d+\\): error ${code}`).test(net); say(has && e.error?.code === code, `refuses: ${code}`, `.NET gave it: ${has}; playground: ${e.error ? e.error.code + ' ' + e.error.text : 'accepted it'}\n${(net.match(new RegExp(`${code}\\.cs.*`)) || [''])[0]}`); }
} finally { rmSync(root, { recursive: true, force: true }); }

// Each goal must be unsolved by the lesson code and solved by its own answer.
for (const l of LESSONS) { if (l.notes.length !== l.code.split('\n').length) say(false, `${l.id}: notes`, `${l.notes.length} notes for ${l.code.split('\n').length} lines`); const s = CS.run(l.code); l.goals.forEach((g, i) => { const a = CS.run(g.answer); say(!g.ok(s, U(s)) && g.ok(a, U(a)), `${l.id}: goal ${i + 1} is fair`, `start already passes: ${g.ok(s, U(s))}; answer passes: ${g.ok(a, U(a))}`); }); }
for (const [n, c, want] of [['endless loop', 'while (true) { }', /never ends/], ['endless calls', 'void F() { F(); } F();', /without an end/], ['endless motion is cut', 'var b = new Ball(); while (true) { await b.Jump(); }', null], ['list changed in loop', 'var l = new List<int> { 1, 2 }; foreach (var x in l) { l.Add(3); }', /changed/], ['typo help', 'var ball = new Ball(); bal.X = 5;', /Did you mean ball/], ['null', 'Ball b = null; b.X = 5;', /null/]]) { const r = CS.run(c); say(want ? want.test(r.error?.text || '') : r.ok && r.cut, n, JSON.stringify(r.error)); }
console.log(bad ? `\n${bad} differences` : '\nEverything matches.'); process.exit(bad ? 1 : 0);
