const promotionService = require('../services/promotionService');

// Lấy danh sách các khuyến mãi còn hạn
const getPromotions = async (req, res) => {
    try {
        const danhSach = await promotionService.layDanhSachKhuyenMai();

        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSach.length,
            duLieu: danhSach
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Áp dụng mã khuyến mãi cho đơn hàng
const applyPromotion = async (req, res) => {
    try {
        const { code, order_total } = req.body;
        const ketQua = await promotionService.apDungMaKhuyenMai(code, order_total);

        res.status(200).json({
            trangThai: "Thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === "Mã khuyến mãi không tồn tại") {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (
            error.message === "Vui lòng nhập mã khuyến mãi" ||
            error.message === "Tổng tiền đơn hàng không hợp lệ" ||
            error.message === "Mã khuyến mãi chưa đến ngày áp dụng" ||
            error.message === "Mã khuyến mãi đã hết hạn" ||
            error.message.startsWith("Đơn hàng tối thiểu")
        ) {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

module.exports = {
    getPromotions,
    applyPromotion
};