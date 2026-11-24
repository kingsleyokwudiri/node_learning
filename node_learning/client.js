const BASE_URL = "http://localhost:3000";

let passed = 0;
let failed = 0;

function check(label, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${label}${detail === undefined ? "" : `\n      ${detail}`}`);
  }
}

async function request(method, path, body) {
  const options = { method, headers: {} };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${BASE_URL}${path}`, options);
  const text = await response.text();

  // A 204 (DELETE) has no body, so calling response.json() here would throw.
  // Read the text first and only parse when there is something to parse.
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

async function main() {
  const root = await request("GET", "/");
  check(
    "GET / returns a JSON message",
    root.status === 200 && typeof root.data?.message === "string",
    JSON.stringify(root),
  );

  const all = await request("GET", "/books");
  check(
    "GET /books returns the seeded books",
    all.status === 200 && Array.isArray(all.data) && all.data.length >= 3,
    JSON.stringify(all),
  );

  const first = all.data[0];
  const one = await request("GET", `/books/${first.id}`);
  check(
    "GET /books/:id returns one book",
    one.status === 200 && one.data.id === first.id,
    JSON.stringify(one),
  );

  const missing = await request("GET", "/books/9999");
  check("GET /books/:id returns 404 for an unknown id", missing.status === 404, JSON.stringify(missing));

  const filtered = await request("GET", `/books?author=${encodeURIComponent("Robert C. Martin")}`);
  check(
    "GET /books?author=Name filters by author",
    filtered.status === 200 &&
      filtered.data.length === 1 &&
      filtered.data[0].author === "Robert C. Martin",
    JSON.stringify(filtered),
  );

  const invalid = await request("POST", "/books", { title: "No Author" });
  check("POST /books rejects a missing author", invalid.status === 400, JSON.stringify(invalid));

  const created = await request("POST", "/books", {
    title: "Refactoring",
    author: "Martin Fowler",
    year: 1999,
  });
  check(
    "POST /books returns 201 with the new book",
    created.status === 201 &&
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
      patched.data.author === "Martin Fowler" &&
      patched.data.year === 1999,
    JSON.stringify(patched),
  );

  const described = await request("GET", `/books/${createdId}/describe`);
  check(
    "GET /books/:id/describe uses Book.describe()",
    described.status === 200 &&
      described.data.description === "Refactoring (2nd Edition) by Martin Fowler (1999)",
    JSON.stringify(described),
  );

  const deleted = await request("DELETE", `/books/${createdId}`);
  check(
    "DELETE /books/:id returns 204 with an empty body",
    deleted.status === 204 && deleted.data === null,
    JSON.stringify(deleted),
  );

  const gone = await request("GET", `/books/${createdId}`);
  check("GET /books/:id returns 404 after delete", gone.status === 404, JSON.stringify(gone));

  const unknown = await request("GET", "/nope");
  check("Unknown routes return a 404", unknown.status === 404, JSON.stringify(unknown));

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Could not finish the walkthrough. Is the server running on port 3000?");
  console.error(error.message);
  process.exitCode = 1;
});
