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

module.exports = {
    layTatCaRap,
    layChiTietRap
};