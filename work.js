// Topics from everyday .NET work: CRUD, dependency injection, patterns and
// architecture. Same shape as in lessons.js, with two extras: job says where you
// meet it at work, and real shows it in ASP.NET code (compiled by the test).
// In told(), everything after //# is the note for that line.
{
  const told = src => { const l = src.trim().split('\n').map(x => x.split(/\s*\/\/# /)); return { code: l.map(x => x[0]).join('\n'), notes: l.map(x => x[1] || '') }; };
  // An answer is the lesson code with a few pieces replaced.
  const swap = (code, ...pairs) => pairs.reduce((c, [a, b]) => { if (!c.includes(a)) throw new Error('answer: no ' + a); return c.replace(a, () => b); }, code);
  const topic = (o, src, goals) => { const t = told(src); return { ...o, ...t, goals: goals.map(({ change, ...g }) => ({ ...g, answer: swap(t.code, ...change) })) }; };

  const MORE = [
    topic({
      id: 'classes', cat: 'basics', tab: 'Classes', title: 'A class is a plan, and new builds one from it',
      what: 'A class says what something knows (its properties) and what it can do (its methods). Every time you write new, you get a separate object with its own values.',
      imagine: 'a cake recipe. The recipe is not a cake. You can bake two cakes from it, and eating one does not touch the other.',
      stage: 'Two products are built from one class. Only the bag is sold, so only the bag changes.',
      job: 'Every table in your database usually has a class like this. One object is one row.',
      real: `public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public int Stock { get; private set; }

    public void Sell(int quantity)
    {
        if (quantity > Stock)
            throw new InvalidOperationException("Not enough stock.");

        Stock -= quantity;
    }
}`
    }, `
var pen = new Product("Pen", 280, "gold"); //# Build one product from the plan.
var bag = new Product("Bag", 620, "sky"); //# Build another one. It has its own values.

await bag.Sell(); //# Sell one bag. The pen does not notice.

class Product
{
    public string Name { get; } //# What a product knows: its name.
    public int Stock { get; private set; } = 3; //# And how many are left. Only the class itself may change this.
    private readonly Box _box; //# The box you see on the stage.

    public Product(string name, double x, string color) //# The constructor. It runs once, when you write new.
    {
        Name = name; //# Remember the name.
        _box = new Box { X = x, Y = 250, Size = 150, Color = color, Text = name }; //# Put a box on the stage.
    }

    public async Task Sell() //# What a product can do.
    {
        Stock--; //# One less in stock.
        _box.Text = $"{Name} {Stock}"; //# Show the new number.
        await _box.Jump(); //# Jump, so you see which one was sold.
    }
}`, [
      { text: 'Make a third product and sell it.', hint: 'Copy the bag line, give it another name and X = 450, then call Sell on it.', ok: (r, u) => r.shapes.length === 3 && r.shapes.some((s, i) => i !== 1 && u.did('Jump', s).length > 0) && new Set(r.shapes.map(u.text)).size === 3, change: [['await bag.Sell();', 'var cup = new Product("Cup", 450, "rose");\n\nawait cup.Sell();'], ['620', '720'], ['280', '180']] },
      { text: 'Sell the pen twice, so 1 is left.', hint: 'Write await pen.Sell(); two times. The bag keeps its own number.', ok: (r, u) => r.shapes.some(s => u.texts(s).includes('Pen 1')), change: [['await bag.Sell();', 'await pen.Sell();\nawait pen.Sell();']] },
      { text: 'Give the class a Restock method that adds 5 and makes the box grow.', hint: 'Write it under Sell: public async Task Restock() { Stock += 5; ... await _box.GrowTo(200); }', ok: (r, u) => r.shapes.some(s => u.did('GrowTo', s).length && u.texts(s).some(t => +(/\d+$/.exec(t)?.[0]) > 4)), change: [['await bag.Sell();', 'await bag.Restock();'], ['    public async Task Sell()', '    public async Task Restock()\n    {\n        Stock += 5;\n        _box.Text = $"{Name} {Stock}";\n        await _box.GrowTo(200);\n    }\n\n    public async Task Sell()']] }
    ]),

    topic({
      id: 'interfaces', cat: 'basics', tab: 'Interfaces', title: 'An interface is a promise, not the work itself',
      what: 'An interface lists what a class must be able to do, but not how. Code that only needs the promise can work with any class that keeps it.',
      imagine: 'a power socket. It does not care if you plug in a lamp or a fan. Anything with the right plug works.',
      stage: 'The loop asks each worker to Work. It does not know who is a cook and who is a driver.',
      job: 'You see this in almost every .NET project: ILogger, IConfiguration, IProductRepository. The I at the front means interface.',
      real: `public interface IEmailSender
{
    Task SendAsync(string to, string subject, string body);
}

// For your own computer: write to the log, send nothing.
public class LogEmailSender(ILogger<LogEmailSender> logger) : IEmailSender
{
    public Task SendAsync(string to, string subject, string body)
    {
        logger.LogInformation("Mail to {To}: {Subject}", to, subject);
        return Task.CompletedTask;
    }
}`
    }, `
var team = new List<IWorker> { new Cook(), new Driver() }; //# A list of workers. All that matters is that each one keeps the promise.

foreach (var worker in team) //# Go through the team, one at a time.
{
    await worker.Work(); //# Same call for everyone. Each one does it in its own way.
}

interface IWorker //# The promise.
{
    Task Work(); //# Whoever is an IWorker can Work. It does not say how.
}

class Cook : IWorker //# A cook keeps the promise.
{
    private readonly Ball _ball = new Ball { X = 220, Y = 250, Size = 150, Color = "rose", Text = "Cook" }; //# The cook on the stage.

    public Task Work() => _ball.Spin(); //# A cook works by spinning.
}

class Driver : IWorker //# A driver keeps the same promise.
{
    private readonly Box _box = new Box { X = 450, Y = 250, Size = 130, Color = "sky", Text = "Driver" }; //# The driver on the stage.

    public Task Work() => _box.MoveTo(740, 250); //# A driver works by driving away.
}`, [
      { text: 'Add a Guard who works by jumping. Do not change the loop.', hint: 'Write class Guard : IWorker with its own shape and Work method, then add new Guard() to the list.', ok: (r, u) => r.shapes.length > 2 && r.shapes.every(s => u.did('Jump', s).length || u.did('Spin', s).length || u.did('MoveTo', s).length) && u.did('Jump').length > 0, change: [['new Driver() }', 'new Driver(), new Guard() }'], ['class Cook : IWorker', 'class Guard : IWorker\n{\n    private readonly Star _star = new Star { X = 450, Y = 400, Size = 120, Color = "gold", Text = "Guard" };\n\n    public Task Work() => _star.Jump();\n}\n\nclass Cook : IWorker']] },
      { text: 'Let everyone work at the same time.', hint: 'Replace the loop with await Task.WhenAll(team.Select(w => w.Work()));', ok: (r, u) => u.overlap(u.did('Spin')[0], u.did('MoveTo')[0]), change: [['foreach (var worker in team)\n{\n    await worker.Work();\n}', 'await Task.WhenAll(team.Select(w => w.Work()));']] }
    ]),

    // ---------- CRUD ----------
    topic({
      id: 'create', cat: 'crud', tab: 'Create', title: 'Create: check what came in, then save it',
      what: 'Creating has a fixed order. First check the input. If it is wrong, stop and say why. Only good input becomes a row and gets an Id.',
      imagine: 'a clerk at a counter. A form without a name goes straight back to you. A complete form gets a number and goes into the cabinet.',
      stage: 'Each form starts on the left. Good ones slide into the table. The one without a name turns red and disappears.',
      job: 'This is your POST endpoint. Bad input gives 400 Bad Request, and a saved row gives 201 Created.',
      real: `[HttpPost]
public async Task<IActionResult> Create(CreateProductRequest request)
{
    if (string.IsNullOrWhiteSpace(request.Name))
        return BadRequest("Name is required.");

    var product = new Product { Name = request.Name, Price = request.Price };
    _db.Products.Add(product);
    await _db.SaveChangesAsync();

    return CreatedAtAction(nameof(GetById), new { id = product.Id }, product);
}`
    }, `
var store = new ProductStore(); //# The store keeps the rows, like a table.
await store.Create("Pen", 15); //# A good form.
await store.Create("", 40); //# This one has no name.
await store.Create("Bag", 900); //# Another good form.

class ProductStore
{
    private readonly List<Product> _rows = new List<Product>(); //# The table. It starts empty.
    private int _nextId = 1; //# The next free number. A real database counts for you.

    public async Task Create(string name, int price) //# name and price are what the user typed.
    {
        var form = new Box { X = 110, Y = 250, Size = 120, Color = "sky", Text = name }; //# The form arrives.

        if (string.IsNullOrWhiteSpace(name)) //# Check first: is the name empty?
        {
            Console.WriteLine("400: a name is required"); //# Say what is wrong.
            form.Color = "red"; //# Mark it.
            await form.FadeTo(0); //# It goes away.
            return; //# Stop here. Nothing is saved.
        }

        var product = new Product { Id = _nextId++, Name = name, Price = price }; //# Good input becomes a row with its own Id.
        _rows.Add(product); //# Save it.
        form.Color = "gold"; //# Saved.
        await form.MoveTo(200 + _rows.Count * 160, 250); //# It takes the next place in the table.
        Console.WriteLine($"201: saved {product.Name} as number {product.Id}"); //# Tell the caller the new Id.
    }
}

class Product //# What one row looks like.
{
    public int Id { get; set; }
    public string Name { get; set; }
    public int Price { get; set; }
}`, [
      { text: 'Refuse a price of 0 or less too, and try it with one product.', hint: 'Change the if: string.IsNullOrWhiteSpace(name) || price <= 0. Then call Create("Cup", 0).', ok: (r, u) => r.shapes.some(s => u.text(s) !== '' && u.end(s, 'Color') === 'red' && u.end(s, 'Opacity') === 0) && r.shapes.some(s => u.did('MoveTo', s).length), change: [['await store.Create("Bag", 900);', 'await store.Create("Bag", 900);\nawait store.Create("Cup", 0);'], ['if (string.IsNullOrWhiteSpace(name))', 'if (string.IsNullOrWhiteSpace(name) || price <= 0)']] },
      { text: 'Do not save the same name twice. Try to create a second Pen.', hint: 'Check with _rows.Any(p => p.Name == name) before you save.', ok: (r, u) => { const p = r.shapes.filter(s => u.text(s) === 'Pen'); return p.length > 1 && p.filter(s => u.did('MoveTo', s).length).length === 1; }, change: [['await store.Create("Bag", 900);', 'await store.Create("Pen", 20);'], ['        var product = new', '        if (_rows.Any(p => p.Name == name))\n        {\n            Console.WriteLine($"409: {name} already exists");\n            form.Color = "red";\n            await form.FadeTo(0);\n            return;\n        }\n\n        var product = new']] }
    ]),

    topic({
      id: 'read', cat: 'crud', tab: 'Read', title: 'Read: filter, sort, and give back one page',
      what: 'A table can have a million rows, so you never send all of them. Filter first, then sort, then skip the earlier pages and take only one page.',
      imagine: 'a search in an online shop. You see 20 results, not the whole warehouse. Page 2 means: skip the first 20, show the next 20.',
      stage: 'Twelve rows stand in a line. Grey ones are out of stock. Only the rows of page 2 come down.',
      job: 'This is your GET list endpoint. EF Core turns the same Where, OrderBy, Skip and Take into SQL, so the database does the work.',
      real: `[HttpGet]
public async Task<IActionResult> GetPage(int page = 1, int pageSize = 20)
{
    var query = _db.Products
        .AsNoTracking()
        .Where(p => p.Stock > 0);

    var total = await query.CountAsync();
    var items = await query
        .OrderByDescending(p => p.Id)
        .Skip((page - 1) * pageSize)
        .Take(pageSize)
        .ToListAsync();

    return Ok(new { total, items });
}`
    }, `
var rows = new List<Box>(); //# The table.
for (int i = 1; i <= 12; i++) //# Fill it with 12 rows.
{
    var color = i % 3 == 0 ? "gray" : "sky"; //# Every third one is out of stock, so it is grey.
    rows.Add(new Box { X = 70 + (i - 1) * 69, Y = 130, Size = 58, Color = color, Text = $"{i}" }); //# The number is the Id.
}

int page = 2; //# Which page the user wants.
int pageSize = 3; //# How many rows fit on one page.

var result = rows //# The query. Read it from top to bottom.
    .Where(r => r.Color == "sky") //# Filter: only rows in stock.
    .OrderByDescending(r => r.X) //# Sort: the newest first.
    .Skip((page - 1) * pageSize) //# Jump over the earlier pages.
    .Take(pageSize) //# Take one page.
    .ToList(); //# Now really do it, and keep the result.

int place = 0; //# Where the next result goes.
foreach (var row in result) //# Show the page.
{
    row.Color = "gold"; //# This row was found.
    await row.MoveTo(300 + place * 150, 360, 0.6); //# Bring it down.
    place++; //# The next one goes beside it.
}`, [
      { text: 'Show page 1.', hint: 'Only one number has to change: page.', ok: (r, u) => { const m = r.shapes.filter(s => u.did('MoveTo', s).length).map(u.text); return m.length === 3 && ['11', '10', '8'].every(x => m.includes(x)); }, change: [['int page = 2;', 'int page = 1;']] },
      { text: 'Show the oldest rows first.', hint: 'Use OrderBy instead of OrderByDescending.', ok: (r, u) => { const m = r.motions.filter(m => m.name === 'MoveTo').map(m => +u.text(r.shapes[m.shape])); return m.length > 1 && m.every((x, i) => !i || x > m[i - 1]); }, change: [['OrderByDescending', 'OrderBy']] },
      { text: 'Print how many rows are in stock in total, before you take the page.', hint: 'Above the query: Console.WriteLine(rows.Count(r => r.Color == "sky"));', ok: (r, u) => u.said('8') && u.did('MoveTo').length > 0, change: [['int page = 2;', 'Console.WriteLine(rows.Count(r => r.Color == "sky"));\nint page = 2;']] }
    ]),

    topic({
      id: 'update', cat: 'crud', tab: 'Update', title: 'Update: find it first, then change it',
      what: 'An update starts with a search by Id. The row may not be there, so check for null before you touch it. Then change the values and save.',
      imagine: 'you ask reception to change the name on room 9. They look it up first. If the hotel has no room 9, they tell you, and nothing changes.',
      stage: 'Number 2 is found, gets a new name and jumps. Number 9 does not exist, so no shape moves.',
      job: 'This is your PUT endpoint. Forgetting the null check gives a NullReferenceException, and your user sees a 500 error instead of a clear 404.',
      real: `[HttpPut("{id}")]
public async Task<IActionResult> Update(int id, UpdateProductRequest request)
{
    var product = await _db.Products.FindAsync(id);
    if (product is null)
        return NotFound();

    product.Name = request.Name;
    product.Price = request.Price;
    await _db.SaveChangesAsync();

    return NoContent();
}`
    }, `
var products = new List<Product> //# Three rows that are already saved.
{
    new Product(1, "Pen", 200),
    new Product(2, "Cup", 450),
    new Product(3, "Bag", 700)
};

await Rename(2, "Mug"); //# Number 2 exists.
await Rename(9, "Hat"); //# Number 9 does not.

async Task Rename(int id, string name) //# Which row, and the new name.
{
    var product = products.FirstOrDefault(p => p.Id == id); //# Look for the row. You get null when there is none.
    if (product == null) //# Always ask: did we find it?
    {
        Console.WriteLine($"404: there is no product {id}"); //# Tell the caller.
        return; //# Stop. There is nothing to change.
    }

    product.Card.Text = name; //# Change the value.
    product.Card.Color = "gold"; //# Show that it changed.
    await product.Card.Jump(); //# Saved.
    Console.WriteLine($"204: product {id} is now {name}"); //# Tell the caller it worked.
}

class Product(int id, string name, double x) //# The short way to write a constructor.
{
    public int Id { get; } = id; //# The Id never changes, so it has no set.
    public Box Card { get; } = new Box { X = x, Y = 250, Size = 150, Color = "sky", Text = name }; //# The row on the stage.
}`, [
      { text: 'Refuse an empty name with a 400 message, and try it on product 1.', hint: 'Check string.IsNullOrWhiteSpace(name) at the top of Rename, print 400 and return.', ok: (r, u) => u.said('400') && u.end(r.shapes[0], 'Text') === 'Pen' && u.did('Jump').length > 0, change: [['await Rename(9, "Hat");', 'await Rename(9, "Hat");\nawait Rename(1, "");'], ['    var product = products', '    if (string.IsNullOrWhiteSpace(name))\n    {\n        Console.WriteLine("400: a name is required");\n        return;\n    }\n\n    var product = products']] },
      { text: 'Rename all three products.', hint: 'Call Rename once for each Id: 1, 2 and 3.', ok: (r, u) => r.shapes.length === 3 && r.shapes.every(s => u.end(s, 'Text') !== u.text(s) && u.end(s, 'Text') !== ''), change: [['await Rename(2, "Mug");\nawait Rename(9, "Hat");', 'await Rename(1, "Ink");\nawait Rename(2, "Mug");\nawait Rename(3, "Box");']] }
    ]),

    topic({
      id: 'delete', cat: 'crud', tab: 'Delete', title: 'Delete: hide it, or really remove it',
      what: 'Many business systems do not remove rows. They set a flag called IsDeleted, and every list skips rows with that flag. This is a soft delete, and you can undo it.',
      imagine: 'the recycle bin on your computer. The file is gone from the folder, but you can still bring it back.',
      stage: 'Ben is deleted, so he fades. Then the list is shown again: only the visible ones jump.',
      job: 'Old orders still point to a customer, so removing the customer would break them. That is why soft delete is so common.',
      real: `[HttpDelete("{id}")]
public async Task<IActionResult> Delete(int id)
{
    var customer = await _db.Customers.FindAsync(id);
    if (customer is null)
        return NotFound();

    customer.IsDeleted = true; // Soft delete. The row stays in the table.
    await _db.SaveChangesAsync();

    return NoContent();
}`
    }, `
var customers = new List<Customer> //# Three saved customers.
{
    new Customer("Ana", 200),
    new Customer("Ben", 450),
    new Customer("Cai", 700)
};

await Delete("Ben"); //# Delete one of them.

var visible = customers.Where(c => !c.IsDeleted); //# Every list skips the deleted ones.
foreach (var customer in visible) //# Show the list.
{
    await customer.Card.Jump(); //# Only visible customers jump.
}

async Task Delete(string name)
{
    var customer = customers.First(c => c.Name == name); //# Find the row.
    customer.IsDeleted = true; //# Only set the flag. The row is still in the list.
    await customer.Card.FadeTo(0.2); //# It fades, but it is not gone.
}

class Customer(string name, double x)
{
    public string Name { get; } = name;
    public bool IsDeleted { get; set; } //# The flag. It starts as false.
    public Ball Card { get; } = new Ball { X = x, Y = 250, Size = 150, Color = "sky", Text = name }; //# The customer on the stage.
}`, [
      { text: 'Write Restore, and bring Ben back.', hint: 'It is Delete the other way around: IsDeleted = false and FadeTo(1).', ok: (r, u) => r.shapes.some(s => u.did('FadeTo', s).length > 1 && u.end(s, 'Opacity') === 1 && u.did('Jump', s).length), change: [['await Delete("Ben");', 'await Delete("Ben");\nawait Restore("Ben");'], ['async Task Delete(', 'async Task Restore(string name)\n{\n    var customer = customers.First(c => c.Name == name);\n    customer.IsDeleted = false;\n    await customer.Card.FadeTo(1);\n}\n\nasync Task Delete(']] },
      { text: 'Really remove Ben from the list and from the stage.', hint: 'customers.Remove(customer); and customer.Card.Remove();', ok: (r, u) => r.shapes.some(s => s.goneAt) && u.did('Jump').length === 2, change: [['    customer.IsDeleted = true;\n    await customer.Card.FadeTo(0.2);', '    customers.Remove(customer);\n    await customer.Card.FadeTo(0);\n    customer.Card.Remove();']] },
      { text: 'Delete "Zed", who does not exist, without an error. Print a 404 instead.', hint: 'First() stops the program when nothing matches. FirstOrDefault() gives null, and you can check for that.', ok: (r, u) => u.said('404') && u.did('Jump').length > 1, change: [['await Delete("Ben");', 'await Delete("Zed");'], ['customers.First(c => c.Name == name);', 'customers.FirstOrDefault(c => c.Name == name);\n    if (customer == null)\n    {\n        Console.WriteLine($"404: there is no {name}");\n        return;\n    }\n']] }
    ]),

    // ---------- Dependency injection ----------
    topic({
      id: 'inject', cat: 'di', tab: 'Constructor', title: 'Ask for what you need in the constructor',
      what: 'OrderService has to send a message, but it does not build the sender itself. It asks for one in its constructor. Whoever creates the service decides which sender it gets.',
      imagine: 'a chef who asks for a knife. The chef does not make knives. The kitchen hands one over, and any good knife will do.',
      stage: 'The order jumps, then the email sender sends a small dot to Ana. The order never says the word Email.',
      job: 'This is dependency injection. It is why your services have a constructor full of interfaces, and why you can test them with a fake sender.',
      real: `public class OrderService
{
    private readonly IEmailSender _sender;

    public OrderService(IEmailSender sender)
    {
        _sender = sender;
    }

    public async Task PlaceAsync(Order order)
    {
        // ... save the order ...
        await _sender.SendAsync(order.Email, "Thank you", "We got your order.");
    }
}`
    }, `
var service = new OrderService(new EmailSender()); //# We choose the sender here, outside the service.
await service.Place("Ana"); //# Place an order.

interface ISender //# The promise: a sender can Send.
{
    Task Send(Ball customer);
}

class EmailSender : ISender //# One way to keep it.
{
    private readonly Box _box = new Box { X = 450, Y = 250, Size = 140, Color = "sky", Text = "Email" }; //# The email sender on the stage.

    public Task Send(Ball customer) => _box.SendTo(customer); //# A small dot flies to the customer.
}

class OrderService
{
    private readonly ISender _sender; //# It only knows the promise, not the class.
    private readonly Box _box = new Box { X = 160, Y = 250, Size = 140, Color = "gold", Text = "Order" }; //# The order service on the stage.

    public OrderService(ISender sender) //# "To make me, give me a sender."
    {
        _sender = sender; //# Keep it for later.
    }

    public async Task Place(string name)
    {
        var customer = new Ball { X = 740, Y = 250, Size = 130, Color = "rose", Text = name }; //# The customer.
        await _box.Jump(); //# The order is placed.
        await _sender.Send(customer); //# Use whatever sender we were given.
    }
}`, [
      { text: 'Write an SmsSender and use it. Do not change OrderService.', hint: 'Copy EmailSender, change its name and Text to Sms, then write new OrderService(new SmsSender()).', ok: (r, u) => { const l = [...u.senders()].map(i => u.text(r.shapes[i])); return l.length === 1 && l[0] !== 'Email'; }, change: [['new EmailSender()', 'new SmsSender()'], ['class EmailSender : ISender', 'class SmsSender : ISender\n{\n    private readonly Box _box = new Box { X = 450, Y = 250, Size = 140, Color = "teal", Text = "Sms" };\n\n    public Task Send(Ball customer) => _box.SendTo(customer);\n}\n\nclass EmailSender : ISender']] },
      { text: 'Send both an email and an SMS, still without changing OrderService.', hint: 'Make class BothSender(ISender a, ISender b) : ISender. Its Send calls a.Send and then b.Send.', ok: (r, u) => u.senders().size > 1, change: [['new OrderService(new EmailSender())', 'new OrderService(new BothSender(new EmailSender(), new SmsSender()))'], ['class EmailSender : ISender', 'class BothSender(ISender a, ISender b) : ISender\n{\n    public async Task Send(Ball customer)\n    {\n        await a.Send(customer);\n        await b.Send(customer);\n    }\n}\n\nclass SmsSender : ISender\n{\n    private readonly Box _box = new Box { X = 450, Y = 410, Size = 120, Color = "teal", Text = "Sms" };\n\n    public Task Send(Ball customer) => _box.SendTo(customer);\n}\n\nclass EmailSender : ISender']] }
    ]),

    topic({
      id: 'container', cat: 'di', tab: 'Container', title: 'The container builds your objects for you',
      what: 'You write a list once: when someone asks for ISender, give them an EmailSender. From then on the container reads each constructor, builds what is missing, and hands it over.',
      imagine: 'a hotel reception with a list. You ask for a driver. You do not know who it will be. Reception looks at the list and sends someone.',
      stage: 'We only ask for OrderService. The container sees that it needs an ISender, builds the EmailSender first, and passes it in.',
      job: 'This is the builder.Services part of Program.cs. In ASP.NET you never call GetRequiredService for a controller. The framework does it on every request.',
      real: `var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddScoped<IProductRepository, ProductRepository>();
builder.Services.AddScoped<ProductService>();

var app = builder.Build();
app.MapControllers();
app.Run();`
    }, `
var services = new ServiceCollection(); //# An empty list of services.
services.AddScoped<ISender, EmailSender>(); //# When someone asks for ISender, give an EmailSender.
services.AddScoped<OrderService>(); //# OrderService can be asked for too.

var provider = services.BuildServiceProvider(); //# The list is finished. This is the container.

var orders = provider.GetRequiredService<OrderService>(); //# Ask for one. We never write new OrderService(...).
await orders.Place("Ana"); //# It is complete and ready to use.

interface ISender
{
    Task Send(Ball customer);
}

class EmailSender : ISender
{
    private readonly Box _box = new Box { X = 450, Y = 250, Size = 140, Color = "sky", Text = "Email" }; //# The container builds this one first, because OrderService needs it.

    public Task Send(Ball customer) => _box.SendTo(customer); //# The email goes out.
}

class OrderService(ISender sender) //# The short way to write a constructor. The container reads this line.
{
    private readonly Box _box = new Box { X = 160, Y = 250, Size = 140, Color = "gold", Text = "Order" }; //# Then it builds the order service.

    public async Task Place(string name)
    {
        var customer = new Ball { X = 740, Y = 250, Size = 130, Color = "rose", Text = name }; //# The customer.
        await _box.Jump(); //# The order is placed.
        await sender.Send(customer); //# The sender came from the container.
    }
}`, [
      { text: 'Switch the whole system to SMS by changing one registration.', hint: 'Write an SmsSender class, then register it: services.AddScoped<ISender, SmsSender>();', ok: (r, u) => { const l = [...u.senders()].map(i => u.text(r.shapes[i])); return l.length === 1 && l[0] !== 'Email'; }, change: [['<ISender, EmailSender>', '<ISender, SmsSender>'], ['class EmailSender : ISender', 'class SmsSender : ISender\n{\n    private readonly Box _box = new Box { X = 450, Y = 250, Size = 140, Color = "teal", Text = "Sms" };\n\n    public Task Send(Ball customer) => _box.SendTo(customer);\n}\n\nclass EmailSender : ISender']] },
      { text: 'Register two senders and use both of them.', hint: 'Add both to services. In OrderService ask for IEnumerable<ISender> senders and loop over them.', ok: (r, u) => u.senders().size > 1, change: [['services.AddScoped<OrderService>();', 'services.AddScoped<ISender, SmsSender>();\nservices.AddScoped<OrderService>();'], ['class EmailSender : ISender', 'class SmsSender : ISender\n{\n    private readonly Box _box = new Box { X = 450, Y = 410, Size = 120, Color = "teal", Text = "Sms" };\n\n    public Task Send(Ball customer) => _box.SendTo(customer);\n}\n\nclass EmailSender : ISender'], ['OrderService(ISender sender)', 'OrderService(IEnumerable<ISender> senders)'], ['        await sender.Send(customer);', '        foreach (var sender in senders)\n        {\n            await sender.Send(customer);\n        }']] }
    ]),

    topic({
      id: 'lifetimes', cat: 'di', tab: 'Lifetimes', title: 'Transient, scoped, singleton: how long one object lives',
      what: 'When you register a class, you also say how often a new object is made. Transient: a new one every time. Scoped: one for each request. Singleton: one for the whole app.',
      imagine: 'a restaurant. A napkin is new for everyone who asks. A table is yours for the whole meal. The kitchen is the same one for every guest.',
      stage: 'There are two requests, and each one asks twice. Count the boxes: 4 tickets, 2 baskets, 1 clock. When a box jumps again, you got the same object back.',
      job: 'A DbContext is scoped, so one request shares one connection. Never put a scoped service inside a singleton: it would stay alive far too long and mix up the data of different users.',
      real: `// Scoped by default: one DbContext for each request.
builder.Services.AddDbContext<AppDbContext>();

// Uses the DbContext, so it is scoped too.
builder.Services.AddScoped<ProductService>();

// Keeps no user data and is the same for everyone.
builder.Services.AddSingleton(TimeProvider.System);

// Small and cheap, a new one every time.
builder.Services.AddTransient<IEmailSender, SmtpEmailSender>();`
    }, `
var services = new ServiceCollection();
services.AddTransient<Ticket>(); //# Transient: a new ticket every time someone asks.
services.AddScoped<Basket>(); //# Scoped: one basket for each request.
services.AddSingleton<Clock>(); //# Singleton: one clock for the whole app.
var provider = services.BuildServiceProvider(); //# Build the container.

for (int request = 1; request <= 2; request++) //# Two requests come in, one after the other.
{
    using var scope = provider.CreateScope(); //# Each request gets its own scope. ASP.NET does this for you.
    for (int ask = 1; ask <= 2; ask++) //# Inside one request, ask twice.
    {
        await scope.ServiceProvider.GetRequiredService<Ticket>().Use(); //# Always a new ticket.
        await scope.ServiceProvider.GetRequiredService<Basket>().Use(); //# The same basket within one request.
        await scope.ServiceProvider.GetRequiredService<Clock>().Use(); //# Always the same clock.
    }
}

class Ticket
{
    private static int _made; //# How many tickets exist so far.
    private readonly Box _box = new Box { X = 180 + _made++ * 180, Y = 130, Size = 90, Color = "rose", Text = "Ticket" }; //# A new ticket is made.
    public Task Use() => _box.Jump(40, 0.5);
}

class Basket
{
    private static int _made;
    private readonly Box _box = new Box { X = 180 + _made++ * 180, Y = 270, Size = 90, Color = "gold", Text = "Basket" }; //# A new basket is made.
    public Task Use() => _box.Jump(40, 0.5);
}

class Clock
{
    private static int _made;
    private readonly Box _box = new Box { X = 180 + _made++ * 180, Y = 410, Size = 90, Color = "sky", Text = "Clock" }; //# The clock is made. This happens only once.
    public Task Use() => _box.Jump(40, 0.5);
}`, [
      { text: 'Let everyone share one basket.', hint: 'Change AddScoped<Basket> to AddSingleton<Basket>.', ok: (r, u) => r.shapes.filter(s => u.text(s) === 'Basket').length === 1 && r.shapes.filter(s => u.text(s) === 'Ticket').length > 1, change: [['AddScoped<Basket>', 'AddSingleton<Basket>']] },
      { text: 'Handle 3 requests with 2 asks each. How many tickets will there be?', hint: 'Change request <= 2 to request <= 3. Guess the number of boxes in each row before you run it.', ok: (r, u) => r.shapes.filter(s => u.text(s) === 'Ticket').length === 6 && r.shapes.filter(s => u.text(s) === 'Basket').length === 3, change: [['request <= 2', 'request <= 3'], ['_made++ * 180, Y = 130', '_made++ * 120, Y = 130']] }
    ]),

    // ---------- Patterns ----------
    topic({
      id: 'repository', cat: 'patterns', tab: 'Repository', title: 'Repository: one class talks to the database',
      what: 'The rest of your code does not write queries. It asks the repository: give me product 2, save this product. How that happens is hidden behind an interface.',
      imagine: 'a librarian. You ask for a book. You do not walk into the storage room, and you do not need to know how the shelves are ordered.',
      stage: 'The product comes out of the database to the service, gets a new price, and goes back.',
      job: 'IProductRepository with a class that uses EF Core or Dapper. Some teams use DbContext directly instead, because it already works like a repository. Follow what your project does.',
      real: `public interface IProductRepository
{
    Task<Product?> GetByIdAsync(int id);
    Task SaveAsync();
}

public class ProductRepository(AppDbContext db) : IProductRepository
{
    public Task<Product?> GetByIdAsync(int id) =>
        db.Products.FirstOrDefaultAsync(p => p.Id == id);

    public Task SaveAsync() => db.SaveChangesAsync();
}`
    }, `
var service = new PriceService(new SqlProducts()); //# The service gets a repository.
await service.Discount(2, 10); //# Take 10 percent off product 2.

interface IProducts //# What the rest of the code may ask for.
{
    Task<Product> GetById(int id);
    Task Save(Product product);
}

class SqlProducts : IProducts //# The only class that knows where the data lives.
{
    private readonly Box _db = new Box { X = 710, Y = 250, Size = 330, Color = "sky" }; //# The database.
    private readonly List<Product> _rows = new List<Product> { new Product(1, "Pen", 100, 160), new Product(2, "Cup", 200, 270), new Product(3, "Bag", 900, 370) }; //# Three saved rows.

    public async Task<Product> GetById(int id)
    {
        var product = _rows.FirstOrDefault(p => p.Id == id); //# Find the row, or null.
        if (product != null) await product.Card.MoveTo(400, 250); //# It leaves the database.
        return product; //# Hand it to whoever asked.
    }

    public async Task Save(Product product)
    {
        await product.Card.MoveTo(710, product.Home); //# Back into the database.
        product.Card.Color = "teal"; //# Saved.
    }
}

class PriceService(IProducts products) //# Only knows the interface. The word Sql is not in here.
{
    private readonly Box _box = new Box { X = 170, Y = 250, Size = 150, Color = "gold", Text = "Service" }; //# The service on the stage.

    public async Task Discount(int id, int percent)
    {
        await _box.Jump(50, 0.4); //# Work starts.
        var product = await products.GetById(id); //# Ask for the product.
        product.Price -= product.Price * percent / 100; //# The business rule: lower the price.
        await products.Save(product); //# Ask to save it.
        Console.WriteLine($"{product.Name} now costs {product.Price}"); //# Done.
    }
}

class Product(int id, string name, int price, double home)
{
    public int Id { get; } = id;
    public string Name { get; } = name;
    public int Price { get; set; } = price;
    public double Home { get; } = home;
    public Ball Card { get; } = new Ball { X = 710, Y = home, Size = 80, Color = "rose", Text = name }; //# The row on the stage.
}`, [
      { text: 'Ask for product 9, which does not exist, and print a 404 instead of crashing.', hint: 'GetById gives null. Check for it in Discount, right after GetById.', ok: (r, u) => u.said('404') && !r.shapes.some(s => u.did('MoveTo', s).length), change: [['Discount(2, 10)', 'Discount(9, 10)'], ['GetById(id);\n        product.Price', 'GetById(id);\n        if (product == null)\n        {\n            Console.WriteLine($"404: there is no product {id}");\n            return;\n        }\n        product.Price']] },
      { text: 'Write a MemoryProducts repository for tests, and use it without touching PriceService.', hint: 'class MemoryProducts : IProducts can keep one product in a field. GetById returns it with Task.FromResult(_product), Save can return Task.CompletedTask.', ok: (r, u) => u.said('now costs') && !r.shapes.some(s => s.kind === 'Box' && u.end(s, 'Size') > 300) && u.did('Jump').length > 0, change: [['new SqlProducts()', 'new MemoryProducts()'], ['class SqlProducts : IProducts', 'class MemoryProducts : IProducts\n{\n    private readonly Product _product = new Product(2, "Cup", 200, 250);\n\n    public Task<Product> GetById(int id) => Task.FromResult(_product);\n\n    public Task Save(Product product) => product.Card.Jump();\n}\n\nclass SqlProducts : IProducts']] }
    ]),

    topic({
      id: 'strategy', cat: 'patterns', tab: 'Strategy', title: 'Strategy: swap how it is done, not the code around it',
      what: 'When one job can be done in different ways, put each way in its own class behind one interface. Then you choose a class, instead of growing a long if and else.',
      imagine: 'a map app. By car, by bus or on foot: same start, same goal, another way to get there. You only pick one.',
      stage: 'The parcel goes from left to right. The truck takes the road. Later you will send it by plane.',
      job: 'Shipping fees, payment methods, discounts, export to PDF or Excel. Each new one is a new class, and the old code stays as it is.',
      real: `public interface IPaymentMethod
{
    string Name { get; }
    Task<string> PayAsync(decimal amount);
}

public class PaymentService(IEnumerable<IPaymentMethod> methods)
{
    public Task<string> PayAsync(string name, decimal amount)
    {
        var method = methods.FirstOrDefault(m => m.Name == name)
            ?? throw new ArgumentException($"Unknown payment method {name}.");

        return method.PayAsync(amount);
    }
}`
    }, `
var parcel = new Box { X = 110, Y = 250, Size = 90, Color = "gold", Text = "2 kg" }; //# The parcel, ready to go.

IShipping shipping = new Truck(); //# Choose a way to ship it. This is the only line that knows which one.

Console.WriteLine($"Fee: {shipping.Fee(2)}"); //# Ask for the price.
await shipping.Deliver(parcel); //# Ship it.

interface IShipping //# Every way of shipping can do these two things.
{
    int Fee(int kilos);
    Task Deliver(Box parcel);
}

class Truck : IShipping //# Way 1: slow and cheap.
{
    public int Fee(int kilos) => 50 + kilos * 10; //# The truck has its own price rule.

    public Task Deliver(Box parcel) => parcel.MoveTo(790, 250, 2); //# Straight along the road, in 2 seconds.
}

class Plane : IShipping //# Way 2: fast and expensive.
{
    public int Fee(int kilos) => 200 + kilos * 40; //# Another price rule.

    public async Task Deliver(Box parcel)
    {
        await parcel.MoveTo(450, 90, 0.4); //# Up into the air.
        await parcel.MoveTo(790, 250, 0.4); //# And down again.
    }
}`, [
      { text: 'Send the parcel by plane.', hint: 'Change new Truck() to new Plane(). Nothing else has to change.', ok: (r, u) => u.said('280') && u.did('MoveTo').length === 2, change: [['new Truck();', 'new Plane();']] },
      { text: 'Add a Boat with its own fee and its own route.', hint: 'Write class Boat : IShipping. Go down to Y = 420 first, then to the goal.', ok: (r, u) => r.shapes[0].tracks.Y.some(t => t.to > 300) && Math.abs(u.end(r.shapes[0], 'X') - 790) < 40, change: [['new Truck();', 'new Boat();'], ['class Truck : IShipping', 'class Boat : IShipping\n{\n    public int Fee(int kilos) => 20 + kilos * 5;\n\n    public async Task Deliver(Box parcel)\n    {\n        await parcel.MoveTo(300, 420);\n        await parcel.MoveTo(650, 420, 2);\n        await parcel.MoveTo(790, 250);\n    }\n}\n\nclass Truck : IShipping']] },
      { text: 'Let the program choose by itself: under 5 kilos by plane, otherwise by truck. Ship 8 kilos.', hint: 'int kilos = 8; and then IShipping shipping = kilos < 5 ? new Plane() : new Truck();', ok: (r, u) => u.said('130') && u.did('MoveTo').length === 1, change: [['IShipping shipping = new Truck();', 'int kilos = 8;\nIShipping shipping = kilos < 5 ? new Plane() : new Truck();'], ['Fee(2)', 'Fee(kilos)'], ['"2 kg"', '"8 kg"']] }
    ]),

    topic({
      id: 'decorator', cat: 'patterns', tab: 'Decorator', title: 'Decorator: add something around a class, not inside it',
      what: 'CachedProducts keeps the same promise as SqlProducts and also holds one inside. It answers by itself when it can, and passes the question on when it cannot.',
      imagine: 'an assistant in front of a busy manager. Questions the assistant already knows are answered right away. Only new questions reach the manager.',
      stage: 'We ask for the same product twice. The first time the question travels to SQL. The second time the cache already knows, and SQL can rest.',
      job: 'Caching, logging and retries are often added this way. The repository itself stays short, and the code that uses it does not notice.',
      real: `public class CachedProductRepository(IProductRepository inner, IMemoryCache cache)
    : IProductRepository
{
    public Task<Product?> GetByIdAsync(int id) =>
        cache.GetOrCreateAsync($"product-{id}", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5);
            return inner.GetByIdAsync(id);
        });

    public Task SaveAsync() => inner.SaveAsync();
}`
    }, `
IProducts products = new CachedProducts(new SqlProducts()); //# Put the cache around the database class.

Console.WriteLine(await products.GetName(1)); //# First time: nobody knows it yet.
Console.WriteLine(await products.GetName(1)); //# Second time: the cache remembers.

interface IProducts
{
    Task<string> GetName(int id);
}

class SqlProducts : IProducts //# The slow one that does the real work.
{
    private readonly Box _box = new Box { X = 680, Y = 250, Size = 160, Color = "sky", Text = "SQL" }; //# The database on the stage.

    public async Task<string> GetName(int id)
    {
        await _box.Spin(360, 1.2); //# Searching takes time.
        return $"Product {id}"; //# The answer.
    }
}

class CachedProducts(IProducts inner) : IProducts //# Same promise, with another IProducts inside.
{
    private readonly Box _box = new Box { X = 220, Y = 250, Size = 160, Color = "gold", Text = "Cache" }; //# The cache on the stage.
    private readonly Dictionary<int, string> _known = new Dictionary<int, string>(); //# Answers we already have, by Id.

    public async Task<string> GetName(int id)
    {
        await _box.Jump(50, 0.4); //# The question always reaches the cache first.
        if (_known.TryGetValue(id, out var name)) //# Do we know this one?
        {
            return name; //# Yes. Answer right away, SQL is not asked.
        }

        name = await inner.GetName(id); //# No. Ask the one inside.
        _known[id] = name; //# Remember it for next time.
        return name; //# Give the answer.
    }
}`, [
      { text: 'Ask for three different products. How often does SQL work now?', hint: 'Call GetName with 1, 2 and 3. The cache has never seen them, so SQL is asked each time.', ok: (r, u) => u.did('Spin').length >= 3, change: [['Console.WriteLine(await products.GetName(1));\nConsole.WriteLine(await products.GetName(1));', 'Console.WriteLine(await products.GetName(1));\nConsole.WriteLine(await products.GetName(2));\nConsole.WriteLine(await products.GetName(3));']] },
      { text: 'Put one more layer around the cache: LoggedProducts, which prints every question.', hint: 'class LoggedProducts(IProducts inner) : IProducts. Print, then return await inner.GetName(id). Then write new LoggedProducts(new CachedProducts(...)).', ok: (r, u) => r.prints.length >= 4 && u.did('Spin').length === 1, change: [['new CachedProducts(new SqlProducts())', 'new LoggedProducts(new CachedProducts(new SqlProducts()))'], ['class SqlProducts : IProducts', 'class LoggedProducts(IProducts inner) : IProducts\n{\n    public async Task<string> GetName(int id)\n    {\n        Console.WriteLine($"Someone asks for product {id}");\n        return await inner.GetName(id);\n    }\n}\n\nclass SqlProducts : IProducts']] }
    ]),

    topic({
      id: 'events', cat: 'patterns', tab: 'Observer', title: 'Observer: tell everyone who wants to know',
      what: 'When an order is placed, several things must happen. The order code does not list them. It only says "an order was placed", and every handler that is interested does its own part.',
      imagine: 'a school bell. The bell does not know who listens. Pupils pack their bags, the teacher stops, the kitchen opens.',
      stage: 'The order sends a dot to each handler, and each handler reacts in its own way.',
      job: 'You may know this as domain events, notifications or messages on a queue. A new rule becomes a new handler, and the order code stays the same.',
      real: `public record OrderPlaced(int OrderId, string Email);

public interface IOrderPlacedHandler
{
    Task HandleAsync(OrderPlaced message);
}

public class OrderEvents(IEnumerable<IOrderPlacedHandler> handlers, ILogger<OrderEvents> logger)
{
    public async Task PublishAsync(OrderPlaced message)
    {
        foreach (var handler in handlers)
        {
            try { await handler.HandleAsync(message); }
            catch (Exception ex) { logger.LogError(ex, "A handler failed"); }
        }
    }
}`
    }, `
var order = new Ball { X = 180, Y = 250, Size = 130, Color = "gold", Text = "Order" }; //# An order was placed.
var handlers = new List<IOrderPlaced> { new SendEmail(), new ReduceStock() }; //# Everyone who wants to know about it.

foreach (var handler in handlers) //# Tell them all.
{
    await handler.Handle(order); //# We do not know what each one will do.
}

interface IOrderPlaced //# "Call me when an order is placed."
{
    Task Handle(Ball order);
}

class SendEmail : IOrderPlaced
{
    private readonly Box _box = new Box { X = 680, Y = 130, Size = 120, Color = "sky", Text = "Email" }; //# The email handler.

    public async Task Handle(Ball order)
    {
        await order.SendTo(_box); //# The news arrives.
        await _box.Jump(50); //# It sends a thank-you mail.
    }
}

class ReduceStock : IOrderPlaced
{
    private readonly Box _box = new Box { X = 680, Y = 370, Size = 120, Color = "rose", Text = "Stock" }; //# The stock handler.

    public async Task Handle(Ball order)
    {
        await order.SendTo(_box); //# The news arrives here too.
        await _box.GrowTo(90); //# The stock gets smaller.
    }
}`, [
      { text: 'Add a third handler, without changing the loop.', hint: 'Write class PrintInvoice : IOrderPlaced with its own box, and add new PrintInvoice() to the list.', ok: (r, u) => new Set(u.did('SendTo').map(m => m.to)).size > 2, change: [['new ReduceStock() }', 'new ReduceStock(), new PrintInvoice() }'], ['class SendEmail : IOrderPlaced', 'class PrintInvoice : IOrderPlaced\n{\n    private readonly Box _box = new Box { X = 480, Y = 250, Size = 110, Color = "teal", Text = "Invoice" };\n\n    public async Task Handle(Ball order)\n    {\n        await order.SendTo(_box);\n        await _box.Spin();\n    }\n}\n\nclass SendEmail : IOrderPlaced']] },
      { text: 'Tell all handlers at the same time.', hint: 'await Task.WhenAll(handlers.Select(h => h.Handle(order)));', ok: (r, u) => u.overlap(u.did('SendTo')[0], u.did('SendTo')[1]), change: [['foreach (var handler in handlers)\n{\n    await handler.Handle(order);\n}', 'await Task.WhenAll(handlers.Select(h => h.Handle(order)));']] },
      { text: 'Let SendEmail throw an exception, and make sure the stock is still reduced.', hint: 'In SendEmail: throw new Exception("mail server is down"); In the loop, put try { } catch (Exception ex) { } around the call.', ok: (r, u) => r.caught > 0 && u.did('GrowTo').length > 0, change: [['    await handler.Handle(order);', '    try\n    {\n        await handler.Handle(order);\n    }\n    catch (Exception ex)\n    {\n        Console.WriteLine($"A handler failed: {ex.Message}");\n    }'], ['        await _box.Jump(50);', '        _box.Color = "red";\n        throw new Exception("mail server is down");']] }
    ]),

    // ---------- Architecture ----------
    topic({
      id: 'layers', cat: 'arch', tab: 'Layers', title: 'Layers: each part has one job',
      what: 'A request goes through three layers. The controller speaks HTTP. The service knows the business rules. The repository gets the data. Each layer only talks to the next one.',
      imagine: 'a restaurant. The waiter takes your order, the cook decides how to make it, and the storage keeper brings the ingredients. The waiter never walks into the storage.',
      stage: 'The request travels to the right, picks up the data at the end, and comes back the same way.',
      job: 'Most .NET projects are built like this. When a controller has queries or price rules in it, that code is in the wrong layer.',
      real: `[HttpGet("{id}/price")]
public async Task<IActionResult> GetPrice(int id)
{
    // The controller only translates between HTTP and the service.
    var price = await _products.GetPriceAsync(id);

    return price is null ? NotFound() : Ok(price);
}`
    }, `
var request = new Ball { X = 60, Y = 140, Size = 54, Color = "gold" }; //# A request comes in.
var controller = new ProductsController(new ProductService(new ProductRepository())); //# Each layer gets the next one. In a real app the container does this.
await controller.Get(request); //# Send the request in.

class ProductsController(ProductService service) //# Layer 1: speaks HTTP.
{
    private readonly Box _box = new Box { X = 220, Y = 320, Size = 170, Color = "sky", Text = "Controller" }; //# The controller.

    public async Task Get(Ball request)
    {
        await request.MoveTo(_box.X, 140, 0.7); //# The controller receives the request.
        await service.Get(request); //# It has no rules of its own. It asks the service.
        await request.MoveTo(60, 140, 0.7); //# Send the answer back to the user.
        Console.WriteLine("200 OK"); //# The user sees the result.
    }
}

class ProductService(ProductRepository repository) //# Layer 2: knows the rules.
{
    private readonly Box _box = new Box { X = 460, Y = 320, Size = 170, Color = "rose", Text = "Service" }; //# The service.

    public async Task Get(Ball request)
    {
        await request.MoveTo(_box.X, 140, 0.7); //# The service takes over.
        await repository.Load(request); //# It needs data, so it asks the repository.
        await request.MoveTo(_box.X, 140, 0.7); //# The data is here. Now the rules can be applied.
        await request.GrowTo(74, 0.4); //# For example: add tax to the price.
    }
}

class ProductRepository //# Layer 3: gets the data.
{
    private readonly Box _box = new Box { X = 700, Y = 320, Size = 170, Color = "lilac", Text = "Repository" }; //# The repository.

    public async Task Load(Ball request)
    {
        await request.MoveTo(_box.X, 140, 0.7); //# The only layer that touches the database.
        request.Color = "teal"; //# The request now carries the data.
    }
}`, [
      { text: 'Send a second request at the same time as the first.', hint: 'Make another Ball at Y = 140 with another colour, and use await Task.WhenAll(controller.Get(request), controller.Get(second)); Start its X at 0 so you can see both.', ok: (r, u) => { const b = u.kind('Ball'); return b.length > 1 && u.overlap(u.did('MoveTo', b[0])[0], u.did('MoveTo', b[1])[0]) && b.every(s => u.end(s, 'Color') === 'teal'); }, change: [['await controller.Get(request);', 'var second = new Ball { X = 60, Y = 60, Size = 54, Color = "rose" };\nvar first = controller.Get(request);\nawait Task.Delay(200);\nawait Task.WhenAll(first, controller.Get(second));']] },
      { text: 'Add a rule in the service: a red request is refused and never reaches the repository.', hint: 'In ProductService.Get, after the first MoveTo: if (request.Color == "red") { ... return; } Then make the request red.', ok: (r, u) => u.kind('Ball').some(b => b.tracks.Color.some(t => t.to === 'red') && Math.max(...b.tracks.X.map(t => t.to)) > 400 && Math.max(...b.tracks.X.map(t => t.to)) < 600), change: [['Color = "gold" };', 'Color = "red" };'], ['        await repository.Load(request);', '        if (request.Color == "red")\n        {\n            Console.WriteLine("The service refuses this one");\n            return;\n        }\n        await repository.Load(request);']] }
    ]),

    topic({
      id: 'middleware', cat: 'arch', tab: 'Middleware', title: 'Middleware: every request walks in and back out',
      what: 'Before a request reaches your endpoint, it goes through a row of steps. Each step can do something, call the next one, and do something again on the way back. It can also stop the request.',
      imagine: 'an airport. First the ticket check, then security, then your gate. Without a ticket you never reach the gate.',
      stage: 'The request goes in along the top and comes back along the bottom. Look at the order of the lines in the console.',
      job: 'These are the app.Use... lines in Program.cs. The order matters: UseAuthentication has to come before UseAuthorization.',
      real: `public class ErrorMiddleware(RequestDelegate next, ILogger<ErrorMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Request failed");
            context.Response.StatusCode = 500;
            await context.Response.WriteAsync("Something went wrong.");
        }
    }
}`
    }, `
IStep app = new Logging(new Auth(new Endpoint())); //# The steps, from the outside to the inside.

var request = new Ball { X = 60, Y = 110, Size = 50, Color = "gold" }; //# A request comes in.
await app.Run(request); //# Send it to the first step.

interface IStep //# Every step can run a request.
{
    Task Run(Ball request);
}

class Logging(IStep next) : IStep //# next is the step after this one.
{
    private readonly Box _box = new Box { X = 230, Y = 260, Size = 150, Color = "sky", Text = "Logging" }; //# Step 1.

    public async Task Run(Ball request)
    {
        await request.MoveTo(_box.X, 110, 0.6); //# The request arrives.
        Console.WriteLine("Log: request in"); //# Do something before.
        await next.Run(request); //# Hand it to the next step, and wait until it comes back.
        await request.MoveTo(_box.X, 420, 0.6); //# It is on its way back.
        Console.WriteLine("Log: response out"); //# Do something after.
    }
}

class Auth(IStep next) : IStep
{
    private readonly Box _box = new Box { X = 460, Y = 260, Size = 150, Color = "rose", Text = "Auth" }; //# Step 2.

    public async Task Run(Ball request)
    {
        await request.MoveTo(_box.X, 110, 0.6); //# Who are you?
        await next.Run(request); //# You may go on.
        await request.MoveTo(_box.X, 420, 0.6); //# On the way back there is nothing to do here.
    }
}

class Endpoint : IStep //# The last one has no next. This is your own code.
{
    private readonly Box _box = new Box { X = 690, Y = 260, Size = 150, Color = "lilac", Text = "Endpoint" }; //# The endpoint.

    public async Task Run(Ball request)
    {
        await request.MoveTo(_box.X, 110, 0.6); //# The request got through.
        request.Color = "teal"; //# The real work is done here.
        Console.WriteLine("Endpoint: done"); //# It is finished.
        await request.MoveTo(_box.X, 420, 0.6); //# Turn around.
    }
}`, [
      { text: 'Let Auth stop every request that is red, and print 401. Send a red one.', hint: 'In Auth, after the first MoveTo: if (request.Color == "red") { Console.WriteLine("401"); return; } Without next.Run, the endpoint is never reached.', ok: (r, u) => u.said('401') && !u.said('Endpoint') && u.said('response out'), change: [['Color = "gold" };', 'Color = "red" };'], ['        await request.MoveTo(_box.X, 110, 0.6);\n        await next.Run(request);', '        await request.MoveTo(_box.X, 110, 0.6);\n        if (request.Color == "red")\n        {\n            Console.WriteLine("401: who are you?");\n            return;\n        }\n        await next.Run(request);']] },
      { text: 'Let the endpoint throw an exception. Catch it in Logging and print 500.', hint: 'Put try { await next.Run(request); } catch (Exception ex) { ... } in Logging. All steps inside it are now protected.', ok: (r, u) => r.caught > 0 && u.said('500') && u.said('response out'), change: [['        Console.WriteLine("Endpoint: done");', '        throw new Exception("the database is down");'], ['        await next.Run(request);', '        try\n        {\n            await next.Run(request);\n        }\n        catch (Exception ex)\n        {\n            Console.WriteLine($"500: {ex.Message}");\n        }'], ['        request.Color = "teal";', '        request.Color = "red";'], ['the database is down");\n        await request.MoveTo(_box.X, 420, 0.6);', 'the database is down");']] }
    ]),

    topic({
      id: 'clean', cat: 'arch', tab: 'Clean', title: 'Clean architecture: the rules in the middle, the tools outside',
      what: 'Your business rules should not depend on a database or a mail server. The core writes down what it needs as interfaces. The outside brings classes that fit. So the outside knows the core, never the other way around.',
      imagine: 'a game console. The console defines the shape of the slot. Any controller that fits will work, and a new controller never changes the console.',
      stage: 'The order rules sit in the middle. SQL and Email are plugged in from the outside, and the core only sends them a dot.',
      job: 'You see it as separate projects: Shop.Core has no reference to EF Core, and Shop.Infrastructure has a reference to Shop.Core. It is worth it for bigger systems. For a small CRUD app, plain layers are often enough.',
      real: `// Project Shop.Core: no EF Core, no ASP.NET.
public interface IOrderRepository
{
    Task AddAsync(Order order);
}

public class PlaceOrderHandler(IOrderRepository orders)
{
    public async Task HandleAsync(Order order)
    {
        if (order.Items < 1)
            throw new ArgumentException("An order needs at least one item.");

        await orders.AddAsync(order);
    }
}

// Project Shop.Infrastructure: references Shop.Core and EF Core.
public class EfOrderRepository(AppDbContext db) : IOrderRepository
{
    public async Task AddAsync(Order order)
    {
        db.Orders.Add(order);
        await db.SaveChangesAsync();
    }
}`
    }, `
var placeOrder = new PlaceOrder(new SqlOrders(), new EmailNotice()); //# The outer edge puts everything together. In ASP.NET this is Program.cs.
await placeOrder.Handle("Ana", 3); //# Ana orders 3 items.

// ----- Core: the rules. No database and no email in here. -----
interface IOrders //# The core says: I need something that can save.
{
    Task Save(Ball order);
}

interface INotice //# And something that can tell the customer.
{
    Task Tell(Ball order);
}

class PlaceOrder(IOrders orders, INotice notice) //# One thing the system can do. It only uses the interfaces.
{
    public async Task Handle(string customer, int items)
    {
        var order = new Ball { X = 450, Y = 250, Size = 100 + items * 15, Color = "gold", Text = customer }; //# The order, in the middle of it all.
        await order.Jump(50, 0.5); //# The rules are checked here.
        await orders.Save(order); //# Save it. Where? The core does not know.
        await notice.Tell(order); //# Tell the customer. How? Not known either.
        Console.WriteLine($"Order for {customer}: {items} items"); //# Done.
    }
}

// ----- Infrastructure: the tools. They fit the shape the core asked for. -----
class SqlOrders : IOrders
{
    private readonly Box _box = new Box { X = 150, Y = 250, Size = 140, Color = "sky", Text = "SQL" }; //# The database, on the outside.

    public Task Save(Ball order) => order.SendTo(_box); //# The order is stored in SQL.
}

class EmailNotice : INotice
{
    private readonly Box _box = new Box { X = 750, Y = 250, Size = 140, Color = "rose", Text = "Email" }; //# The mail server, on the outside.

    public Task Tell(Ball order) => order.SendTo(_box); //# The mail goes out.
}`, [
      { text: 'Replace SQL with files. Do not change anything in the core.', hint: 'Write class FileOrders : IOrders next to SqlOrders, with Text = "File", and pass it to PlaceOrder.', ok: (r, u) => { const t = u.did('SendTo').map(m => u.text(r.shapes[m.to])); return t.length > 1 && !t.includes('SQL'); }, change: [['new SqlOrders(),', 'new FileOrders(),'], ['class SqlOrders : IOrders', 'class FileOrders : IOrders\n{\n    private readonly Box _box = new Box { X = 150, Y = 250, Size = 140, Color = "teal", Text = "File" };\n\n    public Task Save(Ball order) => order.SendTo(_box);\n}\n\nclass SqlOrders : IOrders']] },
      { text: 'Add a rule to the core: an order needs at least one item. Try it with 0.', hint: 'At the top of Handle: if (items < 1) { Console.WriteLine("..."); return; } It works for every database, because it lives in the core.', ok: (r, u) => r.prints.length > 0 && !u.said('Order for') && !u.did('SendTo').length, change: [['Handle("Ana", 3)', 'Handle("Ana", 0)'], ['        var order = new Ball', '        if (items < 1)\n        {\n            Console.WriteLine("An order needs at least one item");\n            return;\n        }\n\n        var order = new Ball']] }
    ]),

    topic({
      id: 'cqrs', cat: 'arch', tab: 'CQRS', title: 'CQRS: changing and looking are two different jobs',
      what: 'A command changes something. A query only looks and gives something back. When each one gets its own small class, you always know what a piece of code may do.',
      imagine: 'a bank. At one desk you pay money in. At the screen you only check your balance. Looking at the screen never changes your money.',
      stage: 'Two commands add rows from below. Then one query looks at them: they jump, but nothing changes.',
      job: 'You see it as folders with CreateProductCommand and GetProductsQuery, often with a library that finds the right handler. You can use the idea without any library.',
      real: `public record GetProducts(int Page, int PageSize);

public record ProductRow(int Id, string Name);

public class GetProductsHandler(AppDbContext db)
{
    // Only looks: no tracking, and only the columns the screen needs.
    public Task<List<ProductRow>> HandleAsync(GetProducts query) =>
        db.Products
            .AsNoTracking()
            .OrderBy(p => p.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(p => new ProductRow(p.Id, p.Name))
            .ToListAsync();
}`
    }, `
var table = new List<Box>(); //# The table both sides use.
var add = new AddProductHandler(table); //# This one may change it.
var list = new ListProductsHandler(table); //# This one may only look.

await add.Handle(new AddProduct("Pen")); //# A command: please add a pen.
await add.Handle(new AddProduct("Bag")); //# Another command.

var names = await list.Handle(new ListProducts()); //# A query: what do we have?
Console.WriteLine(string.Join(", ", names)); //# Show the answer.

record AddProduct(string Name); //# A command is a small message with the data it needs.
record ListProducts(); //# A query is a message too. This one needs nothing.

class AddProductHandler(List<Box> table) //# Handles one kind of command.
{
    public async Task Handle(AddProduct command)
    {
        var row = new Box { X = 200 + table.Count * 170, Y = 440, Size = 110, Color = "gold", Text = command.Name }; //# Make the new row.
        table.Add(row); //# Here the table changes.
        await row.MoveTo(row.X, 220); //# It takes its place.
    }
}

class ListProductsHandler(List<Box> table) //# Handles one kind of query.
{
    public async Task<List<string>> Handle(ListProducts query)
    {
        await Task.WhenAll(table.Select(r => r.Jump(60))); //# Look at every row. Nothing changes.
        return table.Select(r => r.Text).ToList(); //# Give back only what was asked for.
    }
}`, [
      { text: 'Add a RemoveProduct command with its own handler, and remove the pen.', hint: 'record RemoveProduct(string Name); The handler finds the row, takes it out of the list with table.Remove(row) and calls row.Remove().', ok: (r, u) => r.shapes.some(s => s.goneAt && u.text(s) === 'Pen') && !r.prints.some(p => p.text.includes('Pen')) && u.said('Bag'), change: [['var names = await', 'await new RemoveProductHandler(table).Handle(new RemoveProduct("Pen"));\n\nvar names = await'], ['record ListProducts();', 'record ListProducts();\nrecord RemoveProduct(string Name);\n\nclass RemoveProductHandler(List<Box> table)\n{\n    public async Task Handle(RemoveProduct command)\n    {\n        var row = table.First(r => r.Text == command.Name);\n        table.Remove(row);\n        await row.FadeTo(0);\n        row.Remove();\n    }\n}']] },
      { text: 'Let the query filter: only names that start with "B".', hint: 'Give the record a value: record ListProducts(string Start); then use Where(r => r.Text.StartsWith(query.Start)).', ok: (r, u) => r.shapes.length > 1 && r.prints.length > 0 && r.prints.every(p => p.text.startsWith('B') && !p.text.includes('Pen')) && !r.shapes.some(s => s.goneAt), change: [['new ListProducts()', 'new ListProducts("B")'], ['record ListProducts();', 'record ListProducts(string Start);'], ['        await Task.WhenAll(table.Select(r => r.Jump(60)));\n        return table.Select(r => r.Text).ToList();', '        var found = table.Where(r => r.Text.StartsWith(query.Start)).ToList();\n        await Task.WhenAll(found.Select(r => r.Jump(60)));\n        return found.Select(r => r.Text).ToList();']] }
    ])
  ];
  // Free play stays last.
  LESSONS.splice(LESSONS.length - 1, 0, ...MORE);
}
