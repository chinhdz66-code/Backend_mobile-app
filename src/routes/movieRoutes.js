const express = require('express');
const router = express.Router();
const movieController = require('../controllers/movieController');
const authMiddleware = require('../middlewares/authMiddleware');
const movieUploadMiddleware = require('../middlewares/movieUploadMiddleware');

// Phân luồng công khai:
// Lấy danh sách phim đang chiếu
router.get('/now-showing', movieController.getNowShowing);

// Lấy danh sách phim sắp chiếu
router.get('/coming-soon', movieController.getComingSoon);

// Tìm kiếm phim nhanh theo tên
router.get('/search', movieController.searchMovies);

// Lọc phim nâng cao theo nhiều tiêu chí: trạng thái, thể loại, năm phát hành
router.get('/filter', movieController.filterMovies);

// Admin: Lấy tất cả phim
router.get('/all', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, movieController.getAllMoviesAdmin);

// Lấy chi tiết phim theo movieId
router.get('/:id', movieController.getMovieDetail);

// Admin: Upload poster vào /upload/movies/posters và trailer vào /upload/movies/trailers
router.post('/upload-poster', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, movieUploadMiddleware.uploadPoster, movieController.uploadPoster);
router.post('/upload-trailer', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, movieUploadMiddleware.uploadTrailer, movieController.uploadTrailer);

// Admin: CRUD phim
router.post('/', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, movieUploadMiddleware.uploadMovieMedia, movieController.createMovie);
router.put('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, movieUploadMiddleware.uploadMovieMedia, movieController.updateMovie);
router.delete('/:id', authMiddleware.xacThucToken, authMiddleware.kiemTraAdmin, movieController.deleteMovie);

module.exports = router;
