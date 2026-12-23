// Each topic explains itself first (what, imagine, stage, and a note per line),
// then hands over the code. notes[i] belongs to line i+1 of code.
// goals: text, hint, answer (a full working program, or change: what to replace in the code) and ok(r, u), which looks at
// what the program did: r is the result from CS.run, u holds the helpers below.
const U = r => {
  const end = (s, k) => CS.trackAt(s.tracks[k].at(-1), r.total);
  return {
    end, on: s => { const x = end(s, 'X'), y = end(s, 'Y'); return x >= 0 && x <= 900 && y >= 0 && y <= 500; },
    did: (name, s) => r.motions.filter(m => m.name === name && (s === undefined || m.shape === s.id)),
    overlap: (a, b) => a && b && a.t0 < b.t1 - .01 && b.t0 < a.t1 - .01,
    kind: k => r.shapes.filter(s => s.kind === k),
    text: s => s.tracks.Text[0].to, texts: s => s.tracks.Text.map(t => t.to), said: t => r.prints.some(p => p.text.includes(t)) || r.motions.some(m => m.name === 'Say' && m.text.includes(t)),
    rows: () => r.shapes.filter(s => s.kind === 'Box' && end(s, 'Width') > 200), icon: n => r.shapes.filter(s => s.tracks.Icon.some(t => t.to === n)), calls: n => r.lines.filter(x => x.ev?.k === 'call' && (!n || x.ev.text.startsWith(n + '('))).map(x => x.ev), asked: n => r.lines.filter(x => x.ev?.k === 'call' && r.shapes[x.ev.to].tracks.Icon.some(t => t.to === n)).length, senders: () => new Set(r.motions.filter(m => m.name === 'SendTo').map(m => m.shape)),
    names: s => { const live = new Map(); r.binds.forEach(b => live.set(b.cell, b)); return new Set([...live.values()].filter(b => b.shape === s.id).map(b => b.name)).size; }
  };
};
// The groups in the bar at the top. A topic without a cat belongs to the basics.
const CATS = [['basics', 'Basics'], ['crud', 'CRUD'], ['di', 'Dependency injection'], ['patterns', 'Patterns'], ['arch', 'Architecture'], ['free', 'Free play']];
// In told(), everything after //# is the note for that line. Under ===== comes the drawing code: it only makes the
// pictures, so the page keeps it out of sight. whole() puts both together, and that is the program that runs.
const MARK = '// ----- Drawing code: this part only makes the pictures -----';
const whole = (l, code = l.code, draw = l.draw) => (draw ? `${code.trimEnd()}\n\n${draw}` : code);
const told = all => { const [src, draw] = all.split('\n=====\n'); const l = src.trim().split('\n').map(x => x.split(/\s*\/\/# /)); return { code: l.map(x => x[0]).join('\n'), notes: l.map(x => x[1] || ''), draw: draw && `${MARK}\n${draw.trim()}` }; };
// An answer is the lesson code with a few pieces replaced. A start (for the longer ones) is the answer with the
// important part taken out again, and a comment "Your turn" in its place.
const swap = (code, ...pairs) => pairs.reduce((c, [a, b]) => { if (!c.includes(a)) throw new Error('answer: no ' + a); return c.replace(a, () => b); }, code);
const topic = (o, src, goals) => { const t = told(src); return { ...o, ...t, goals: goals.map(({ change, start, ...g }) => { const answer = swap(t.code, ...change); return { ...g, answer, start: start && swap(answer, ...start).replace(/^( *)(\S.*) (\/\/ Your turn: .*)$/gm, '$1$3\n$1$2') }; // the comment gets its own line, so it is easy to see on a phone
   }) }; };
const LESSONS = [
  topic({
    id: 'loops', tab: 'Loops', title: 'A loop repeats the work, so you write it once',
    what: 'A for loop runs the same block of code again and again. It keeps a counter, usually called i, that goes up by one each time.',
    imagine: 'you are stamping five envelopes. You do not plan five separate jobs. You repeat one job, and count: 0, 1, 2, 3, 4.',
    stage: 'The stamp visits one letter in each trip through the loop. Under every letter you see what i was at that moment.'
  }, `
var stamp = Draw.Stamp(); //# One stamp. It has to visit every letter.

for (int i = 0; i < 5; i++) //# Repeat while i is below 5. i starts at 0 and goes up by one.
{
    var letter = Draw.Letter(i); //# Take the next letter. Its number is i.
    await Draw.Press(stamp, letter); //# Press the stamp on it.
    letter.Color = "gold"; //# This letter is done. Then the loop goes back to the top.
}

await stamp.Say("i is not below the limit any more, so the loop stops"); //# The line after the loop runs once, at the end.
=====
static class Draw
{
    public static Box Stamp() => new Box { X = 90, Y = 110, Size = 90, Color = "rose", Icon = "stamp" };

    public static Box Letter(int i) => new Box { X = 90 + i * 102, Y = 340, Size = 84, Color = "gray", Icon = "mail", Text = $"i = {i}" };

    public static async Task Press(Box stamp, Box letter)
    {
        await stamp.MoveTo(letter.X, 110, 0.4);
        await stamp.MoveTo(letter.X, 272, 0.2);
        await stamp.MoveTo(letter.X, 110, 0.2);
    }
}`, [
    { text: 'Stamp 8 letters.', hint: 'Change i < 5 to i < 8.', ok: (r, u) => u.icon('mail').length === 8 && u.icon('mail').every(u.on), change: [['i < 5', 'i < 8']] },
    { text: 'Make every second letter teal.', hint: 'i % 2 is what is left after dividing by 2. It is 0 for 0, 2 and 4. Try letter.Color = i % 2 == 0 ? "teal" : "gold";', ok: (r, u) => { const l = u.icon('mail'), c = l.map(s => u.end(s, 'Color') === 'teal'); return l.length > 3 && c[0] !== c[1] && c.every((x, i) => x === c[i % 2]); }, change: [['letter.Color = "gold";', 'letter.Color = i % 2 == 0 ? "teal" : "gold";']] },
    { text: 'Make every letter bigger than the one before.', hint: 'Add a line under Draw.Letter that uses i: letter.Size = 40 + i * 12;', ok: (r, u) => u.icon('mail').length > 2 && u.icon('mail').every((s, i, l) => !i || u.end(s, 'Size') > u.end(l[i - 1], 'Size')), change: [['Draw.Letter(i);', 'Draw.Letter(i);\n    letter.Size = 40 + i * 12;']] }
  ]),
  topic({
    id: 'references', tab: 'Two names', title: 'Two variables can lead to the same object',
    what: 'A variable does not hold the house itself. It holds a reference, which is a way to reach the house. Writing var b = a copies the reference, so now two names reach one house.',
    imagine: 'two people have the key to the same house. If one of them paints it red, the other one comes home to a red house. There was only ever one house.',
    stage: 'The framed names above the house are the variables. Their lines show which house they lead to. Watch what happens on line 2.'
  }, `
var a = new Box { X = 240, Size = 170, Color = "gold", Icon = "house" }; //# Build one gold house. The variable a leads to it.
var b = a; //# b now leads to the same house. No second house appears.
b.Color = "rose"; //# Paint it through b.
await b.Say("b painted me"); //# It is the only house, so a sees the new colour too.
Console.WriteLine($"a is {a.Color}, b is {b.Color}"); //# Ask both names for the colour. They say the same.
await b.MoveTo(650, 250); //# Move it through b. The name a travels along.`, [
    { text: 'Make b its own house, so that a stays gold and only b moves.', hint: 'A shape can make a real copy of itself: a.Copy().', ok: (r, u) => r.shapes.length === 2 && u.end(r.shapes[0], 'Color') === 'gold' && u.end(r.shapes[1], 'Color') !== 'gold' && !u.did('MoveTo', r.shapes[0]).length && u.did('MoveTo', r.shapes[1]).length > 0, change: [['var b = a;', 'var b = a.Copy();']] },
    { text: 'Give one house a third name, c, and use c to grow it to 200.', hint: 'var c = b; and then await c.GrowTo(200);', ok: (r, u) => r.shapes.some(s => u.names(s) >= 3 && Math.abs(u.end(s, 'Size') - 200) < 1), change: [['var b = a;', 'var b = a;\nvar c = b;'], ['await b.MoveTo(650, 250);', 'await b.MoveTo(650, 250);\nawait c.GrowTo(200);']] },
    { text: 'Ask C# if a and b are the same object, and print the answer.', hint: 'Console.WriteLine(a == b); prints True or False.', ok: r => r.prints.some(p => p.text === 'True' || p.text === 'False'), change: [['var b = a;', 'var b = a;\nConsole.WriteLine(a == b);']] }
  ]),
  topic({
    id: 'methods', tab: 'Methods', title: 'A method gives a set of steps one name',
    what: 'When you need the same steps in more than one place, put them in a method. Whatever you pass in the brackets is called an argument, and the method uses it under its own name.',
    imagine: 'you teach a dance once and call it “the routine”. After that, you point at someone and say “do the routine”. You never explain the steps again.',
    stage: 'Ana and Ben do the same routine, one after the other. The name who moves to the person the method is working on.'
  }, `
async Task Dance(Shape who) //# This describes a routine called Dance. who is the person that will do it.
{
    await who.Say("My turn!", 0.8); //# First step: say something.
    await who.Jump(); //# Second step: jump, and wait until the landing.
    await who.Spin(); //# Third step: turn around once.
}

var ana = Draw.Ana(); //# Here is Ana.
var ben = Draw.Ben(); //# Here is Ben.

await Dance(ana); //# Ana does the routine. Inside the method, who means Ana.
await Dance(ben); //# Ben does the same routine. Now who means Ben.
=====
static class Draw
{
    public static Box Ana() => new Box { X = 280, Y = 300, Size = 150, Color = "gold", Icon = "person", Text = "Ana" };
    public static Box Ben() => new Box { X = 620, Y = 300, Size = 150, Color = "sky", Icon = "person", Text = "Ben" };
}`, [
    { text: 'Add a step to the routine, so both also grow.', hint: 'Add await who.GrowTo(190); inside Dance. You only need to write it once.', ok: (r, u) => r.shapes.length > 1 && r.shapes.every(s => u.did('GrowTo', s).length), change: [['    await who.Spin();', '    await who.Spin();\n    await who.GrowTo(190);']] },
    { text: 'Make them dance at the same time.', hint: 'await Task.WhenAll(Dance(ana), Dance(ben)); starts both and waits for both.', ok: (r, u) => r.shapes.length > 1 && u.overlap(u.did('Jump', r.shapes[0])[0], u.did('Jump', r.shapes[1])[0]), change: [['await Dance(ana);\nawait Dance(ben);', 'await Task.WhenAll(Dance(ana), Dance(ben));']] },
    { text: 'Let the method take a number, so Ana jumps more often than Ben.', hint: 'Write Dance(Shape who, int times), loop over times, then call Dance(ana, 3) and Dance(ben, 1).', ok: (r, u) => r.shapes.length > 1 && u.did('Jump', r.shapes[1]).length > 0 && u.did('Jump', r.shapes[0]).length > u.did('Jump', r.shapes[1]).length, start: [['    for (int i = 0; i < times; i++)\n    {\n        await who.Jump();\n    }', '    // Your turn: jump as often as times says. Put a for loop around this line.\n    await who.Jump();']], change: [['Shape who', 'Shape who, int times'], ['    await who.Jump();', '    for (int i = 0; i < times; i++)\n    {\n        await who.Jump();\n    }'], ['Dance(ana)', 'Dance(ana, 3)'], ['Dance(ben)', 'Dance(ben, 1)']] }
  ]),
  topic({
    id: 'linq', tab: 'LINQ', title: 'LINQ picks things from a list with one short rule',
    what: 'Where goes through a list and keeps only the items that match your rule. The rule p => p.Size > 90 reads as: for each package p, is its size above 90?',
    imagine: 'you tell a helper: “bring me the big ones.” You do not explain how to walk along the shelf. You only say what you want.',
    stage: 'The number under each package is its size. A cross or a tick shows the rule looking at that package. The ones with a tick turn gold and jump.'
  }, `
var packages = new List<Box>(); //# An empty list that can hold packages.
for (int i = 0; i < 6; i++) //# Do this 6 times.
{
    int size = 50 + i * 14; //# Each one is a bit bigger than the last.
    packages.Add(Draw.Package(i, size)); //# Put the package on the shelf.
}

var big = packages.Where(p => p.Size > 90); //# The rule: keep sizes above 90. C# checks a package only when the loop below asks for the next one.

foreach (var package in big) //# Go through the ones that match, one at a time.
{
    package.Color = "gold"; //# This one fits the rule.
    await package.Jump(); //# Make it jump, and wait until it lands.
}
=====
static class Draw
{
    public static Box Package(int place, int size) => new Box { X = 90 + place * 120, Y = 310, Size = size, Color = "sky", Icon = "package", Text = $"{size}" };
}`, [
    { text: 'Make only the small packages jump.', hint: 'Turn the rule around: p.Size < 90.', ok: (r, u) => { const j = u.did('Jump').map(m => u.end(r.shapes[m.shape], 'Size')), rest = r.shapes.filter(s => !u.did('Jump', s).length).map(s => u.end(s, 'Size')); return j.length > 0 && rest.length > 0 && Math.max(...j) < Math.min(...rest); }, change: [['p.Size > 90', 'p.Size < 90']] },
    { text: 'Make them jump in order, from the biggest to the smallest.', hint: 'Add .OrderByDescending(p => p.Size) after the Where. Watch the ticks: now all packages are checked first, because sorting needs them all.', ok: (r, u) => { const j = u.did('Jump').map(m => u.end(r.shapes[m.shape], 'Size')); return j.length > 2 && j.every((x, i) => !i || x < j[i - 1]); }, change: [['p.Size > 90)', 'p.Size > 90).OrderByDescending(p => p.Size)']] },
    { text: 'Add one more big package after the Where line. Does it jump too?', hint: 'Before the foreach: packages.Add(Draw.Package(6, 100)); It jumps, because Where only looks at the list when the foreach starts.', ok: (r, u) => r.shapes.length > 6 && u.did('Jump', r.shapes.at(-1)).length > 0, change: [['\nforeach', '\npackages.Add(Draw.Package(6, 100));\n\nforeach']] }
  ]),
  topic({
    id: 'await', tab: 'Await', title: 'await decides what waits and what happens together',
    what: 'MoveTo takes time. With await, the next line starts only when the move is finished. Without it, the next line starts right away and both moves run together.',
    imagine: 'you order a coffee and a sandwich. You can wait for the coffee before you order the sandwich, or order both and wait once.',
    stage: 'The sandwich only leaves when the coffee has arrived. The bars in the timeline under the stage show the same: one after the other.'
  }, `
var coffee = Draw.Coffee(); //# The kitchen makes a coffee.
var sandwich = Draw.Sandwich(); //# And a sandwich.
var you = Draw.You(); //# This is you, waiting.

await coffee.MoveTo(620, 140); //# Bring the coffee. It takes one second, and we wait until it arrives.
await sandwich.MoveTo(620, 340); //# Only now does the sandwich leave. That is another second.
await you.Say("Finally, I can eat"); //# Two seconds of waiting in total.
=====
static class Draw
{
    public static Box Coffee() => new Box { X = 130, Y = 140, Size = 110, Color = "gold", Icon = "cup", Text = "Coffee" };
    public static Box Sandwich() => new Box { X = 130, Y = 340, Size = 110, Color = "rose", Icon = "sandwich", Text = "Sandwich" };
    public static Box You() => new Box { X = 800, Y = 250, Size = 130, Color = "sky", Icon = "person", Text = "You" };
}`, [
    { text: 'The kitchen is fast today. Let the coffee arrive in half a second.', hint: 'MoveTo takes the seconds as a third value: coffee.MoveTo(620, 140, 0.5);', ok: (r, u) => { const m = r.shapes.length > 1 && u.did('MoveTo', r.shapes[0])[0]; return !!m && Math.abs(m.t1 - m.t0 - .5) < .06 && u.did('MoveTo', r.shapes[1]).length > 0; }, change: [['coffee.MoveTo(620, 140)', 'coffee.MoveTo(620, 140, 0.5)']] },
    { text: 'Bring both at the same time, so you wait one second instead of two.', hint: 'Start both without await, keep the tasks, then await Task.WhenAll(a, b);', ok: (r, u) => { const [a, b] = [r.shapes[0], r.shapes[1]].map(s => s && u.did('MoveTo', s)[0]); return u.overlap(a, b) && Math.abs(a.t0 - b.t0) < .06; }, change: [['await coffee.MoveTo(620, 140);\nawait sandwich.MoveTo(620, 340);', 'var a = coffee.MoveTo(620, 140);\nvar b = sandwich.MoveTo(620, 340);\nawait Task.WhenAll(a, b);']] },
    { text: 'Send the sandwich half a second after the coffee, while the coffee is still on its way.', hint: 'Start the coffee and keep its task, then await Task.Delay(500); and start the sandwich. 500 is in milliseconds.', ok: (r, u) => { if (r.shapes.length < 2) return false; const a = u.did('MoveTo', r.shapes[0])[0], b = u.did('MoveTo', r.shapes[1])[0]; return !!u.overlap(a, b) && Math.abs(b.t0 - a.t0 - .5) < .06; }, change: [['await coffee.MoveTo(620, 140);\nawait sandwich.MoveTo(620, 340);', 'var first = coffee.MoveTo(620, 140);\nawait Task.Delay(500);\nawait sandwich.MoveTo(620, 340);\nawait first;']] },
    { text: 'You ordered the wrong thing. After both arrive, send them back together.', hint: 'Do the Task.WhenAll once to go right, then a second time to go back to X = 130.', ok: (r, u) => r.shapes.length > 1 && r.shapes.slice(0, 2).every(s => u.did('MoveTo', s).length > 1 && Math.abs(u.end(s, 'X') - 130) < 2) && u.overlap(u.did('MoveTo', r.shapes[0]).at(-1), u.did('MoveTo', r.shapes[1]).at(-1)), change: [['await coffee.MoveTo(620, 140);\nawait sandwich.MoveTo(620, 340);\nawait you.Say("Finally, I can eat");', 'await Task.WhenAll(coffee.MoveTo(620, 140), sandwich.MoveTo(620, 340));\nawait you.Say("That is not mine");\nawait Task.WhenAll(coffee.MoveTo(130, 140), sandwich.MoveTo(130, 340));']] }
  ]),
  {
    id: 'free', cat: 'free', tab: 'Free play', title: 'Now make something of your own',
    what: 'Everything from the other topics works here together: loops, lists, methods, LINQ and await. This example puts 24 balls in a circle and opens it like a flower.',
    imagine: 'you are directing a stage show. You decide who appears, where they stand, and who moves when.',
    stage: 'Every ball gets its own angle. Cos and Sin turn that angle into a place on a circle.',
    code: `var colors = new[] { "gold", "rose", "lilac", "sky", "teal" };
var dots = new List<Ball>();

for (int i = 0; i < 24; i++)
{
    dots.Add(new Ball { X = 450, Y = 250, Size = 34, Color = colors[i % 5] });
}

async Task Ring(double radius, double turn)
{
    var moves = dots.Select((dot, i) =>
    {
        double angle = i * Math.PI * 2 / 24 + turn;
        return dot.MoveTo(450 + Math.Cos(angle) * radius, 250 + Math.Sin(angle) * radius, 0.9);
    });
    await Task.WhenAll(moves);
}

await Ring(200, 0);
await Ring(90, 1);
await Ring(220, 2);`,
    notes: ['Five colours to choose from.', 'A list for the balls.', '', 'Do this 24 times.', '', 'Add a ball in the middle. i % 5 picks its colour.', '', '', 'A method that arranges the balls in a ring.', '', 'For each ball, work out its own move.', '', 'Each ball gets its own angle around the circle.', 'The angle becomes an X and a Y.', '', 'Start every move at once, and wait for all of them.', '', '', 'Open the ring.', 'Close it, with a turn.', 'Open it again, wider.'],
    goals: []
  }
];
if (typeof module !== 'undefined') module.exports = { LESSONS, U };
