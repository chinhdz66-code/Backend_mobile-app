const snackModel = require('../models/snackModel');

const layDanhSachBapNuoc = async () => {
    const danhSachRaw = await snackModel.layDanhSachBapNuoc();

    return danhSachRaw.map((item) => ({
        ...item,
        price: Number(item.price)
    }));
};

module.exports = { layDanhSachBapNuoc };