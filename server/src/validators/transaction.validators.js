const { body, query } = require('express-validator');
const { TRANSACTION_TYPES, CATEGORIES } = require('../config/constants');
const { idParam } = require('./common.validators');

const MAX_AMOUNT = 1_000_000_000;

const transactionBody = [
  body('type')
    .isIn(TRANSACTION_TYPES)
    .withMessage(`type must be one of: ${TRANSACTION_TYPES.join(', ')}`),
  body('amount')
    .isFloat({ gt: 0, max: MAX_AMOUNT })
    .withMessage('Amount must be a positive number')
    .bail()
    .custom((value) => /^\d+(\.\d{1,2})?$/.test(String(value)))
    .withMessage('Amount can have at most 2 decimal places')
    .toFloat(),
  body('category')
    .isString()
    .withMessage('Category is required')
    .trim()
    .notEmpty()
    .withMessage('Category is required')
    .bail()
    .custom((value, { req }) => (CATEGORIES[req.body.type] || []).includes(value))
    .withMessage('Category is not valid for this transaction type'),
  body('date')
    .isISO8601({ strict: true })
    .withMessage('Date must be a valid date (YYYY-MM-DD)')
    .bail()
    .custom((value) => {
      const year = new Date(value).getUTCFullYear();
      return year >= 2000 && year <= 2100;
    })
    .withMessage('Date must be between the years 2000 and 2100')
    .toDate(),
  body('description')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Description must be text')
    .trim()
    .isLength({ max: 200 })
    .withMessage('Description must be at most 200 characters'),
];

const listRules = [
  query('type').optional().isIn(TRANSACTION_TYPES).withMessage('Invalid type filter'),
  query('category').optional().isString().trim().isLength({ max: 40 }),
  query('from').optional().isISO8601({ strict: true }).withMessage('Invalid from date').toDate(),
  query('to').optional().isISO8601({ strict: true }).withMessage('Invalid to date').toDate(),
  query('q').optional().isString().trim().isLength({ max: 100 }),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be >= 1').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be 1–100').toInt(),
];

module.exports = {
  createRules: transactionBody,
  updateRules: [idParam, ...transactionBody],
  listRules,
  idRules: [idParam],
};
