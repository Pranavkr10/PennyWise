const { matchedData } = require('express-validator');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken } = require('../utils/tokens');

async function register(req, res) {
  const { name, email, password } = matchedData(req, { locations: ['body'] });

  if (await User.exists({ email })) {
    throw new AppError(409, 'An account with this email already exists', [
      { field: 'email', message: 'An account with this email already exists' },
    ]);
  }

  const user = await User.create({ name, email, password });
  res.status(201).json({ success: true, data: { token: signToken(user.id), user } });
}

async function login(req, res) {
  const { email, password } = matchedData(req, { locations: ['body'] });

  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password: don't reveal which accounts exist.
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError(401, 'Invalid email or password');
  }

  res.json({ success: true, data: { token: signToken(user.id), user } });
}

async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new AppError(401, 'Invalid or expired token');
  res.json({ success: true, data: { user } });
}

module.exports = { register, login, me };
