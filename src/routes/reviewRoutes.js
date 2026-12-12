const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const authMiddleware = require('../middlewares/authMiddleware');

// Lấy danh sách đánh giá của một bộ phim theo movieId
router.get('/movie/:movieId', reviewController.getReviewsByMovie);

// Lấy tất cả đánh giá (Admin)
router.get('/', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, reviewController.getAllReviews);

// Tạo đánh giá cho một bộ phim (yêu cầu xác thực người dùng)
router.post('/', authMiddleware.xacThucToken, reviewController.createReview);
router.post('/create', authMiddleware.xacThucToken, reviewController.createReview);

// Cập nhật đánh giá (chỉ chủ đánh giá hoặc admin)
router.put('/:id', authMiddleware.xacThucToken, reviewController.updateReview);

// Xóa đánh giá (chỉ chủ đánh giá hoặc admin)
router.delete('/:id', authMiddleware.xacThucToken, reviewController.deleteReview);

module.exports = router;
