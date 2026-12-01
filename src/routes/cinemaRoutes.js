const express = require('express');
const router = express.Router();
const cinemaController = require('../controllers/cinemaController');

//Phân luồng:

// lấy danh sách tất cả các rạp
router.get('/', cinemaController.getAllCinemas);

// lấy chi tiết rạp theo id
router.get('/:id', cinemaController.getCinemaById);

module.exports = router;