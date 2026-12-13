const movieModel = require('../models/movieModel');
const {
    chuanHoaHoacTaiPosterVeThuMucMovies,
    xoaFileTamAnToan
} = require('../utils/moviePosterStorage');

// xử lý lấy danh sách phim đang chiếu
const layPhimDangChieu = async () => {
    // Đang chiếu: Phim mới ra mắt (gần đây nhất) xếp lên đầu 
    const movies = await movieModel.layPhimTheoTrangThai('now_showing', 'DESC');
    return movies;
};

// xử lý lấy danh sách phim sắp chiếu
const layPhimSapChieu = async () => {
    // Sắp chiếu: Phim chiếu tuần sau xếp trên, phim chiếu năm sau xếp dưới 
    const movies = await movieModel.layPhimTheoTrangThai('coming_soon', 'ASC');
    return movies;
};

// xử lý tìm kiếm phim nhanh theo tên
const timKiemPhimNhanh = async (keyword) => {
    return await movieModel.timKiemTheoTen(keyword);
};

// xử lý lọc phim nâng cao theo nhiều tiêu chí: trạng thái, thể loại, năm phát hành
const locPhim = async (status, genre, year) => {
    return await movieModel.locPhimNangCao(status, genre, year);
};

// xử lý lấy chi tiết phim theo movieId
const layChiTietPhim = async (movieId) => {
    if (isNaN(movieId)) {
        throw new Error("ID phim không hợp lệ");
    }

    const phim = await movieModel.layChiTietPhim(movieId);

    if (!phim) {
        throw new Error("Không tìm thấy bộ phim này");
    }

    return phim;
};

// Chuẩn hóa dữ liệu đầu vào khi tạo/sửa phim
const chuanHoaDuLieuPhim = (payload) => {
    const { title, poster_url, genre, release_date, status, age_rating, duration_minutes } = payload || {};

    if (!title || typeof title !== 'string' || title.trim() === '') {
        throw new Error('Vui lòng nhập tên phim');
    }
    if (!['now_showing', 'coming_soon'].includes(status)) {
        throw new Error('Trạng thái phải là now_showing hoặc coming_soon');
    }
    if (!release_date || !/^\d{4}-\d{2}-\d{2}$/.test(release_date)) {
        throw new Error('Ngày phát hành phải đúng định dạng YYYY-MM-DD');
    }
    if (age_rating !== undefined && age_rating !== null && age_rating !== '' && !/^\d{1,2}$/.test(String(age_rating))) {
        throw new Error('Độ tuổi (age_rating) phải là số nguyên từ 1 đến 99');
    }
    if (duration_minutes !== undefined && duration_minutes !== null && duration_minutes !== '' && (isNaN(Number(duration_minutes)) || Number(duration_minutes) <= 0 || Number(duration_minutes) > 999)) {
        throw new Error('Thời lượng (duration_minutes) phải lớn hơn 0');
    }
    return {
        title: title.trim(),
        poster_url: poster_url && typeof poster_url === 'string' && poster_url.trim() !== '' ? poster_url.trim() : null,
        genre: genre && typeof genre === 'string' && genre.trim() !== '' ? genre.trim() : null,
        release_date,
        status,
        age_rating: (age_rating === undefined || age_rating === null || age_rating === '') ? null : Number(age_rating),
        duration_minutes: (duration_minutes === undefined || duration_minutes === null || duration_minutes === '') ? null : Number(duration_minutes)
    };
};

// Lấy tất cả phim (dành cho Admin)
const layTatCaPhim = async () => {
    return await movieModel.layTatCaPhim();
};

// Tạo phim mới
const taoPhim = async (payload, publicBaseUrl) => {
    const data = chuanHoaDuLieuPhim(payload);

    const existing = await movieModel.layTatCaPhim();
    if (existing.some((m) => m.title.toLowerCase() === data.title.toLowerCase())) {
        throw new Error(`Phim "${data.title}" đã tồn tại`);
    }

    const { posterUrl, downloadedFilePath } = await chuanHoaHoacTaiPosterVeThuMucMovies(
        data.poster_url,
        publicBaseUrl
    );
    data.poster_url = posterUrl;

    try {
        const newId = await movieModel.taoPhim(data);
        return await movieModel.timPhimTheoId(newId);
    } catch (error) {
        xoaFileTamAnToan(downloadedFilePath);
        throw error;
    }
};

// Cập nhật phim
const capNhatPhim = async (id, payload, publicBaseUrl) => {
    const movieId = Number(id);
    if (!Number.isInteger(movieId) || movieId <= 0) {
        throw new Error('ID phim không hợp lệ');
    }

    const current = await movieModel.timPhimTheoId(movieId);
    if (!current) {
        throw new Error('Không tìm thấy bộ phim này');
    }

    const data = chuanHoaDuLieuPhim(payload);

    const duplicate = await movieModel.layTatCaPhim();
    if (duplicate.some((m) => m.movie_id !== movieId && m.title.toLowerCase() === data.title.toLowerCase())) {
        throw new Error(`Tên phim "${data.title}" đã được dùng cho phim khác`);
    }

    const { posterUrl, downloadedFilePath } = await chuanHoaHoacTaiPosterVeThuMucMovies(
        data.poster_url,
        publicBaseUrl
    );
    data.poster_url = posterUrl;

    try {
        await movieModel.capNhatPhim(movieId, data);
        return await movieModel.timPhimTheoId(movieId);
    } catch (error) {
        xoaFileTamAnToan(downloadedFilePath);
        throw error;
    }
};

// Xóa phim
const xoaPhim = async (id) => {
    const movieId = Number(id);
    if (!Number.isInteger(movieId) || movieId <= 0) {
        throw new Error('ID phim không hợp lệ');
    }

    const current = await movieModel.timPhimTheoId(movieId);
    if (!current) {
        throw new Error('Không tìm thấy bộ phim này');
    }

    await movieModel.xoaPhim(movieId);
    return { movie_id: movieId };
};

module.exports = {
    layPhimDangChieu,
    layPhimSapChieu,
    timKiemPhimNhanh,
    locPhim,
    layChiTietPhim,
    layTatCaPhim,
    taoPhim,
    capNhatPhim,
    xoaPhim
};
