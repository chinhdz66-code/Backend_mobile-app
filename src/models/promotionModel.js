const pool = require('../database');

// Lấy danh sách các khuyến mãi còn hạn
const layDanhSachKhuyenMaiConHan = async () => {
    const query = `
        SELECT 
            promotion_id,
            title,
            image_url,
            description,
            code,
            discount_type,
            discount_value,
            min_order_value,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date
        FROM Promotions
        WHERE DATE(DATE_ADD(NOW(), INTERVAL 7 HOUR)) BETWEEN start_date AND end_date
        ORDER BY promotion_id DESC
    `;
    const [rows] = await pool.query(query);
    return rows;
};

// Tìm khuyến mãi theo mã code
const timKhuyenMaiTheoMa = async (code) => {
    const query = `
        SELECT 
            promotion_id,
            title,
            code,
            discount_type,
            discount_value,
            min_order_value,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
            DATE_FORMAT(DATE_ADD(NOW(), INTERVAL 7 HOUR), '%Y-%m-%d') AS today_vn
        FROM Promotions
        WHERE UPPER(code) = UPPER(?)
    `;
    const [rows] = await pool.query(query, [code]);
    return rows[0];
};

module.exports = {
    layDanhSachKhuyenMaiConHan,
    timKhuyenMaiTheoMa
};