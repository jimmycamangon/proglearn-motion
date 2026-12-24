# C# in motion

A C# refresher where your code is the animation. Each topic is explained first. Then you edit real C# and watch it happen: people, forms, trucks and databases move, talk and send each other messages, with sound.

The topics are grouped the way you meet them in .NET work:

- **Basics:** loops, references, methods, LINQ, await, classes, interfaces
- **CRUD:** create, read, update, delete
- **Dependency injection:** constructor injection, the container, lifetimes
- **Patterns:** repository, strategy, decorator, observer
- **Architecture:** layers, middleware, clean architecture, CQRS
- **Free play**

Every group starts with **What for?**, a short animated story about the problem it solves, with a line about when you need each topic.

Each work topic also shows the same idea in ASP.NET code.

In a lesson you read one line, watch what it does, and then it waits for you. While you read, the stage is dim. While it moves, the code is dim. **Next** goes on, **Back** goes back, and **Play** runs it all without waiting. Before the important lines it asks what will happen. Every topic has a few challenges to solve by changing the code. The first one is small, and the longer ones can give you a start.

When you come back, there is a short review: up to three questions you have seen before. A question you still know returns after 3, 7, 16 and then 35 days. One you missed returns the next day.

The page speaks English and Tagalog. The code, the words on the stage and the error messages stay English.

## Run it on your computer

You need [Node.js](https://nodejs.org).

```
node serve.mjs
```

Then open http://localhost:5179.

There is nothing to install or build. The site is plain HTML and JavaScript.

## Files

| File | What it does |
|---|---|
| `index.html` | The page and its styles |
| `lessons.js` | The categories and the basic topics, with explanations, goals and answers |
| `work.js` | The topics from everyday work: CRUD, dependency injection, patterns, architecture |
| `about.js` | The stories that show what each group is for |
| `asks.js` | The questions that stop the run, and the line where each one belongs |
| `tagalog.js` | The Tagalog text, looked up by the English text |
| `lang.js` | A small C# interpreter that runs the code in the browser |
| `stage.js` | Draws the shapes, pictures, bubbles and messages, and works out the timing |
| `sound.js` | Makes the sound effects |
| `app.js` | The editor, the player and saved progress |
| `serve.mjs` | A small local server, only for working on the site |
| `tests/compare.mjs` | Checks the interpreter against the real C# compiler |

## How the stage explains the code

The interpreter writes down more than the shapes that the code moves. When an object that owns a shape calls another object that owns one, the stage shows the call and the answer travelling between them. When a LINQ rule looks at such an object, it shows a tick or a cross. The lesson code does not have to do anything for that.

## The drawing code

A lesson is one C# program in two parts. The first part is what you learn. The second part is the class `Draw`, which only makes the pictures. The page keeps it out of sight behind "Show drawing code". In `lessons.js` and `work.js` a line with `=====` separates the two, and `whole()` puts them together before the program runs.

## Test it

You need the .NET 9 SDK with ASP.NET. The test compiles every lesson, every answer and a set of tricky snippets with real C#, then compares the results with the interpreter. The ASP.NET examples are compiled too, with a small stand-in for EF Core. It also checks that every question stops at a line that really runs, and that no Tagalog text is missing.

```
node tests/compare.mjs
```

## What the interpreter covers

Classes, interfaces, records, enums, exceptions, `switch` and patterns, lists, dictionaries, LINQ, async, and a `ServiceCollection` that acts like the one in .NET. It does not cover `decimal`, structs, attributes, events or namespaces. The page says so when you use them.

## Privacy

Code and progress are saved only in the visitor's own browser. The fonts are loaded from Google Fonts.
