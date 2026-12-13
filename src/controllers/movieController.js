const movieService = require('../services/movieService');
const authMiddleware = require('../middlewares/authMiddleware');
const {
    layPublicBaseUrl,
    taoUrlPosterCongKhai,
    xoaFileTamAnToan
} = require('../utils/moviePosterStorage');

// lấy danh sách phim đang chiếu
const getNowShowing = async (req, res) => {
    try {
        const danhSachPhim = await movieService.layPhimDangChieu();
        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSachPhim.length,
            duLieu: danhSachPhim
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// lấy danh sách phim sắp chiếu
const getComingSoon = async (req, res) => {
    try {
        const danhSachPhim = await movieService.layPhimSapChieu();
        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSachPhim.length,
            duLieu: danhSachPhim
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// tìm kiếm phim nhanh theo tên
const searchMovies = async (req, res) => {
    try {
        const { keyword } = req.query;
        
        // Bắt lỗi nếu frontend gọi API mà không truyền từ khóa
        if (!keyword) {
            return res.status(400).json({ 
                trangThai: "Thất bại", 
                chiTiet: "Vui lòng nhập từ khóa tìm kiếm" 
            });
        }

        const danhSachPhim = await movieService.timKiemPhimNhanh(keyword);
        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSachPhim.length,
            duLieu: danhSachPhim
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Bộ lọc phim nâng cao theo nhiều tiêu chí: trạng thái, thể loại, năm phát hành
const filterMovies = async (req, res) => {
    try {
        const { status, genre, year } = req.query;
        const danhSachPhim = await movieService.locPhim(status, genre, year);
        
        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSachPhim.length,
            duLieu: danhSachPhim
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Lấy chi tiết phim
const getMovieDetail = async (req, res) => {
    try {
        const { id } = req.params;
        const chiTietPhim = await movieService.layChiTietPhim(id);

        res.status(200).json({
            trangThai: "Thành công",
            duLieu: chiTietPhim
        });
    } catch (error) {
        if (error.message === "ID phim không hợp lệ") {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === "Không tìm thấy bộ phim này") {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Lấy tất cả phim (Admin)
const getAllMoviesAdmin = async (req, res) => {
    try {
        const danhSach = await movieService.layTatCaPhim();
        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSach.length,
            duLieu: danhSach
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Upload ảnh poster phim (Admin)
const uploadMoviePoster = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                trangThai: "Thất bại",
                thongBao: "Vui lòng chọn file ảnh poster!"
            });
        }

        const posterUrl = taoUrlPosterCongKhai(req, req.file.filename);
        return res.status(201).json({
            trangThai: "Thành công",
            thongBao: "Tải ảnh poster phim thành công",
            poster_url: posterUrl,
            duLieu: {
                poster_url: posterUrl,
                filename: req.file.filename,
                path: `/uploads/movies/${req.file.filename}`
            }
        });
    } catch (error) {
        if (req.file) {
            xoaFileTamAnToan(req.file.path);
        }
        return res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Tạo phim mới (Admin)
const createMovie = async (req, res) => {
    try {
        const publicBaseUrl = layPublicBaseUrl(req);
        const payload = { ...(req.body || {}) };
        if (req.file) {
            payload.poster_url = taoUrlPosterCongKhai(req, req.file.filename);
        }
        const ketQua = await movieService.taoPhim(payload, publicBaseUrl);
        res.status(201).json({
            trangThai: "Thành công",
            thongBao: "Tạo phim thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (req.file) {
            xoaFileTamAnToan(req.file.path);
        }
        if (error.message.includes('đã tồn tại')) {
            return res.status(409).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Cập nhật phim (Admin)
const updateMovie = async (req, res) => {
    try {
        const publicBaseUrl = layPublicBaseUrl(req);
        const payload = { ...(req.body || {}) };
        if (req.file) {
            payload.poster_url = taoUrlPosterCongKhai(req, req.file.filename);
        }
        const ketQua = await movieService.capNhatPhim(req.params.id, payload, publicBaseUrl);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Cập nhật phim thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (req.file) {
            xoaFileTamAnToan(req.file.path);
        }
        if (error.message === 'Không tìm thấy bộ phim này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Xóa phim (Admin)
const deleteMovie = async (req, res) => {
    try {
        const ketQua = await movieService.xoaPhim(req.params.id);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Đã xóa phim",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy bộ phim này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

module.exports = {
    getNowShowing,
    getComingSoon,
    searchMovies,
    filterMovies,
    getMovieDetail,
    getAllMoviesAdmin,
    uploadMoviePoster,
    createMovie,
    updateMovie,
    deleteMovie
};
