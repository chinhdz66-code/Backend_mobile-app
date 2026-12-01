
const cinemaModel = require('../models/cinemaModel');

// Hàm lấy danh sách tất cả các rạp
const layDanhSachRap = async () => {
    return await cinemaModel.layTatCaRap();
};

const layThongTinRap = async (cinemaId) => {
    if (isNaN(cinemaId)) {
        throw new Error("ID rạp không hợp lệ");
    }

    const rap = await cinemaModel.layChiTietRap(cinemaId);
    if (!rap) {
        throw new Error("Không tìm thấy rạp chiếu phim này");
    }

    return rap;
};

module.exports = {
    layDanhSachRap,
    layThongTinRap
};