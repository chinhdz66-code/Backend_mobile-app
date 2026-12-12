const promotionModel = require('../models/promotionModel');

// Lấy danh sách các khuyến mãi còn hạn
const layDanhSachKhuyenMai = async () => {
    const danhSachRaw = await promotionModel.layDanhSachKhuyenMaiConHan();

    return danhSachRaw.map((item) => ({
        ...item,
        discount_value: Number(item.discount_value),
        min_order_value: Number(item.min_order_value)
    }));
};

// Áp dụng mã khuyến mãi cho đơn hàng
const apDungMaKhuyenMai = async (code, orderTotal) => {
    // Kiểm tra đầu vào
    if (!code || typeof code !== 'string' || code.trim() === '') {
        throw new Error("Vui lòng nhập mã khuyến mãi");
    }

    const tongTien = Number(orderTotal);
    if (!Number.isFinite(tongTien) || tongTien <= 0) {
        throw new Error("Tổng tiền đơn hàng không hợp lệ");
    }

    // Tìm mã trong DB
    const promo = await promotionModel.timKhuyenMaiTheoMa(code.trim());
    if (!promo) {
        throw new Error("Mã khuyến mãi không tồn tại");
    }

    // Kiểm tra hạn sử dụng theo ngày Việt Nam
    if (promo.today_vn < promo.start_date) {
        throw new Error("Mã khuyến mãi chưa đến ngày áp dụng");
    }
    if (promo.today_vn > promo.end_date) {
        throw new Error("Mã khuyến mãi đã hết hạn");
    }

    // Kiểm tra giá trị đơn hàng tối thiểu
    const minOrder = Number(promo.min_order_value);
    if (tongTien < minOrder) {
        throw new Error(`Đơn hàng tối thiểu ${minOrder.toLocaleString('vi-VN')}đ mới được áp dụng mã này`);
    }

    // Tính số tiền được giảm
    const discountValue = Number(promo.discount_value);
    let discountAmount = 0;

    if (promo.discount_type === 'percent') {
        discountAmount = Math.round((tongTien * discountValue) / 100);
    } else {
        discountAmount = discountValue;
    }

    // không cho tiền giảm lớn hơn tổng đơn (tránh ra số âm)
    discountAmount = Math.min(discountAmount, tongTien);
    const finalTotal = tongTien - discountAmount;

    return {
        promotion_id: promo.promotion_id,
        code: promo.code,
        title: promo.title,
        discount_type: promo.discount_type,
        discount_value: discountValue,
        order_total: tongTien,
        discount_amount: discountAmount,
        final_total: finalTotal
    };
};

// Lấy tất cả khuyến mãi (cho Admin)
const layTatCaKhuyenMai = async () => {
    const danhSachRaw = await promotionModel.layTatCaKhuyenMai();
    return danhSachRaw.map((item) => ({
        ...item,
        discount_value: Number(item.discount_value),
        min_order_value: Number(item.min_order_value)
    }));
};

// Kiểm tra và chuẩn hóa dữ liệu đầu vào khi tạo/sửa khuyến mãi
const chuanHoaDuLieuKhuyenMai = (payload) => {
    const {
        title,
        image_url,
        description,
        code,
        discount_type,
        discount_value,
        min_order_value,
        start_date,
        end_date
    } = payload || {};

    if (!title || typeof title !== 'string' || title.trim() === '') {
        throw new Error('Vui lòng nhập tên chương trình khuyến mãi');
    }
    if (!code || typeof code !== 'string' || code.trim() === '') {
        throw new Error('Vui lòng nhập mã khuyến mãi');
    }
    const cleanCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(cleanCode)) {
        throw new Error('Mã khuyến mãi chỉ gồm chữ cái, số, _ hoặc - (từ 3-30 ký tự)');
    }

    if (!['percent', 'fixed'].includes(discount_type)) {
        throw new Error('Loại giảm giá phải là percent hoặc fixed');
    }

    const discountVal = Number(discount_value);
    if (!Number.isFinite(discountVal) || discountVal <= 0) {
        throw new Error('Giá trị giảm giá phải lớn hơn 0');
    }
    if (discount_type === 'percent' && discountVal > 100) {
        throw new Error('Phần trăm giảm giá không được vượt quá 100%');
    }

    const minOrderVal = min_order_value === undefined || min_order_value === null || min_order_value === ''
        ? 0
        : Number(min_order_value);
    if (!Number.isFinite(minOrderVal) || minOrderVal < 0) {
        throw new Error('Giá trị đơn tối thiểu không hợp lệ');
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!start_date || !dateRegex.test(start_date)) {
        throw new Error('Ngày bắt đầu không hợp lệ (định dạng YYYY-MM-DD)');
    }
    if (!end_date || !dateRegex.test(end_date)) {
        throw new Error('Ngày kết thúc không hợp lệ (định dạng YYYY-MM-DD)');
    }
    if (start_date > end_date) {
        throw new Error('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu');
    }

    return {
        title: title.trim(),
        image_url: image_url && typeof image_url === 'string' && image_url.trim() !== '' ? image_url.trim() : null,
        description: description && typeof description === 'string' && description.trim() !== '' ? description.trim() : null,
        code: cleanCode,
        discount_type,
        discount_value: discountVal,
        min_order_value: minOrderVal,
        start_date,
        end_date
    };
};

// Tạo khuyến mãi mới
const taoKhuyenMai = async (payload) => {
    const data = chuanHoaDuLieuKhuyenMai(payload);

    const existing = await promotionModel.timKhuyenMaiTheoMa(data.code);
    if (existing) {
        throw new Error(`Mã khuyến mãi "${data.code}" đã tồn tại`);
    }

    const newId = await promotionModel.taoKhuyenMai(data);
    return await promotionModel.timKhuyenMaiTheoId(newId);
};

// Cập nhật khuyến mãi
const capNhatKhuyenMai = async (id, payload) => {
    const promotionId = Number(id);
    if (!Number.isInteger(promotionId) || promotionId <= 0) {
        throw new Error('ID khuyến mãi không hợp lệ');
    }

    const current = await promotionModel.timKhuyenMaiTheoId(promotionId);
    if (!current) {
        throw new Error('Không tìm thấy mã khuyến mãi này');
    }

    const data = chuanHoaDuLieuKhuyenMai(payload);

    const duplicate = await promotionModel.timKhuyenMaiTheoMa(data.code);
    if (duplicate && duplicate.promotion_id !== promotionId) {
        throw new Error(`Mã khuyến mãi "${data.code}" đã được sử dụng cho chương trình khác`);
    }

    await promotionModel.capNhatKhuyenMai(promotionId, data);
    return await promotionModel.timKhuyenMaiTheoId(promotionId);
};

// Xóa khuyến mãi
const xoaKhuyenMai = async (id) => {
    const promotionId = Number(id);
    if (!Number.isInteger(promotionId) || promotionId <= 0) {
        throw new Error('ID khuyến mãi không hợp lệ');
    }

    const current = await promotionModel.timKhuyenMaiTheoId(promotionId);
    if (!current) {
        throw new Error('Không tìm thấy mã khuyến mãi này');
    }

    try {
        await promotionModel.xoaKhuyenMai(promotionId);
        return { promotion_id: promotionId };
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            throw new Error('Không thể xóa mã khuyến mãi đã được sử dụng trong đơn đặt vé');
        }
        throw error;
    }
};

module.exports = {
    layDanhSachKhuyenMai,
    apDungMaKhuyenMai,
    layTatCaKhuyenMai,
    taoKhuyenMai,
    capNhatKhuyenMai,
    xoaKhuyenMai
};