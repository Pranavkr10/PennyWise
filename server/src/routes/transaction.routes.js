const { Router } = require('express');
const controller = require('../controllers/transaction.controller');
const rules = require('../validators/transaction.validators');
const validate = require('../middleware/validate.middleware');
const { protect } = require('../middleware/auth.middleware');

const router = Router();
router.use(protect);

router.get('/', rules.listRules, validate, controller.list);
router.post('/', rules.createRules, validate, controller.create);
router.get('/:id', rules.idRules, validate, controller.getOne);
router.put('/:id', rules.updateRules, validate, controller.update);
router.delete('/:id', rules.idRules, validate, controller.remove);

module.exports = router;
