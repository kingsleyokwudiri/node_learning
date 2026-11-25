const path = require("path");
const { Pool } = require("pg");

// Load .env before anything reads process.env, and resolve it from __dirname so
// `node server.js` works from any working directory.
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

if (!process.env.DATABASE_URL) {
  console.error(
    "DATABASE_URL is missing. Copy .env.example to .env and set it.",
  );
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

module.exports = {
  pool,
  // Always pass values through `params`; never build SQL by string concatenation.
  query: (text, params) => pool.query(text, params),
};
