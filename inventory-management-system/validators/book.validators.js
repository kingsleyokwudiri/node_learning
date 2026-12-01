const { body, param } = require("express-validator");

// Field rules shared by POST /books and PUT /books/:id. The limits mirror the
// schema in models/book.model.js, so change the schema and this list together.
const bookBodyValidation = [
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
];

// PUT replaces the whole document, so it needs every body rule above plus a
// usable id in the path.
const updateBookValidation = [
  param("id").isMongoId().withMessage("Invalid book ID"),
  ...bookBodyValidation,
];

module.exports = {
  createBookValidation: bookBodyValidation,
  updateBookValidation,
};
