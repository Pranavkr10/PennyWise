const { Router } = require('express');
const controller = require('../controllers/dashboard.controller');
const { monthQuery, yearQuery } = require('../validators/common.validators');
const validate = require('../middleware/validate.middleware');
const { protect } = require('../middleware/auth.middleware');

const router = Router();

router.get('/summary', protect, [monthQuery, yearQuery], validate, controller.summary);

module.exports = router;
