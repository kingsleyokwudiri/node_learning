const express = require("express");
// Requiring db.js loads .env, so process.env.PORT is ready on the next line.
const { query } = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const FIELDS = ["title", "author"];

// Postgres ids are integers, so anything else is a bad request rather than a
// missing row.
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// `partial` skips fields the body does not mention, which is what PATCH needs.
function validateBookFields(body, { partial }) {
  const errors = {};

  for (const field of FIELDS) {
    if (partial && !Object.prototype.hasOwnProperty.call(body, field)) {
      continue;
    }

    if (typeof body[field] !== "string" || body[field].trim() === "") {
      errors[field] = `${field} is required`;
    }
  }

  return errors;
}

app.get("/books", async (req, res) => {
  const { rows } = await query(
    "select id, title, author from books order by id",
  );
  res.json(rows);
});

app.get("/books/:id", async (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return res.status(400).json({ message: "Invalid book id" });
  }

  const { rows } = await query(
    "select id, title, author from books where id = $1",
    [id],
  );

  if (rows.length === 0) {
    return res.status(404).json({ message: "Book not found" });
  }

  res.json(rows[0]);
});

app.post("/books", async (req, res) => {
  const body = req.body || {};
  const errors = validateBookFields(body, { partial: false });

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: "Validation failed", errors });
  }

  // RETURNING * asks Postgres for the stored row, so the response is what the
  // database actually wrote (including the generated id).
  const { rows } = await query(
    "insert into books (title, author) values ($1, $2) returning *",
    [body.title.trim(), body.author.trim()],
  );

  res.status(201).json(rows[0]);
});

app.patch("/books/:id", async (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return res.status(400).json({ message: "Invalid book id" });
  }

  const body = req.body || {};
  const errors = validateBookFields(body, { partial: true });

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: "Validation failed", errors });
  }

  // Only the fields present in the body become part of the UPDATE.
  const assignments = [];
  const values = [];

  for (const field of FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      values.push(body[field].trim());
      assignments.push(`${field} = $${values.length}`);
    }
  }

  if (assignments.length === 0) {
    return res.status(400).json({ message: "No fields to update" });
  }

  values.push(id);

  const { rows } = await query(
    `update books set ${assignments.join(", ")} where id = $${values.length} returning *`,
    values,
  );

  if (rows.length === 0) {
    return res.status(404).json({ message: "Book not found" });
  }

  res.json(rows[0]);
});

app.delete("/books/:id", async (req, res) => {
  const id = parseId(req.params.id);

  if (id === null) {
    return res.status(400).json({ message: "Invalid book id" });
  }

  const result = await query("delete from books where id = $1", [id]);

  if (result.rowCount === 0) {
    return res.status(404).json({ message: "Book not found" });
  }

  res.status(204).end();
});

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Express 5 forwards rejected promises from the async handlers here, so this is
// the only place unexpected database errors are turned into a response.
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
