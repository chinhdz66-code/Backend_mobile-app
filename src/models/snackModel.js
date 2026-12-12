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

// Tìm snack theo ID
const timSnackTheoId = async (snackId) => {
    const query = `
        SELECT 
            snack_id,
            name,
            description,
            price,
            image_url
        FROM Snacks
        WHERE snack_id = ?
    `;
    const [rows] = await pool.query(query, [snackId]);
    return rows[0];
};

// Tạo snack mới
const taoSnack = async (data) => {
    const query = `
        INSERT INTO Snacks (name, description, price, image_url)
        VALUES (?, ?, ?, ?)
    `;
    const [result] = await pool.query(query, [
        data.name,
        data.description || null,
        data.price,
        data.image_url || null
    ]);
    return result.insertId;
};

// Cập nhật snack
const capNhatSnack = async (snackId, data) => {
    const query = `
        UPDATE Snacks
        SET name = ?, description = ?, price = ?, image_url = ?
        WHERE snack_id = ?
    `;
    const [result] = await pool.query(query, [
        data.name,
        data.description || null,
        data.price,
        data.image_url || null,
        snackId
    ]);
    return result.affectedRows > 0;
};

// Xóa snack
const xoaSnack = async (snackId) => {
    const [result] = await pool.query(
        `DELETE FROM Snacks WHERE snack_id = ?`,
        [snackId]
    );
    return result.affectedRows > 0;
};

module.exports = { layDanhSachBapNuoc, timSnackTheoId, taoSnack, capNhatSnack, xoaSnack };
