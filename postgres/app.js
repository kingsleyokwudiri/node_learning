const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

const express = require("express");
const authRouter = require("./routes/authRoute");

const app = express();

app.use(express.json());

app.use("/api/v1/auth", authRouter);

app.use((req, res) => {
  res.status(404).json({
    status: "fail",
    message: "Route not found",
  });
});

app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      status: "fail",
      message: "Invalid JSON body",
    });
  }

  console.error(error);
  return res.status(500).json({
    status: "fail",
    message: "Internal server error",
  });
});

if (require.main === module) {
  const port = process.env.APP_PORT || 3000;

  app.listen(port, () => {
    console.log("Server is running on port " + port);
  });
}

module.exports = app;
