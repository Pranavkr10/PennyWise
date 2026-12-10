const mongoose = require('mongoose');
const toJSON = require('../utils/toJSON');
const moneyField = require('./moneyField');
const { fromPaise } = require('../utils/money');
const { TRANSACTION_TYPES, CATEGORIES, ALL_CATEGORIES, DATE_MIN, DATE_MAX } = require('../config/constants');

/*
 * The schema enforces the same rules as the API validators, so a write that
 * bypasses HTTP (a script, a service, a future endpoint) still can't store an
 * unknown category, a fractional paisa or an out-of-range date.
 * Updates go through document.save() so the cross-field category check runs.
 */
const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    type: { type: String, enum: TRANSACTION_TYPES, required: true },
    amountPaise: moneyField('Amount'),
    category: {
      type: String,
      required: true,
      trim: true,
      enum: ALL_CATEGORIES,
      validate: {
        validator(value) {
          return (CATEGORIES[this.type] || []).includes(value);
        },
        message: 'Category is not valid for this transaction type',
      },
    },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    date: {
      type: Date,
      required: true,
      min: [DATE_MIN, 'Date must be in or after the year 2000'],
      max: [DATE_MAX, 'Date must be in or before the year 2100'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.amount = fromPaise(ret.amountPaise);
        delete ret.amountPaise;
        return ret;
      },
    },
  },
);

transactionSchema.plugin(toJSON);

// List + dashboard month totals + monthly trend: { userId, date range }.
transactionSchema.index({ userId: 1, date: -1 });
// Expense-only aggregations (category split, spend by category): { userId, type, date range }.
transactionSchema.index({ userId: 1, type: 1, date: -1 });
// Budget alert: one user's spend in one category for one month.
transactionSchema.index({ userId: 1, type: 1, category: 1, date: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
