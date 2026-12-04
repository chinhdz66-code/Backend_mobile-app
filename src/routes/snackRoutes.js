const express = require('express');
const router = express.Router();
const snackController = require('../controllers/snackController');

router.get('/', snackController.getSnacks);

module.exports = router;