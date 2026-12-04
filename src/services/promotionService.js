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

module.exports = {
    layDanhSachKhuyenMai,
    apDungMaKhuyenMai
};