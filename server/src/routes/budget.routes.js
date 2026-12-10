const { Router } = require('express');
const controller = require('../controllers/budget.controller');
const rules = require('../validators/budget.validators');
const validate = require('../middleware/validate.middleware');
const { protect } = require('../middleware/auth.middleware');

const router = Router();
router.use(protect);

router.get('/', rules.listRules, validate, controller.list);
router.post('/', rules.createRules, validate, controller.create);
router.put('/:id', rules.updateRules, validate, controller.update);
router.delete('/:id', rules.idRules, validate, controller.remove);

module.exports = router;
