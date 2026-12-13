const express = require('express');
const router = express.Router();
const movieController = require('../controllers/movieController');
const authMiddleware = require('../middlewares/authMiddleware');
const {
    uploadPosterMiddleware,
    optionalUploadPosterMiddleware
} = require('../utils/moviePosterStorage');

//Phân luồng:
// lấy danh sách phim đang chiếu 
router.get('/now-showing', movieController.getNowShowing);

// lấy danh sach phim sắp chiếu
router.get('/coming-soon', movieController.getComingSoon);

// tìm kiếm phim nhanh theo tên
router.get('/search', movieController.searchMovies);

// lọc phim nâng cao theo nhiều tiêu chí: trạng thái, thể loại, năm phát hành
router.get('/filter', movieController.filterMovies);

// Lấy tất cả phim (Admin)
router.get('/all', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, movieController.getAllMoviesAdmin);

// lấy chi tiết phim theo movieId
router.get('/:id', movieController.getMovieDetail);

// Upload ảnh poster phim vào thư mục uploads/movies (Admin)
router.post('/upload-poster', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, uploadPosterMiddleware, movieController.uploadMoviePoster);

// CRUD dành cho Admin
router.post('/', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, optionalUploadPosterMiddleware, movieController.createMovie);
router.put('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, optionalUploadPosterMiddleware, movieController.updateMovie);
router.delete('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, movieController.deleteMovie);

module.exports = router;
