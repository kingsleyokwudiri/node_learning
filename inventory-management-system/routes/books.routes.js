const express = require("express");
const BookModel = require("../models/book.model");

const { body, validationResult } = require("express-validator");

const router = express.Router();

// Mounted at /books, so "/" here is /books.
// The chains run before the handler: a request that fails them never reaches
// BookModel.create. Limits mirror the schema in models/book.model.js.
router.post(
  "/",
  [
    body("bookName")
      .trim()
      .notEmpty()
      .withMessage("Book name is required")
      .bail()
      .isLength({ min: 5, max: 100 })
      .withMessage("Book name must be between 5 and 100 characters"),
    body("author").trim().notEmpty().withMessage("Author is required"),
    body("countInStock")
      .notEmpty()
      .withMessage("Stock count is required")
      .bail()
      .isInt({ min: 1, max: 255 })
      .withMessage("Stock count must be between 1 and 255"),
    body("price")
      .notEmpty()
      .withMessage("Price is required")
      .bail()
      .isFloat({ min: 1, max: 10000 })
      .withMessage("Price must be between 1 and 10000"),
    body("image")
      .optional({ values: "falsy" })
      .trim()
      .isURL({ protocols: ["http", "https"], require_protocol: true })
      .withMessage("Image must be a valid http(s) URL"),
  ],
  async (req, res) => {
    const result = validationResult(req);
    if (!result.isEmpty()) {
      // Same shape as the Mongoose ValidationError branch in index.js.
      return res.status(400).json({
        message: "Validation failed",
        errors: Object.fromEntries(
          result.array().map((error) => [error.path, error.msg]),
        ),
      });
    }

    try {
      const newBook = await BookModel.create(req.body);
      res.status(201).json(newBook);
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  },
);

router.get("/", async (req, res) => {
  try {
    const bookList = await BookModel.find();
    res.status(200).send(bookList);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// :id is a route parameter
router.get("/:id", async (req, res) => {
  try {
    const book = await BookModel.findById(req.params.id);
    if (!book) {
      return res.status(400).json({ message: "Book not found" });
    }
    res.status(200).json(book);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const deletedBook = await BookModel.findByIdAndDelete(id);
    if (!deletedBook) {
      return res.status(400).json({ message: "Book not found" });
    }
    res.status(200).json({ message: "Book deleted successfully" });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT replaces the whole document, so the same chains as POST apply here:
// all four required fields must be present and valid. Limits mirror the
// schema in models/book.model.js — change the schema, POST and PUT together.
router.put(
  "/:id",
  [
    param("id").isMongoId().withMessage("Invalid book ID"),
    body("bookName")
      .trim()
      .notEmpty()
      .withMessage("Book name is required")
      .bail()
      .isLength({ min: 5, max: 100 })
      .withMessage("Book name must be between 5 and 100 characters"),
    body("author").trim().notEmpty().withMessage("Author is required"),
    body("countInStock")
      .notEmpty()
      .withMessage("Stock count is required")
      .bail()
      .isInt({ min: 1, max: 255 })
      .withMessage("Stock count must be between 1 and 255"),
    body("price")
      .notEmpty()
      .withMessage("Price is required")
      .bail()
      .isFloat({ min: 1, max: 10000 })
      .withMessage("Price must be between 1 and 10000"),
    body("image")
      .optional({ values: "falsy" })
      .trim()
      .isURL({ protocols: ["http", "https"], require_protocol: true })
      .withMessage("Image must be a valid http(s) URL"),
  ],
  async (req, res) => {
    const result = validationResult(req);
    if (!result.isEmpty()) {
      return res.status(400).json({
        message: "Validation failed",
        errors: Object.fromEntries(
          result.array().map((error) => [error.path, error.msg]),
        ),
      });
    }

    try {
      const { id } = req.params;
      // runValidators keeps the schema limits as the second line of defence,
      // since findByIdAndUpdate skips them by default.
      const updatedBook = await BookModel.findByIdAndUpdate(id, req.body, {
        returnDocument: "after",
        runValidators: true,
      });
      if (!updatedBook) {
        return res.status(400).json({ message: "Book not found" });
      }
      res
        .status(200)
        .json({ message: "Book updated successfully", updatedBook });
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  },
);

module.exports = router;
