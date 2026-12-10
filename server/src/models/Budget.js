const mongoose = require('mongoose');
const toJSON = require('../utils/toJSON');
const moneyField = require('./moneyField');
const { fromPaise } = require('../utils/money');
const { EXPENSE_CATEGORIES, YEAR_MIN, YEAR_MAX } = require('../config/constants');

const integer = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

const budgetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    category: { type: String, required: true, trim: true, enum: EXPENSE_CATEGORIES, immutable: true },
    monthlyLimitPaise: moneyField('Monthly limit'),
    month: { type: Number, required: true, min: 1, max: 12, validate: integer, immutable: true },
    year: { type: Number, required: true, min: YEAR_MIN, max: YEAR_MAX, validate: integer, immutable: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.monthlyLimit = fromPaise(ret.monthlyLimitPaise);
        delete ret.monthlyLimitPaise;
        return ret;
      },
    },
  },
);

budgetSchema.plugin(toJSON);

// One budget per user, category and month, enforced by the database.
budgetSchema.index({ userId: 1, category: 1, month: 1, year: 1 }, { unique: true });

module.exports = mongoose.model('Budget', budgetSchema);
