const express = require('express');
const router = express.Router();
const { auth, roleCheck } = require('../middleware/auth');
const { validate, schemas } = require('./controllers/validate');
const authCtrl = require('./controllers/authController');

router.post('/login', validate(schemas.login), authCtrl.login);
router.post('/register', validate(schemas.register), authCtrl.register);
router.post('/register/bulk', auth, roleCheck('staff', 'owner', 'admin'), validate(schemas.registerBulk), authCtrl.registerBulk);
router.post('/forgot-password', validate(schemas.forgotPassword), authCtrl.forgotPassword);
router.post('/reset-password/:token', validate(schemas.resetPassword), authCtrl.resetPassword);
router.post('/change-password', auth, validate(schemas.changePassword), authCtrl.changePassword);

module.exports = router;
