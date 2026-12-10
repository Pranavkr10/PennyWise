const { Router } = require('express');
const controller = require('../controllers/auth.controller');
const { registerRules, loginRules } = require('../validators/auth.validators');
const validate = require('../middleware/validate.middleware');
const { protect } = require('../middleware/auth.middleware');
const { createAuthLimiters } = require('../middleware/rateLimit.middleware');

const router = Router();
const limit = createAuthLimiters();

router.post('/register', limit.register, registerRules, validate, controller.register);
router.post('/login', limit.login, loginRules, validate, controller.login);
router.post('/logout', controller.logout);
router.get('/me', protect, controller.me);

module.exports = router;
