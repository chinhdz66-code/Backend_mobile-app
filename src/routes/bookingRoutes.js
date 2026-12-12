const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const authMiddleware = require('../middlewares/authMiddleware');

//Phân luồng:

// Webhook PayOS 
router.post('/webhook', bookingController.handlePayOSWebhook);

// Tạo đơn đặt vé mới
router.post('/', authMiddleware.xacThucToken, bookingController.createBooking);

// Lấy danh sách vé của tôi 
router.get('/my-tickets', authMiddleware.xacThucToken, bookingController.getMyTickets);

// Thống kê doanh thu theo phim (chỉ Admin)
router.get('/revenue', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, bookingController.getRevenueByMovie);

// Lấy tất cả đơn đặt vé (chỉ Admin, filter trạng thái + phân trang)
router.get('/all', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, bookingController.getAllBookings);

// Lấy chi tiết 1 vé / kiểm tra trạng thái thanh toán
router.get('/:id', authMiddleware.xacThucToken, bookingController.getBookingById);

// Khách tự hủy đơn đang chờ thanh toán
router.put('/:id/cancel', authMiddleware.xacThucToken, bookingController.cancelBooking);

// Admin hủy đơn đang chờ thanh toán (dùng cho web admin)
router.delete('/:id/cancel', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, bookingController.cancelBookingAdmin);

module.exports = router;