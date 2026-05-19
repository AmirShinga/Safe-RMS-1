const express = require('express');
const router = express.Router();
const { auth, roleCheck } = require('../middleware/auth');
const { validate, schemas } = require('./controllers/validate');
const feedbackCtrl = require('./controllers/feedbackController');

router.post('/', auth, roleCheck('student'), validate(schemas.feedback), feedbackCtrl.submit);
router.get('/', auth, roleCheck('staff', 'owner', 'admin'), feedbackCtrl.getAll);

module.exports = router;
