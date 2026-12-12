const pool = require('../database');

// Hàm lấy danh sách tất cả các rạp
const layTatCaRap = async () => {
    const query = `
        SELECT cinema_id, name, address, hotline, latitude, longitude
        FROM Cinemas
        ORDER BY cinema_id ASC
    `;
    const [rows] = await pool.query(query);
    return rows;
};

// Hàm lấy chi tiết rạp theo cinemaId
const layChiTietRap = async (cinemaId) => {
    const query = `
        SELECT cinema_id, name, address, hotline, latitude, longitude
        FROM Cinemas
        WHERE cinema_id = ?
    `;
    const [rows] = await pool.query(query, [cinemaId]);
    return rows[0];
};

// Hàm tạo rạp mới (Admin)
const taoRap = async (data) => {
    const query = `
        INSERT INTO Cinemas (name, address, hotline, latitude, longitude)
        VALUES (?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(query, [
        data.name,
        data.address,
        data.hotline,
        data.latitude,
        data.longitude
    ]);
    return result.insertId;
};

// Hàm cập nhật rạp
const capNhatRap = async (cinemaId, data) => {
    const query = `
        UPDATE Cinemas
        SET name = ?, address = ?, hotline = ?, latitude = ?, longitude = ?
        WHERE cinema_id = ?
    `;
    const [result] = await pool.query(query, [
        data.name,
        data.address,
        data.hotline,
        data.latitude,
        data.longitude,
        cinemaId
    ]);
    return result.affectedRows > 0;
};

// Hàm xóa rạp
const xoaRap = async (cinemaId) => {
    const [result] = await pool.query('DELETE FROM Cinemas WHERE cinema_id = ?', [cinemaId]);
    return result.affectedRows > 0;
};

module.exports = {
    layTatCaRap,
    layChiTietRap,
    taoRap,
    capNhatRap,
    xoaRap
};