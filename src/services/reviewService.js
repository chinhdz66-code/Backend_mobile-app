const reviewModel = require('../models/reviewModel');
const movieModel = require('../models/movieModel');

// Lấy danh sách đánh giá của một bộ phim theo movieId
const layDanhSachDanhGia = async (movieId) => {
    if (isNaN(movieId)) {
        throw new Error("ID phim không hợp lệ");
    }
    return await reviewModel.layDanhGiaTheoPhim(movieId);
};

// Tạo đánh giá cho một bộ phim
const taoDanhGia = async (userId, movieId, rating, comment) => {
    if (!movieId || isNaN(movieId)) {
        throw new Error("ID phim không hợp lệ");
    }

    const soSao = Number(rating);
    if (!Number.isInteger(soSao) || soSao < 1 || soSao > 5) {
        throw new Error("Số sao đánh giá phải là số nguyên từ 1 đến 5");
    }

    const phim = await movieModel.layChiTietPhim(movieId);
    if (!phim) {
        throw new Error("Không tìm thấy bộ phim này");
    }

    const daDanhGia = await reviewModel.kiemTraDaDanhGia(userId, movieId);
    if (daDanhGia) {
        throw new Error("Bạn đã đánh giá bộ phim này rồi");
    }

    const noiDung = comment ? comment.trim() : null;
    const reviewId = await reviewModel.themDanhGia(userId, movieId, soSao, noiDung);

    return {
        review_id: reviewId,
        user_id: userId,
        movie_id: Number(movieId),
        rating: soSao,
        comment: noiDung
    };
};

// Lấy tất cả đánh giá (dùng cho Admin)
const layTatCaDanhGia = async () => {
    return await reviewModel.layTatCaDanhGia();
};

// Cập nhật đánh giá (chỉ chủ đánh giá hoặc admin)
const capNhatDanhGia = async (reviewId, userId, isAdmin, rating, comment) => {
    if (!reviewId || isNaN(reviewId)) {
        throw new Error('ID đánh giá không hợp lệ');
    }

    const existing = await reviewModel.timDanhGiaTheoId(reviewId);
    if (!existing) {
        throw new Error('Không tìm thấy đánh giá này');
    }
    if (existing.user_id !== userId && !isAdmin) {
        throw new Error('Bạn không có quyền chỉnh sửa đánh giá này');
    }

    const soSao = Number(rating);
    if (!Number.isInteger(soSao) || soSao < 1 || soSao > 5) {
        throw new Error('Số sao đánh giá phải là số nguyên từ 1 đến 5');
    }

    const noiDung = comment ? String(comment).trim() : null;
    if (!reviewModel.capNhatDanhGia(reviewId, soSao, noiDung)) {
        throw new Error('Không thể cập nhật đánh giá này');
    }

    return await reviewModel.timDanhGiaTheoId(reviewId);
};

// Xóa đánh giá (chỉ chủ đánh giá hoặc admin)
const xoaDanhGia = async (reviewId, userId, isAdmin) => {
    if (!reviewId || isNaN(reviewId)) {
        throw new Error('ID đánh giá không hợp lệ');
    }

    const existing = await reviewModel.timDanhGiaTheoId(reviewId);
    if (!existing) {
        throw new Error('Không tìm thấy đánh giá này');
    }
    if (existing.user_id !== userId && !isAdmin) {
        throw new Error('Bạn không có quyền xóa đánh giá này');
    }

    const daXoa = await reviewModel.xoaDanhGia(reviewId);
    if (!daXoa) {
        throw new Error('Không thể xóa đánh giá này');
    }
};

module.exports = {
    layDanhSachDanhGia,
    taoDanhGia,
    layTatCaDanhGia,
    capNhatDanhGia,
    xoaDanhGia
};