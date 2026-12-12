const express = require('express');
const router = express.Router();
const snackController = require('../controllers/snackController');
const authMiddleware = require('../middlewares/authMiddleware');

// Lấy danh sách các món bắp nước
router.get('/', snackController.getSnacks);

// CRUD dành cho Admin
router.post('/', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, snackController.createSnack);
router.put('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, snackController.updateSnack);
router.delete('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, snackController.deleteSnack);

module.exports = router;
