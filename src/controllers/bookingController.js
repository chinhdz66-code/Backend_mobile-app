const bookingService = require('../services/bookingService');

// Tạo đơn đặt vé & lấy mã VietQR
const createBooking = async (req, res) => {
    try {
        const userId = req.user.user_id || req.user.userId || req.user.id;
        const { showtime_id, seat_ids, snacks, promotion_code } = req.body;

        const ketQua = await bookingService.taoDonDatVe(userId, {
            showtime_id,
            seat_ids,
            snacks,
            promotion_code
        });

        return res.status(201).json({
            trangThai: "Thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message.includes('vừa có người khác đặt')) {
            return res.status(409).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message.includes('Không tìm thấy')) {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Nhận Webhook xác nhận tiền vào từ PayOS
const handlePayOSWebhook = async (req, res) => {
    try {
        const ketQua = await bookingService.xuLyWebhookPayOS(req.body);
        return res.status(200).json({
            success: true,
            trangThai: "Thành công",
            duLieu: ketQua
        });
    } catch (error) {
        console.error('Lỗi Webhook PayOS:', error.message);
        return res.status(400).json({
            success: false,
            trangThai: "Thất bại",
            chiTiet: error.message
        });
    }
};

// Lấy danh sách "Vé của tôi"
const getMyTickets = async (req, res) => {
    try {
        const userId = req.user.user_id || req.user.userId || req.user.id;
        const danhSach = await bookingService.layVeCuaToi(userId);

        return res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSach.length,
            duLieu: danhSach
        });
    } catch (error) {
        return res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Lấy chi tiết 1 vé (dùng cho xem chi tiết & polling trạng thái thanh toán)
const getBookingById = async (req, res) => {
    try {
        const userId = req.user.user_id || req.user.userId || req.user.id;
        const userRole = req.user.role || 'user';
        const { id } = req.params;

        const chiTiet = await bookingService.layChiTietVe(userId, id, userRole);

        return res.status(200).json({
            trangThai: "Thành công",
            duLieu: chiTiet
        });
    } catch (error) {
        if (error.message === 'ID vé không hợp lệ') {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === 'Không tìm thấy vé này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === 'Bạn không có quyền xem vé này') {
            return res.status(403).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Khách tự hủy đơn đang chờ thanh toán để nhả ghế
const cancelBooking = async (req, res) => {
    try {
        const userId = req.user.user_id || req.user.userId || req.user.id;
        const { id } = req.params;

        const ketQua = await bookingService.huyDonDatVe(userId, id);

        return res.status(200).json({
            trangThai: "Thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy đơn đặt vé này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === 'Bạn không có quyền hủy đơn đặt vé của người khác') {
            return res.status(403).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Lấy tất cả đơn đặt vé (dành cho web admin, có filter trạng thái + phân trang)
const getAllBookings = async (req, res) => {
    try {
        const { status, page, limit } = req.query;
        const ketQua = await bookingService.layTatCaDonDatVe({ status, page, limit });

        return res.status(200).json({
            trangThai: "Thành công",
            duLieu: ketQua
        });
    } catch (error) {
        return res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Thống kê doanh thu theo từng phim (dành cho web admin)
const getRevenueByMovie = async (req, res) => {
    try {
        const { mode, date, month, year, month_num, day } = req.query;
        const duLieu = await bookingService.layDoanhThuTheoPhim({
            mode,
            date,
            month,
            year,
            monthNum: month_num,
            day
        });

        return res.status(200).json({
            trangThai: "Thành công",
            duLieu
        });
    } catch (error) {
        const loiClient = [
            'Chế độ thời gian không hợp lệ',
            'Ngày không hợp lệ (định dạng YYYY-MM-DD)',
            'Tháng không hợp lệ (định dạng YYYY-MM)',
            'Năm không hợp lệ (định dạng YYYY)',
            'Tháng phải nằm trong khoảng 1 - 12',
            'Ngày phải nằm trong khoảng 1 - 31'
        ];
        if (loiClient.includes(error.message)) {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Admin: hủy đơn đặt vé (dùng cho web admin)
const cancelBookingAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const ketQua = await bookingService.huyDonDatVeAdmin(id);
        return res.status(200).json({
            trangThai: "Thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'ID đơn đặt vé không hợp lệ') {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === 'Không tìm thấy đơn đặt vé này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === 'Chỉ có thể hủy đơn đang chờ thanh toán') {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === 'Không thể hủy đơn lúc này') {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

module.exports = {
    createBooking,
    handlePayOSWebhook,
    getMyTickets,
    getBookingById,
    cancelBooking,
    cancelBookingAdmin,
    getRevenueByMovie,
    getAllBookings
};