const { body, param, validationResult } = require("express-validator");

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

// POST has no id and no existing document, so the body rules are the whole check.
const createBookValidation = bookBodyValidation;

// Shared id rule for the routes that address one book by :id.
const idValidation = [param("id").isMongoId().withMessage("Invalid book ID")];

// PUT replaces the whole document, so it needs every body rule above plus a
// usable id in the path.
const updateBookValidation = [...idValidation, ...bookBodyValidation];

// Runs after either chain above and stops the request when it failed. The
// response matches the Mongoose ValidationError branch in index.js.
const handleValidationErrors = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  return res.status(400).json({
    message: "Validation failed",
    errors: Object.fromEntries(
      result.array().map((error) => [error.path, error.msg]),
    ),
  });
};

module.exports = {
  createBookValidation,
  updateBookValidation,
  handleValidationErrors,
  idValidation,
};
