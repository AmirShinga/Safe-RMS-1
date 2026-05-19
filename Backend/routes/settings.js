const express = require('express');
const router = express.Router();
const { auth, roleCheck } = require('../middleware/auth');
const { validate, schemas } = require('./controllers/validate');
const settingsCtrl = require('./controllers/settingsController');

router.get('/business-status', settingsCtrl.getBusinessStatus);
router.post('/business-toggle', auth, roleCheck('staff', 'admin'), validate(schemas.businessToggle), settingsCtrl.toggleBusiness);

module.exports = router;
