# AGENTS.md

Guidance for AI agents working in this repository.

## Project Overview

The repository holds four independent Express 5 apps. `inventory-management-system/` is a MongoDB-backed inventory API; `node_learning/` is a small in-memory Books API used for practice; `db-api/` is a PostgreSQL-backed Books API, also for practice; `postgres/` is a scratch Express app for practising PostgreSQL with Sequelize.

The inventory app: `app.js` is the entry point (loads `.env`, validates `MONGODB_URI`, requires `./index`, starts listening, connects to MongoDB). `index.js` builds and exports the Express app: it applies `express.json()`, mounts `booksRouter` at `/books`, and owns the JSON `404` handler and the error handler. The book handlers live in `routes/books.routes.js` as an `express.Router()`, and the `Book` schema/model lives in `models/book.model.js` — the model had to leave `index.js` because a router requiring `index.js` for it would be a circular require. Routes: `POST /books` creates a document, `GET /books` returns every book, `GET /books/:id` returns one book, `PUT /books/:id` replaces one, `DELETE /books/:id` deletes one. The `Book` model requires `bookName`, `author`, `countInStock` and `price`; `image` is optional and `dateCreated` defaults to now. `POST /books` and `PUT /books/:id` run `express-validator` chains before their handlers, so an invalid body never reaches `BookModel.create` or `findByIdAndUpdate`. Responses are JSON: validation failures return `400`, unknown routes return a JSON `404`, and unexpected errors return `500` without leaking stack traces. There is no controller layer yet — add one under `controllers/` if the handlers grow past CRUD.

The `node_learning` app is deliberately simpler: `index.js` builds the app, holds the in-memory `books` array, and defines every route; `book.js` exports the `Book` class (`id`, `title`, `author`, `year`) with `describe()`; `client.js` is an end-to-end walkthrough that calls the API on `http://localhost:3000` and prints PASS/FAIL lines. Routes are `GET /`, `GET /books` (with `?author=` filtering), `GET /books/:id`, `GET /books/:id/describe`, `POST /books`, `PATCH /books/:id` and `DELETE /books/:id`; unknown routes get a JSON `404`. `index.js` exports the app and only calls `app.listen` when run directly, so tests can require it without opening a port. There is no database, no `.env`, and no dependency beyond Express.

The `db-api` app is the PostgreSQL counterpart, kept as small as possible: `db.js` loads `.env`, checks `DATABASE_URL`, and exports a `pg` `Pool` plus a `query(text, params)` helper; `server.js` holds every route and the error handler; `client.js` is a PASS/FAIL walkthrough that also checks the data survived a restart (`npm run client:persistence`). Routes are `GET /books`, `GET /books/:id`, `POST /books`, `PATCH /books/:id` and `DELETE /books/:id` — there is no `PUT` and no `/describe`, and the table only has `id`, `title` and `author`. `schema.sql` creates the table and seeds three rows; it is applied by hand and is not run by the app.

The `postgres` app is the Sequelize practice app, the mirror image of `db-api/`: same PostgreSQL database server, but through an ORM with a migration instead of raw `pg` queries. `app.js` loads `dotenv` from `path.join(__dirname, ".env")`, applies `express.json()`, mounts `authRouter` at `/api/v1/auth`, then owns the JSON `404` and error handlers, with `app.listen` behind `if (require.main === module)` and `module.exports = app` last. `config/config.js` loads `dotenv` itself so `sequelize-cli` sees the same variables, and exports the `development`/`test`/`production` blocks built from `DB_*`. `db/models/index.js` holds the **only** Sequelize instance and loads every model in `db/models/`; `db/models/user.js` is the `User` model over the `users` table; `db/migrations/` holds the `create-user` migration; `routes/authRoute.js` wires `POST /api/v1/auth/signup` to `controller/authController.js`. That `signup` handler is still a stub — it returns success without touching the database — because hashing a password needs a dependency the project does not have. There is one router and one controller, so `routes/` and `controller/` stay singular, matching the folders already created. `db-api/` stays the working raw-`pg` app — do not merge the two or move its code here.

## Stack

- Runtime: Node.js 24 (global `fetch` is used by the `client.js` walkthroughs)
- Framework: Express 5
- Database: MongoDB via Mongoose 9 (`inventory-management-system/`), PostgreSQL via `pg` 8 (`db-api/`), PostgreSQL via Sequelize 6 on `pg` (`postgres/`); `node_learning/` keeps books in memory
- Configuration: `dotenv` (`inventory-management-system/`, `db-api/` and `postgres/`). `node_learning/` reads `PORT` from the environment with a `3000` default.
- Validation: `express-validator` 7 (`inventory-management-system/`), used by the chains in `validators/book.validators.js`. It is a runtime dependency because the serving code requires it — `npm install --omit=dev` must still install it, so do not move it to `devDependencies`.
- Translations: `i18next` 27 with `i18next-fs-backend` and `i18next-http-middleware` (`inventory-management-system/` only). Strings live in `locales/en.json` and `locales/ar.json`; English is the fallback language.
- Module system: CommonJS (`require` / `module.exports`) — `package.json` sets `"type": "commonjs"`
- Language: plain JavaScript, no TypeScript or build step
- Linting: ESLint 10 (flat config), installed once in the **root** `package.json` and shared by every project

## Running the Inventory App

```bash
npm install
cp .env.example .env  # then fill in MONGODB_URI
npm start              # or: npm run dev (nodemon)
```

- Configuration is loaded from `.env` by `dotenv` in the first statements of `app.js`: `require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true })`. Keep that call above anything that reads `process.env` — it was previously placed after the `PORT` read, which silently ignored `PORT` in `.env`. Because the path is resolved from `__dirname`, `node app.js` works from any working directory. Existing shell environment variables take precedence over `.env` values, and there is no `--env-file` flag in the npm scripts.
- `app.js` requires `./index` **after** the dotenv call; requiring it earlier would still work today (nothing in `index.js` reads `process.env` at load time), but keeping the order means future `process.env` reads in `index.js` see `.env` values.
- Server listens on `process.env.PORT`, defaulting to `3000`. The local `.env` sets `PORT=3000`. The sibling `node_learning/` app also defaults to `3000` (`process.env.PORT || 3000`), so the two cannot both use their defaults at once — set `PORT` for one of them when running both.
- **A stale server causes phantom 404s.** Node does not reload code, so if you start the app, edit `app.js` or `index.js`, and request again, the *old* process still answers on `3000` with the old routes. This happened once: `POST /books` returned `404 Cannot POST /books` while `GET /` returned 200 from a process started hours before the rewrite. Before debugging routes, check `Get-NetTCPConnection -LocalPort 3000 -State Listen` and compare the listener's `StartTime` with the newer of `(Get-Item index.js).LastWriteTime` and `(Get-Item app.js).LastWriteTime`; kill the old PID and restart.
- The app exits at startup with a clear message if `MONGODB_URI` is missing; the check runs before `app.listen(...)`.
- The app connects to MongoDB on startup; a connection failure is logged but the HTTP server still starts.
- **Port 27017 egress depends on the network.** On `NITDA-ICT-HUB` the app failed with "Could not connect to any servers … IP that isn't whitelisted" even though Atlas had `0.0.0.0/0` open: that Wi-Fi dropped outbound TCP 27015-27017 (`portquiz.net:80` connected, `portquiz.net:27017` and `8.8.8.8:27017` timed out). On `Nodza Gashaka` the same `.env` connects successfully. If the error returns, re-check the network path with `Test-NetConnection portquiz.net -Port 27017` before touching Atlas or the code.
- **Local MongoDB is the fallback for blocked networks.** MongoDB Community Server is installed on this machine as Windows service `MongoDB` (`winget install --id MongoDB.Server --exact`), listening on `127.0.0.1:27017` with data under `C:\Program Files\MongoDB\Server\<version>\data`. Switching between Atlas and local is a `.env`-only change — `MONGODB_URI=mongodb://127.0.0.1:27017/inventory-management` for local, the `mongodb+srv://` string for Atlas. No code reads or rewrites the URI, so do not add connection-branching logic. The local database starts empty and is unrelated to the Atlas data. Keep the MSI default `bindIp` (loopback only): there is no authentication configured, and changing it to `0.0.0.0` would expose an unauthenticated database to the network. `mongosh` (`winget install --id MongoDB.Shell --exact`) is optional and only used to verify the server answers.

## Running the Books API (`node_learning`)

```bash
cd node_learning
npm install
npm start          # http://localhost:3000
npm run client     # in a second terminal, with the server running
npm run dev        # node --watch index.js, no nodemon dependency
```

- There is no `.env`: `index.js` reads `process.env.PORT || 3000`, so change the port with a shell variable.
- `app.listen` is inside `if (require.main === module)`, and `module.exports = app` is last. Requiring `index.js` builds the app without opening a port, which is what tests should use.
- `express.json()` is applied once at the top, so every handler sees `req.body`. With Express 5, a request with no body leaves `req.body` undefined, which is why the handlers use `req.body || {}`.
- Route order: `/books/:id/describe` is declared before `/books/:id` to keep the specific route obvious (Express would not match the extra segment anyway), all routes come before the catch-all `404`, and the four-argument error handler is last.
- The catch-all returns `{"message":"Route not found"}` for unknown paths **and** unsupported methods. The error handler turns a malformed JSON body into `400 {"message":"Invalid JSON body"}` and returns `500` without details for anything else.
- `client.js` is a manual walkthrough, not part of `node --test`. It needs the server running. Its `request()` helper reads the body as text and parses JSON only when the text is non-empty, so `DELETE`'s `204` comes back as `{ status: 204, data: null }` instead of throwing on an empty body.

## Running the Postgres Books API (`db-api`)

```bash
cd db-api
npm install
cp .env.example .env                # then set DATABASE_URL (and PORT if 3000 is taken)
psql "$DATABASE_URL" -f schema.sql  # once: creates and seeds the books table
npm start                           # or: npm run dev (nodemon)
npm run client                      # in a second terminal: exercises every route
```

- `.env` holds `DATABASE_URL` and `PORT`. `db.js` loads it with `path.join(__dirname, ".env")`, so `node server.js` works from any working directory. `server.js` reads `PORT` after `require("./db")`, which is what makes the `.env` value visible there.
- `db.js` exits at startup with a clear message when `DATABASE_URL` is unset. There is no separate `app.js`: `server.js` builds the app, listens behind `if (require.main === module)`, and ends with `module.exports = app`, so a test can require it without opening a port.
- The schema is `books (id SERIAL PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL)` — no `countInStock` and no `year`. Nothing from the other two apps' shapes carries over.
- `schema.sql` is applied by hand and is not idempotent: `CREATE TABLE` fails if the table already exists and the `INSERT` has no conflict guard. Treat it as a one-time seed, not a migration.
- The practice database is `new_db` on the local PostgreSQL 18 Windows service (`postgresql-x64-18`) at `127.0.0.1:5432`. `psql` is not on `PATH` on this machine, so verify the table with a `pg` query rather than assuming the CLI exists.
- Handlers are `async` and do not wrap themselves in `try`/`catch`: Express 5 forwards a rejected promise to the error middleware, which is the single place a database failure becomes a `500`.
- Every query is parameterized (`$1`, `$2`). `PATCH` builds its `SET` list from the fixed `FIELDS` array, never from request-body keys, so field names cannot be injected.
- `client.js` runs the full walkthrough, then leaves a row titled `Persisted Book` behind and prints its id. Restart the server and run `npm run client:persistence` to prove the row is in Postgres rather than in memory. A later `npm run client` deletes leftover `Persisted Book` rows before creating a new one, so repeated runs stay tidy.

## Running the Sequelize practice app (`postgres`)

```bash
cd postgres
npm install
cp .env.example .env            # then set DB_USERNAME, DB_PASSWORD and DB_NAME
npx sequelize-cli db:create     # once; "already exists" on later runs is fine
npx sequelize-cli db:migrate    # creates the users table
npm start                       # or: npm run dev (nodemon)
```

- `postgres/` is the Sequelize practice app. `app.js` reads `APP_PORT` (default `3000`) and `.env` lives beside it; `config/config.js` loads `dotenv` from `path.join(__dirname, "..", ".env")` so `sequelize-cli` and the app read the same values — without that, the CLI loads `undefined` credentials and fails with `SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string`.
- `db/models/index.js` is the only Sequelize instance and the only model loader. It is CLI-canonical: every model file exports `(sequelize, DataTypes) => Model`, and the loader keys the result by `model.name`. `user.js` is declared as `class User` but `modelName: "user"`, and Sequelize sets the class `name` from `modelName`, so the export is **`db.user` (lowercase)** — not `db.User`. Change the class name and the `modelName` together, and prefer leaving the key lowercase.
- The `users` table comes from `db/migrations/20261210164235-create-user.js`, not from `sequelize.sync()`. Run `npx sequelize-cli db:create` once, then `npx sequelize-cli db:migrate`. `db:create` fails harmlessly with `database "..." already exists` on later runs. The migration's `down` drops the table **and** the `enum_users_userType` type; dropping only the table leaves the type behind and the next `up` fails.
- The model sets `tableName: "users"` explicitly. `paranoid: true` means `user.destroy()` writes `deletedAt` and every query adds `WHERE "deletedAt" IS NULL`; `destroy({ force: true })` removes the row and `count({ paranoid: false })` sees soft-deleted rows too.
- Connection settings come from `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`, `DB_HOST`, `DB_PORT` in `.env`, all under a `development`/`test`/`production` block in `config/config.js`. Keep `DB_DIALECT=postgres` in step with the `dialect: "postgres"` literal there.

## Repository Layout

```
package.json      # ROOT, tooling only: ESLint devDependencies + lint/lint:fix scripts
eslint.config.mjs # ESLint 10 flat config for every project (ESM file)
.gitignore        # Root ignores: node_modules/, .env*, *.log
inventory-management-system/
  app.js          # Entry point: dotenv, MONGODB_URI check, app.listen, mongoose.connect
  index.js        # Express app: express.json, i18next middleware, mounts booksRouter at /books, JSON 404, error handler
  models/
    book.model.js # bookSchema + Book model (mongoose.model("Book", ...))
  routes/
    books.routes.js # express.Router(): POST /, GET /, GET /:id, PUT /:id, DELETE /:id
  validators/
    book.validators.js # express-validator chains shared by POST / and PUT /:id
  locales/
    en.json       # English translation strings (fallback language)
    ar.json       # Arabic translation strings
  package.json    # Dependencies and scripts (start, dev via nodemon, test, type-check)
  .env.example    # Template for MONGODB_URI and PORT
node_learning/    # In-memory Books API on port 3000
  index.js        # Express app, books array, routes, JSON 404, error handler, listen guard
  book.js         # Book class (id, title, author, year) with describe()
  client.js       # fetch-based request helper and PASS/FAIL walkthrough
  package.json    # Dependencies and scripts (start, dev, client, test)
db-api/           # PostgreSQL Books API on port 3000
  server.js       # Express app, all five routes, JSON 404, error handler, listen guard
  db.js           # dotenv, DATABASE_URL check, pg Pool + query(text, params)
  client.js       # PASS/FAIL walkthrough plus the `persistence` restart check
  schema.sql      # books table + three seed rows (applied by hand)
  package.json    # Dependencies and scripts (start, dev, client, client:persistence, test, type-check)
  .env.example    # Template for DATABASE_URL and PORT
postgres/         # Sequelize practice app on APP_PORT (default 3000)
  app.js          # Express app, express.json, mounts authRouter, JSON 404, error handler, listen guard
  .sequelizerc    # config / models / seeders / migrations paths for sequelize-cli
  .env.example    # Template for APP_PORT, NODE_ENV and the DB_* variables
  config/
    config.js     # dotenv from ../.env, then development/test/production connection blocks
  db/
    models/
      index.js    # The only Sequelize instance; loads every model in this folder
      user.js     # User model over the users table (init-style factory)
    migrations/
      20261210164235-create-user.js  # creates users + the userType enum
  controller/
    authController.js  # signup stub
  routes/
    authRoute.js  # POST /api/v1/auth/signup
  package.json    # Dependencies (express, pg, pg-hstore, sequelize, dotenv) + nodemon, sequelize-cli, scripts (start, dev, test, type-check)
```

The `db-api` app keeps every route in `server.js` and the database plumbing in `db.js` — no `routes/` folder and no controller layer, matching its practice-app scope. Do not add empty placeholder files there either.

The inventory app lives in `inventory-management-system/`. `index.js` builds the app and owns the middleware order; book request handling lives in `routes/books.routes.js`, the request rules in `validators/book.validators.js` and the schema in `models/book.model.js`. Process-level concerns (env, listening, DB connection) stay in `app.js`; `index.js` ends with `module.exports = app` and must never call `app.listen` or `mongoose.connect`. Requiring `index.js` alone therefore builds the app without opening a port, which is what tests should use. `package.json` points `main` and the `start`/`dev` scripts at `app.js`, so running `node index.js` only builds the app and exits — it does not serve. Add new folders only when the code justifies them (`controllers/` is the next candidate); do not create empty placeholder files.

The `node_learning` app deliberately keeps every route in `index.js` — it is a practice app, not a second layered service, so do not split it into `routes/` and `controllers/` without a reason. `book.js` stays separate because both the routes and the walkthrough use the class.

The `postgres` app is layered the Sequelize way and should stay that way: `app.js` owns the middleware order and nothing else, `routes/` maps paths to handlers, `controller/` holds the handlers, `db/models/` holds models, and `config/config.js` holds connection settings. Do not satisfy a new feature by inlining a route into `app.js` the way the smaller practice apps do. Keep `db/models/index.js` as the single place a Sequelize instance is created — a second `new Sequelize(...)` anywhere (a `config/database.js`, for example) duplicates the pool and the model loader; that file was deleted for exactly this reason. Every model file must export an `init`-style factory `(sequelize, DataTypes) => Model`, because `index.js` calls them as functions.

## Linting

ESLint runs from the repository root and covers every project — do not add a second ESLint config inside a sub-project.

```bash
npm install        # once, at the repo root
npm run lint       # report
npm run lint:fix   # auto-fix
```

- Config lives in the root `eslint.config.mjs` (ESLint 10 is flat-config only; `.eslintrc*` and `.eslintignore` are no longer supported).
- The config file is ESM while every project's source is CommonJS. That is expected: the config uses `import` / `export default`, and `languageOptions.sourceType` is `"commonjs"` for `**/*.js`.
- Rules: `js.configs.recommended` from `@eslint/js`, plus `globals.node`.
- `no-unused-vars` is configured with `argsIgnorePattern: "^next$"` **only for the app entry points that own an error handler** — `inventory-management-system/index.js`, `node_learning/index.js`, `db-api/server.js` and `postgres/app.js` — because Express recognises error handlers by arity and the unused `next` parameter is required. Do not "fix" that parameter by deleting it; add a new entry point to that list instead.
- The VS Code ESLint extension picks this up automatically because the root has `node_modules/eslint`. If a file shows no squiggles, open the repo root as the workspace folder.

## Conventions

- In `inventory-management-system/`, routes live on an `express.Router()` in `routes/books.routes.js`, mounted once in `index.js` with `app.use("/books", booksRouter)`. Declare paths relative to the mount point (`router.get("/:id")`, not `router.get("/books/:id")`), and register new routers in `index.js` **above** the 404 handler. Validation chains belong in `validators/book.validators.js`, not inline in the route file, and a route passes them as `router.post("/", createBookValidation, handleValidationErrors, handler)` — the chains and the shared error middleware, both exported from that module. In `node_learning/`, keep the routes directly in `index.js` on `app`; that app is intentionally flat. In `db-api/`, keep routes in `server.js` and SQL in the handlers — the only extra file is `db.js` for the pool.
- Keep `README.md` short and user-facing: projects, setup, environment and endpoints. Behaviour details, edge cases and troubleshooting belong in this file, and the per-app script commands live in each `package.json`. The README deliberately has no per-app scripts tables or full status-code tables; do not re-add them without a reason.
- Use `const`/`let`, double quotes, and semicolons to match existing code.
- Keep port and connection settings configurable when touched — do not add more hardcoded values. `node_learning` and `db-api` use `process.env.PORT || 3000`; `postgres/` uses `process.env.APP_PORT || 3000`. Do not replace either with a bare `3000`, and do not rename `APP_PORT` to `PORT` without changing that `.env` at the same time.
- Keep `dependencies` runtime-only and put dev tooling in `devDependencies`. `nodemon` is a devDependency in `inventory-management-system/` and `db-api/`, so `npm install --omit=dev` installs only what serving needs. Installing a watcher or linter as a regular dependency is a mistake to fix, not copy.
- Linting is ESLint (see **Linting** above): run `npm run lint` from the repo root before considering a change done. `npm run type-check` (inside `inventory-management-system/`, `db-api/` and `postgres/`) only performs a JavaScript syntax check (`node --check`) because there is no TypeScript in the project. Add any new source file to that script. `node_learning/` has no type-check script; run `node --check` on `index.js`, `book.js` and `client.js` when touching them. Match the surrounding style rather than reformatting files.
- `node_learning/` has only Express as a dependency. `client.js` uses the global `fetch` built into Node, so do not add an HTTP client package for it. `db-api/` needs `pg` and `dotenv` as well, and nothing else. `postgres/` holds `express`, `pg`, `pg-hstore`, `sequelize` and `dotenv` as runtime dependencies, with `nodemon` and `sequelize-cli` as devDependencies — its `pg` is the driver Sequelize uses and `pg-hstore` is required by Sequelize's Postgres dialect, so keep all five. `.env.example` documents `APP_PORT`, `NODE_ENV` and the `DB_*` variables with placeholders.
- Never commit `.env`; add new variables to `.env.example` with placeholder values.
- **Write commit messages in plain words.** An imperative subject like `feat(books): ...` or `docs: ...` plus a body that says why, in everyday language rather than jargon or long technical explanations — those belong in `README.md` / `AGENTS.md`.

## Testing

Tests run with Node's built-in test runner (`node --test`). No app has test files yet, so `npm test` reports zero tests and passes (`node_learning`, `db-api` and `postgres` also map `test` to `node --test`). Add tests as `*.test.js` or under a `test/` directory. In `inventory-management-system/`, a test can `require("./index")` to exercise routes without opening a port or connecting to MongoDB, since only `app.js` does those. In `node_learning/`, `require("./index")` is also safe because `app.listen` is behind `require.main === module`; its `books` array is module-level state, so a test that mutates it affects later tests in the same process. In `db-api/`, `require("./server")` builds the app but also creates the `pg` pool; the pool connects lazily, so a route test needs `DATABASE_URL` and a reachable database, and should `await pool.end()` afterwards. In `postgres/`, `require("./app")` builds the app without listening and touches no database, because the Sequelize instance connects lazily; a test that hits `/api/v1/auth/signup` therefore needs no database at all, while one that queries a model needs `.env` and a migrated `users` table, and should `await db.sequelize.close()` afterwards.

`node_learning/client.js` and `db-api/client.js` are end-to-end walkthroughs, not test files, and `node --test` does not pick them up. They need their server running on port 3000. The `db-api` one also has a `persistence` mode (`npm run client:persistence`): run it after restarting the server to prove the rows are coming from Postgres.

## Known Issues and Cautions

- **Credentials are loaded from `.env`** (gitignored): `MONGODB_URI` in `inventory-management-system/`, `DATABASE_URL` in `db-api/`. Never hardcode connection strings or commit `.env`. Both `.env.example` files document the required variables with placeholders. Log the connection *host* at most, never the full string.
- `mongoose.connect(...)` is called after `app.listen(...)` and is not awaited before serving traffic. Keep this ordering in mind: handlers can run before the database is ready.
- **Translations are wired but no route uses them yet.** `index.js` initialises `i18next` with the `fs` backend, `LanguageDetector` and `handle` middleware, then mounts `booksRouter`. The `loadPath` is `path.join(__dirname, "locales", "{{lng}}.json")`, so `node app.js` works from any working directory; do not replace it with a relative `./locales` path. `fallbackLng` is `"en"` and `supportedLngs` is `["en", "ar"]`. The middleware sets `req.t` and `req.language` from `Accept-Language`; a handler that wants translated text should call `req.t("key")`. Add a key to **both** `locales/en.json` and `locales/ar.json`, and keep the fallback language complete.
- **`Book` has four required fields**, `bookName` (`String`, 5–100 characters), `author` (`String`), `countInStock` (`Number`, 1–255) and `price` (`Number`, 1–10000); `image` is an optional URL (`""` allowed) and `dateCreated` defaults to now. Mongoose strict mode drops unknown paths, so extra keys in the request body are not stored. Add fields to `bookSchema` (in `models/book.model.js`) rather than relying on arbitrary body keys, and update this list whenever `bookSchema` changes.
- **`POST /books` and `PUT /books/:id` both validate with `express-validator`, using the same chains from `validators/book.validators.js`.** The chains mirror the schema limits above, so the schema and that file must be changed together. `createBookValidation` is the shared body list; `updateBookValidation` is that list plus `param("id").isMongoId()`. Both routes then pass `handleValidationErrors` from the same file, which returns `400` with `{"message":"Validation failed","errors":{"<field>":"<message>"}}` — the field→message object, matching what the Mongoose `ValidationError` branch in `index.js` produces — and calls `next()` when the request is valid. Keep that middleware between the chains and the handler. `bookName` and `author` are `.trim()`ed, which writes the trimmed value back into `req.body`; `image` uses `.optional({ values: "falsy" })` so a missing value or `""` skips the URL check. **`PUT` replaces the whole document, so all four required fields must be sent**; a partial body such as `{"countInStock":7}` now returns `400` instead of updating one field. `PUT` also passes `runValidators: true` to `findByIdAndUpdate`, which does not run schema validators by default, so the schema remains the second line of defence.
- Each book handler wraps its own `try`/`catch` and returns `400` with `error.message`. The `index.js` error middleware is the second line of defence for anything a handler does not catch: Express 5 forwards rejected promises from async handlers to it. Anything thrown outside a request (e.g. in `mongoose.connect`) is not covered.
- Inside `inventory-management-system/index.js`, the error middleware must stay **after** the router mount and keep its four-argument signature `(error, req, res, next)`; Express only recognises error handlers by arity. The JSON `404` handler must stay after the router mount too, and `module.exports = app` must stay last. A router registered below the 404 handler is unreachable. `node_learning/index.js` follows the same order and also exports the app last.
- Registered routes in `inventory-management-system/` are `POST /books`, `GET /books`, `GET /books/:id`, `PUT /books/:id` and `DELETE /books/:id`; there is no `PATCH` there. Unknown paths and methods return `{"message":"Route not found"}` with `404`; a Postman request with the wrong method therefore looks like a missing route. `node_learning/` has its own, different route set (`GET /`, `GET /books`, `GET /books/:id`, `GET /books/:id/describe`, `POST /books`, `PATCH /books/:id`, `DELETE /books/:id`).
- **In the inventory app, no book route returns `404`.** A valid ObjectId with no matching book produces `400` with `{"message":"Book not found"}` from `GET`, `PUT` and `DELETE`. An id that is not a valid ObjectId fails the shared `idValidation` chain on `GET`, `PUT` and `DELETE` and returns `400 {"message":"Validation failed","errors":{"id":"Invalid book ID"}}` through `handleValidationErrors`; the handlers' own `catch` is now only reached for unexpected Mongoose errors. Returning `404` for a missing document is the usual REST choice and would be a behaviour change — decide deliberately, do not "fix" it as part of an unrelated edit. `node_learning/` already uses the usual choice: an unknown numeric id returns `404 {"message":"Book not found"}`. Do not copy one app's status codes into the other.
- **All four apps default to port `3000`.** Starting a second one fails with `EADDRINUSE`; give one a different port. Because any of them can own `3000`, a stale process can answer with the wrong app's routes — check `Get-NetTCPConnection -LocalPort 3000 -State Listen` and the process command line before debugging a surprising `404`. `inventory-management-system/`, `db-api/` and `postgres/` read their port from `.env`; `postgres/` uses `APP_PORT` rather than `PORT`, so a shared shell `$env:PORT` does not move it.
- **`postgres/` is a real Sequelize app now, but its only route is a stub.** `POST /api/v1/auth/signup` returns `200 {"status":"success","message":"User signed up successfully"}` and writes nothing; the `User` model exists but no handler imports it. Making signup real needs password hashing (`bcrypt`/`argon2`), which is a new dependency and therefore needs a decision — do not start storing plaintext passwords to avoid the question. `GET /` deliberately returns the same `404` as any unknown path; there is no health route.
- **`postgres/` middleware order is load-bearing.** `express.json()` first, then `app.use("/api/v1/auth", authRouter)`, then the path-less `app.use((req, res) => …)` 404, then the four-argument error handler. A catch-all 404 registered above the router swallows every request — that bug was in the original file — and `app.use("*")` throws outright in Express 5 (`Missing parameter name at index 1: *`), so the app never reached `app.listen`. Never reintroduce `"*"` as a path here.
- **`postgres/` error handler mirrors `node_learning`:** `error.type === "entity.parse.failed"` becomes `400 {"status":"fail","message":"Invalid JSON body"}`, anything else is logged and becomes `500` without details. The `next` parameter of that handler is intentionally unused and is allowed by the `no-unused-vars` entry-point list.
- **`db-api` needs its table before it can serve.** `schema.sql` is applied by hand with `psql`; the app never runs it. If the table is missing, every route fails and the error middleware returns `500 {"message":"Internal server error"}`. A wrong `DATABASE_URL` or a stopped PostgreSQL service looks the same, because the pool connects lazily on the first query rather than at startup.
- **`db-api` status codes are the REST-standard ones**, unlike the Mongo app: a non-integer id returns `400 {"message":"Invalid book id"}`, and a real id with no row returns `404 {"message":"Book not found"}` from `GET`, `PATCH` and `DELETE`. `DELETE` decides with `rowCount`. Do not copy inventory's `400`-for-missing behaviour into it, or the reverse.
- **`db-api` `PATCH` only understands `title` and `author`.** Other keys are ignored, and a body with neither returns `400 {"message":"No fields to update"}`. Empty or whitespace strings are rejected with the same `{"message":"Validation failed","errors":{...}}` shape as `POST`.
- **`db-api` ids come from a Postgres sequence.** They keep increasing after deletes and are never reused, so the three seed rows are usually `1`–`3` but a later row can jump. Do not assume `MAX(id) + 1` in code or tests.
- **`db-api` data is real and persistent.** `new_db` survives restarts, and the walkthrough deliberately leaves one row titled `Persisted Book` so the restart check has something to find. Delete it through `DELETE /books/:id` if you want a clean table; do not drop the table to tidy up.
- **`node_learning` keeps its books in memory.** Restarting the server restores the four seeded books and resets the id counter. New books get numeric ids (`nextId++`), so ids are not UUIDs and are not stable across restarts.
- **`node_learning` validation rules:** `POST /books` requires non-empty string `title` and `author`; `year` is optional but must be an integer. `PATCH /books/:id` only understands `title`, `author` and `year`, ignores other keys, and returns `400 {"message":"No fields to update"}` when none of those are sent. Unknown fields on `POST` are dropped.
- **`GET /books?author=` is an exact, case-insensitive match** on the whole author name, not a substring search. An empty value returns `400`, and repeated `author` parameters (which arrive as an array) also return `400`. Do not change it to a fuzzy search without deciding that deliberately.
- **`DELETE /books/:id` returns `204` with no body.** Do not add a JSON message to it; a `204` must not carry a body. `client.js` handles this by reading the response as text and only calling `JSON.parse` when the text is non-empty.
- Malformed JSON in `node_learning` reaches the error handler as `error.type === "entity.parse.failed"` and returns `400 {"message":"Invalid JSON body"}`. Any other unexpected error is logged and returns `500 {"message":"Internal server error"}`.
- The root `.gitignore` ignores the root `node_modules/`, but `node_learning/node_modules/` is **already committed** upstream (588 tracked files) and `inventory-management-system/` has its own `.gitignore`. Adding a root ignore rule does not untrack files that are already in the index, so never `git add` a `node_modules` tree. Commit the root `package-lock.json` with the lint tooling change so installs stay reproducible.
- **`classwork/` was deleted on purpose** and no longer exists on disk or in the tree. Do not recreate it or restore it from history unless asked; the product API it held is not part of this repository's scope any more.
- Root `npm install` installs ESLint only (~80 packages, all devDependencies). It does not install the apps' runtime dependencies; each sub-project still needs its own `npm install`.

## Mandatory Guardrails & Security

- **Credentials & Secrets:** Never look at, expose, or log database passwords, connection strings, or sensitive credentials without explicit permission.
- **Git Commits:** Do not include co-authors in git commit messages or trailers (e.g., no `Co-authored-by:` lines). Use plain words, not jargon — see **Conventions**.
- **Documentation in every commit (mandatory):** Every commit must review and update **both** `README.md` and this `AGENTS.md` so they match the code being committed. A change to routes, endpoints, request/response shapes, scripts, ports, environment variables, dependencies, project structure, or known issues is never complete until both files say so. If a file genuinely needs no change, state that explicitly in the commit message or hand-off. Do not leave documentation updates for a later commit.
- **Code Integrity:** Always ensure `npm run type-check` (in `inventory-management-system/`, `db-api/` and `postgres/`) or `node --check` (in `node_learning/`) and tests pass before completing a task.
- **Dependencies:** Do not introduce new third-party packages without explicit permission.

## Before Finishing Work

- Re-read `README.md` and `AGENTS.md` and update both to reflect the work being committed (see **Documentation in every commit** above). `README.md` is the user-facing description of setup and endpoints; `AGENTS.md` is the agent-facing record of state, conventions, and pitfalls. Keep them consistent with each other.
- Run `npm run lint` from the repo root and resolve new reports (or explain why a rule is intentionally disabled).
- Run the server and confirm it starts if you changed startup or routing code. For `node_learning`, also run `npm run client` against it and confirm every check passes. For `db-api`, run `npm run client`, restart the server, then run `npm run client:persistence`.
- Remove debugging `console.log` output that is not intentional.
- Do not commit secrets, the MongoDB connection string, or the Postgres connection string.
