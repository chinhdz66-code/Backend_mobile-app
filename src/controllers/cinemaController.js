const cinemaService = require('../services/cinemaService');

// Lấy danh sách tất cả các rạp
const getAllCinemas = async (req, res) => {
    try {
        const danhSach = await cinemaService.layDanhSachRap();
        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSach.length,
            duLieu: danhSach
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Lấy chi tiết rạp theo id 
const getCinemaById = async (req, res) => {
    try {
        const { id } = req.params;
        const rap = await cinemaService.layThongTinRap(id);
        res.status(200).json({
            trangThai: "Thành công",
            duLieu: rap
        });
    } catch (error) {
        if (error.message === "ID rạp không hợp lệ") {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === "Không tìm thấy rạp chiếu phim này") {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Tạo rạp mới (Admin)
const createCinema = async (req, res) => {
    try {
        const ketQua = await cinemaService.taoRap(req.body);
        res.status(201).json({
            trangThai: "Thành công",
            thongBao: "Tạo rạp thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message.includes('đã tồn tại')) {
            return res.status(409).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Cập nhật rạp (Admin)
const updateCinema = async (req, res) => {
    try {
        const ketQua = await cinemaService.capNhatRap(req.params.id, req.body);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Cập nhật rạp thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy rạp chiếu phim này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Xóa rạp (Admin)
const deleteCinema = async (req, res) => {
    try {
        await cinemaService.xoaRap(req.params.id);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Đã xóa rạp"
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy rạp chiếu phim này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === 'ID rạp không hợp lệ') {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

module.exports = {
    getAllCinemas,
    getCinemaById,
    createCinema,
    updateCinema,
    deleteCinema
};