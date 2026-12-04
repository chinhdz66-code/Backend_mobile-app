const pool = require('../database');

const layDanhSachBapNuoc = async () => {
    const query = `
        SELECT 
            snack_id,
            name,
            description,
            price,
            image_url
        FROM Snacks
        ORDER BY snack_id ASC
    `;
    const [rows] = await pool.query(query);
    return rows;
};

module.exports = { layDanhSachBapNuoc };