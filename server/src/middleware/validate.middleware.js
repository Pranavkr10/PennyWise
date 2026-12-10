const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/** Runs after an express-validator chain and turns failures into a 400. */
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array({ onlyFirstError: true }).map((err) => ({
    field: err.path,
    message: err.msg,
  }));
  next(new AppError(400, errors[0].message, errors));
}

module.exports = validate;
