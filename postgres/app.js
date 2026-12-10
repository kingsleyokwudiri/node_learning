require("dotenv").config({ path: `${process.cwd()}/.env` });
const express = require("express");
const authRouter = require("./routes/authRoute");

const app = express();

app.use(express.json());

app.use("*", (req, res, next) => {
  res.status(404).json({
    status: "fail",
    message: "Route not found",
  });
});

app.get("/", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Welcome to the Postgres API",
  });
});

app.use("/api/v1/auth", authRouter);

app.listen(process.env.APP_PORT || 3000, () => {
  console.log("Server is running on port " + (process.env.APP_PORT || 3000));
});
