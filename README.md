# node_learning

A collection of small Node.js/Express practice projects. Each project is self-contained with its own `package.json` and `node_modules`, so install and run them from their own folder.

## Projects

| Folder                                                          | Stack                                            | What it is                                                                                                  | Port                          |
| --------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ----------------------------- |
| [`inventory-management-system/`](./inventory-management-system) | Express 5, Mongoose 9, dotenv, express-validator, i18next | Inventory API backed by MongoDB. CRUD over `/books` (`POST`, `GET`, `GET /:id`, `PUT /:id`, `DELETE /:id`). | `3000` (from `.env`)          |
| [`node_learning/`](./node_learning)                             | Express 5                                        | In-memory Books API with a client walkthrough script.                                                       | `3000` (override with `PORT`) |
| [`db-api/`](./db-api)                                           | Express 5, pg, dotenv                            | Books API backed by PostgreSQL, with a client walkthrough that also checks data survives a restart.         | `3000` (from `.env`)          |

> All three projects default to port `3000`, so run one at a time. To run two, give one a different port, for example `PORT=3001 npm start` in `node_learning/` (PowerShell: `$env:PORT=3001; npm start`).

## Linting (all projects)

ESLint is installed **once at the repository root** and checks every project in the repository. The root `package.json` is tooling only: it has no runtime dependencies and does not start any app.

```bash
npm install        # once, at the repo root
npm run lint       # report problems
npm run lint:fix   # fix what can be fixed automatically
```

- Config: `eslint.config.mjs` (ESLint 10 flat config) — `@eslint/js` recommended rules, Node globals, `sourceType: "commonjs"`.
- The config file is ESM even though the projects are CommonJS; that is standard for ESLint 10 and does not change how the apps load.
- Each sub-project keeps its own `node_modules` for its runtime dependencies. `npm install` at the root only installs ESLint.
- VS Code: the ESLint extension uses the root install, so open the repository root as your workspace folder.

## Inventory management system

The main project. Requires a MongoDB connection string. `app.js` is the entry point that loads `.env`, connects to MongoDB, and starts listening; `index.js` builds the Express app and mounts the routers. The pieces are split by responsibility:

| File                     | Holds                                                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `app.js`                 | Process concerns only: dotenv, the `MONGODB_URI` check, `app.listen`, `mongoose.connect`                              |
| `index.js`               | `express.json()`, i18next setup and middleware, mounts `booksRouter` at `/books`, the JSON `404` handler, the error handler, `module.exports = app` |
| `routes/books.routes.js` | An `express.Router()` with the five book handlers                                                                     |
| `validators/book.validators.js` | The `express-validator` chains shared by `POST /books` and `PUT /books/:id`                                    |
| `models/book.model.js`   | `bookSchema` and the `Book` model                                                                                     |
| `locales/en.json`, `locales/ar.json` | Translation strings, one file per language                                                               |

```bash
cd inventory-management-system
npm install
cp .env.example .env     # then set MONGODB_URI (and optionally PORT)
npm run dev              # nodemon, restarts on file changes
npm start                # plain node
```

### Environment

Copy `.env.example` to `.env`. `MONGODB_URI` is required — the app exits at startup with a clear message if it is missing. `.env` is gitignored; never commit real credentials.

Either a hosted Atlas cluster or a local MongoDB server works; the app code does not change:

| Target        | `MONGODB_URI`                                                   | Notes                                                    |
| ------------- | --------------------------------------------------------------- | -------------------------------------------------------- |
| MongoDB Atlas | `mongodb+srv://<username>:<password>@<cluster-host>/<database>` | Needs outbound TCP 27017.                                |
| Local MongoDB | `mongodb://127.0.0.1:27017/inventory-management`                | Loopback only, so it works on networks that block 27017. |

#### Local MongoDB (fallback for blocked networks)

Some networks drop outbound TCP 27015–27017. `portquiz.net:80` connects while `portquiz.net:27017` and `8.8.8.8:27017` time out, and Atlas then reports _"Could not connect to any servers… IP that isn't whitelisted"_ even with `0.0.0.0/0` open. Rather than editing the Atlas access list, run MongoDB locally:

```powershell
winget install --id MongoDB.Server --exact --accept-package-agreements --accept-source-agreements
winget install --id MongoDB.Shell --exact     # optional: mongosh, for verification
```

The MSI installs a Windows service named `MongoDB` listening on `127.0.0.1:27017`, with data under `C:\Program Files\MongoDB\Server\<version>\data`. Keep the default `bindIp` — loopback-only needs no authentication and is not reachable from the network.

Then put this in `.env` and restart the app:

```
MONGODB_URI=mongodb://127.0.0.1:27017/inventory-management
```

Verify before debugging the app:

```powershell
Get-Service MongoDB
Test-NetConnection 127.0.0.1 -Port 27017
mongosh "mongodb://127.0.0.1:27017/inventory-management" --eval "db.runCommand({ping:1})"
```

The database is created on the first write, and it is empty — nothing from Atlas is copied across. Uninstall with `winget uninstall --id MongoDB.Server`.

### Endpoints

| Method   | Path         | Description                                                                                                                                                                                                                        |
| -------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST`   | `/books`     | Creates a book from the JSON request body. Requires `bookName` (5–100 characters), `author`, `countInStock` (1–255) and `price` (1–10000); `image` is optional and must be an http(s) URL. Returns `201` with the stored document. |
| `GET`    | `/books`     | Returns every book.                                                                                                                                                                                                                |
| `GET`    | `/books/:id` | Returns one book, or `400` with `{"message":"Book not found"}` when no book has that id.                                                                                                                                           |
| `PUT`    | `/books/:id` | Replaces a book with the JSON request body. The same four fields and limits as `POST` are required; `image` is optional. Returns `200` with `{"message":"Book updated successfully","updatedBook":{...}}`.                     |
| `DELETE` | `/books/:id` | Deletes a book. Returns `200` with `{"message":"Book deleted successfully"}`.                                                                                                                                                      |

`GET`/`PUT`/`DELETE /books/:id` all live in `routes/books.routes.js`, mounted by `index.js` under `/books`. Both `POST` and `PUT` validate their body with the chains exported from `validators/book.validators.js`, and every route with an `:id` checks that it is a MongoDB ObjectId; each route then hands the request to `handleValidationErrors` from the same file, which answers a failed request with the `400` shape above.

Example:

```bash
curl http://localhost:3000/books
curl http://localhost:3000/books/<ID>

curl -X POST http://localhost:3000/books \
  -H "Content-Type: application/json" \
  -d '{"bookName":"The Pragmatic Programmer","author":"Hunt & Thomas","countInStock":3,"price":39.95}'

curl -X PUT http://localhost:3000/books/<ID> \
  -H "Content-Type: application/json" \
  -d '{"bookName":"The Pragmatic Programmer","author":"Hunt & Thomas","countInStock":7,"price":39.95}'

curl -X DELETE http://localhost:3000/books/<ID>
```

Responses are always JSON:

| Status | When                                                                                                                                                                                    |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `200`  | Books returned by `GET /books` or `GET /books/:id`; `PUT` and `DELETE` succeeded                                                                                                        |
| `201`  | Book created; returns the stored document                                                                                                                                               |
| `400`  | `bookName`, `author`, `countInStock` or `price` missing or out of range, or `image` is not an absolute http(s) URL (`{"message":"Validation failed","errors":{"<field>":"<message>"}}`) |
| `400`  | `:id` is not a valid ObjectId (`GET`, `PUT` and `DELETE` return `{"message":"Validation failed","errors":{"id":"Invalid book ID"}}`)                                                   |
| `400`  | `:id` is a valid ObjectId but no book matches (`{"message":"Book not found"}`)                                                                                                          |
| `400`  | Request body is not valid JSON (`{"message":"Invalid JSON body"}`)                                                                                                                      |
| `404`  | Unknown path or method (`{"message":"Route not found"}`)                                                                                                                                |
| `500`  | Unexpected server error (details logged, not exposed)                                                                                                                                   |

> **Note:** the `Book` schema in `models/book.model.js` requires `bookName` (a `String`, 5–100 characters), `author` (a `String`), `countInStock` (a `Number`, 1–255) and `price` (a `Number`, 1–10000). `image` is an optional URL and `dateCreated` defaults to now. `POST /books` and `PUT /books/:id` check the same limits with the chains in `validators/book.validators.js` before the handler runs, so a body that fails them never reaches Mongoose. Change the schema and that one file together. Mongoose strict mode drops fields that are not in the schema, so extra keys in the request body are not stored.

### Translations

`index.js` sets up `i18next` with `i18next-fs-backend` and `i18next-http-middleware`. Translation strings live in `locales/en.json` and `locales/ar.json`; English is the fallback. The middleware detects the language from the request's `Accept-Language` header and adds `req.t` and `req.language`, so a handler can answer with `res.json({ message: req.t("testing") })`. No route uses translations yet — the setup is in place for handlers to adopt.

### Scripts

| Script               | Command                                                                                  | Purpose                                    |
| -------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------ |
| `npm start`          | `node app.js`                                                                            | Run the server                             |
| `npm run dev`        | `nodemon app.js`                                                                         | Run with auto-restart                      |
| `npm test`           | `node --test`                                                                            | Node's built-in test runner (no tests yet) |
| `npm run type-check` | `node --check` on `app.js`, `index.js`, `routes/books.routes.js`, `validators/book.validators.js`, `models/book.model.js` | Syntax check only                          |

## Books API (`node_learning`)

An in-memory Express app: the books live in a JavaScript array, so restarting the server resets them. There is no database and no `.env`.

```bash
cd node_learning
npm install
npm start          # http://localhost:3000
npm run client     # in a second terminal: exercises every route, including a 404
```

`PORT` overrides the default `3000`. `npm run dev` uses `node --watch` (no extra dependency) and restarts on file changes.

### Endpoints

| Method   | Path                  | Description                                                                                                                                                                                   |
| -------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/`                   | `{"message":"Hello, World!"}`                                                                                                                                                                 |
| `GET`    | `/books`              | Returns every book. `?author=Name` filters by author (case-insensitive, exact name).                                                                                                          |
| `GET`    | `/books/:id`          | Returns one book, or `404 {"message":"Book not found"}`.                                                                                                                                      |
| `GET`    | `/books/:id/describe` | `{"id":1,"description":"The Pragmatic Programmer by Hunt & Thomas (1999)"}` using `Book.describe()`.                                                                                          |
| `POST`   | `/books`              | Creates a book. Requires non-empty `title` and `author`; `year` is optional and must be an integer. Returns `201` with the new book, or `400 {"message":"Validation failed","errors":{...}}`. |
| `PATCH`  | `/books/:id`          | Updates only the fields sent (`title`, `author`, `year`). Returns the updated book, `400` when a sent field is invalid or no fields were sent, or `404` for an unknown id.                    |
| `DELETE` | `/books/:id`          | Deletes the book and returns `204` with no body, or `404` for an unknown id.                                                                                                                  |

Unknown paths and unsupported methods return `404 {"message":"Route not found"}`. A malformed JSON body returns `400 {"message":"Invalid JSON body"}`. Unexpected errors return `500 {"message":"Internal server error"}`.

The `Book` class in `book.js` holds `id`, `title`, `author` and `year`. Its `describe()` method returns `"<title> by <author> (<year>)"`, or omits the year when none was given. The four seeded books are defined in `index.js`; new books get the next numeric id.

`client.js` is a manual end-to-end walkthrough, not an automated test suite. Its `request()` helper reads the response as text and parses JSON only when the body is non-empty, so `DELETE`'s empty `204` returns `{ status: 204, data: null }` instead of crashing.

Example calls:

```bash
curl http://localhost:3000/
curl http://localhost:3000/books
curl "http://localhost:3000/books?author=Robert%20C.%20Martin"
curl http://localhost:3000/books/1
curl http://localhost:3000/books/1/describe

curl -X POST http://localhost:3000/books \
  -H "Content-Type: application/json" \
  -d '{"title":"Refactoring","author":"Martin Fowler","year":1999}'

curl -X PATCH http://localhost:3000/books/5 \
  -H "Content-Type: application/json" \
  -d '{"title":"Refactoring (2nd Edition)"}'

curl -X DELETE http://localhost:3000/books/5
```

### Scripts

| Script           | Command                 | Purpose                                         |
| ---------------- | ----------------------- | ----------------------------------------------- |
| `npm start`      | `node index.js`         | Run the server                                  |
| `npm run dev`    | `node --watch index.js` | Restart on file changes                         |
| `npm run client` | `node client.js`        | Run the walkthrough against a running server    |
| `npm test`       | `node --test`           | Node's built-in test runner (no test files yet) |

## Books API with PostgreSQL (`db-api`)

The PostgreSQL counterpart to `node_learning/`: same five routes over a `books` table, and the data actually survives a restart. Two files plus a schema:

| File         | Holds                                                                                |
| ------------ | ------------------------------------------------------------------------------------ |
| `server.js`  | The Express app, every route, the JSON `404` handler and the error handler           |
| `db.js`      | dotenv, the `DATABASE_URL` check, the `pg` `Pool` and a `query(text, params)` helper |
| `client.js`  | PASS/FAIL walkthrough (and the `persistence` restart check)                          |
| `schema.sql` | The `books` table and three seed rows                                                |

```bash
cd db-api
npm install
cp .env.example .env                # then set DATABASE_URL
psql "$DATABASE_URL" -f schema.sql  # once: creates and seeds the table
npm start                           # http://localhost:3000
npm run client                      # in a second terminal
```

### Environment

| Variable       | Required | Example                                               |
| -------------- | -------- | ----------------------------------------------------- |
| `DATABASE_URL` | yes      | `postgres://postgres:password@localhost:5432/db_name` |
| `PORT`         | no       | `3000` (the default when unset)                       |

The app exits at startup with a clear message if `DATABASE_URL` is missing. The database itself must already exist — `schema.sql` creates the `books` table, not the database. `schema.sql` is not idempotent: running it twice fails on `CREATE TABLE books`.

### Endpoints

| Method   | Path         | Description                                                                                                                                                         |
| -------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/books`     | Returns every book, ordered by `id`.                                                                                                                                |
| `GET`    | `/books/:id` | Returns one book, `404 {"message":"Book not found"}` for a missing id.                                                                                              |
| `POST`   | `/books`     | Creates a book from `title` and `author`. Returns `201` with the stored row (`RETURNING *`), or `400 {"message":"Validation failed","errors":{...}}`.               |
| `PATCH`  | `/books/:id` | Updates only the fields sent (`title`, `author`). Returns the updated row, `400 {"message":"No fields to update"}` when neither is sent, or `404` for a missing id. |
| `DELETE` | `/books/:id` | Deletes the book and returns `204` with no body, or `404` when no row matched (`rowCount` is 0).                                                                    |

An id that is not a positive integer returns `400 {"message":"Invalid book id"}`. Unknown paths and methods return `404 {"message":"Route not found"}`. A malformed JSON body returns `400 {"message":"Invalid JSON body"}`. Unexpected errors are logged and return `500 {"message":"Internal server error"}`.

Example calls:

```bash
curl http://localhost:3000/books
curl http://localhost:3000/books/1

curl -X POST http://localhost:3000/books \
  -H "Content-Type: application/json" \
  -d '{"title":"The Pragmatic Programmer","author":"Hunt & Thomas"}'

curl -X PATCH http://localhost:3000/books/4 \
  -H "Content-Type: application/json" \
  -d '{"author":"Andrew Hunt and David Thomas"}'

curl -X DELETE http://localhost:3000/books/4
```

### Proving the data is in the database

`npm run client` walks through every route, including the error cases, then leaves one row titled `Persisted Book` behind. Restart the server and run:

```bash
npm run client:persistence
```

If it prints `PASS "Persisted Book" is still in Postgres after the restart`, the row came back from PostgreSQL rather than from memory. Delete it with `DELETE /books/<id>` if you want a clean table. A later `npm run client` clears any leftover `Persisted Book` rows first.

### Scripts

| Script                       | Command                                             | Purpose                                         |
| ---------------------------- | --------------------------------------------------- | ----------------------------------------------- |
| `npm start`                  | `node server.js`                                    | Run the server                                  |
| `npm run dev`                | `nodemon server.js`                                 | Restart on file changes                         |
| `npm run client`             | `node client.js`                                    | Full walkthrough against a running server       |
| `npm run client:persistence` | `node client.js persistence`                        | Check the row survived a restart                |
| `npm test`                   | `node --test`                                       | Node's built-in test runner (no test files yet) |
| `npm run type-check`         | `node --check` on `server.js`, `db.js`, `client.js` | Syntax check only                               |

## Notes

- Node's `--watch`/nodemon do not reload `.env`; restart after changing it.
- If a route suddenly returns `404` after you edited the code, check for a stale server still holding the port — the old process keeps serving the old routes.
