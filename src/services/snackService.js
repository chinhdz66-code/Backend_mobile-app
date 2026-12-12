const snackModel = require('../models/snackModel');

const layDanhSachBapNuoc = async () => {
    const danhSachRaw = await snackModel.layDanhSachBapNuoc();

    return danhSachRaw.map((item) => ({
        ...item,
        price: Number(item.price)
    }));
};

// Chuẩn hóa dữ liệu đầu vào khi tạo/sửa snack
const chuanHoaDuLieuSnack = (payload) => {
    const { name, description, price, image_url } = payload || {};

    if (!name || typeof name !== 'string' || name.trim() === '') {
        throw new Error('Vui lòng nhập tên món bắp nước');
    }
    if (!price || !Number.isFinite(Number(price)) || Number(price) <= 0) {
        throw new Error('Giá phải lớn hơn 0');
    }
    if (!Number.isInteger(Number(price * 100))) {
        throw new Error('Giá phải là số nguyên (có thể chênh lệch 0.01)');
    }
    return {
        name: name.trim(),
        description: description && typeof description === 'string' && description.trim() !== '' ? description.trim() : null,
        price: Math.round(Number(price) * 100) / 100,
        image_url: image_url && typeof image_url === 'string' && image_url.trim() !== '' ? image_url.trim() : null
    };
};

// Tạo snack mới
const taoSnack = async (payload) => {
    const data = chuanHoaDuLieuSnack(payload);

    const existing = await snackModel.layDanhSachBapNuoc();
    if (existing.some((s) => s.name.toLowerCase() === data.name.toLowerCase())) {
        throw new Error(`Món "${data.name}" đã tồn tại`);
    }

    const newId = await snackModel.taoSnack(data);
    return await snackModel.timSnackTheoId(newId);
};

// Cập nhật snack
const capNhatSnack = async (id, payload) => {
    const snackId = Number(id);
    if (!Number.isInteger(snackId) || snackId <= 0) {
        throw new Error('ID món bắp nước không hợp lệ');
    }

    const current = await snackModel.timSnackTheoId(snackId);
    if (!current) {
        throw new Error('Không tìm thấy món bắp nước này');
    }

    const data = chuanHoaDuLieuSnack(payload);

    const duplicate = await snackModel.layDanhSachBapNuoc();
    if (duplicate.some((s) => s.snack_id !== snackId && s.name.toLowerCase() === data.name.toLowerCase())) {
        throw new Error(`Tên món "${data.name}" đã được dùng cho món khác`);
    }

    await snackModel.capNhatSnack(snackId, data);
    return await snackModel.timSnackTheoId(snackId);
};

// Xóa snack
const xoaSnack = async (id) => {
    const snackId = Number(id);
    if (!Number.isInteger(snackId) || snackId <= 0) {
        throw new Error('ID món bắp nước không hợp lệ');
    }

    const current = await snackModel.timSnackTheoId(snackId);
    if (!current) {
        throw new Error('Không tìm thấy món bắp nước này');
    }

    await snackModel.xoaSnack(snackId);
    return { snack_id: snackId };
};

module.exports = { layDanhSachBapNuoc, taoSnack, capNhatSnack, xoaSnack };
