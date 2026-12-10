const { body } = require('express-validator');
const { EXPENSE_CATEGORIES } = require('../config/constants');
const { idParam, moneyBody, monthRule, yearRule, monthQuery, yearQuery } = require('./common.validators');

const monthlyLimit = moneyBody('monthlyLimit', 'Monthly limit');

module.exports = {
  listRules: [monthQuery, yearQuery],
  createRules: [
    body('category').isIn(EXPENSE_CATEGORIES).withMessage('Choose a valid expense category'),
    monthlyLimit,
    monthRule(body('month')),
    yearRule(body('year')),
  ],
  updateRules: [idParam, monthlyLimit],
  idRules: [idParam],
};
