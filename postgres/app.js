const express = require("express");

const app = express();

// for JSON request body parsing
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Hello, World!" });
});

// Unknown paths return JSON instead of Express's default HTML page.
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// `next` is unused but required: Express only treats 4-arg middleware as an
// error handler.
app.use((error, req, res, next) => {
  console.error(error.message);
  res.status(500).json({ message: "Internal server error" });
});

const PORT = process.env.PORT || 3000;

// Only listen when run directly, so a test can require the app without
// opening a port.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
