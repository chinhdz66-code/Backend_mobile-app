const pool = require('../database');

// Hàm lấy danh sách đánh giá của một bộ phim theo movieId
const layDanhGiaTheoPhim = async (movieId) => {
    const query = `
        SELECT 
            r.review_id,
            r.user_id,
            u.full_name,
            u.avatar_url,
            r.rating,
            r.comment,
            r.created_at
        FROM Reviews r
        JOIN Users u ON r.user_id = u.user_id
        WHERE r.movie_id = ?
        ORDER BY r.created_at DESC
    `;
    const [rows] = await pool.query(query, [movieId]);
    return rows;
};

// Hàm kiểm tra xem người dùng đã đánh giá bộ phim chưa
const kiemTraDaDanhGia = async (userId, movieId) => {
    const query = 'SELECT review_id FROM Reviews WHERE user_id = ? AND movie_id = ?';
    const [rows] = await pool.query(query, [userId, movieId]);
    return rows.length > 0;
};

// Hàm thêm đánh giá mới cho một bộ phim
const themDanhGia = async (userId, movieId, rating, comment) => {
    const query = 'INSERT INTO Reviews (user_id, movie_id, rating, comment) VALUES (?, ?, ?, ?)';
    const [result] = await pool.query(query, [userId, movieId, rating, comment]);
    return result.insertId;
};

// Hàm lấy tất cả đánh giá (dùng cho Admin)
const layTatCaDanhGia = async () => {
    const query = `
        SELECT 
            r.review_id,
            r.user_id,
            u.full_name,
            u.avatar_url,
            r.movie_id,
            r.rating,
            r.comment,
            r.created_at
        FROM Reviews r
        JOIN Users u ON r.user_id = u.user_id
        ORDER BY r.created_at DESC
    `;
    const [rows] = await pool.query(query);
    return rows;
};

// Hàm lấy đánh giá theo reviewId
const timDanhGiaTheoId = async (reviewId) => {
    const query = `
        SELECT 
            r.review_id,
            r.user_id,
            u.full_name,
            u.avatar_url,
            r.movie_id,
            r.rating,
            r.comment,
            r.created_at
        FROM Reviews r
        JOIN Users u ON r.user_id = u.user_id
        WHERE r.review_id = ?
    `;
    const [rows] = await pool.query(query, [reviewId]);
    return rows[0];
};

// Hàm cập nhật đánh giá
const capNhatDanhGia = async (reviewId, rating, comment) => {
    const query = 'UPDATE Reviews SET rating = ?, comment = ? WHERE review_id = ?';
    const [result] = await pool.query(query, [rating, comment, reviewId]);
    return result.affectedRows > 0;
};

// Hàm xóa đánh giá
const xoaDanhGia = async (reviewId) => {
    const query = 'DELETE FROM Reviews WHERE review_id = ?';
    const [result] = await pool.query(query, [reviewId]);
    return result.affectedRows > 0;
};

module.exports = {
    layDanhGiaTheoPhim,
    kiemTraDaDanhGia,
    themDanhGia,
    layTatCaDanhGia,
    timDanhGiaTheoId,
    capNhatDanhGia,
    xoaDanhGia
};