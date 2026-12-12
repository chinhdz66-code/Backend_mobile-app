const express = require('express');
const router = express.Router();
const showtimeController = require('../controllers/showtimeController');
const authMiddleware = require('../middlewares/authMiddleware');

//Phân luồng:

// lấy danh sách suất chiếu theo movieId, cinemaId và date
router.get('/', showtimeController.getShowtimes);

// thống kê tỷ lệ lấp đầy ghế (chỉ Admin)
router.get('/occupancy', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, showtimeController.getOccupancy);

// Lấy tất cả suất chiếu (Admin)
router.get('/all', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, showtimeController.getAllShowtimesAdmin);

// Lấy danh sách phòng kèm tên rạp (phục vụ dropdown chọn phòng ở trang quản trị)
router.get('/rooms', showtimeController.getRooms);

// lấy sơ đồ ghế theo showtimeId
router.get('/:showtimeId/seats', showtimeController.getSeatsByShowtime);

// CRUD dành cho Admin
router.post('/', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, showtimeController.createShowtime);
router.put('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, showtimeController.updateShowtime);
router.delete('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, showtimeController.deleteShowtime);

module.exports = router;
