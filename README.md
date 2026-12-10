# node_learning

A collection of small Node.js/Express practice projects. Each project is self-contained with its own `package.json` and `node_modules`, so install and run them from their own folder.

## Projects

| Folder                                                          | Stack                                                    | What it is                                                                                                  | Port                          |
| --------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------- |
| [`inventory-management-system/`](./inventory-management-system) | Express 5, Mongoose 9, dotenv, express-validator, i18next | Inventory API backed by MongoDB. CRUD over `/books` (`POST`, `GET`, `GET /:id`, `PUT /:id`, `DELETE /:id`). | `3000` (from `.env`)          |
| [`node_learning/`](./node_learning)                             | Express 5                                                | In-memory Books API with a client walkthrough script.                                                       | `3000` (override with `PORT`) |
| [`db-api/`](./db-api)                                           | Express 5, pg, dotenv                                    | Books API backed by PostgreSQL, with a client walkthrough that also checks data survives a restart.         | `3000` (from `.env`)          |
| [`postgres/`](./postgres)                                       | Express 5, Sequelize 6, pg, dotenv                       | Sequelize practice app: a migrated `users` table and a single `POST /api/v1/auth/signup` route.            | `3000` (override with `APP_PORT`) |

> All four projects default to port `3000`, so run one at a time. To run two, give one a different port, for example `PORT=3001 npm start` in `node_learning/` (PowerShell: `$env:PORT=3001; npm start`). In `postgres/` the variable is `APP_PORT`, not `PORT`.

## Linting (all projects)

ESLint is installed **once at the repository root** and checks every project. The root `package.json` is tooling only: it has no runtime dependencies and does not start any app.

```bash
npm install        # once, at the repo root
npm run lint       # report problems
npm run lint:fix   # fix what can be fixed automatically
```

The config is `eslint.config.mjs` (ESLint 10 flat config). It is ESM even though the projects are CommonJS, which is standard for ESLint 10. Open the repository root as your VS Code workspace folder so the ESLint extension uses the root install.

## Inventory management system

The main project, backed by MongoDB. `app.js` handles process concerns (dotenv, the `MONGODB_URI` check, `app.listen`, `mongoose.connect`); `index.js` builds the Express app and mounts the routers.

| File                                 | Holds                                                                                                                 |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `app.js`                             | Process concerns only: dotenv, the `MONGODB_URI` check, `app.listen`, `mongoose.connect`                              |
| `index.js`                           | `express.json()`, i18next setup and middleware, mounts `booksRouter` at `/books`, the JSON `404` handler, the error handler |
| `routes/books.routes.js`             | An `express.Router()` with the five book handlers                                                                     |
| `validators/book.validators.js`      | The `express-validator` chains shared by `POST /books` and `PUT /books/:id`                                           |
| `models/book.model.js`               | `bookSchema` and the `Book` model                                                                                     |
| `locales/en.json`, `locales/ar.json` | Translation strings, one file per language                                                                            |

```bash
cd inventory-management-system
npm install
cp .env.example .env     # then set MONGODB_URI
npm start                # or npm run dev (nodemon)
```

### Environment

`MONGODB_URI` is required — the app exits at startup if it is missing. `PORT` is optional and defaults to `3000`. `.env` is gitignored; never commit real credentials.

| Target        | `MONGODB_URI`                                                   | Notes                                                    |
| ------------- | --------------------------------------------------------------- | -------------------------------------------------------- |
| MongoDB Atlas | `mongodb+srv://<username>:<password>@<cluster-host>/<database>` | Needs outbound TCP 27017.                                |
| Local MongoDB | `mongodb://127.0.0.1:27017/inventory-management`                | Loopback only, so it works on networks that block 27017. |

If Atlas reports _"Could not connect to any servers… IP that isn't whitelisted"_ while `portquiz.net:80` connects but `portquiz.net:27017` times out, the network is blocking MongoDB ports. Install a local server instead:

```powershell
winget install --id MongoDB.Server --exact
```

The `MongoDB` Windows service listens on `127.0.0.1:27017`. Point `.env` at `mongodb://127.0.0.1:27017/inventory-management` and restart the app. Keep the default `bindIp` (loopback only) — there is no authentication. Check it with `Get-Service MongoDB` and `Test-NetConnection 127.0.0.1 -Port 27017`. The local database starts empty and is unrelated to Atlas data.

### Endpoints

| Method   | Path         | Description                                                                                                                                                                                                                        |
| -------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST`   | `/books`     | Creates a book from the JSON body. Requires `bookName` (5–100 characters), `author`, `countInStock` (1–255) and `price` (1–10000); `image` is optional and must be an http(s) URL. Returns `201` with the stored document. |
| `GET`    | `/books`     | Returns every book.                                                                                                                                                                                                                |
| `GET`    | `/books/:id` | Returns one book, or `400 {"message":"Book not found"}` when no book has that id.                                                                                                                                                  |
| `PUT`    | `/books/:id` | Replaces a book. The same four fields and limits as `POST` are required; `image` is optional. Returns `200` with the updated book.                                                                                                |
| `DELETE` | `/books/:id` | Deletes a book and returns `200` with `{"message":"Book deleted successfully"}`.                                                                                                                                                   |

```bash
curl http://localhost:3000/books
curl -X POST http://localhost:3000/books -H "Content-Type: application/json" \
  -d '{"bookName":"The Pragmatic Programmer","author":"Hunt & Thomas","countInStock":3,"price":39.95}'
curl -X DELETE http://localhost:3000/books/<ID>
```

Validation failures and malformed JSON return `400`, an unknown path or method returns `404`, and unexpected errors return `500`. A failed validation uses `{"message":"Validation failed","errors":{"<field>":"<message>"}}`. Note that a valid ObjectId with no matching book also returns `400 {"message":"Book not found"}` rather than `404`.

The `Book` schema requires `bookName`, `author`, `countInStock` and `price`; `image` is optional and `dateCreated` defaults to now. `POST` and `PUT` enforce the same limits with the chains in `validators/book.validators.js`, so change the schema and that file together. Mongoose strict mode drops keys that are not in the schema. `PUT` replaces the whole document, so all four required fields must be sent.

### Translations

`index.js` wires `i18next` with the `fs` backend and the HTTP middleware. Strings live in `locales/en.json` and `locales/ar.json`, with English as the fallback. The language comes from `Accept-Language`, and handlers can use `req.t("key")`. No route uses translations yet.

## Books API (`node_learning`)

An in-memory Express app: the books live in a JavaScript array, so restarting the server resets them. There is no database and no `.env`.

```bash
cd node_learning
npm install
npm start          # http://localhost:3000
npm run client     # in a second terminal: exercises every route
```

`PORT` overrides the default `3000`; `npm run dev` uses `node --watch`.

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

```bash
curl "http://localhost:3000/books?author=Robert%20C.%20Martin"
curl -X POST http://localhost:3000/books -H "Content-Type: application/json" \
  -d '{"title":"Refactoring","author":"Martin Fowler","year":1999}'
```

The `Book` class in `book.js` holds `id`, `title`, `author` and `year`; `describe()` returns `"<title> by <author> (<year>)"`, omitting the year when none was given. `client.js` is a manual walkthrough, not an automated test; it parses the body only when it is non-empty, so `DELETE`'s empty `204` is handled.

## Books API with PostgreSQL (`db-api`)

The PostgreSQL counterpart to `node_learning/`: same five routes over a `books` table, and the data survives a restart.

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

`DATABASE_URL` is required and `PORT` defaults to `3000`. The app exits at startup if `DATABASE_URL` is missing. The database must already exist — `schema.sql` creates the `books` table, not the database, and is not idempotent.

### Endpoints

| Method   | Path         | Description                                                                                                                                                         |
| -------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/books`     | Returns every book, ordered by `id`.                                                                                                                                |
| `GET`    | `/books/:id` | Returns one book, `404 {"message":"Book not found"}` for a missing id.                                                                                              |
| `POST`   | `/books`     | Creates a book from `title` and `author`. Returns `201` with the stored row, or `400 {"message":"Validation failed","errors":{...}}`.                               |
| `PATCH`  | `/books/:id` | Updates only the fields sent (`title`, `author`). Returns the updated row, `400 {"message":"No fields to update"}` when neither is sent, or `404` for a missing id. |
| `DELETE` | `/books/:id` | Deletes the book and returns `204` with no body, or `404` when no row matched.                                                                                      |

```bash
curl http://localhost:3000/books
curl -X POST http://localhost:3000/books -H "Content-Type: application/json" \
  -d '{"title":"The Pragmatic Programmer","author":"Hunt & Thomas"}'
```

An id that is not a positive integer returns `400 {"message":"Invalid book id"}`. Unknown paths return `404`, malformed JSON returns `400`, and unexpected errors return `500`.

### Proving the data is in the database

`npm run client` leaves one row titled `Persisted Book` behind. Restart the server and run `npm run client:persistence`; if it prints `PASS "Persisted Book" is still in Postgres after the restart`, the row came from PostgreSQL. A later `npm run client` clears leftover `Persisted Book` rows first.

## Postgres practice app (`postgres`)

A practice app for PostgreSQL through Sequelize, the ORM counterpart to `db-api/`. It has a `users` model, a migration that creates the table, and one route.

| File                        | Holds                                                                     |
| --------------------------- | ------------------------------------------------------------------------- |
| `app.js`                    | dotenv, `express.json()`, mounts `authRouter` at `/api/v1/auth`, JSON `404` and error handlers |
| `config/config.js`          | dotenv, plus the `development`/`test`/`production` connection blocks read from `DB_*` |
| `db/models/index.js`        | The only Sequelize instance; loads every model in `db/models/`            |
| `db/models/user.js`         | The `user` model over the `users` table, with soft deletes                |
| `db/migrations/`            | `create-user`, which creates `users` and its `userType` enum              |
| `controller/authController.js` | The `signup` handler                                                   |
| `routes/authRoute.js`       | `POST /api/v1/auth/signup`                                                |

```bash
cd postgres
npm install
cp .env.example .env        # then set DB_USERNAME, DB_PASSWORD and DB_NAME
npx sequelize-cli db:create
npx sequelize-cli db:migrate
npm start                   # http://localhost:3000
```

`APP_PORT` overrides the default `3000`. The connection comes from `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`, `DB_HOST`, `DB_PORT` and `DB_DIALECT`; `.env` is gitignored and `.env.example` documents every variable with placeholders. The app does not create the table itself — run the migration first, or every query fails.

### Endpoints

| Method | Path                    | Description                                                                                              |
| ------ | ----------------------- | -------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/v1/auth/signup`   | Returns `200 {"status":"success","message":"User signed up successfully"}`. It does not create a user yet. |

```bash
curl -X POST http://localhost:3000/api/v1/auth/signup -H "Content-Type: application/json" -d '{}'
```

Unknown paths and unsupported methods return `404 {"status":"fail","message":"Route not found"}`, malformed JSON returns `400 {"status":"fail","message":"Invalid JSON body"}`, and unexpected errors return `500`. `GET /` is not a health check — it returns the same `404`.

The model reads `db.models.user` (lowercase) and uses `paranoid: true`, so deleting a row sets `deletedAt` instead of removing it; `destroy({ force: true })` does remove it. `db-api/` remains the raw-`pg` PostgreSQL API, so do not treat the two folders as the same app.

## Notes

- Node's `--watch`/nodemon do not reload `.env`; restart after changing it.
- If a route suddenly returns `404` after you edited the code, check for a stale server still holding the port — the old process keeps serving the old routes.
- Each project's `package.json` lists its scripts (`start`, `dev`, `test`, and the walkthroughs).
