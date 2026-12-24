// What each category is for: a short animated story in front of its topics. These use the same player as the lessons,
// but the page does not show their code. uses: one line per topic, about when you need it.
{
  const about = (cat, o, src) => ({ id: cat, cat, about: true, tab: 'What for?', goals: [], ...o, ...told(src) });
  const ABOUT = [
    about('basics', {
      title: 'Basics: the small pieces every program is made of',
      what: 'Loops, lists, methods and classes are the words of C#. Everything bigger, from one screen to a whole system, is written with them. If a big topic feels hard, it is often one of these that got rusty.',
      imagine: 'cooking. Before you follow a big recipe, you learn to cut, stir and taste. You use those in every dish.',
      job: 'You use these every hour, in every file. Come back here when you read code and think: what does this line do again?',
      uses: {
        loops: 'You have many things, and each one needs the same work.', references: 'You changed one object, and something else changed too.',
        methods: 'You are about to copy the same lines a second time.', linq: 'You need some items from a list: filter, sort or count.',
        await: 'Something is slow, like a database, a file or another system.', classes: 'Some data and the work on it belong together.',
        interfaces: 'Two classes do the same job in a different way.'
      }
    }, `
var program = new Box { X = 130, Y = 170, Size = 130, Color = "gold", Icon = "gear", Text = "Your program" }; //# This is your program. It needs a few small pieces to do its work.
var orders = new List<Box>(); //# A list keeps many things together. Here: four orders.
for (int i = 0; i < 4; i++)
{
    orders.Add(new Box { X = 330 + i * 150, Y = 170, Size = i % 2 == 0 ? 70 : 110, Color = "sky", Icon = "package", Text = $"Order {i + 1}" });
}
foreach (var order in orders) //# A loop does the same work for each of them. You write it once.
{
    await order.Jump(60, 0.45);
}
var big = orders.Where(order => order.Size > 90).ToList(); //# LINQ picks the ones you need with one short rule: only the big ones.
foreach (var order in big)
{
    order.Color = "gold";
}
async Task Pack(Box order) //# A method gives some steps a name. This one is called Pack, and it runs for each big order.
{
    await order.GrowTo(66, 0.4);
    await order.Spin(360, 0.5);
}
await Pack(big[0]);
await Pack(big[1]);
var truck = new Box { X = -90, Y = 390, Size = 130, Color = "teal", Icon = "truck" }; //# await waits for something slow, like this truck, and then goes on.
await truck.MoveTo(560, 390, 1.6);
await Task.WhenAll(big.Select(order => order.MoveTo(560, 330, 0.8)));
await Task.WhenAll(big.Select(order => order.FadeTo(0, 0.3)));
await truck.MoveTo(1000, 390, 1.1); //# Small pieces, one finished job. The big topics are built from these too.
await program.Say("Done!", 1.2);`),

    about('crud', {
      title: 'CRUD: the four things almost every screen does',
      what: 'CRUD stands for create, read, update and delete. Data sits in a table, and nearly every screen of a business system does one of these four with it.',
      imagine: 'the contact list on your phone. You add a person, look one up, change a number, and remove someone. That is CRUD.',
      job: 'This is most of the daily work: a form, a list, an edit button, a delete button. The code is not hard. The care is in the details: check the input, handle a missing row, do not lose data.',
      uses: {
        create: 'A form is sent, and something new has to be saved.', read: 'A list or a page has to be shown, with a filter and pages.',
        update: 'Someone presses Edit, and one row has to change.', delete: 'Something has to go, but old records may still need it.'
      }
    }, `
var user = new Box { X = 120, Y = 250, Size = 120, Color = "gold", Icon = "person", Text = "User" }; //# Someone uses your system.
var table = new Area { X = 640, Y = 250, Width = 380, Height = 420, Text = "Products" }; //# What they save is kept in a table. Every line in it is a row.
var pen = new Box { X = 640, Y = 140, Width = 320, Height = 70, Color = "sky", Text = "1   Pen   15" };
var cup = new Box { X = 640, Y = 230, Width = 320, Height = 70, Color = "sky", Text = "2   Cup   60" };
var form = new Box { X = 250, Y = 250, Size = 80, Color = "teal", Icon = "form", Text = "Bag" }; //# Create: the user fills in a form, and it becomes a new row.
await form.MoveTo(480, 320, 0.9);
await form.FadeTo(0, 0.3);
var bag = new Box { X = 640, Y = 320, Width = 320, Height = 70, Color = "teal", Text = "3   Bag   900" };
await bag.Jump(20, 0.4);
await user.SendTo(table, "show all"); //# Read: the user asks, and the rows are shown. Nothing in the table changes.
await Task.WhenAll(pen.SendTo(user), cup.SendTo(user), bag.SendTo(user));
await user.Say("Pen, Cup, Bag", 1.2);
await user.SendTo(cup, "name = Mug"); //# Update: find one row and change it. The other rows stay as they are.
cup.Text = "2   Mug   60";
cup.Color = "gold";
await cup.Jump(20, 0.4);
await user.SendTo(pen, "delete"); //# Delete: one row goes away, or it is only hidden.
pen.Color = "rose";
await pen.FadeTo(0, 0.7);
table.Text = "Customers"; //# Another screen, another table, and the same four again. Learn them once and you can use them everywhere.
cup.Text = "1   Ana";
bag.Text = "2   Ben";
await Task.WhenAll(cup.Jump(20, 0.5), bag.Jump(20, 0.5));`),

    about('di', {
      title: 'Dependency injection: a class gets what it needs from outside',
      what: 'A class often needs another one: a service needs a sender, a database, a logger. With dependency injection it does not build them itself. It asks for them, and someone outside hands them over.',
      imagine: 'a lamp with a plug. The lamp does not have its own power plant inside. It asks for power, and the socket gives it.',
      job: 'ASP.NET works this way from the start. It is why your constructors have a list of interfaces, and why Program.cs is full of AddScoped.',
      uses: {
        inject: 'You are about to write new inside a service.', container: 'You see AddScoped in Program.cs and wonder who calls it.',
        lifetimes: 'You have to choose between AddTransient, AddScoped and AddSingleton.'
      }
    }, `
var service = new Box { X = 280, Y = 230, Size = 130, Color = "gold", Icon = "gear", Text = "OrderService" }; //# This class handles orders. It also has to send a message to the customer.
var customer = new Box { X = 790, Y = 230, Size = 110, Color = "lilac", Icon = "person", Text = "Customer" };
var inside = new Area { X = 340, Y = 205, Width = 420, Height = 300, Text = "Without injection" }; //# Without injection, the class builds its own email sender. It is locked inside.
var email = new Box { X = 460, Y = 230, Size = 90, Color = "sky", Icon = "mail", Text = "Email" };
await email.SendTo(customer, "Thank you");
var sms = new Box { X = 640, Y = 405, Size = 80, Color = "teal", Icon = "phone", Text = "SMS" }; //# Now we want SMS. It cannot get in, unless you open the class and change its code.
await sms.MoveTo(570, 320, 0.4);
await sms.MoveTo(640, 405, 0.3);
service.Color = "rose";
await service.Say("Change me first", 1.3);
inside.Text = "With injection"; //# With injection, the class only says: I need something that can send. That leaves an open place.
service.Color = "gold";
inside.Color = "gold";
await email.MoveTo(460, 405, 0.8);
await service.Say("I need a sender", 1.3);
await email.MoveTo(460, 230, 0.8); //# Someone outside puts a sender in that place.
await email.SendTo(customer, "Thank you");
await email.MoveTo(460, 405, 0.7); //# Swapping it is easy now, and the class itself does not change at all.
await sms.MoveTo(460, 230, 0.7);
await sms.SendTo(customer, "Thank you");
var container = new Box { X = 280, Y = 405, Size = 80, Color = "lilac", Icon = "cabinet", Text = "Container" }; //# In .NET the container hands these over for you. You only write the list.
await container.SendTo(service, "here you go");
await service.Jump(50, 0.5);`),

    about('patterns', {
      title: 'Patterns: known answers to problems that keep coming back',
      what: 'Other developers had the same problems before you. A pattern is an answer that worked for them, with a name. It is not a library that you install. It is a way to divide your classes.',
      imagine: 'a knot. You can tie a boat with any mess of rope. But sailors know a few knots that hold, and each has a name.',
      job: 'You meet them in every .NET project, often without the name. Do not use a pattern because it exists. Use it when you feel the problem it solves.',
      uses: {
        repository: 'Database code is spread over many classes.', strategy: 'An if with many branches grows with every new wish.',
        decorator: 'You want to add caching or logging, and not touch the class.', events: 'One thing happens, and many others must react to it.'
      }
    }, `
var you = new Box { X = 110, Y = 170, Size = 110, Color = "gold", Icon = "person", Text = "You" }; //# You build a class that takes payments. First only cash.
var payment = new Box { X = 480, Y = 230, Size = 90, Color = "sky", Icon = "gear", Text = "Payment" };
await payment.Say("cash", 0.8);
foreach (var wish in new[] { "card", "bank", "QR code" }) //# Then new wishes come in. The class gets another if each time, and it grows and grows.
{
    await you.SendTo(payment, "+ " + wish);
    await payment.GrowTo(payment.Size + 45, 0.4);
}
payment.Color = "rose"; //# Now you change one of them, and another one breaks. Many developers had this problem before you.
await payment.MoveTo(465, 230, 0.12);
await payment.MoveTo(495, 230, 0.12);
await payment.MoveTo(480, 230, 0.12);
await payment.Say("cash is broken", 1.3);
payment.Color = "sky"; //# A pattern is the answer that worked for them. Here: give every way to pay its own class.
await Task.WhenAll(payment.GrowTo(90), payment.MoveTo(320, 230));
var ways = new Area { X = 660, Y = 230, Width = 340, Height = 400, Text = "Ways to pay" };
var cash = new Box { X = 580, Y = 140, Size = 80, Color = "teal", Icon = "basket", Text = "Cash" };
var card = new Box { X = 740, Y = 140, Size = 80, Color = "teal", Icon = "card", Text = "Card" };
var bank = new Box { X = 580, Y = 310, Size = 80, Color = "teal", Icon = "cabinet", Text = "Bank" };
var qr = new Box { X = 740, Y = 560, Size = 80, Color = "gold", Icon = "phone", Text = "QR code" }; //# A new wish is now one new class. You do not touch the others, so they cannot break.
await qr.MoveTo(740, 310, 0.8);
await payment.SendTo(qr, "pay 50");
var friend = new Box { X = 110, Y = 400, Size = 90, Color = "lilac", Icon = "person", Text = "Team" }; //# And it has a name. Say "Strategy", and your team knows how the code is built.
await you.Say("Strategy", 1);
await friend.Say("Got it", 1);`),

    about('arch', {
      title: 'Architecture: deciding where each piece of code lives',
      what: 'Patterns shape a few classes. Architecture shapes the whole system: which parts there are, what each part does, and which part may talk to which.',
      imagine: 'a house. The kitchen, the bedroom and the bathroom each have their place. You can put a stove in the bedroom, but nobody would find it, and repairs get hard.',
      job: 'It answers the question you ask every day in a big project: where do I put this code? It also costs extra files, so a tiny app can do with less.',
      uses: {
        layers: 'You wonder if this code belongs in the controller or in the service.', middleware: 'Every request needs the same check, like a login or a log.',
        clean: 'The rules must keep working when the database or mail server changes.', cqrs: 'Reading and changing data need very different code.'
      }
    }, `
var app = new Area { X = 450, Y = 250, Width = 560, Height = 420, Text = "Your app" }; //# A small app can have all its code in one place. That works fine at first.
var screen = new Box { X = 330, Y = 170, Size = 80, Color = "sky", Icon = "browser", Text = "Screen" };
var rule = new Box { X = 540, Y = 150, Size = 80, Color = "gold", Icon = "gear", Text = "Rule" };
var data = new Box { X = 600, Y = 340, Size = 80, Color = "lilac", Icon = "database", Text = "Data" };
var screen2 = new Box { X = 450, Y = 350, Size = 80, Color = "sky", Icon = "browser", Text = "Screen" }; //# Then it grows. Every piece talks to every other piece.
var rule2 = new Box { X = 280, Y = 340, Size = 80, Color = "gold", Icon = "gear", Text = "Rule" };
await Task.WhenAll(screen.SendTo(data), rule2.SendTo(screen), data.SendTo(rule2), screen2.SendTo(rule), rule.SendTo(screen));
data.Color = "rose"; //# Change one, and you have to check them all.
await Task.WhenAll(data.SendTo(screen), data.SendTo(rule), data.SendTo(screen2), data.SendTo(rule2));
foreach (var piece in new List<Box> { screen, rule, screen2, rule2 })
{
    piece.Color = "rose";
}
await Task.Delay(600);
await app.FadeTo(0, 0.3); //# Architecture gives every kind of code its own place: screens, rules and data.
foreach (var piece in new List<Box> { screen, screen2 })
{
    piece.Color = "sky";
}
foreach (var piece in new List<Box> { rule, rule2 })
{
    piece.Color = "gold";
}
data.Color = "lilac";
await Task.WhenAll(screen.MoveTo(270, 160), screen2.MoveTo(270, 340), rule.MoveTo(520, 160), rule2.MoveTo(520, 340), data.MoveTo(770, 250));
var screens = new Area { X = 270, Y = 250, Width = 190, Height = 400, Color = "sky", Text = "Screens" };
var rules = new Area { X = 520, Y = 250, Width = 190, Height = 400, Color = "gold", Text = "Rules" };
var storage = new Area { X = 770, Y = 250, Width = 190, Height = 400, Color = "lilac", Text = "Data" };
var user = new Box { X = 80, Y = 250, Size = 80, Color = "teal", Icon = "person", Text = "User" }; //# A request always takes the same road, and the answer comes back the same way. You know where to look.
await user.SendTo(screen);
await screen.SendTo(rule);
await rule.SendTo(data);
await data.SendTo(rule);
await rule.SendTo(screen);
await screen.SendTo(user);
data.Icon = "server"; //# Another database? Only the data part changes. The screens and the rules do not notice.
data.Color = "teal";
await data.Jump(50, 0.6);`)
  ];
  for (const a of ABOUT) LESSONS.splice(LESSONS.findIndex(l => (l.cat || 'basics') === a.cat), 0, a);
}
