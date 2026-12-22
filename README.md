# C# in motion

A C# refresher where your code is the animation. Each topic is explained first. Then you edit real C# and watch the balls, boxes and stars do what your code says, with sound.

Topics: loops, two names for one object, methods, LINQ, await, and free play.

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
| `lessons.js` | The topics, explanations, goals and answers |
| `lang.js` | A small C# interpreter that runs the code in the browser |
| `stage.js` | Draws the shapes and works out the timing |
| `sound.js` | Makes the sound effects |
| `app.js` | The editor, the player and saved progress |
| `serve.mjs` | A small local server, only for working on the site |
| `tests/compare.mjs` | Checks the interpreter against the real C# compiler |

## Test it

You need the .NET 9 SDK. The test compiles every lesson, every answer and a set of tricky snippets with real C#, then compares the results with the interpreter.

```
node tests/compare.mjs
```

## What the interpreter covers

Variables, loops, `if`, methods, lists, LINQ and async. It does not cover your own classes, `switch`, `try` or `decimal` yet. The page says so when you use them.

## Privacy

Code and progress are saved only in the visitor's own browser. The fonts are loaded from Google Fonts.
