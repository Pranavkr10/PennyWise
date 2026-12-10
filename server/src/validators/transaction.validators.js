const { body, query } = require('express-validator');
const { TRANSACTION_TYPES, CATEGORIES, DESCRIPTION_MAX } = require('../config/constants');
const { idParam, moneyBody, calendarDate } = require('./common.validators');
const { parseCalendarDate } = require('../utils/dates');

/** "from" as a Date, whether or not its sanitiser has already run. */
const fromFilter = (req) =>
  req.query.from instanceof Date ? req.query.from : parseCalendarDate(req.query.from);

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
  calendarDate(body('date'), 'Date'),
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
  calendarDate(query('from').optional(), 'from'),
  calendarDate(query('to').optional(), 'to')
    .custom((to, { req }) => {
      const from = fromFilter(req);
      return !from || from <= to; // an invalid "from" is reported by its own rule
    })
    .withMessage('to must be on or after from'),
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
