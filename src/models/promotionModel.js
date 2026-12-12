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
            DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
            DATE_FORMAT(DATE_ADD(created_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS created_at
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

// Lấy tất cả khuyến mãi (dành cho admin, gồm cả chưa bắt đầu & hết hạn)
const layTatCaKhuyenMai = async () => {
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
            DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
            DATE_FORMAT(DATE_ADD(created_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS created_at,
            CASE
                WHEN DATE(DATE_ADD(NOW(), INTERVAL 7 HOUR)) < start_date THEN 'upcoming'
                WHEN DATE(DATE_ADD(NOW(), INTERVAL 7 HOUR)) > end_date THEN 'expired'
                ELSE 'active'
            END AS status
        FROM Promotions
        ORDER BY promotion_id DESC
    `;
    const [rows] = await pool.query(query);
    return rows;
};

// Tìm khuyến mãi theo ID
const timKhuyenMaiTheoId = async (promotionId) => {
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
            DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
            DATE_FORMAT(DATE_ADD(created_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS created_at
        FROM Promotions
        WHERE promotion_id = ?
    `;
    const [rows] = await pool.query(query, [promotionId]);
    return rows[0];
};

// Tạo khuyến mãi mới
const taoKhuyenMai = async (data) => {
    const query = `
        INSERT INTO Promotions (
            title, image_url, description, code,
            discount_type, discount_value, min_order_value,
            start_date, end_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(query, [
        data.title,
        data.image_url || null,
        data.description || null,
        data.code,
        data.discount_type,
        data.discount_value,
        data.min_order_value,
        data.start_date,
        data.end_date
    ]);
    return result.insertId;
};

// Cập nhật khuyến mãi
const capNhatKhuyenMai = async (promotionId, data) => {
    const query = `
        UPDATE Promotions
        SET title = ?, image_url = ?, description = ?, code = ?,
            discount_type = ?, discount_value = ?, min_order_value = ?,
            start_date = ?, end_date = ?
        WHERE promotion_id = ?
    `;
    const [result] = await pool.query(query, [
        data.title,
        data.image_url || null,
        data.description || null,
        data.code,
        data.discount_type,
        data.discount_value,
        data.min_order_value,
        data.start_date,
        data.end_date,
        promotionId
    ]);
    return result.affectedRows > 0;
};

// Xóa khuyến mãi
const xoaKhuyenMai = async (promotionId) => {
    const [result] = await pool.query(
        `DELETE FROM Promotions WHERE promotion_id = ?`,
        [promotionId]
    );
    return result.affectedRows > 0;
};

module.exports = {
    layDanhSachKhuyenMaiConHan,
    timKhuyenMaiTheoMa,
    layTatCaKhuyenMai,
    timKhuyenMaiTheoId,
    taoKhuyenMai,
    capNhatKhuyenMai,
    xoaKhuyenMai
};