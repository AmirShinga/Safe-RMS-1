const express = require('express');
const router = express.Router();
const { auth, roleCheck } = require('../middleware/auth');
const { validate, schemas } = require('./controllers/validate');
const walletCtrl = require('./controllers/walletController');

router.get('/balance', auth, walletCtrl.getBalance);
router.get('/transactions', auth, walletCtrl.getTransactions);
router.post('/credit', auth, roleCheck('staff', 'admin'), validate(schemas.creditWallet), walletCtrl.credit);
router.post('/withdraw', auth, roleCheck('staff', 'admin'), validate(schemas.creditWallet), walletCtrl.withdraw);

module.exports = router;
