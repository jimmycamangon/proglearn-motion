// Each topic explains itself first (what, imagine, stage, and a note per line),
// then hands over the code. notes[i] belongs to line i+1 of code.
// goals: text, hint, answer (a full working program) and ok(r, u), which looks at
// what the program did: r is the result from CS.run, u holds the helpers below.
const U = r => {
  const end = (s, k) => CS.trackAt(s.tracks[k].at(-1), r.total);
  return {
    end, on: s => { const x = end(s, 'X'), y = end(s, 'Y'); return x >= 0 && x <= 900 && y >= 0 && y <= 500; },
    did: (name, s) => r.motions.filter(m => m.name === name && (s === undefined || m.shape === s.id)),
    overlap: (a, b) => a && b && a.t0 < b.t1 - .01 && b.t0 < a.t1 - .01,
    kind: k => r.shapes.filter(s => s.kind === k),
    text: s => s.tracks.Text[0].to, texts: s => s.tracks.Text.map(t => t.to), said: t => r.prints.some(p => p.text.includes(t)), senders: () => new Set(r.motions.filter(m => m.name === 'SendTo').map(m => m.shape)),
    names: s => { const live = new Map(); r.binds.forEach(b => live.set(b.cell, b)); return new Set([...live.values()].filter(b => b.shape === s.id).map(b => b.name)).size; }
  };
};
// The groups in the bar at the top. A topic without a cat belongs to the basics.
const CATS = [['basics', 'Basics'], ['crud', 'CRUD'], ['di', 'Dependency injection'], ['patterns', 'Patterns'], ['arch', 'Architecture'], ['free', 'Free play']];
const LESSONS = [
  {
    id: 'loops', tab: 'Loops', title: 'A loop repeats the work, so you write it once',
    what: 'A for loop runs the same block of code again and again. It keeps a counter, usually called i, that goes up by one each time.',
    imagine: 'you are stamping five envelopes. You do not plan five separate jobs. You repeat one job, and count: 0, 1, 2, 3, 4.',
    stage: 'Each box is one trip through the loop. The counter i decides how far right it goes.',
    code: `for (int i = 0; i < 5; i++)
{
    var box = new Box { X = 130 + i * 160, Y = 400, Size = 80, Color = "gold" };
    await box.MoveTo(box.X, 200, 0.5);
}`,
    notes: ['Repeat while i is below 5. i starts at 0 and goes up by one.', '', 'Make a new box. A bigger i puts it further to the right.', 'Slide it up in half a second, and wait until it arrives.', ''],
    goals: [
      { text: 'Get 8 boxes on the stage.', hint: 'Change 5 to 8. They also need less space: try 90 instead of 160.', ok: (r, u) => u.kind('Box').filter(u.on).length === 8 && r.shapes.length === 8,
        answer: `for (int i = 0; i < 8; i++)
{
    var box = new Box { X = 130 + i * 90, Y = 400, Size = 70, Color = "gold" };
    await box.MoveTo(box.X, 200, 0.5);
}` },
      { text: 'Make every box bigger than the one before.', hint: 'Use i in the size too, like Size = 40 + i * 15.', ok: (r, u) => r.shapes.length > 2 && r.shapes.every((s, i) => !i || u.end(s, 'Size') > u.end(r.shapes[i - 1], 'Size')),
        answer: `for (int i = 0; i < 5; i++)
{
    var box = new Box { X = 130 + i * 160, Y = 400, Size = 40 + i * 20, Color = "gold" };
    await box.MoveTo(box.X, 200, 0.5);
}` },
      { text: 'Make every second box teal.', hint: 'i % 2 is what is left after dividing by 2. It is 0 for 0, 2 and 4. Try if (i % 2 == 0).', ok: (r, u) => r.shapes.length > 3 && r.shapes.every((s, i) => (u.end(s, 'Color') === 'teal') === (u.end(r.shapes[i % 2], 'Color') === 'teal')) && (u.end(r.shapes[0], 'Color') === 'teal') !== (u.end(r.shapes[1], 'Color') === 'teal'),
        answer: `for (int i = 0; i < 5; i++)
{
    var box = new Box { X = 130 + i * 160, Y = 400, Size = 80, Color = "gold" };
    if (i % 2 == 0)
    {
        box.Color = "teal";
    }
    await box.MoveTo(box.X, 200, 0.5);
}` }]
  },
  {
    id: 'references', tab: 'Two names', title: 'Two variables can lead to the same object',
    what: 'A variable does not hold the ball itself. It holds a reference, which is a way to reach the ball. Writing var b = a copies the reference, so now two names reach one ball.',
    imagine: 'two people have the key to the same house. If one of them paints the door red, the other one comes home to a red door. There was only ever one house.',
    stage: 'The little tags show which variables lead to a shape. Watch what happens to the tags on line 2.',
    code: `var a = new Ball { X = 250, Y = 270, Size = 130, Color = "gold" };
var b = a;
b.Color = "rose";
await b.MoveTo(650, 270);`,
    notes: ['Make one gold ball. The variable a leads to it.', 'b now leads to the same ball. No second ball appears.', 'Change the colour through b. It is the only ball, so a sees it too.', 'Move it through b. The tag a travels along.'],
    goals: [
      { text: 'Make b its own ball, so that a stays gold and only b moves.', hint: 'A shape can make a real copy of itself: a.Copy().', ok: (r, u) => r.shapes.length === 2 && u.end(r.shapes[0], 'Color') === 'gold' && u.end(r.shapes[1], 'Color') !== 'gold' && !u.did('MoveTo', r.shapes[0]).length && u.did('MoveTo', r.shapes[1]).length > 0,
        answer: `var a = new Ball { X = 250, Y = 270, Size = 130, Color = "gold" };
var b = a.Copy();
b.Color = "rose";
await b.MoveTo(650, 270);` },
      { text: 'Give one ball a third name, c, and use c to grow it to 200.', hint: 'var c = b; and then await c.GrowTo(200);', ok: (r, u) => r.shapes.some(s => u.names(s) >= 3 && Math.abs(u.end(s, 'Size') - 200) < 1),
        answer: `var a = new Ball { X = 250, Y = 270, Size = 130, Color = "gold" };
var b = a;
var c = b;
b.Color = "rose";
await b.MoveTo(650, 270);
await c.GrowTo(200);` },
      { text: 'Ask C# if a and b are the same object, and print the answer.', hint: 'Console.WriteLine(a == b); prints True or False.', ok: r => r.prints.some(p => p.text === 'True' || p.text === 'False'),
        answer: `var a = new Ball { X = 250, Y = 270, Size = 130, Color = "gold" };
var b = a;
Console.WriteLine(a == b);
b.Color = "rose";
await b.MoveTo(650, 270);` }]
  },
  {
    id: 'methods', tab: 'Methods', title: 'A method gives a set of steps one name',
    what: 'When you need the same steps in more than one place, put them in a method. Whatever you pass in the brackets is called an argument, and the method uses it under its own name.',
    imagine: 'you teach a dance once and call it “the routine”. After that, you point at someone and say “do the routine”. You never explain the steps again.',
    stage: 'The star and the box do the same routine, one after the other. The tag who shows which one the method is working on.',
    code: `async Task Dance(Shape who)
{
    await who.Jump();
    await who.Spin();
}

var star = new Star { X = 290, Y = 300, Size = 140, Color = "gold" };
var box = new Box { X = 610, Y = 300, Size = 120, Color = "sky" };

await Dance(star);
await Dance(box);`,
    notes: ['This describes a routine called Dance. who is the shape that will do it.', '', 'First step: jump, and wait until it lands.', 'Second step: spin once.', '', '', 'Make a star.', 'Make a box.', '', 'The star does the routine.', 'The box does the same routine.'],
    goals: [
      { text: 'Add a step to the routine, so both shapes also grow.', hint: 'Add await who.GrowTo(180); inside Dance. You only need to write it once.', ok: (r, u) => r.shapes.length > 1 && r.shapes.every(s => u.did('GrowTo', s).length),
        answer: `async Task Dance(Shape who)
{
    await who.Jump();
    await who.Spin();
    await who.GrowTo(180);
}

var star = new Star { X = 290, Y = 300, Size = 140, Color = "gold" };
var box = new Box { X = 610, Y = 300, Size = 120, Color = "sky" };

await Dance(star);
await Dance(box);` },
      { text: 'Let the method take a number, so the star jumps more often than the box.', hint: 'Write Dance(Shape who, int times), loop over times, then call Dance(star, 3) and Dance(box, 1).', ok: (r, u) => r.shapes.length > 1 && u.did('Jump', r.shapes[1]).length > 0 && u.did('Jump', r.shapes[0]).length > u.did('Jump', r.shapes[1]).length,
        answer: `async Task Dance(Shape who, int times)
{
    for (int i = 0; i < times; i++)
    {
        await who.Jump();
    }
    await who.Spin();
}

var star = new Star { X = 290, Y = 300, Size = 140, Color = "gold" };
var box = new Box { X = 610, Y = 300, Size = 120, Color = "sky" };

await Dance(star, 3);
await Dance(box, 1);` },
      { text: 'Make them dance at the same time.', hint: 'await Task.WhenAll(Dance(star), Dance(box)); starts both and waits for both.', ok: (r, u) => r.shapes.length > 1 && u.overlap(u.did('Jump', r.shapes[0])[0], u.did('Jump', r.shapes[1])[0]),
        answer: `async Task Dance(Shape who)
{
    await who.Jump();
    await who.Spin();
}

var star = new Star { X = 290, Y = 300, Size = 140, Color = "gold" };
var box = new Box { X = 610, Y = 300, Size = 120, Color = "sky" };

await Task.WhenAll(Dance(star), Dance(box));` }]
  },
  {
    id: 'linq', tab: 'LINQ', title: 'LINQ picks things from a list with one short rule',
    what: 'Where goes through a list and keeps only the items that match your rule. The rule b => b.Size > 70 reads as: for each ball b, is its size above 70?',
    imagine: 'you tell a helper: “bring me the big ones.” You do not explain how to walk along the shelf. You only say what you want.',
    stage: 'Six balls stand in a row. Only the ones that match the rule turn gold and jump.',
    code: `var balls = new List<Ball>();
for (int i = 0; i < 6; i++)
{
    balls.Add(new Ball { X = 110 + i * 135, Y = 320, Size = 40 + i * 14, Color = "sky" });
}

var big = balls.Where(b => b.Size > 70);

foreach (var ball in big)
{
    ball.Color = "gold";
    await ball.Jump();
}`,
    notes: ['An empty list that can hold balls.', 'Do this 6 times.', '', 'Add a ball. Each one is a bit bigger than the last.', '', '', 'The rule: keep the balls with a size above 70.', '', 'Go through the ones that match, one at a time.', '', 'Turn it gold.', 'Make it jump, and wait until it lands.', ''],
    goals: [
      { text: 'Make only the small balls jump.', hint: 'Turn the rule around: b.Size < 70.', ok: (r, u) => { const j = u.did('Jump').map(m => u.end(r.shapes[m.shape], 'Size')), rest = r.shapes.filter(s => !u.did('Jump', s).length).map(s => u.end(s, 'Size')); return j.length > 0 && rest.length > 0 && Math.max(...j) < Math.min(...rest); },
        answer: `var balls = new List<Ball>();
for (int i = 0; i < 6; i++)
{
    balls.Add(new Ball { X = 110 + i * 135, Y = 320, Size = 40 + i * 14, Color = "sky" });
}

var small = balls.Where(b => b.Size < 70);

foreach (var ball in small)
{
    ball.Color = "gold";
    await ball.Jump();
}` },
      { text: 'Make them jump in order, from the biggest to the smallest.', hint: 'Add .OrderByDescending(b => b.Size) after the Where.', ok: (r, u) => { const j = u.did('Jump').map(m => u.end(r.shapes[m.shape], 'Size')); return j.length > 2 && j.every((x, i) => !i || x < j[i - 1]); },
        answer: `var balls = new List<Ball>();
for (int i = 0; i < 6; i++)
{
    balls.Add(new Ball { X = 110 + i * 135, Y = 320, Size = 40 + i * 14, Color = "sky" });
}

var big = balls.Where(b => b.Size > 70).OrderByDescending(b => b.Size);

foreach (var ball in big)
{
    ball.Color = "gold";
    await ball.Jump();
}` },
      { text: 'Add one more big ball after the Where line. Does it jump too?', hint: 'Before the foreach: balls.Add(new Ball { X = 450, Y = 130, Size = 90, Color = "rose" }); It jumps, because Where only looks at the list when the foreach starts.', ok: (r, u) => r.shapes.length > 6 && u.did('Jump', r.shapes.at(-1)).length > 0,
        answer: `var balls = new List<Ball>();
for (int i = 0; i < 6; i++)
{
    balls.Add(new Ball { X = 110 + i * 135, Y = 320, Size = 40 + i * 14, Color = "sky" });
}

var big = balls.Where(b => b.Size > 70);
balls.Add(new Ball { X = 450, Y = 130, Size = 90, Color = "rose" });

foreach (var ball in big)
{
    ball.Color = "gold";
    await ball.Jump();
}` }]
  },
  {
    id: 'await', tab: 'Await', title: 'await decides what waits and what happens together',
    what: 'MoveTo takes time. With await, the next line starts only when the move is finished. Without it, the next line starts right away and both moves run together.',
    imagine: 'you order a coffee and a sandwich. You can wait for the coffee before you order the sandwich, or order both and wait once.',
    stage: 'Look at the timeline under the stage. Each bar is one move. Bars side by side ran one after the other. Bars above each other ran together.',
    code: `var sun = new Ball { X = 120, Y = 150, Size = 120, Color = "gold" };
var moon = new Ball { X = 120, Y = 350, Size = 90, Color = "lilac" };

await sun.MoveTo(780, 150);
await moon.MoveTo(780, 350);`,
    notes: ['Make the sun.', 'Make the moon.', '', 'Move the sun for one second, and wait until it arrives.', 'Only now does the moon start. In total: two seconds.'],
    goals: [
      { text: 'Make both move at the same time, so it takes one second in total.', hint: 'Start both without await, keep the tasks, then await Task.WhenAll(a, b);', ok: (r, u) => r.shapes.length > 1 && r.total < 1.3 && u.overlap(u.did('MoveTo', r.shapes[0])[0], u.did('MoveTo', r.shapes[1])[0]),
        answer: `var sun = new Ball { X = 120, Y = 150, Size = 120, Color = "gold" };
var moon = new Ball { X = 120, Y = 350, Size = 90, Color = "lilac" };

var a = sun.MoveTo(780, 150);
var b = moon.MoveTo(780, 350);
await Task.WhenAll(a, b);` },
      { text: 'Start the moon half a second after the sun, while the sun is still moving.', hint: 'Start the sun and keep its task, then await Task.Delay(500); and start the moon. 500 is in milliseconds.', ok: (r, u) => { if (r.shapes.length < 2) return false; const a = u.did('MoveTo', r.shapes[0])[0], b = u.did('MoveTo', r.shapes[1])[0]; return u.overlap(a, b) && Math.abs(b.t0 - a.t0 - .5) < .06; },
        answer: `var sun = new Ball { X = 120, Y = 150, Size = 120, Color = "gold" };
var moon = new Ball { X = 120, Y = 350, Size = 90, Color = "lilac" };

var first = sun.MoveTo(780, 150);
await Task.Delay(500);
await moon.MoveTo(780, 350);
await first;` },
      { text: 'After both arrive, send them back to the start together.', hint: 'Do the Task.WhenAll once to go right, then a second time to go back to X = 120.', ok: (r, u) => r.shapes.length > 1 && r.shapes.slice(0, 2).every(s => u.did('MoveTo', s).length > 1 && Math.abs(u.end(s, 'X') - 120) < 2) && u.overlap(u.did('MoveTo', r.shapes[0]).at(-1), u.did('MoveTo', r.shapes[1]).at(-1)),
        answer: `var sun = new Ball { X = 120, Y = 150, Size = 120, Color = "gold" };
var moon = new Ball { X = 120, Y = 350, Size = 90, Color = "lilac" };

await Task.WhenAll(sun.MoveTo(780, 150), moon.MoveTo(780, 350));
await Task.WhenAll(sun.MoveTo(120, 150), moon.MoveTo(120, 350));` }]
  },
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
