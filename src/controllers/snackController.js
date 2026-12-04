const snackService = require('../services/snackService');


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

module.exports = { getSnacks };