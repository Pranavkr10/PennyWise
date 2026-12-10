const { MAX_PAISE } = require('../utils/money');

/** Schema definition for a required, positive, integer amount in paise. */
module.exports = function moneyField(label) {
  return {
    type: Number,
    required: true,
    min: [1, `${label} must be greater than 0`],
    max: [MAX_PAISE, `${label} is too large`],
    validate: { validator: Number.isInteger, message: `${label} must be a whole number of paise` },
  };
};
