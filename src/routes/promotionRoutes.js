const express = require('express');
const router = express.Router();
const promotionController = require('../controllers/promotionController');

// Phân luồng:
router.get('/', promotionController.getPromotions);

// Áp dụng mã khuyến mãi cho đơn hàng
router.post('/apply', promotionController.applyPromotion);

module.exports = router;