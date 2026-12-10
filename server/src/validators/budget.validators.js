const { body } = require('express-validator');
const { EXPENSE_CATEGORIES } = require('../config/constants');
const { idParam, monthQuery, yearQuery } = require('./common.validators');

const monthlyLimit = body('monthlyLimit')
  .isFloat({ gt: 0, max: 1_000_000_000 })
  .withMessage('Monthly limit must be a positive number')
  .toFloat();

const createRules = [
  body('category').isIn(EXPENSE_CATEGORIES).withMessage('Choose a valid expense category'),
  monthlyLimit,
  body('month').isInt({ min: 1, max: 12 }).withMessage('month must be between 1 and 12').toInt(),
  body('year')
    .isInt({ min: 2000, max: 2100 })
    .withMessage('year must be between 2000 and 2100')
    .toInt(),
];

module.exports = {
  listRules: [monthQuery, yearQuery],
  createRules,
  updateRules: [idParam, monthlyLimit],
  idRules: [idParam],
};
