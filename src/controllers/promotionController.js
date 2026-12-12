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

// Lấy tất cả khuyến mãi (Admin)
const getAllPromotionsAdmin = async (req, res) => {
    try {
        const danhSach = await promotionService.layTatCaKhuyenMai();
        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSach.length,
            duLieu: danhSach
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Tạo khuyến mãi mới (Admin)
const createPromotion = async (req, res) => {
    try {
        const ketQua = await promotionService.taoKhuyenMai(req.body);
        res.status(201).json({
            trangThai: "Thành công",
            thongBao: "Tạo mã khuyến mãi thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message.includes('đã tồn tại')) {
            return res.status(409).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Cập nhật khuyến mãi (Admin)
const updatePromotion = async (req, res) => {
    try {
        const ketQua = await promotionService.capNhatKhuyenMai(req.params.id, req.body);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Cập nhật mã khuyến mãi thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy mã khuyến mãi này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message.includes('đã được sử dụng')) {
            return res.status(409).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Xóa khuyến mãi (Admin)
const deletePromotion = async (req, res) => {
    try {
        const ketQua = await promotionService.xoaKhuyenMai(req.params.id);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Đã xóa mã khuyến mãi",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy mã khuyến mãi này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message.includes('Không thể xóa')) {
            return res.status(409).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

module.exports = {
    getPromotions,
    applyPromotion,
    getAllPromotionsAdmin,
    createPromotion,
    updatePromotion,
    deletePromotion
};