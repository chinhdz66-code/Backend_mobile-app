const snackService = require('../services/snackService');

// Lấy danh sách các món bắp nước
const getSnacks = async (req, res) => {
    try {
        const danhSach = await snackService.layDanhSachBapNuoc();

        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSach.length,
            duLieu: danhSach
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Tạo món bắp nước mới (Admin)
const createSnack = async (req, res) => {
    try {
        const ketQua = await snackService.taoSnack(req.body);
        res.status(201).json({
            trangThai: "Thành công",
            thongBao: "Tạo món bắp nước thành công",
            duLieu: ketQua
        });
    } catch (error) {
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Cập nhật món bắp nước (Admin)
const updateSnack = async (req, res) => {
    try {
        const ketQua = await snackService.capNhatSnack(req.params.id, req.body);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Cập nhật món bắp nước thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy món bắp nước này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Xóa món bắp nước (Admin)
const deleteSnack = async (req, res) => {
    try {
        const ketQua = await snackService.xoaSnack(req.params.id);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Đã xóa món bắp nước",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy món bắp nước này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

module.exports = { getSnacks, createSnack, updateSnack, deleteSnack };
