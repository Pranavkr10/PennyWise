const { body } = require('express-validator');

const email = body('email')
  .isString()
  .withMessage('Email is required')
  .trim()
  .isEmail()
  .withMessage('Enter a valid email address')
  .normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false })
  .isLength({ max: 254 });

const registerRules = [
  body('name')
    .isString()
    .withMessage('Name is required')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 60 })
    .withMessage('Name must be at most 60 characters'),
  email,
  body('password')
    .isString()
    .withMessage('Password is required')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be 8–128 characters')
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain a letter')
    .matches(/\d/)
    .withMessage('Password must contain a number'),
];

const loginRules = [
  email,
  body('password').isString().notEmpty().withMessage('Password is required'),
];

module.exports = { registerRules, loginRules };
