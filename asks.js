// The questions that stop the guided run. at: a piece of the line that is about to run. on: how often that line has come
// by (1 when left out). pick: which line, when the piece is there more than once. The first answer in a is the right one;
// the page shuffles them.
const ASKS = {
  loops: [
    { at: 'for (int i = 0', q: 'How many letters will get a stamp?', a: ['5', '4', '6'], why: 'i takes the values 0, 1, 2, 3 and 4. That is five trips.' },
    { at: 'await stamp.Say', q: 'All five letters are done. What stopped the loop?', a: ['i became 5, and 5 < 5 is false', 'There were no letters left', 'The last } in the block'], why: 'Before every trip C# checks the condition. The loop does not know anything about letters.' }
  ],
  references: [
    { at: 'b.Color = "rose"', q: 'We paint b. What colour will a have?', a: ['Rose too', 'Still gold', 'No colour'], why: 'a and b lead to the same house, and there is only one house to paint.' },
    { at: 'await b.MoveTo', q: 'We move b. Where will the name a point after that?', a: ['To the house on the right', 'To the empty place on the left', 'To nothing, a becomes null'], why: 'a follows the object, not the place where it stood.' }
  ],
  methods: [
    { at: 'await Dance(ana)', q: 'Inside Dance there is only the name who. Who is that, in this call?', a: ['Ana', 'Ben', 'Both of them'], why: 'who is whatever you put in the brackets, and here that is ana.' },
    { at: 'await Dance(ben)', q: 'How many steps will Ben do?', a: ['Three, the same as Ana', 'One', 'None, the method was used already'], why: 'A method can run as often as you like. Every call starts from the first step.' }
  ],
  linq: [
    { at: 'var big = packages.Where', q: 'Which packages does this line look at right now?', a: ['None yet', 'All six', 'Only the big ones'], why: 'Where only remembers the rule. The looking starts when the foreach asks for packages.' },
    { at: 'foreach (var package in big)', q: 'The rule is Size > 90. How many packages will jump?', a: ['3', '2', '6'], why: 'Only 92, 106 and 120 are above 90.' }
  ],
  await: [
    { at: 'await coffee.MoveTo', q: 'When will the sandwich leave the kitchen?', a: ['When the coffee has arrived', 'Together with the coffee', 'Half a second after the coffee'], why: 'await holds the next line back until the move is finished.' },
    { at: 'await you.Say', q: 'Each trip took one second. How long did you wait?', a: ['2 seconds', '1 second', 'No time at all'], why: 'The trips ran one after the other, so their times add up.' }
  ],
  classes: [
    { at: 'await bag.Sell()', q: 'We sell one bag. What happens to the number under the pen?', a: ['Nothing, it stays 3', 'It becomes 2', 'It disappears'], why: 'The pen is a separate object with its own Stock.' },
    { at: 'Stock--;', q: 'Whose Stock is this?', a: ["The bag's", "The pen's", 'One Stock for all products'], why: 'We called bag.Sell(), so inside the method everything belongs to the bag.' }
  ],
  interfaces: [
    { at: 'foreach (var worker in team)', q: 'The loop only sees IWorker. What can it ask every worker to do?', a: ['Work()', 'Cook()', 'Drive()'], why: 'The interface promises one thing: Work(). The loop cannot know more than that.' },
    { at: 'await worker.Work()', on: 2, q: 'The same line runs again, now for the driver. What will you see?', a: ['The truck drives away', 'The truck turns around like the cook', 'Both work again'], why: 'Each class has its own Work(). C# picks the one of the object it is called on.' }
  ],
  create: [
    { at: 'if (string.IsNullOrWhiteSpace(name))', on: 2, q: 'This form has no name. What happens now?', a: ['It is refused, and nothing is saved', 'It is saved with an empty name', 'The program crashes'], why: 'The if says 400 and then return. The lines that save are never reached.' },
    { at: 'await store.Create("Bag", 900)', q: 'The pen is number 1. Which number will the bag get?', a: ['2', '3', '1'], why: 'The form without a name never reached _nextId++, so it did not use up a number.' }
  ],
  read: [
    { at: 'var result = products', q: 'In stock only, newest first, 3 on a page. Which ones are on page 2?', a: ['7, 5 and 4', '11, 10 and 8', '4, 5 and 6'], why: 'The list is 11, 10, 8, 7, 5, 4, 2, 1. Page 2 jumps over the first three.' },
    { at: 'foreach (var product in result)', q: 'Is the table searched again here?', a: ['No, ToList() already has the products', 'Yes, once more', 'Yes, for every product'], why: 'After ToList() the result is an ordinary list in memory.' }
  ],
  update: [
    { at: 'product.Name = name', q: 'Which products get the new name?', a: ['Only number 2', 'All three', 'Number 2 and 3'], why: 'product is the one row that the search found.' },
    { at: 'var product = products.FirstOrDefault', on: 2, q: 'There is no product 9. What will FirstOrDefault give back?', a: ['null', 'An error', 'The first product in the list'], why: 'That is why the next line asks if product is null. First() would throw an error instead.' }
  ],
  delete: [
    { at: 'customer.IsDeleted = true', q: "What happens to Ben's row in the table?", a: ['It stays, with a mark on it', 'It is taken out', 'It moves to another table'], why: 'This is a soft delete. Old orders can still find Ben.' },
    { at: 'foreach (var customer in visible)', q: 'Who is going to jump?', a: ['Ana and Cai', 'All three', 'Only Ben'], why: 'The rule !c.IsDeleted skips Ben.' }
  ],
  inject: [
    { at: 'var service = new OrderService', q: 'Which object is built first?', a: ['EmailSender', 'OrderService', 'Both at the same moment'], why: 'What is in the brackets has to exist before OrderService can receive it.' },
    { at: 'await _sender.Send(name)', q: 'What does OrderService know about the sender here?', a: ['Only that it can Send', 'That it sends emails', 'The address of the inbox'], why: '_sender is an ISender. So you can swap it without touching this class.' }
  ],
  container: [
    { at: 'var provider = services.Build', q: 'How many OrderService objects exist right now?', a: ['None', 'One', 'Two'], why: 'So far there is only a list of what can be built. Building starts when somebody asks.' },
    { at: 'await container.Say("OrderService needs', q: 'We are going to ask for OrderService. What has to be built first?', a: ['EmailSender', 'OrderService', 'Nothing, both are there'], why: 'The constructor of OrderService needs an ISender, and the list says that is EmailSender.' }
  ],
  lifetimes: [
    { at: 'GetRequiredService<Basket>()', on: 2, q: 'Same request, and we ask for a basket again. What do we get?', a: ['The same basket', 'A new basket', 'An error'], why: 'Scoped means one for each request, and this is still request 1.' },
    { at: 'GetRequiredService<Basket>()', on: 3, q: 'Now it is request 2. Which basket do we get?', a: ['A new one', 'The basket from request 1', 'None'], why: 'A new request has its own scope, so it gets its own basket.' },
    { at: 'GetRequiredService<Clock>()', on: 3, q: 'And the clock, in request 2?', a: ['The same clock as before', 'A new clock', 'A copy of the first clock'], why: 'A singleton is built once and shared by every request.' }
  ],
  repository: [
    { at: 'var product = await products.GetById', q: 'Who is going to write the SQL?', a: ['The repository', 'The service', 'Both of them'], why: 'The service only asks for a product. Only the repository knows that there is a database.' },
    { at: 'product.Price -=', q: 'This line lowers the price. Is the new price in the database after it?', a: ['No, only after Save', 'Yes, right away', 'Only when the price is above 0'], why: 'product is an object in memory. The database hears about it in Save.' }
  ],
  strategy: [
    { at: 'IShipping shipping = new Truck()', q: 'You want to send it by plane. What has to change?', a: ['Only this line', 'This line and the Deliver line', 'The Truck class'], why: 'The lines below only know IShipping, and a plane is one too.' },
    { at: 'Console.WriteLine($"Fee', q: 'The truck asks 50, plus 10 for each kilo. What is the fee for 2 kilos?', a: ['70', '60', '120'], why: '50 + 2 * 10 = 70. The rule is in the Truck class, not here.' }
  ],
  decorator: [
    { at: 'name = await inner.GetName(id)', q: 'What is inner here?', a: ['The database class inside the cache', 'Another cache', 'The name of the product'], why: 'We wrote new CachedProducts(new SqlProducts()), so SqlProducts is the one inside.' },
    { at: 'Console.WriteLine(await products.GetName(1));', pick: 2, q: 'We ask for product 1 again. Who will answer?', a: ['The cache', 'The database', 'Both of them'], why: 'The cache wrote the answer down the first time.' }
  ],
  events: [
    { at: 'await _box.Say($"Order {orderId} was placed")', q: 'Does the shop know that an email will be sent?', a: ['No, it only tells the news', 'Yes, it calls SendEmail by name', 'Only for big orders'], why: 'The shop has a list of handlers. What they do is not its business.' },
    { at: 'foreach (var handler in handlers)', q: 'How many handlers are going to hear the news?', a: ['2', '1', '3'], why: 'SendEmail and ReduceStock are on the list.' }
  ],
  layers: [
    { at: 'var price = await repository.FindPrice', q: 'The saved price is 200. Which layer will add the 12% tax?', a: ['The service', 'The repository', 'The controller'], why: 'Tax is a business rule, and rules live in the service.' },
    { at: 'return price * 112 / 100', q: 'What will the controller answer in the end?', a: ['200 OK: 224', '200 OK: 200', '200 OK: 212'], why: '200 with 12% on top is 224. The first 200 is not a price: it is the HTTP code for OK.' }
  ],
  middleware: [
    { at: 'var response = await next.Run(request)', q: 'Logging hands the request on. When will its next line run?', a: ['When the response comes back', 'Right away', 'Never'], why: 'await waits for all the steps inside. That is how one step can work before and after.' },
    { at: 'return "200 OK"', q: 'Which way does the response go back?', a: ['Auth first, then Logging', 'Logging first, then Auth', 'Straight to the caller'], why: 'It leaves through the same steps, from the inside to the outside.' }
  ],
  clean: [
    { at: 'await orders.Save(customer, items)', q: 'Does PlaceOrder know that this goes to SQL?', a: ['No, it only knows IOrders', 'Yes, it opens the database', 'Only when saving fails'], why: 'The core asks for something that can Save. The outside decides what that is.' },
    { at: 'await notice.Tell(customer)', q: 'Tomorrow we want an SMS here. What has to change in the core?', a: ['Nothing', 'This line', 'The whole PlaceOrder class'], why: 'You write another INotice on the outside and pass that one in.' }
  ],
  cqrs: [
    { at: 'var names = await list.Handle', q: 'What will this query change in the table?', a: ['Nothing', 'It adds a row', 'It puts the rows in order'], why: 'A query only reads. So you can run it as often as you like.' },
    { at: 'Console.WriteLine(string.Join', q: 'What will be printed?', a: ['Pen, Bag', '2', 'Pen'], why: 'The query gave back the two names, and Join puts a comma between them.' }
  ]
};
