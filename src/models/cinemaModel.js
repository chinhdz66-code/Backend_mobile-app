const pool = require('../database');

const layTatCaRap = async () => {
    const query = `
        SELECT cinema_id, name, address, hotline, latitude, longitude
        FROM Cinemas
        ORDER BY cinema_id ASC
    `;
    const [rows] = await pool.query(query);
    return rows;
};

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