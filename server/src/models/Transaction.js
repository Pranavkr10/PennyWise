const mongoose = require('mongoose');
const toJSON = require('../utils/toJSON');
const { TRANSACTION_TYPES } = require('../config/constants');

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: TRANSACTION_TYPES, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: String, required: true, trim: true },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    date: { type: Date, required: true },
  },
  { timestamps: true },
);

transactionSchema.plugin(toJSON);

// Every list/aggregation query starts with { userId, date range }.
transactionSchema.index({ userId: 1, date: -1 });
// Budget alert lookups: one user's spend in one category for one month.
transactionSchema.index({ userId: 1, type: 1, category: 1, date: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
