const { Router } = require('express');
const controller = require('../controllers/analytics.controller');
const { monthQuery, yearQuery } = require('../validators/common.validators');
const validate = require('../middleware/validate.middleware');
const { protect } = require('../middleware/auth.middleware');

const router = Router();
router.use(protect);

router.get('/monthly', [yearQuery], validate, controller.monthly);
router.get('/categories', [yearQuery, monthQuery], validate, controller.categories);

module.exports = router;
