const express = require('express');
const router = express.Router();
const showtimeController = require('../controllers/showtimeController');

//Phân luồng:

// lấy danh sách suất chiếu theo movieId, cinemaId và date
router.get('/', showtimeController.getShowtimes);

// lấy sơ đồ ghế theo showtimeId
router.get('/:showtimeId/seats', showtimeController.getSeatsByShowtime);

module.exports = router;