const express = require('express');
const router = express.Router();
const promotionController = require('../controllers/promotionController');
const authMiddleware = require('../middlewares/authMiddleware');

// Phân luồng:
router.get('/', promotionController.getPromotions);

// Áp dụng mã khuyến mãi cho đơn hàng
router.post('/apply', promotionController.applyPromotion);

// CRUD dành cho Admin
router.get('/all', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, promotionController.getAllPromotionsAdmin);
router.post('/', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, promotionController.createPromotion);
router.put('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, promotionController.updatePromotion);
router.delete('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, promotionController.deletePromotion);

module.exports = router;