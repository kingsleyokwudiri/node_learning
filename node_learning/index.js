const express = require("express");
const Book = require("./book");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const books = [
  new Book({ id: 1, title: "The Pragmatic Programmer", author: "Hunt & Thomas", year: 1999 }),
  new Book({ id: 2, title: "Clean Code", author: "Robert C. Martin", year: 2008 }),
  new Book({ id: 3, title: "The Hobbit", author: "J.R.R. Tolkien", year: 1937 }),
  new Book({ id: 4, title: "Eloquent JavaScript", author: "Marijn Haverbeke", year: 2018 }),
];

let nextId = books.length + 1;

function findBook(id) {
  return books.find((book) => String(book.id) === id);
}

function validateBookFields(body, { partial }) {
  const errors = {};

  if (!partial || Object.prototype.hasOwnProperty.call(body, "title")) {
    if (typeof body.title !== "string" || body.title.trim() === "") {
      errors.title = "title is required";
    }
  }

  if (!partial || Object.prototype.hasOwnProperty.call(body, "author")) {
    if (typeof body.author !== "string" || body.author.trim() === "") {
      errors.author = "author is required";
    }
  }

  if (body.year !== undefined && !Number.isInteger(body.year)) {
    errors.year = "year must be an integer";
  }

  return errors;
}

app.get("/", (req, res) => {
  res.json({ message: "Hello, World!" });
});

app.get("/books", (req, res) => {
  const { author } = req.query;

  if (author === undefined) {
    return res.json(books);
  }

  if (typeof author !== "string" || author.trim() === "") {
    return res.status(400).json({ message: "author must be a non-empty string" });
  }

  const wanted = author.trim().toLowerCase();
  const matches = books.filter((book) => book.author.toLowerCase() === wanted);
  res.json(matches);
});

app.get("/books/:id/describe", (req, res) => {
  const book = findBook(req.params.id);

  if (!book) {
    return res.status(404).json({ message: "Book not found" });
  }

  res.json({ id: book.id, description: book.describe() });
});

app.get("/books/:id", (req, res) => {
  const book = findBook(req.params.id);

  if (!book) {
    return res.status(404).json({ message: "Book not found" });
  }

  res.json(book);
});

app.post("/books", (req, res) => {
  const body = req.body || {};
  const errors = validateBookFields(body, { partial: false });

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: "Validation failed", errors });
  }

  const book = new Book({
    id: nextId++,
    title: body.title.trim(),
    author: body.author.trim(),
    year: body.year,
  });

  books.push(book);
  res.status(201).json(book);
});

app.patch("/books/:id", (req, res) => {
  const book = findBook(req.params.id);

  if (!book) {
    return res.status(404).json({ message: "Book not found" });
  }

  const body = req.body || {};
  const errors = validateBookFields(body, { partial: true });

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: "Validation failed", errors });
  }

  const updates = {};

  for (const field of ["title", "author", "year"]) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      updates[field] = typeof body[field] === "string" ? body[field].trim() : body[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: "No fields to update" });
  }

  Object.assign(book, updates);
  res.json(book);
});

app.delete("/books/:id", (req, res) => {
  const index = books.findIndex((book) => String(book.id) === req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: "Book not found" });
  }

  books.splice(index, 1);
  res.status(204).end();
});

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON body" });
  }

  console.error(error);
  res.status(500).json({ message: "Internal server error" });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Books API listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
