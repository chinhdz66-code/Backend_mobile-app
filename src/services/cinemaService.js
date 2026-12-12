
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

// Chuẩn hóa dữ liệu đầu vào khi tạo/sửa rạp
const chuanHoaDuLienDuLieuRap = (payload) => {
    const { name, address, hotline, latitude, longitude } = payload || {};

    if (!name || typeof name !== 'string' || name.trim() === '') {
        throw new Error('Vui lòng nhập tên rạp');
    }
    if (!address || typeof address !== 'string' || address.trim() === '') {
        throw new Error('Vui lòng nhập địa chỉ rạp');
    }
    if (hotline !== undefined && hotline !== null && hotline !== '' && !/^-?\d+(\.\d+)?$/.test(String(hotline))) {
        throw new Error('Số điện thoại không hợp lệ');
    }
    if (latitude !== undefined && latitude !== null && isNaN(Number(latitude))) {
        throw new Error('Vị trí khởi đầu không hợp lệ');
    }
    if (longitude !== undefined && longitude !== null && isNaN(Number(longitude))) {
        throw new Error('Vị trí khởi đầu không hợp lệ');
    }

    return {
        name: name.trim(),
        address: address.trim(),
        hotline: (hotline === undefined || hotline === null || hotline === '') ? null : String(hotline),
        latitude: (latitude === undefined || latitude === null || latitude === '') ? null : Number(latitude),
        longitude: (longitude === undefined || longitude === null || longitude === '') ? null : Number(longitude)
    };
};

// Tạo rạp mới
const taoRap = async (payload) => {
    const data = chuanHoaDuLienDuLieuRap(payload);

    const existing = await cinemaModel.layTatCaRap();
    if (existing.some((r) => r.name.toLowerCase() === data.name.toLowerCase())) {
        throw new Error(`Rạp "${data.name}" đã tồn tại`);
    }

    const newId = await cinemaModel.taoRap(data);
    return await cinemaModel.layChiTietRap(newId);
};

// Cập nhật rạp
const capNhatRap = async (id, payload) => {
    const cinemaId = Number(id);
    if (!Number.isInteger(cinemaId) || cinemaId <= 0) {
        throw new Error('ID rạp không hợp lệ');
    }

    const current = await cinemaModel.layChiTietRap(cinemaId);
    if (!current) {
        throw new Error('Không tìm thấy rạp chiếu phim này');
    }

    const data = chuanHoaDuLienDuLieuRap(payload);

    const duplicate = await cinemaModel.layTatCaRap();
    if (duplicate.some((r) => r.cinema_id !== cinemaId && r.name.toLowerCase() === data.name.toLowerCase())) {
        throw new Error(`Tên rạp "${data.name}" đã được dùng cho rạp khác`);
    }

    await cinemaModel.capNhatRap(cinemaId, data);
    return await cinemaModel.layChiTietRap(cinemaId);
};

// Xóa rạp
const xoaRap = async (id) => {
    const cinemaId = Number(id);
    if (!Number.isInteger(cinemaId) || cinemaId <= 0) {
        throw new Error('ID rạp không hợp lệ');
    }

    const current = await cinemaModel.layChiTietRap(cinemaId);
    if (!current) {
        throw new Error('Không tìm thấy rạp chiếu phim này');
    }

    const daXoa = await cinemaModel.xoaRap(cinemaId);
    if (!daXoa) {
        throw new Error('Không thể xóa rạp lúc này');
    }
    return current;
};

module.exports = {
    layDanhSachRap,
    layThongTinRap,
    taoRap,
    capNhatRap,
    xoaRap
};