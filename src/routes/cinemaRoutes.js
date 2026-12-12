const express = require('express');
const router = express.Router();
const cinemaController = require('../controllers/cinemaController');
const authMiddleware = require('../middlewares/authMiddleware');

//Phân luồng:

// lấy danh sách tất cả các rạp
router.get('/', cinemaController.getAllCinemas);

// lấy chi tiết rạp theo id
router.get('/:id', cinemaController.getCinemaById);

// CRUD dành cho Admin
router.post('/', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, cinemaController.createCinema);
router.put('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, cinemaController.updateCinema);
router.delete('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, cinemaController.deleteCinema);

module.exports = router;