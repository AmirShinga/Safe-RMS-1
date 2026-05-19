const express = require('express');
const router = express.Router();
const { auth, roleCheck } = require('../middleware/auth');
const { validate, schemas } = require('./controllers/validate');
const dishesCtrl = require('./controllers/dishesController');

router.get('/', dishesCtrl.getAll);
router.get('/category/:cat', dishesCtrl.getByCategory);
router.post('/', auth, roleCheck('staff', 'admin'), dishesCtrl.upload, validate(schemas.createDish), dishesCtrl.create);
router.put('/:id', auth, roleCheck('staff', 'admin'), dishesCtrl.upload, dishesCtrl.update);
router.patch('/:id/stock', auth, roleCheck('staff', 'admin'), validate(schemas.updateStock), dishesCtrl.updateStock);
router.delete('/:id', auth, roleCheck('staff', 'admin'), dishesCtrl.remove);

module.exports = router;
