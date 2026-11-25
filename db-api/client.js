const path = require("path");

require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;
const PERSISTED_TITLE = "Persisted Book";

let passed = 0;
let failed = 0;

function check(label, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}`);
  } else {
    failed += 1;
    console.error(
      `FAIL  ${label}${detail === undefined ? "" : `\n      ${detail}`}`,
    );
  }
}

async function request(method, route, body) {
  const options = { method, headers: {} };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${BASE_URL}${route}`, options);
  const text = await response.text();

  // A 204 (DELETE) has no body, so calling response.json() here would throw.
  let data = null;
  if (text !== "") {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  return { status: response.status, data };
}

async function walkthrough() {
  const all = await request("GET", "/books");
  check(
    "GET /books returns the rows from Postgres",
    all.status === 200 &&
      Array.isArray(all.data) &&
      all.data.length >= 3 &&
      typeof all.data[0].id === "number" &&
      typeof all.data[0].title === "string" &&
      typeof all.data[0].author === "string",
    JSON.stringify(all),
  );

  const first = all.data[0];
  const one = await request("GET", `/books/${first.id}`);
  check(
    "GET /books/:id returns one book",
    one.status === 200 &&
      one.data.id === first.id &&
      one.data.title === first.title,
    JSON.stringify(one),
  );

  const missing = await request("GET", "/books/999999");
  check(
    "GET /books/:id returns 404 for an unknown id",
    missing.status === 404,
    JSON.stringify(missing),
  );

  const badId = await request("GET", "/books/not-a-number");
  check(
    "GET /books/:id returns 400 for a non-integer id",
    badId.status === 400,
    JSON.stringify(badId),
  );

  const noAuthor = await request("POST", "/books", { title: "No Author" });
  check(
    "POST /books rejects a missing author",
    noAuthor.status === 400,
    JSON.stringify(noAuthor),
  );

  const blankTitle = await request("POST", "/books", {
    title: "   ",
    author: "Someone",
  });
  check(
    "POST /books rejects a blank title",
    blankTitle.status === 400,
    JSON.stringify(blankTitle),
  );

  const created = await request("POST", "/books", {
    title: "Refactoring",
    author: "Martin Fowler",
  });
  check(
    "POST /books returns 201 with the new row",
    created.status === 201 &&
      typeof created.data.id === "number" &&
      created.data.title === "Refactoring" &&
      created.data.author === "Martin Fowler",
    JSON.stringify(created),
  );

  const createdId = created.data.id;

  const patched = await request("PATCH", `/books/${createdId}`, {
    title: "Refactoring (2nd Edition)",
  });
  check(
    "PATCH /books/:id updates only the fields sent",
    patched.status === 200 &&
      patched.data.title === "Refactoring (2nd Edition)" &&
      patched.data.author === "Martin Fowler",
    JSON.stringify(patched),
  );

  const reread = await request("GET", `/books/${createdId}`);
  check(
    "GET /books/:id sees the patched row",
    reread.status === 200 && reread.data.title === "Refactoring (2nd Edition)",
    JSON.stringify(reread),
  );

  const noFields = await request("PATCH", `/books/${createdId}`, {
    year: 1999,
  });
  check(
    "PATCH /books/:id rejects a body with no known fields",
    noFields.status === 400,
    JSON.stringify(noFields),
  );

  const invalidField = await request("PATCH", `/books/${createdId}`, {
    title: "",
  });
  check(
    "PATCH /books/:id rejects an empty title",
    invalidField.status === 400,
    JSON.stringify(invalidField),
  );

  const patchMissing = await request("PATCH", "/books/999999", {
    title: "Nothing",
  });
  check(
    "PATCH /books/:id returns 404 for an unknown id",
    patchMissing.status === 404,
    JSON.stringify(patchMissing),
  );

  const deleted = await request("DELETE", `/books/${createdId}`);
  check(
    "DELETE /books/:id returns 204 with an empty body",
    deleted.status === 204 && deleted.data === null,
    JSON.stringify(deleted),
  );

  const gone = await request("GET", `/books/${createdId}`);
  check(
    "GET /books/:id returns 404 after delete",
    gone.status === 404,
    JSON.stringify(gone),
  );

  const deleteAgain = await request("DELETE", `/books/${createdId}`);
  check(
    "DELETE /books/:id returns 404 when rowCount is 0",
    deleteAgain.status === 404,
    JSON.stringify(deleteAgain),
  );

  const unknown = await request("GET", "/nope");
  check(
    "Unknown routes return a 404",
    unknown.status === 404,
    JSON.stringify(unknown),
  );

  // Leave one row behind so the restart check has something to find. Clear any
  // row left by an earlier run first, keeping repeated runs tidy.
  const existing = all.data.filter((book) => book.title === PERSISTED_TITLE);
  for (const book of existing) {
    await request("DELETE", `/books/${book.id}`);
  }

  const persisted = await request("POST", "/books", {
    title: PERSISTED_TITLE,
    author: "Chinua Achebe",
  });
  check(
    `POST /books leaves "${PERSISTED_TITLE}" behind for the restart check`,
    persisted.status === 201,
    JSON.stringify(persisted),
  );

  console.log(`\n${passed} passed, ${failed} failed`);
  console.log(
    `\nRestart the server, then run "npm run client:persistence" to confirm ` +
      `id ${persisted.data.id} survived the restart.`,
  );
}

async function checkPersistence() {
  const all = await request("GET", "/books");

  const found =
    all.status === 200 && Array.isArray(all.data)
      ? all.data.find(
          (book) =>
            book.title === PERSISTED_TITLE && book.author === "Chinua Achebe",
        )
      : undefined;

  check(
    `"${PERSISTED_TITLE}" is still in Postgres after the restart`,
    found !== undefined,
    JSON.stringify(all),
  );

  console.log(`\n${passed} passed, ${failed} failed`);
}

const mode = process.argv[2] === "persistence" ? checkPersistence : walkthrough;

mode()
  .catch((error) => {
    console.error(
      `Could not finish against ${BASE_URL}. Is the server running?`,
    );
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => {
    if (failed > 0) {
      process.exitCode = 1;
    }
  });
