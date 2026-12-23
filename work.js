// Topics from everyday .NET work: CRUD, dependency injection, patterns and
// architecture. Same shape as in lessons.js, with two extras: job says where you
// meet it at work, and real shows it in ASP.NET code (compiled by the test).
{
  const MORE = [
    topic({
      id: 'classes', cat: 'basics', tab: 'Classes', title: 'A class is a plan, and new builds one from it',
      what: 'A class says what something knows (its properties) and what it can do (its methods). Every time you write new, you get a separate object with its own values.',
      imagine: 'a cake recipe. The recipe is not a cake. You can bake two cakes from it, and eating one does not touch the other.',
      stage: 'Both products are built from the same class. Only the bag is sold, so only the number under the bag changes.',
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
var pen = new Product("Pen"); //# Build one product from the plan.
var bag = new Product("Bag"); //# Build another one. It has its own values.

await bag.Sell(); //# Sell one bag. The pen does not notice.

class Product
{
    public string Name { get; } //# What a product knows: its name.
    public int Stock { get; private set; } = 3; //# And how many are left. Only the class itself may change this.
    private readonly Box _picture; //# The picture you see on the stage.

    public Product(string name) //# The constructor. It runs once, when you write new.
    {
        Name = name; //# Remember the name.
        _picture = Draw.Product(name, Stock); //# Put this product on the stage, with its own stock.
    }

    public async Task Sell() //# What a product can do.
    {
        Stock--; //# One less in stock.
        _picture.Text = $"{Name}: {Stock}"; //# Show the new number.
        await _picture.Say($"Sold one, {Stock} left"); //# This object talks only about itself.
    }
}
=====
static class Draw
{
    private static int _count;

    public static Box Product(string name, int stock)
    {
        _count++;
        var icon = name switch { "Pen" => "pen", "Bag" => "bag", _ => "cup" };
        return new Box { X = _count * 225, Y = 250, Size = 150, Color = "gold", Icon = icon, Text = $"{name}: {stock}" };
    }
}`, [
      { text: 'Sell the pen twice, so 1 is left.', hint: 'Write await pen.Sell(); two times. The bag keeps its own number.', ok: (r, u) => r.shapes.some(s => u.texts(s).includes('Pen: 1')), change: [['await bag.Sell();', 'await pen.Sell();\nawait pen.Sell();']] },
      { text: 'Make a third product and sell it.', hint: 'Copy the bag line, give the product and the variable another name, like cup, then call cup.Sell().', ok: (r, u) => r.shapes.length === 3 && r.shapes.some((s, i) => i !== 1 && u.texts(s).length > 1) && new Set(r.shapes.map(u.text)).size === 3, change: [['await bag.Sell();', 'var cup = new Product("Cup");\n\nawait cup.Sell();']] },
      { text: 'Give the class a Restock method that adds 5 and makes the picture grow.', hint: 'Write it above Sell: public async Task Restock() { Stock += 5; ... await _picture.GrowTo(200); }', ok: (r, u) => r.shapes.some(s => u.did('GrowTo', s).length && u.texts(s).some(t => +(/\d+$/.exec(t)?.[0]) > 4)), start: [['        Stock += 5;\n        _picture.Text = $"{Name}: {Stock}";\n        await _picture.GrowTo(200);', '        // Your turn: add 5 to Stock, put the new number in _picture.Text, and let the picture grow.\n        await _picture.Say("More is coming");']], change: [['await bag.Sell();', 'await bag.Restock();'], ['    public async Task Sell()', '    public async Task Restock()\n    {\n        Stock += 5;\n        _picture.Text = $"{Name}: {Stock}";\n        await _picture.GrowTo(200);\n    }\n\n    public async Task Sell()']] }
    ]),

    topic({
      id: 'interfaces', cat: 'basics', tab: 'Interfaces', title: 'An interface is a promise, not the work itself',
      what: 'An interface lists what a class must be able to do, but not how. Code that only needs the promise can work with any class that keeps it.',
      imagine: 'a power socket. It does not care if you plug in a lamp or a fan. Anything with the right plug works.',
      stage: 'The loop sends the same word, Work(), to everyone. The cook and the driver each do it in their own way.',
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
    await worker.Work(); //# Same call for everyone. Watch what each one makes of it.
}

interface IWorker //# The promise.
{
    Task Work(); //# Whoever is an IWorker can Work. It does not say how.
}

class Cook : IWorker //# A cook keeps the promise.
{
    private readonly Box _me = Draw.Cook(); //# The cook on the stage.

    public async Task Work() //# How a cook works.
    {
        await _me.Say("I cook", 0.8); //# Work means cooking here.
        await _me.Spin(); //# Stir, stir, stir.
    }
}

class Driver : IWorker //# A driver keeps the same promise.
{
    private readonly Box _me = Draw.Driver(); //# The driver on the stage.

    public async Task Work() //# How a driver works.
    {
        await _me.Say("I drive", 0.8); //# Work means driving here.
        await _me.MoveTo(740, 370); //# Off we go.
    }
}
=====
static class Draw
{
    public static Box Cook() => new Box { X = 230, Y = 140, Size = 130, Color = "rose", Icon = "chef", Text = "Cook" };
    public static Box Driver() => new Box { X = 230, Y = 370, Size = 130, Color = "sky", Icon = "truck", Text = "Driver" };
    public static Box Guard() => new Box { X = 660, Y = 150, Size = 130, Color = "gold", Icon = "shield", Text = "Guard" };
}`, [
      { text: 'Let everyone work at the same time.', hint: 'Replace the loop with await Task.WhenAll(team.Select(w => w.Work()));', ok: (r, u) => u.overlap(u.did('Spin')[0], u.did('MoveTo')[0]), change: [['foreach (var worker in team)\n{\n    await worker.Work();\n}', 'await Task.WhenAll(team.Select(w => w.Work()));']] },
      { text: 'Add a Guard who works by jumping. Do not change the loop.', hint: 'Write class Guard : IWorker with _me = Draw.Guard() and its own Work method, then add new Guard() to the list.', ok: (r, u) => r.shapes.length > 2 && r.shapes.every(s => u.did('Jump', s).length || u.did('Spin', s).length || u.did('MoveTo', s).length) && u.did('Jump').length > 0, start: [['=> _me.Jump(60);', '=> Task.CompletedTask; // Your turn: let the guard jump. _me is the guard.']], change: [['new Driver() }', 'new Driver(), new Guard() }'], ['class Cook : IWorker', 'class Guard : IWorker\n{\n    private readonly Box _me = Draw.Guard();\n\n    public Task Work() => _me.Jump(60);\n}\n\nclass Cook : IWorker']] }
    ]),

    // ---------- CRUD ----------
    topic({
      id: 'create', cat: 'crud', tab: 'Create', title: 'Create: check what came in, then save it',
      what: 'Creating has a fixed order. First check the input. If it is wrong, stop and say why. Only good input becomes a row and gets an Id.',
      imagine: 'a clerk at a counter. A form without a name goes straight back to you. A complete form gets a number and goes into the cabinet.',
      stage: 'Every form is checked at the shield. Good ones become a row in the Products table with their own number. The one without a name turns red and disappears.',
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
    private readonly Box _check = Draw.Check(); //# Every form has to pass here.
    private readonly List<Product> _rows = new List<Product>(); //# The rows in the table. None yet.
    private int _nextId = 1; //# The next free number. A real database counts for you.

    public async Task Create(string name, int price) //# name and price are what the user typed.
    {
        var form = Draw.Form(name); //# The form arrives.
        await Draw.ToCheck(form); //# It goes to the check first.

        if (string.IsNullOrWhiteSpace(name)) //# Is the name empty?
        {
            await _check.Say("400: a name is required"); //# Say what is wrong, so the user can fix it.
            await Draw.Refuse(form); //# The form goes away.
            return; //# Stop here. Nothing is saved.
        }

        var product = new Product { Id = _nextId++, Name = name, Price = price }; //# Good input becomes a product with its own Id.
        _rows.Add(product); //# Save it.
        await Draw.ToTable(form, product); //# Now it is a row: Id, name and price.
        Console.WriteLine($"201: saved {product.Name} as number {product.Id}"); //# Tell the caller the new Id.
    }
}

class Product //# What one row looks like.
{
    public int Id { get; set; }
    public string Name { get; set; }
    public int Price { get; set; }
}
=====
static class Draw
{
    public static Box Check()
    {
        new Area { X = 700, Y = 250, Width = 340, Height = 460, Color = "sky", Text = "Products table" };
        return new Box { X = 330, Y = 370, Size = 120, Color = "lilac", Icon = "shield", Text = "Check" };
    }

    public static Box Form(string name) => new Box { X = 90, Y = 130, Size = 90, Color = "gold", Icon = "form", Text = name };

    public static Task ToCheck(Box form) => form.MoveTo(330, 130, 0.7);

    public static async Task Refuse(Box form)
    {
        form.Color = "red";
        await form.FadeTo(0);
    }

    public static async Task ToTable(Box form, Product row)
    {
        var y = 60 + row.Id * 90;
        await form.MoveTo(700, y, 0.7);
        form.Remove();
        new Box { X = 700, Y = y, Width = 290, Height = 76, Color = "teal", Text = $"{row.Id}   {row.Name}   {row.Price}" };
    }
}`, [
      { text: 'Save one more product: a Cup for 60.', hint: 'Copy a line that starts with await store.Create and change the name and the price.', ok: (r, u) => u.rows().length > 2 && u.rows().some(s => u.text(s).includes('Cup')), change: [['await store.Create("Bag", 900);', 'await store.Create("Bag", 900);\nawait store.Create("Cup", 60);']] },
      { text: 'Refuse a price of 0 or less too, and try it with one product.', hint: 'Change the if: string.IsNullOrWhiteSpace(name) || price <= 0. Then call Create("Cup", 0).', ok: (r, u) => u.icon('form').some(s => u.text(s) !== '' && u.end(s, 'Color') === 'red' && u.end(s, 'Opacity') === 0) && u.rows().length > 0, change: [['await store.Create("Bag", 900);', 'await store.Create("Bag", 900);\nawait store.Create("Cup", 0);'], ['if (string.IsNullOrWhiteSpace(name))', 'if (string.IsNullOrWhiteSpace(name) || price <= 0)'], ['a name is required', 'name and price are required']] },
      { text: 'Do not save the same name twice. Try to create a second Pen.', hint: 'Copy the if block. This time check _rows.Any(p => p.Name == name).', ok: (r, u) => u.icon('form').filter(s => u.text(s) === 'Pen').length > 1 && u.rows().filter(s => u.text(s).includes('Pen')).length === 1, start: [['        if (_rows.Any(p => p.Name == name))', '        // Your turn: change false into the question. Is there a row in _rows with this name?\n        if (false)']], change: [['await store.Create("Bag", 900);', 'await store.Create("Pen", 20);'], ['        var product = new', '        if (_rows.Any(p => p.Name == name))\n        {\n            await _check.Say($"409: {name} already exists");\n            await Draw.Refuse(form);\n            return;\n        }\n\n        var product = new']] }
    ]),

    topic({
      id: 'read', cat: 'crud', tab: 'Read', title: 'Read: filter, sort, and give back one page',
      what: 'A table can have a million rows, so you never send all of them. Filter first, then sort, then skip the earlier pages and take only one page.',
      imagine: 'a search in an online shop. You see 20 results, not the whole warehouse. Page 2 means: skip the first 20, show the next 20.',
      stage: 'Twelve products stand in the table. Grey ones are out of stock. The ticks and crosses show the filter at work. Then only the products of page 2 come down.',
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
var products = new List<Product>(); //# The table.
for (int id = 1; id <= 12; id++) //# Fill it with 12 products.
{
    products.Add(new Product(id, id % 3 != 0)); //# Every third one is out of stock, so it is grey.
}

int page = 2; //# Which page the user wants.
int pageSize = 3; //# How many products fit on one page.
Draw.Page(page); //# What the user will see on the screen.

var result = products //# The query. Read it from top to bottom.
    .Where(p => p.InStock) //# Filter: only products in stock.
    .OrderByDescending(p => p.Id) //# Sort: the newest first.
    .Skip((page - 1) * pageSize) //# Jump over the earlier pages.
    .Take(pageSize) //# Take one page.
    .ToList(); //# Now really do it, and keep the result.

foreach (var product in result) //# Show the page.
{
    await Draw.ToPage(product); //# Bring it to the page.
}

class Product(int id, bool inStock) //# The short way to write a constructor.
{
    public int Id { get; } = id;
    public bool InStock { get; } = inStock;
    public Box Picture { get; } = Draw.Row(id, inStock);
}
=====
static class Draw
{
    private static int _place;

    public static Box Row(int id, bool inStock) => new Box { X = 1 + id * 69, Y = 120, Size = 58, Color = inStock ? "sky" : "gray", Text = $"{id}" };

    public static Area Page(int number) => new Area { X = 450, Y = 370, Width = 580, Height = 200, Color = "gold", Text = $"Page {number}" };

    public static async Task ToPage(Product product)
    {
        _place++;
        product.Picture.Color = "gold";
        await product.Picture.MoveTo(90 + _place * 180, 385, 0.6);
        await product.Picture.GrowTo(100, 0.3);
    }
}`, [
      { text: 'Show page 1.', hint: 'Only one number has to change: page.', ok: (r, u) => { const m = r.shapes.filter(s => u.did('MoveTo', s).length).map(u.text); return m.length === 3 && ['11', '10', '8'].every(x => m.includes(x)); }, change: [['int page = 2;', 'int page = 1;']] },
      { text: 'Show the oldest products first.', hint: 'Use OrderBy instead of OrderByDescending.', ok: (r, u) => { const m = r.motions.filter(m => m.name === 'MoveTo').map(m => +u.text(r.shapes[m.shape])); return m.length > 1 && m.every((x, i) => !i || x > m[i - 1]); }, change: [['OrderByDescending', 'OrderBy']] },
      { text: 'Print how many products are in stock in total, before you take the page.', hint: 'Above the query: Console.WriteLine(products.Count(p => p.InStock));', ok: (r, u) => u.said('8') && u.did('MoveTo').length > 0, change: [['int page = 2;', 'Console.WriteLine(products.Count(p => p.InStock));\nint page = 2;']] }
    ]),

    topic({
      id: 'update', cat: 'crud', tab: 'Update', title: 'Update: find it first, then change it',
      what: 'An update starts with a search by Id. The row may not be there, so check for null before you touch it. Then change the values and save.',
      imagine: 'you ask reception to change the name on room 9. They look it up first. If the hotel has no room 9, they tell you, and nothing changes.',
      stage: 'The search looks at one product after the other. Number 2 is found and gets a new name. Number 9 is not there, so nothing changes and the user hears why.',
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
    new Product(1, "Pen"),
    new Product(2, "Cup"),
    new Product(3, "Bag")
};
var user = Draw.User(); //# Someone who wants to change a name.

await Rename(2, "Mug"); //# Number 2 exists.
await Rename(9, "Hat"); //# Number 9 does not.

async Task Rename(int id, string name) //# Which row, and the new name.
{
    var product = products.FirstOrDefault(p => p.Id == id); //# Look for the row, one by one. You get null when there is none.
    if (product == null) //# Always ask: did we find it?
    {
        await user.Say($"404: there is no product {id}"); //# Tell the user.
        return; //# Stop. There is nothing to change.
    }

    await user.SendTo(product.Card, $"Name = {name}"); //# The new value goes to the row we found.
    product.Name = name; //# Change it.
    await Draw.Changed(product); //# Saved.
    Console.WriteLine($"204: product {id} is now {name}"); //# Tell the caller it worked.
}

class Product(int id, string name) //# The short way to write a constructor.
{
    public int Id { get; } = id; //# The Id never changes, so it has no set.
    public string Name { get; set; } = name; //# The name may change.
    public Box Card { get; } = Draw.Card(id, name); //# The row on the stage.
}
=====
static class Draw
{
    public static Box User() => new Box { X = 450, Y = 400, Size = 100, Color = "gold", Icon = "person", Text = "User" };

    public static Box Card(int id, string name) => new Box { X = id * 250 - 50, Y = 160, Width = 200, Height = 130, Color = "sky", Text = $"Id {id}\\n{name}" };

    public static async Task Changed(Product product)
    {
        product.Card.Text = $"Id {product.Id}\\n{product.Name}";
        product.Card.Color = "gold";
        await product.Card.Jump(40);
    }
}`, [
      { text: 'Rename all three products.', hint: 'Call Rename once for each Id: 1, 2 and 3.', ok: (r, u) => { const c = r.shapes.filter(s => u.text(s).startsWith('Id ')); return c.length === 3 && c.every(s => u.end(s, 'Text') !== u.text(s) && u.end(s, 'Text').split('\n')[1]); }, change: [['await Rename(2, "Mug");\nawait Rename(9, "Hat");', 'await Rename(1, "Ink");\nawait Rename(2, "Mug");\nawait Rename(3, "Box");']] },
      { text: 'Refuse an empty name with a 400 message, and try it on product 1.', hint: 'Check string.IsNullOrWhiteSpace(name) at the top of Rename, say 400 and return.', ok: (r, u) => u.said('400') && u.end(r.shapes[0], 'Text').includes('Pen') && u.did('Jump').length > 0, start: [['    if (string.IsNullOrWhiteSpace(name))', '    // Your turn: change false into the question. Is the name empty?\n    if (false)']], change: [['await Rename(9, "Hat");', 'await Rename(9, "Hat");\nawait Rename(1, "");'], ['    var product = products', '    if (string.IsNullOrWhiteSpace(name))\n    {\n        await user.Say("400: a name is required");\n        return;\n    }\n\n    var product = products']] }
    ]),

    topic({
      id: 'delete', cat: 'crud', tab: 'Delete', title: 'Delete: hide it, or really remove it',
      what: 'Many business systems do not remove rows. They set a flag called IsDeleted, and every list skips rows with that flag. This is a soft delete, and you can undo it.',
      imagine: 'the recycle bin on your computer. The file is gone from the folder, but you can still bring it back.',
      stage: 'An old order points to Ben. Ben is deleted, but only fades, so the order still leads somewhere. Then the list skips him: only customers with a tick jump.',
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
    new Customer("Ana"),
    new Customer("Ben"),
    new Customer("Cai")
};
var order = Draw.Order(); //# An order from last year.
await order.SendTo(customers[1].Picture, "Customer: Ben"); //# It points to Ben.

await Delete("Ben"); //# Now delete Ben.

var visible = customers.Where(c => !c.IsDeleted); //# Every list skips the deleted ones.
foreach (var customer in visible) //# Show the list.
{
    await customer.Picture.Jump(60); //# Only visible customers jump.
}

async Task Delete(string name)
{
    var customer = customers.First(c => c.Name == name); //# Find the row.
    customer.IsDeleted = true; //# Only set the flag. The row is still in the table.
    await customer.Picture.Say("IsDeleted = true"); //# This is all that changes in the database.
    await customer.Picture.FadeTo(0.3); //# Hidden for users, but the order can still find him.
}

class Customer(string name)
{
    public string Name { get; } = name;
    public bool IsDeleted { get; set; } //# The flag. It starts as false.
    public Box Picture { get; } = Draw.Customer(name); //# The customer on the stage.
}
=====
static class Draw
{
    private static int _count;

    public static Box Customer(string name)
    {
        _count++;
        return new Box { X = _count * 250 - 50, Y = 190, Size = 130, Color = "sky", Icon = "person", Text = name };
    }

    public static Box Order() => new Box { X = 450, Y = 410, Size = 90, Color = "gold", Icon = "form", Text = "Order 7" };
}`, [
      { text: 'Delete Ana instead of Ben. Who jumps at the end?', hint: 'Only one name has to change: Delete("Ana").', ok: (r, u) => r.shapes.some(s => u.text(s) === 'Ana' && u.end(s, 'Opacity') < 1) && r.shapes.some(s => u.text(s) === 'Ben' && u.did('Jump', s).length), change: [['await Delete("Ben");', 'await Delete("Ana");']] },
      { text: 'Write Restore, and bring Ben back.', hint: 'It is Delete the other way around: IsDeleted = false and FadeTo(1).', ok: (r, u) => r.shapes.some(s => u.did('FadeTo', s).length > 1 && u.end(s, 'Opacity') === 1 && u.did('Jump', s).length), start: [['    customer.IsDeleted = false;\n    await customer.Picture.FadeTo(1);', '    // Your turn: take the mark off, and make the picture visible again.']], change: [['await Delete("Ben");', 'await Delete("Ben");\nawait Restore("Ben");'], ['async Task Delete(', 'async Task Restore(string name)\n{\n    var customer = customers.First(c => c.Name == name);\n    customer.IsDeleted = false;\n    await customer.Picture.FadeTo(1);\n}\n\nasync Task Delete(']] },
      { text: 'Really remove Ben from the list and from the stage. What does the order point to now?', hint: 'customers.Remove(customer); and customer.Picture.Remove(); The line from the order leads to nothing. That is the problem with a hard delete.', ok: (r, u) => r.shapes.some(s => s.goneAt) && u.did('Jump').length === 2, change: [['    customer.IsDeleted = true;\n    await customer.Picture.Say("IsDeleted = true");\n    await customer.Picture.FadeTo(0.3);', '    customers.Remove(customer);\n    await customer.Picture.FadeTo(0);\n    customer.Picture.Remove();\n    await order.Say("Who is my customer now?");']] },
      { text: 'Delete "Zed", who does not exist, without an error. Print a 404 instead.', hint: 'First() stops the program when nothing matches. FirstOrDefault() gives null, and you can check for that.', ok: (r, u) => u.said('404') && u.did('Jump').length > 1, start: [['        Console.WriteLine($"404: there is no {name}");', '        // Your turn: print a 404 here.']], change: [['await Delete("Ben");', 'await Delete("Zed");'], ['customers.First(c => c.Name == name);', 'customers.FirstOrDefault(c => c.Name == name);\n    if (customer == null)\n    {\n        Console.WriteLine($"404: there is no {name}");\n        return;\n    }\n']] }
    ]),

    // ---------- Dependency injection ----------
    topic({
      id: 'inject', cat: 'di', tab: 'Constructor', title: 'Ask for what you need in the constructor',
      what: 'OrderService has to send a message, but it does not build the sender itself. It asks for one in its constructor. Whoever creates the service decides which sender it gets.',
      imagine: 'a chef who asks for a knife. The chef does not make knives. The kitchen hands one over, and any good knife will do.',
      stage: 'The dashed frame is the open place in OrderService: any ISender fits. We put Email there. When an order comes in, you see Send() go to whatever sits in the frame.',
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
    Task Send(string name);
}

class EmailSender : ISender //# One way to keep it.
{
    private readonly Box _box = Draw.Email(); //# The email sender is made first, because the service needs it.
    private readonly Box _inbox = Draw.Inbox(); //# Where its messages arrive.

    public Task Send(string name) => _box.SendTo(_inbox, $"Thank you, {name}"); //# It sends an email.
}

class OrderService
{
    private readonly ISender _sender; //# It only knows the promise, not the class.
    private readonly Box _box = Draw.OrderService(); //# The order service itself.

    public OrderService(ISender sender) //# "To make me, give me a sender."
    {
        _sender = sender; //# Keep it for later.
    }

    public async Task Place(string name)
    {
        await _box.Say($"Saving the order of {name}"); //# Its own work.
        await _sender.Send(name); //# Then use whatever sender it was given.
    }
}
=====
static class Draw
{
    public static Box OrderService()
    {
        new Area { X = 480, Y = 250, Width = 210, Height = 440, Color = "gold", Text = "ISender" };
        return new Box { X = 170, Y = 300, Size = 130, Color = "gold", Icon = "gear", Text = "OrderService" };
    }

    public static Box Email() => new Box { X = 480, Y = 300, Size = 110, Color = "sky", Icon = "mail", Text = "Email" };
    public static Box Inbox() => new Box { X = 780, Y = 300, Size = 110, Color = "rose", Icon = "browser", Text = "Inbox" };

    public static Box Sms() => new Box { X = 480, Y = 130, Size = 90, Color = "teal", Icon = "bolt", Text = "Sms" };
    public static Box Phone() => new Box { X = 780, Y = 130, Size = 90, Color = "rose", Icon = "phone", Text = "Phone" };
}`, [
      { text: 'Place a second order, for Ben.', hint: 'Copy the line await service.Place("Ana"); and change the name. The same service can be used again.', ok: (r, u) => new Set(u.did('Say').filter(m => m.text.startsWith('Saving the order')).map(m => m.text)).size > 1, change: [['await service.Place("Ana");', 'await service.Place("Ana");\nawait service.Place("Ben");']] },
      { text: 'Write an SmsSender and use it. Do not change OrderService.', hint: 'Copy EmailSender and change its name. Use Draw.Sms() and Draw.Phone() for the pictures. Then write new OrderService(new SmsSender()).', ok: (r, u) => { const l = [...u.senders()].map(i => u.text(r.shapes[i])); return l.length === 1 && l[0] !== 'Email'; }, start: [['=> _box.SendTo(_phone, $"Thank you, {name}");', '=> Task.CompletedTask; // Your turn: send a text from _box to _phone.']], change: [['new EmailSender()', 'new SmsSender()'], ['class EmailSender : ISender', 'class SmsSender : ISender\n{\n    private readonly Box _box = Draw.Sms();\n    private readonly Box _phone = Draw.Phone();\n\n    public Task Send(string name) => _box.SendTo(_phone, $"Thank you, {name}");\n}\n\nclass EmailSender : ISender']] },
      { text: 'Send both an email and an SMS, still without changing OrderService.', hint: 'Make class BothSender(ISender a, ISender b) : ISender. Its Send calls a.Send and then b.Send.', ok: (r, u) => u.senders().size > 1, start: [['        await b.Send(name);', '        // Your turn: let b send it too.']], change: [['new OrderService(new EmailSender())', 'new OrderService(new BothSender(new EmailSender(), new SmsSender()))'], ['class EmailSender : ISender', 'class BothSender(ISender a, ISender b) : ISender\n{\n    public async Task Send(string name)\n    {\n        await a.Send(name);\n        await b.Send(name);\n    }\n}\n\nclass SmsSender : ISender\n{\n    private readonly Box _box = Draw.Sms();\n    private readonly Box _phone = Draw.Phone();\n\n    public Task Send(string name) => _box.SendTo(_phone, $"Thank you, {name}");\n}\n\nclass EmailSender : ISender']] }
    ]),

    topic({
      id: 'container', cat: 'di', tab: 'Container', title: 'The container builds your objects for you',
      what: 'You write a list once: when someone asks for ISender, give them an EmailSender. From then on the container reads each constructor, builds what is missing, and hands it over.',
      imagine: 'a hotel reception with a list. You ask for a driver. You do not know who it will be. Reception looks at the list and sends someone.',
      stage: 'We only ask the container for OrderService. It sees that an ISender is needed, so Email appears first, and OrderService after it.',
      job: 'This is the builder.Services part of Program.cs. In ASP.NET you never call GetRequiredService for a controller. The framework does it on every request.',
      real: `var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddScoped<IProductRepository, ProductRepository>();
builder.Services.AddScoped<ProductService>();

var app = builder.Build();
app.MapControllers();
app.Run();`
    }, `
var container = Draw.Container(); //# A picture of the container.
var services = new ServiceCollection(); //# An empty list of services.
services.AddScoped<ISender, EmailSender>(); //# When someone asks for ISender, give an EmailSender.
services.AddScoped<OrderService>(); //# OrderService can be asked for too.
await container.Say("My list: ISender, OrderService"); //# So far it is only a list. Nothing is built.

var provider = services.BuildServiceProvider(); //# The list is finished. This is the real container.

await container.Say("OrderService needs an ISender, so I build that first"); //# The container reads the constructor to find out.
var orders = provider.GetRequiredService<OrderService>(); //# Ask for one. We never write new OrderService(...).
await orders.Place("Ana"); //# It is complete and ready to use.

interface ISender
{
    Task Send(string name);
}

class EmailSender : ISender
{
    private readonly Box _box = Draw.Email(); //# Built first, because OrderService cannot live without it.
    private readonly Box _inbox = Draw.Inbox(); //# Where the messages arrive.

    public Task Send(string name) => _box.SendTo(_inbox, $"Thank you, {name}"); //# The email goes out.
}

class OrderService(ISender sender) //# The short way to write a constructor. The container reads this line.
{
    private readonly Box _box = Draw.OrderService(); //# Then OrderService itself is built. The place for a sender is already filled.

    public async Task Place(string name)
    {
        await _box.Say($"Saving the order of {name}"); //# Its own work.
        await sender.Send(name); //# The sender came from the container.
    }
}
=====
static class Draw
{
    public static Box Container() => new Box { X = 170, Y = 110, Size = 100, Color = "lilac", Icon = "cabinet", Text = "Container" };

    public static Box OrderService()
    {
        new Area { X = 480, Y = 270, Width = 210, Height = 420, Color = "gold", Text = "ISender" };
        return new Box { X = 170, Y = 350, Size = 130, Color = "gold", Icon = "gear", Text = "OrderService" };
    }

    public static Box Email() => new Box { X = 480, Y = 350, Size = 110, Color = "sky", Icon = "mail", Text = "Email" };
    public static Box Inbox() => new Box { X = 780, Y = 350, Size = 110, Color = "rose", Icon = "browser", Text = "Inbox" };

    public static Box Sms() => new Box { X = 480, Y = 180, Size = 90, Color = "teal", Icon = "bolt", Text = "Sms" };
    public static Box Phone() => new Box { X = 780, Y = 180, Size = 90, Color = "rose", Icon = "phone", Text = "Phone" };
}`, [
      { text: 'Place a second order, for Ben.', hint: 'You already have the service in the variable orders. Copy the line await orders.Place("Ana"); and change the name.', ok: (r, u) => new Set(u.did('Say').filter(m => m.text.startsWith('Saving the order')).map(m => m.text)).size > 1, change: [['await orders.Place("Ana");', 'await orders.Place("Ana");\nawait orders.Place("Ben");']] },
      { text: 'Switch the whole system to SMS by changing one registration.', hint: 'Write an SmsSender class with Draw.Sms() and Draw.Phone(), then register it: services.AddScoped<ISender, SmsSender>();', ok: (r, u) => { const l = [...u.senders()].map(i => u.text(r.shapes[i])); return l.length === 1 && l[0] !== 'Email'; }, start: [['services.AddScoped<ISender, SmsSender>();', 'services.AddScoped<ISender, EmailSender>(); // Your turn: register the SmsSender instead.']], change: [['<ISender, EmailSender>', '<ISender, SmsSender>'], ['class EmailSender : ISender', 'class SmsSender : ISender\n{\n    private readonly Box _box = Draw.Sms();\n    private readonly Box _phone = Draw.Phone();\n\n    public Task Send(string name) => _box.SendTo(_phone, $"Thank you, {name}");\n}\n\nclass EmailSender : ISender']] },
      { text: 'Register two senders and use both of them.', hint: 'Add both to services. In OrderService ask for IEnumerable<ISender> senders and loop over them.', ok: (r, u) => u.senders().size > 1, start: [['        foreach (var sender in senders)\n        {\n            await sender.Send(name);\n        }', '        // Your turn: go through senders with a foreach, and let each one send.\n        await senders.First().Send(name);']], change: [['services.AddScoped<OrderService>();', 'services.AddScoped<ISender, SmsSender>();\nservices.AddScoped<OrderService>();'], ['class EmailSender : ISender', 'class SmsSender : ISender\n{\n    private readonly Box _box = Draw.Sms();\n    private readonly Box _phone = Draw.Phone();\n\n    public Task Send(string name) => _box.SendTo(_phone, $"Thank you, {name}");\n}\n\nclass EmailSender : ISender'], ['OrderService(ISender sender)', 'OrderService(IEnumerable<ISender> senders)'], ['        await sender.Send(name);', '        foreach (var sender in senders)\n        {\n            await sender.Send(name);\n        }']] }
    ]),

    topic({
      id: 'lifetimes', cat: 'di', tab: 'Lifetimes', title: 'Transient, scoped, singleton: how long one object lives',
      what: 'When you register a class, you also say how often a new object is made. Transient: a new one every time. Scoped: one for each request. Singleton: one for the whole app.',
      imagine: 'a restaurant. A napkin is new for everyone who asks. A table is yours for the whole meal. The kitchen is the same one for every guest.',
      stage: 'Each frame is one request, and each request asks twice. New objects say "I am new". When you hear "Me again", you got the same object back.',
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
var services = new ServiceCollection(); //# The list of services.
services.AddTransient<Ticket>(); //# Transient: a new ticket every time someone asks.
services.AddScoped<Basket>(); //# Scoped: one basket for each request.
services.AddSingleton<Clock>(); //# Singleton: one clock for the whole app.
var provider = services.BuildServiceProvider(); //# Build the container.

for (int request = 1; request <= 2; request++) //# Two requests come in, one after the other.
{
    var area = Draw.Request(request); //# This frame is one request.
    using var scope = provider.CreateScope(); //# Each request gets its own scope.
    var mine = scope.ServiceProvider; //# This request asks here for what it needs.
    for (int ask = 1; ask <= 2; ask++) //# Inside one request, ask twice.
    {
        await mine.GetRequiredService<Ticket>().Use(); //# Always a new ticket.
        await mine.GetRequiredService<Basket>().Use(); //# The same basket within one request.
        await mine.GetRequiredService<Clock>().Use(); //# Always the same clock.
    }
    await area.FadeTo(0.4); //# The request is over. Only the clock stays.
}

class Ticket
{
    private int _used; //# How often this one was used.
    private readonly Box _box = Draw.Ticket(); //# A new ticket is made.
    public Task Use() => _box.Say(_used++ == 0 ? "I am new" : "Me again", 0.6); //# Is this the first time?
}

class Basket
{
    private int _used;
    private readonly Box _box = Draw.Basket(); //# A new basket is made.
    public Task Use() => _box.Say(_used++ == 0 ? "I am new" : "Me again", 0.6); //# New, or used before?
}

class Clock
{
    private int _used;
    private readonly Box _box = Draw.Clock(); //# The clock is made. This happens only once.
    public Task Use() => _box.Say(_used++ == 0 ? "I am new" : "Me again", 0.6); //# New only the very first time.
}
=====
static class Draw
{
    private static int _tickets, _baskets, _clocks;

    public static Area Request(int number) => new Area { X = number * 290 - 130, Y = 185, Width = 280, Height = 350, Text = $"Request {number}" };

    public static Box Ticket()
    {
        _tickets++;
        return new Box { X = _tickets * 145 - 57, Y = 115, Size = 76, Color = "rose", Icon = "ticket", Text = $"Ticket {_tickets}" };
    }

    public static Box Basket()
    {
        _baskets++;
        return new Box { X = _baskets * 290 - 130, Y = 275, Size = 76, Color = "gold", Icon = "basket", Text = $"Basket {_baskets}" };
    }

    public static Box Clock()
    {
        _clocks++;
        return new Box { X = 115 + _clocks * 190, Y = 405, Size = 76, Color = "sky", Icon = "clock", Text = $"Clock {_clocks}" };
    }
}`, [
      { text: 'Let everyone share one basket.', hint: 'Change AddScoped<Basket> to AddSingleton<Basket>.', ok: (r, u) => u.icon('basket').length === 1 && u.icon('ticket').length > 1, change: [['AddScoped<Basket>', 'AddSingleton<Basket>']] },
      { text: 'Handle 3 requests with 2 asks each. How many tickets will there be?', hint: 'Change request <= 2 to request <= 3. Guess the number of tickets and baskets before you run it.', ok: (r, u) => u.icon('ticket').length === 6 && u.icon('basket').length === 3, change: [['request <= 2', 'request <= 3']] }
    ]),

    // ---------- Patterns ----------
    topic({
      id: 'repository', cat: 'patterns', tab: 'Repository', title: 'Repository: one class talks to the database',
      what: 'The rest of your code does not write queries. It asks the repository: give me product 2, save this product. How that happens is hidden behind an interface.',
      imagine: 'a librarian. You ask for a book. You do not walk into the storage room, and you do not need to know how the shelves are ordered.',
      stage: 'The service asks for product 2 and gets it back. Only the repository talks SQL. Follow the texts on the lines: they change on the way.',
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
    private readonly Box _box = Draw.Repository(); //# The repository.
    private readonly Box _db = Draw.Database(); //# The database behind it.
    private readonly List<Product> _rows = new List<Product> //# Two saved rows.
    {
        new Product(1, "Pen", 100),
        new Product(2, "Cup", 200)
    };

    public async Task<Product> GetById(int id)
    {
        await _box.SendTo(_db, $"SELECT ... WHERE Id = {id}"); //# Here it becomes SQL.
        return _rows.FirstOrDefault(p => p.Id == id); //# The row goes back as a C# object, or null.
    }

    public async Task Save(Product product)
    {
        await _box.SendTo(_db, $"UPDATE ... Price = {product.Price}"); //# SQL again, and only in this class.
    }
}

class PriceService(IProducts products) //# Only knows the interface. There is no SQL in here.
{
    private readonly Box _box = Draw.Service(); //# The service.

    public async Task Discount(int id, int percent)
    {
        var product = await products.GetById(id); //# Ask for the product.
        product.Price -= product.Price * percent / 100; //# The business rule: lower the price.
        await _box.Say($"{product.Name} now costs {product.Price}"); //# This is the service's own job.
        await products.Save(product); //# Ask to save it.
    }
}

class Product(int id, string name, int price)
{
    public int Id { get; } = id;
    public string Name { get; } = name;
    public int Price { get; set; } = price;
    public override string ToString() => $"{Name}, {Price}"; //# How a product looks as text.
}
=====
static class Draw
{
    public static Box Service() => new Box { X = 160, Y = 280, Size = 130, Color = "gold", Icon = "gear", Text = "Service" };
    public static Box Repository() => new Box { X = 470, Y = 280, Size = 120, Color = "sky", Icon = "cabinet", Text = "Repository" };
    public static Box Database() => new Box { X = 780, Y = 280, Size = 140, Color = "lilac", Icon = "database", Text = "Database" };
    public static Box Memory() => new Box { X = 560, Y = 280, Size = 120, Color = "teal", Icon = "bolt", Text = "Memory" };
}`, [
      { text: 'Give 50 percent off instead of 10. What does the cup cost now?', hint: 'The second value of Discount is the percentage: Discount(2, 50).', ok: (r, u) => u.said('costs 100') && u.calls('Save').length > 0, change: [['Discount(2, 10)', 'Discount(2, 50)']] },
      { text: 'Ask for product 9, which does not exist, and say 404 instead of crashing.', hint: 'GetById gives null. Check for it in Discount, right after GetById.', ok: (r, u) => u.said('404') && !u.calls('Save').length, start: [['            await _box.Say($"404: there is no product {id}");', '            // Your turn: let _box say 404, so everyone knows what happened.']], change: [['Discount(2, 10)', 'Discount(9, 10)'], ['GetById(id);\n        product.Price', 'GetById(id);\n        if (product == null)\n        {\n            await _box.Say($"404: there is no product {id}");\n            return;\n        }\n        product.Price']] },
      { text: 'Write a MemoryProducts repository for tests, and use it without touching PriceService.', hint: 'class MemoryProducts : IProducts can keep one product in a field, and Draw.Memory() is its picture. GetById returns it with Task.FromResult(_product), Save can return Task.CompletedTask.', ok: (r, u) => u.said('now costs') && !u.icon('database').length, start: [['new PriceService(new MemoryProducts());', 'new PriceService(new SqlProducts()); // Your turn: give it the new MemoryProducts, further down.']], change: [['new SqlProducts()', 'new MemoryProducts()'], ['class SqlProducts : IProducts', 'class MemoryProducts : IProducts\n{\n    private readonly Box _box = Draw.Memory();\n    private readonly Product _product = new Product(2, "Cup", 200);\n\n    public Task<Product> GetById(int id) => Task.FromResult(_product);\n\n    public Task Save(Product product) => Task.CompletedTask;\n}\n\nclass SqlProducts : IProducts']] }
    ]),

    topic({
      id: 'strategy', cat: 'patterns', tab: 'Strategy', title: 'Strategy: swap how it is done, not the code around it',
      what: 'When one job can be done in different ways, put each way in its own class behind one interface. Then you choose a class, instead of growing a long if and else.',
      imagine: 'a map app. By car, by bus or on foot: same start, same goal, another way to get there. You only pick one.',
      stage: 'The parcel has to reach the customer. The truck takes the road. Later you will send it by plane, and the code around it stays the same.',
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
var parcel = Draw.Parcel("2 kg"); //# The parcel, ready to go.
var house = Draw.House(); //# Where it has to go.

IShipping shipping = new Truck(); //# Choose a way to ship it. This is the only line that knows which one.

Console.WriteLine($"Fee: {shipping.Fee(2)}"); //# Ask for the price.
await shipping.Deliver(parcel); //# Ship it.
await house.Say("My parcel is here"); //# The customer does not care how it came.

interface IShipping //# Every way of shipping can do these two things.
{
    int Fee(int kilos);
    Task Deliver(Box parcel);
}

class Truck : IShipping //# Way 1: slow and cheap.
{
    private readonly Box _truck = Draw.Truck(); //# A truck is waiting.

    public int Fee(int kilos) => 50 + kilos * 10; //# The truck has its own price rule.

    public Task Deliver(Box parcel) => Draw.Drive(_truck, parcel); //# Straight along the road.
}

class Plane : IShipping //# Way 2: fast and expensive.
{
    private readonly Box _plane = Draw.Plane(); //# A plane is waiting.

    public int Fee(int kilos) => 200 + kilos * 40; //# Another price rule.

    public Task Deliver(Box parcel) => Draw.Fly(_plane, parcel); //# Up into the air, and down again.
}
=====
static class Draw
{
    public static Box Parcel(string text) => new Box { X = 220, Y = 210, Size = 80, Color = "gold", Icon = "package", Text = text };
    public static Box House() => new Box { X = 790, Y = 330, Size = 140, Color = "teal", Icon = "house", Text = "Customer" };

    public static Box Truck() => new Box { X = 220, Y = 330, Size = 150, Color = "sky", Icon = "truck", Text = "Truck" };
    public static Box Plane() => new Box { X = 220, Y = 330, Size = 150, Color = "lilac", Icon = "plane", Text = "Plane" };
    public static Box Boat() => new Box { X = 220, Y = 330, Size = 140, Color = "rose", Icon = "boat", Text = "Boat" };

    // The parcel rides on top of whatever carries it.
    private static Task Go(Box carrier, Box parcel, double x, double y, double seconds) =>
        Task.WhenAll(carrier.MoveTo(x, y, seconds), parcel.MoveTo(x, y - 120, seconds));

    public static Task Drive(Box truck, Box parcel) => Go(truck, parcel, 600, 330, 2);

    public static async Task Fly(Box plane, Box parcel)
    {
        await Go(plane, parcel, 410, 180, 0.4);
        await Go(plane, parcel, 600, 330, 0.4);
    }

    public static async Task Sail(Box boat, Box parcel)
    {
        await Go(boat, parcel, 300, 400, 1);
        await Go(boat, parcel, 600, 400, 2);
    }
}`, [
      { text: 'Send the parcel by plane.', hint: 'Change new Truck() to new Plane(). Nothing else has to change.', ok: (r, u) => u.said('280') && u.icon('plane').some(s => u.did('MoveTo', s).length), change: [['new Truck();', 'new Plane();']] },
      { text: 'Add a Boat with its own fee, and send the parcel with it.', hint: 'Copy the Truck class and call it Boat. Use Draw.Boat() for the picture and Draw.Sail(_boat, parcel) to move.', ok: (r, u) => u.icon('boat').some(s => u.did('MoveTo', s).length) && u.end(r.shapes[0], 'X') > 550, start: [['=> 20 + kilos * 5;', '=> 0; // Your turn: choose a price rule.'], ['=> Draw.Sail(_boat, parcel);', '=> Task.CompletedTask; // Your turn: let the boat sail with Draw.Sail.']], change: [['new Truck();', 'new Boat();'], ['class Truck : IShipping', 'class Boat : IShipping\n{\n    private readonly Box _boat = Draw.Boat();\n\n    public int Fee(int kilos) => 20 + kilos * 5;\n\n    public Task Deliver(Box parcel) => Draw.Sail(_boat, parcel);\n}\n\nclass Truck : IShipping']] },
      { text: 'Let the program choose by itself: under 5 kilos by plane, otherwise by truck. Ship 8 kilos.', hint: 'int kilos = 8; and then IShipping shipping = kilos < 5 ? new Plane() : new Truck();', ok: (r, u) => u.said('130') && !u.icon('plane').length && u.icon('truck').some(s => u.did('MoveTo', s).length), change: [['IShipping shipping = new Truck();', 'int kilos = 8;\nIShipping shipping = kilos < 5 ? new Plane() : new Truck();'], ['Fee(2)', 'Fee(kilos)'], ['"2 kg"', '"8 kg"']] }
    ]),

    topic({
      id: 'decorator', cat: 'patterns', tab: 'Decorator', title: 'Decorator: add something around a class, not inside it',
      what: 'CachedProducts keeps the same promise as SqlProducts and also holds one inside. It answers by itself when it can, and passes the question on when it cannot.',
      imagine: 'an assistant in front of a busy manager. Questions the assistant already knows are answered right away. Only new questions reach the manager.',
      stage: 'We ask for the same product twice. The first time the question travels on to the database. The second time the cache answers by itself, and the database can rest.',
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
    private readonly Box _box = Draw.Database(); //# The database.

    public async Task<string> GetName(int id)
    {
        await _box.Say("Searching...", 1.5); //# Searching takes time.
        return $"Product {id}"; //# The answer.
    }
}

class CachedProducts(IProducts inner) : IProducts //# Same promise, with another IProducts inside.
{
    private readonly Box _box = Draw.Cache(); //# The cache stands in front.
    private readonly Dictionary<int, string> _known = new(); //# Answers we already have, by Id.

    public async Task<string> GetName(int id) //# The question always reaches the cache first.
    {
        if (_known.TryGetValue(id, out var name)) //# Do we know this one?
        {
            await _box.Say("I know this one", 0.8); //# Yes.
            return name; //# Answer right away. The database is not asked.
        }

        await _box.Say("New to me, I will ask", 0.8); //# No.
        name = await inner.GetName(id); //# Ask the one inside.
        _known[id] = name; //# Remember it for next time.
        return name; //# Give the answer.
    }
}
=====
static class Draw
{
    public static Box Database() => new Box { X = 740, Y = 280, Size = 150, Color = "lilac", Icon = "database", Text = "Database" };
    public static Box Cache() => new Box { X = 370, Y = 280, Size = 140, Color = "gold", Icon = "bolt", Text = "Cache" };
    public static Box Log() => new Box { X = 130, Y = 280, Size = 100, Color = "sky", Icon = "form", Text = "Log" };
}`, [
      { text: 'Ask for three different products. How often does the database work now?', hint: 'Call GetName with 1, 2 and 3. The cache has never seen them, so the database is asked each time.', ok: (r, u) => u.asked('database') >= 3, change: [['Console.WriteLine(await products.GetName(1));\nConsole.WriteLine(await products.GetName(1));', 'Console.WriteLine(await products.GetName(1));\nConsole.WriteLine(await products.GetName(2));\nConsole.WriteLine(await products.GetName(3));']] },
      { text: 'Put one more layer around the cache: LoggedProducts, which prints every question.', hint: 'class LoggedProducts(IProducts inner) : IProducts, with Draw.Log() as its picture. Print, then return await inner.GetName(id). Then write new LoggedProducts(new CachedProducts(...)).', ok: (r, u) => r.prints.length >= 4 && u.asked('database') === 1, start: [['        Console.WriteLine($"Someone asks for product {id}");', '        // Your turn: print which product someone asks for.']], change: [['new CachedProducts(new SqlProducts())', 'new LoggedProducts(new CachedProducts(new SqlProducts()))'], ['class SqlProducts : IProducts', 'class LoggedProducts(IProducts inner) : IProducts\n{\n    private readonly Box _box = Draw.Log();\n\n    public async Task<string> GetName(int id)\n    {\n        Console.WriteLine($"Someone asks for product {id}");\n        return await inner.GetName(id);\n    }\n}\n\nclass SqlProducts : IProducts']] }
    ]),

    topic({
      id: 'events', cat: 'patterns', tab: 'Observer', title: 'Observer: tell everyone who wants to know',
      what: 'When an order is placed, several things must happen. The order code does not list them. It only says "an order was placed", and every handler that is interested does its own part.',
      imagine: 'a school bell. The bell does not know who listens. Pupils pack their bags, the teacher stops, the kitchen opens.',
      stage: 'The shop says one thing: an order was placed. Every handler hears it and does its own part. The shop does not know what they do.',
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
var handlers = new List<IOrderPlaced> { new SendEmail(), new ReduceStock() }; //# Everyone who wants to know about new orders.
var shop = new Shop(handlers); //# The shop gets the list.
await shop.PlaceOrder(7); //# Someone places order 7.

interface IOrderPlaced //# "Call me when an order is placed."
{
    Task Handle(int orderId);
}

class Shop(List<IOrderPlaced> handlers)
{
    private readonly Box _box = Draw.Shop(); //# The shop.

    public async Task PlaceOrder(int orderId)
    {
        await _box.Say($"Order {orderId} was placed"); //# This is the news.
        foreach (var handler in handlers) //# Tell everyone on the list.
        {
            await handler.Handle(orderId); //# The shop does not know what each one will do.
        }
    }
}

class SendEmail : IOrderPlaced
{
    private readonly Box _box = Draw.Email(); //# The email handler.

    public async Task Handle(int orderId)
    {
        await _box.Say($"Thank you for order {orderId}"); //# It writes to the customer.
    }
}

class ReduceStock : IOrderPlaced
{
    private readonly Box _box = Draw.Stock(); //# The stock handler.

    public async Task Handle(int orderId)
    {
        await _box.Say("One less on the shelf"); //# It takes one out.
        await _box.GrowTo(90); //# The stock gets smaller.
    }
}
=====
static class Draw
{
    public static Box Shop() => new Box { X = 210, Y = 260, Size = 140, Color = "gold", Icon = "basket", Text = "Shop" };
    public static Box Email() => new Box { X = 690, Y = 120, Size = 110, Color = "sky", Icon = "mail", Text = "Email" };
    public static Box Stock() => new Box { X = 690, Y = 370, Size = 130, Color = "rose", Icon = "package", Text = "Stock" };
    public static Box Invoice() => new Box { X = 480, Y = 400, Size = 100, Color = "teal", Icon = "form", Text = "Invoice" };
}`, [
      { text: 'Tell all handlers at the same time.', hint: 'await Task.WhenAll(handlers.Select(h => h.Handle(orderId)));', ok: (r, u) => { const [a, b] = ['mail', 'package'].map(n => u.icon(n)[0]); return !!a && !!b && !!u.overlap(u.did('Say', a)[0], u.did('Say', b)[0]); }, change: [['        foreach (var handler in handlers)\n        {\n            await handler.Handle(orderId);\n        }', '        await Task.WhenAll(handlers.Select(h => h.Handle(orderId)));']] },
      { text: 'Add a third handler, without changing the Shop class.', hint: 'Write class PrintInvoice : IOrderPlaced with Draw.Invoice() as its picture, and add new PrintInvoice() to the list.', ok: (r, u) => new Set(u.calls('Handle').map(e => e.to)).size > 2, start: [['new ReduceStock(), new PrintInvoice() };', 'new ReduceStock() }; // Your turn: put a new PrintInvoice() on this list too.']], change: [['new ReduceStock() }', 'new ReduceStock(), new PrintInvoice() }'], ['class SendEmail : IOrderPlaced', 'class PrintInvoice : IOrderPlaced\n{\n    private readonly Box _box = Draw.Invoice();\n\n    public Task Handle(int orderId) => _box.Say($"Printing invoice {orderId}");\n}\n\nclass SendEmail : IOrderPlaced']] },
      { text: 'Let SendEmail throw an exception, and make sure the stock is still reduced.', hint: 'In SendEmail: throw new Exception("mail server is down"); In the loop, put try { } catch (Exception ex) { } around the call.', ok: (r, u) => r.caught > 0 && u.did('GrowTo').length > 0, start: [['        throw new Exception("mail server is down");', '        // Your turn: throw a new Exception here. The try and catch in the shop are ready.']], change: [['            await handler.Handle(orderId);', '            try\n            {\n                await handler.Handle(orderId);\n            }\n            catch (Exception ex)\n            {\n                Console.WriteLine($"A handler failed: {ex.Message}");\n            }'], ['        await _box.Say($"Thank you for order {orderId}");', '        await _box.Say("Oh no");\n        throw new Exception("mail server is down");']] }
    ]),

    // ---------- Architecture ----------
    topic({
      id: 'layers', cat: 'arch', tab: 'Layers', title: 'Layers: each part has one job',
      what: 'A request goes through three layers. The controller speaks HTTP. The service knows the business rules. The repository gets the data. Each layer only talks to the next one.',
      imagine: 'a restaurant. The waiter takes your order, the cook decides how to make it, and the storage keeper brings the ingredients. The waiter never walks into the storage.',
      stage: 'The question goes from left to right, one layer at a time: controller, service, repository, database. The answer comes back the same way, and each layer adds its part.',
      job: 'Most .NET projects are built like this. When a controller has queries or price rules in it, that code is in the wrong layer.',
      real: `[HttpGet("{id}/price")]
public async Task<IActionResult> GetPrice(int id)
{
    // The controller only translates between HTTP and the service.
    var price = await _products.GetPriceAsync(id);

    return price is null ? NotFound() : Ok(price);
}`
    }, `
var service = new ProductService(new ProductRepository()); //# Each layer gets the next one. In a real app the container does this.
var controller = new ProductsController(service); //# The controller stands in front.
Console.WriteLine(await controller.GetPrice(2)); //# A request comes in: what does product 2 cost?

class ProductsController(ProductService service) //# Layer 1: speaks HTTP.
{
    private readonly Box _box = Draw.Controller(); //# The door of your system.

    public async Task<string> GetPrice(int id)
    {
        var price = await service.GetPrice(id); //# It has no rules of its own. It asks the service.
        return price == null ? "404 Not Found" : $"200 OK: {price}"; //# It turns the answer into HTTP.
    }
}

class ProductService(ProductRepository repository) //# Layer 2: knows the rules.
{
    private readonly Box _box = Draw.Service(); //# The place for business rules.

    public async Task<int?> GetPrice(int id)
    {
        var price = await repository.FindPrice(id); //# It needs data, so it asks the repository.
        if (price == null) return null; //# Nothing found, nothing to calculate.
        await _box.Say("My rule: add 12% tax"); //# The rule lives here and nowhere else.
        return price * 112 / 100; //# Give back the price with tax.
    }
}

class ProductRepository //# Layer 3: gets the data.
{
    private readonly Box _box = Draw.Repository(); //# The only layer that knows the database.
    private readonly Box _db = Draw.Sql(); //# The database.
    private readonly Dictionary<int, int> _prices = new() { [1] = 100, [2] = 200 }; //# What is saved: product 1 costs 100, product 2 costs 200.

    public async Task<int?> FindPrice(int id)
    {
        await _box.SendTo(_db, $"Id = {id}"); //# Ask the database.
        return _prices.TryGetValue(id, out var price) ? price : null; //# The price as it is saved, or null.
    }
}
=====
static class Draw
{
    public static Box Controller() => new Box { X = 200, Y = 280, Size = 110, Color = "sky", Icon = "door", Text = "Controller" };
    public static Box Service() => new Box { X = 425, Y = 280, Size = 110, Color = "rose", Icon = "gear", Text = "Service" };
    public static Box Repository() => new Box { X = 640, Y = 280, Size = 110, Color = "gold", Icon = "cabinet", Text = "Repository" };
    public static Box Sql() => new Box { X = 825, Y = 280, Size = 100, Color = "lilac", Icon = "database", Text = "SQL" };
}`, [
      { text: 'Ask for a product that does not exist, and watch the answer change on its way back.', hint: 'Use GetPrice(9). The repository says null, the service passes it on, and the controller turns it into 404.', ok: (r, u) => u.said('404') && u.asked('cabinet') > 0, change: [['controller.GetPrice(2)', 'controller.GetPrice(9)']] },
      { text: 'Add a rule in the service: an id below 1 never reaches the repository. Try it with 0.', hint: 'At the top of GetPrice in ProductService: if (id < 1) return null;', ok: (r, u) => u.asked('gear') > 0 && u.asked('cabinet') === 0 && r.prints.length > 0, change: [['controller.GetPrice(2)', 'controller.GetPrice(0)'], ['        var price = await repository', '        if (id < 1) return null;\n        var price = await repository']] },
      { text: 'Handle two requests at the same time: product 1 and product 2.', hint: 'var answers = await Task.WhenAll(controller.GetPrice(1), controller.GetPrice(2)); Then print each one.', ok: (r, u) => u.asked('door') > 1 && !!u.overlap(u.did('SendTo')[0], u.did('SendTo')[1]), change: [['Console.WriteLine(await controller.GetPrice(2));', 'var answers = await Task.WhenAll(controller.GetPrice(1), controller.GetPrice(2));\nforeach (var answer in answers)\n{\n    Console.WriteLine(answer);\n}']] }
    ]),

    topic({
      id: 'middleware', cat: 'arch', tab: 'Middleware', title: 'Middleware: every request walks in and back out',
      what: 'Before a request reaches your endpoint, it goes through a row of steps. Each step can do something, call the next one, and do something again on the way back. It can also stop the request.',
      imagine: 'an airport. First the ticket check, then security, then your gate. Without a ticket you never reach the gate.',
      stage: 'The request goes in through Logging and Auth to the endpoint. The answer comes back out through the same steps, in the opposite order.',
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
Console.WriteLine(await app.Run("GET /orders token=123")); //# A request comes in, with a token.

interface IStep //# Every step takes a request and gives back a response.
{
    Task<string> Run(string request);
}

class Logging(IStep next) : IStep //# next is the step after this one.
{
    private readonly Box _box = Draw.Logging(); //# Step 1.

    public async Task<string> Run(string request)
    {
        await _box.Say("Log: request in", 0.8); //# Do something before.
        var response = await next.Run(request); //# Hand it to the next step, and wait until the response comes back.
        await _box.Say($"Log: {response} out", 0.8); //# Do something after.
        return response; //# Pass the response on.
    }
}

class Auth(IStep next) : IStep
{
    private readonly Box _box = Draw.Auth(); //# Step 2.

    public async Task<string> Run(string request)
    {
        await _box.Say("Who are you?", 0.8); //# It looks at the request.
        return await next.Run(request); //# You may go on.
    }
}

class Endpoint : IStep //# The last one has no next. This is your own code.
{
    private readonly Box _box = Draw.Endpoint(); //# The endpoint.

    public async Task<string> Run(string request)
    {
        await _box.Say("Loading the orders"); //# The real work is done here.
        return "200 OK"; //# The response starts its way back.
    }
}
=====
static class Draw
{
    public static Box Logging() => new Box { X = 210, Y = 290, Size = 120, Color = "sky", Icon = "form", Text = "Logging" };
    public static Box Auth() => new Box { X = 470, Y = 290, Size = 120, Color = "rose", Icon = "shield", Text = "Auth" };
    public static Box Endpoint() => new Box { X = 740, Y = 290, Size = 120, Color = "lilac", Icon = "server", Text = "Endpoint" };
}`, [
      { text: 'Let Auth stop every request without a token, with 401. Send one without a token.', hint: 'In Auth, before the last line: if (!request.Contains("token")) return "401 Unauthorized"; Without next.Run, the endpoint is never reached.', ok: (r, u) => u.said('401') && u.asked('shield') > 0 && u.asked('server') === 0, change: [['"GET /orders token=123"', '"GET /orders"'], ['        return await next.Run(request);', '        if (!request.Contains("token")) return "401 Unauthorized";\n        return await next.Run(request);']] },
      { text: 'Let the endpoint throw an exception. Catch it in Logging and answer with 500.', hint: 'In Logging, put try { return await next.Run(request); } catch (Exception ex) { return "500 Server Error"; } All steps inside it are now protected.', ok: (r, u) => r.caught > 0 && u.said('500'), start: [['        throw new Exception("the database is down");', '        return "200 OK"; // Your turn: throw a new Exception here instead. The catch in Logging is ready.']], change: [['        return "200 OK";', '        throw new Exception("the database is down");'], ['        var response = await next.Run(request);\n        await _box.Say($"Log: {response} out", 0.8);\n        return response;', '        try\n        {\n            return await next.Run(request);\n        }\n        catch (Exception ex)\n        {\n            await _box.Say($"Log: {ex.Message}");\n            return "500 Server Error";\n        }']] }
    ]),

    topic({
      id: 'clean', cat: 'arch', tab: 'Clean', title: 'Clean architecture: the rules in the middle, the tools outside',
      what: 'Your business rules should not depend on a database or a mail server. The core writes down what it needs as interfaces. The outside brings classes that fit. So the outside knows the core, never the other way around.',
      imagine: 'a game console. The console defines the shape of the slot. Any controller that fits will work, and a new controller never changes the console.',
      stage: 'The frame in the middle is the core with your rules. The database and the mail server stand outside. The core only calls Save and Tell, and never says SQL or Email.',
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
    Task Save(string customer, int items);
}

interface INotice //# And something that can tell the customer.
{
    Task Tell(string customer);
}

class PlaceOrder(IOrders orders, INotice notice) //# One thing the system can do. It only uses the interfaces.
{
    private readonly Box _box = Draw.Core(); //# The rules live here, in the middle.

    public async Task Handle(string customer, int items)
    {
        await _box.Say($"{items} items is allowed"); //# Check the rules first.
        await orders.Save(customer, items); //# Save it. Where? The core does not know.
        await notice.Tell(customer); //# Tell the customer. How? Not known either.
        Console.WriteLine($"Order for {customer}: {items} items"); //# Done.
    }
}

// ----- Infrastructure: the tools. They fit the shape the core asked for. -----
class SqlOrders : IOrders
{
    private readonly Box _box = Draw.Sql(); //# The database, on the outside.

    public Task Save(string customer, int items) => _box.Say("INSERT INTO Orders ..."); //# Only here it becomes SQL.
}

class EmailNotice : INotice
{
    private readonly Box _box = Draw.Email(); //# The mail server, on the outside.

    public Task Tell(string customer) => _box.Say($"Dear {customer}, thank you"); //# Only here it becomes an email.
}
=====
static class Draw
{
    public static Box Core()
    {
        new Area { X = 450, Y = 260, Width = 260, Height = 430, Color = "gold", Text = "Core" };
        return new Box { X = 450, Y = 280, Size = 130, Color = "gold", Icon = "gear", Text = "PlaceOrder" };
    }

    public static Box Sql() => new Box { X = 130, Y = 280, Size = 130, Color = "sky", Icon = "database", Text = "SQL" };
    public static Box File() => new Box { X = 130, Y = 280, Size = 130, Color = "teal", Icon = "form", Text = "File" };
    public static Box Email() => new Box { X = 770, Y = 280, Size = 130, Color = "rose", Icon = "mail", Text = "Email" };
}`, [
      { text: 'Let Ben order 5 items.', hint: 'Change the two values in placeOrder.Handle("Ana", 3).', ok: (r, u) => u.said('Order for Ben: 5 items'), change: [['Handle("Ana", 3)', 'Handle("Ben", 5)']] },
      { text: 'Add a rule to the core: an order needs at least one item. Try it with 0.', hint: 'At the top of Handle: if (items < 1) { await _box.Say("An order needs at least one item"); return; } It works for every database, because it lives in the core.', ok: (r, u) => u.calls('Handle').length > 0 && u.did('Say').length > 0 && !u.said('Order for') && !u.calls('Save').length, start: [['        if (items < 1)', '        // Your turn: change false into the rule. Fewer than 1 item is not allowed.\n        if (false)']], change: [['Handle("Ana", 3)', 'Handle("Ana", 0)'], ['        await _box.Say($"{items} items is allowed");', '        if (items < 1)\n        {\n            await _box.Say("An order needs at least one item");\n            return;\n        }\n\n        await _box.Say($"{items} items is allowed");']] },
      { text: 'Replace SQL with files. Do not change anything in the core.', hint: 'Write class FileOrders : IOrders next to SqlOrders, with Draw.File() as its picture, and pass it to PlaceOrder.', ok: (r, u) => u.calls('Save').length > 0 && u.calls('Tell').length > 0 && !u.icon('database').length, start: [['new PlaceOrder(new FileOrders(), new EmailNotice());', 'new PlaceOrder(new SqlOrders(), new EmailNotice()); // Your turn: give it the new FileOrders, further down.']], change: [['new SqlOrders(),', 'new FileOrders(),'], ['class SqlOrders : IOrders', 'class FileOrders : IOrders\n{\n    private readonly Box _box = Draw.File();\n\n    public Task Save(string customer, int items) => _box.Say("Writing orders.txt");\n}\n\nclass SqlOrders : IOrders']] }
    ]),

    topic({
      id: 'cqrs', cat: 'arch', tab: 'CQRS', title: 'CQRS: changing and looking are two different jobs',
      what: 'A command changes something. A query only looks and gives something back. When each one gets its own small class, you always know what a piece of code may do.',
      imagine: 'a bank. At one desk you pay money in. At the screen you only check your balance. Looking at the screen never changes your money.',
      stage: 'The command on the left puts new products on the shelf. The query on the right only reads them, and the shelf stays as it is.',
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
var table = new List<Product>(); //# The table both sides use. Nothing in it yet.
var add = new AddProductHandler(table); //# This one may change it.
var list = new ListProductsHandler(table); //# This one may only look.

await add.Handle(new AddProduct("Pen")); //# A command: please add a pen.
await add.Handle(new AddProduct("Bag")); //# Another command.

var names = await list.Handle(new ListProducts()); //# A query: what do we have?
Console.WriteLine(string.Join(", ", names)); //# Show the answer.

record AddProduct(string Name); //# A command is a small message with the data it needs.
record ListProducts(); //# A query is a message too. This one needs nothing.

class AddProductHandler(List<Product> table) //# Handles one kind of command.
{
    private readonly Box _box = Draw.Command(); //# The side that writes.

    public async Task Handle(AddProduct command)
    {
        var product = new Product(command.Name); //# Make the new row.
        table.Add(product); //# Here the table changes.
        await _box.SendTo(product.Picture, "INSERT"); //# Write it down.
    }
}

class ListProductsHandler(List<Product> table) //# Handles one kind of query.
{
    private readonly Box _box = Draw.Query(); //# The side that reads.

    public async Task<List<string>> Handle(ListProducts query)
    {
        foreach (var product in table) //# Look at every row. Nothing changes.
        {
            await _box.SendTo(product.Picture, "SELECT", 0.5); //# One light for each row it reads.
        }
        return table.Select(p => p.Name).ToList(); //# Give back only what was asked for.
    }
}

class Product(string name)
{
    public string Name { get; } = name;
    public Box Picture { get; } = Draw.Row(name);
}
=====
static class Draw
{
    private static int _rows;

    public static Box Command()
    {
        new Area { X = 450, Y = 370, Width = 760, Height = 220, Text = "Products table" };
        return new Box { X = 250, Y = 130, Size = 100, Color = "gold", Icon = "pen", Text = "Command" };
    }

    public static Box Query() => new Box { X = 650, Y = 130, Size = 100, Color = "sky", Icon = "search", Text = "Query" };
    public static Box Trash() => new Box { X = 450, Y = 130, Size = 100, Color = "rose", Icon = "trash", Text = "Remove" };

    public static Box Row(string name)
    {
        _rows++;
        return new Box { X = 10 + _rows * 170, Y = 385, Size = 90, Color = "teal", Icon = "package", Text = name };
    }

    public static async Task TakeAway(Box row)
    {
        await row.FadeTo(0);
        row.Remove();
    }
}`, [
      { text: 'Add a third product with another command.', hint: 'Copy a line that starts with await add.Handle and give the product another name, like "Cup".', ok: (r, u) => u.icon('package').length > 2 && r.prints.some(p => p.text.split(', ').length > 2), change: [['await add.Handle(new AddProduct("Bag"));', 'await add.Handle(new AddProduct("Bag"));\nawait add.Handle(new AddProduct("Cup"));']] },
      { text: 'Let the query filter: only names that start with "B".', hint: 'Give the record a value: record ListProducts(string Start); then use Where(p => p.Name.StartsWith(query.Start)).', ok: (r, u) => u.icon('package').length > 1 && r.prints.length > 0 && r.prints.every(p => p.text.startsWith('B') && !p.text.includes('Pen')) && !r.shapes.some(s => s.goneAt), start: [['table.Where(p => p.Name.StartsWith(query.Start)).ToList();', 'table.ToList(); // Your turn: keep only the names that start with query.Start.']], change: [['new ListProducts()', 'new ListProducts("B")'], ['record ListProducts();', 'record ListProducts(string Start);'], ['        foreach (var product in table)\n', '        var found = table.Where(p => p.Name.StartsWith(query.Start)).ToList();\n        foreach (var product in found)\n'], ['        return table.Select', '        return found.Select']] },
      { text: 'Add a RemoveProduct command with its own handler, and remove the pen.', hint: 'record RemoveProduct(string Name); Its handler finds the product, sends "DELETE" to its Picture, takes it out with table.Remove(product) and calls Draw.TakeAway(product.Picture). Draw.Trash() is a picture for the handler.', ok: (r, u) => r.shapes.some(s => s.goneAt && u.text(s) === 'Pen') && !r.prints.some(p => p.text.includes('Pen')) && u.said('Bag'), start: [['        table.Remove(product);\n        await Draw.TakeAway(product.Picture);', '        // Your turn: take the product out of table, and its picture off the stage with Draw.TakeAway.']], change: [['var names = await', 'await new RemoveProductHandler(table).Handle(new RemoveProduct("Pen"));\n\nvar names = await'], ['record ListProducts();', 'record ListProducts();\nrecord RemoveProduct(string Name);\n\nclass RemoveProductHandler(List<Product> table)\n{\n    private readonly Box _box = Draw.Trash();\n\n    public async Task Handle(RemoveProduct command)\n    {\n        var product = table.First(p => p.Name == command.Name);\n        await _box.SendTo(product.Picture, "DELETE");\n        table.Remove(product);\n        await Draw.TakeAway(product.Picture);\n    }\n}']] }
    ])
  ];
  // Free play stays last.
  LESSONS.splice(LESSONS.length - 1, 0, ...MORE);
}
