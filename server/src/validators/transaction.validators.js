const { body, query } = require('express-validator');
const {
  TRANSACTION_TYPES,
  CATEGORIES,
  YEAR_MIN,
  YEAR_MAX,
  DESCRIPTION_MAX,
} = require('../config/constants');
const { idParam, moneyBody } = require('./common.validators');

const inSupportedYears = (value) => {
  const year = new Date(value).getUTCFullYear();
  return year >= YEAR_MIN && year <= YEAR_MAX;
};

const transactionBody = [
  body('type')
    .isIn(TRANSACTION_TYPES)
    .withMessage(`type must be one of: ${TRANSACTION_TYPES.join(', ')}`),
  moneyBody('amount', 'Amount'),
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
    .custom(inSupportedYears)
    .withMessage(`Date must be between the years ${YEAR_MIN} and ${YEAR_MAX}`)
    .toDate(),
  body('description')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Description must be text')
    .trim()
    .isLength({ max: DESCRIPTION_MAX })
    .withMessage(`Description must be at most ${DESCRIPTION_MAX} characters`),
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
