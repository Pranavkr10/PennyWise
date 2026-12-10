const { param, query, body } = require('express-validator');
const { isValidRupees, MAX_RUPEES } = require('../utils/money');
const { YEAR_MIN, YEAR_MAX } = require('../config/constants');

const idParam = param('id').isMongoId().withMessage('Invalid id');

/** Same money rule everywhere: positive, ≤ 2 decimals, ≤ MAX_RUPEES. */
const moneyBody = (field, label) =>
  body(field)
    .custom(isValidRupees)
    .withMessage(`${label} must be a positive amount up to ₹${MAX_RUPEES.toLocaleString('en-IN')} with at most 2 decimals`)
    .toFloat();

const monthRule = (chain) =>
  chain.isInt({ min: 1, max: 12 }).withMessage('month must be between 1 and 12').toInt();

const yearRule = (chain) =>
  chain
    .isInt({ min: YEAR_MIN, max: YEAR_MAX })
    .withMessage(`year must be between ${YEAR_MIN} and ${YEAR_MAX}`)
    .toInt();

const monthQuery = monthRule(query('month').optional());
const yearQuery = yearRule(query('year').optional());

module.exports = { idParam, moneyBody, monthRule, yearRule, monthQuery, yearQuery };
