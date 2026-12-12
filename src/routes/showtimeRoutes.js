const express = require('express');
const router = express.Router();
const showtimeController = require('../controllers/showtimeController');
const authMiddleware = require('../middlewares/authMiddleware');

//Phân luồng:

// lấy danh sách suất chiếu theo movieId, cinemaId và date
router.get('/', showtimeController.getShowtimes);

// thống kê tỷ lệ lấp đầy ghế (chỉ Admin)
router.get('/occupancy', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, showtimeController.getOccupancy);

// lấy sơ đồ ghế theo showtimeId
router.get('/:showtimeId/seats', showtimeController.getSeatsByShowtime);

module.exports = router;