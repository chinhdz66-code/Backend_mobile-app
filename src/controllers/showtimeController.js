const showtimeService = require('../services/showtimeService');

// Lấy danh sách suất chiếu theo movieId, cinemaId và date
const getShowtimes = async (req, res) => {
    try {
        const { movie_id, cinema_id, date } = req.query;
        const ketQua = await showtimeService.layLichChieu({
            movieId: movie_id,
            cinemaId: cinema_id,
            date
        });

        res.status(200).json({
            trangThai: "Thành công",
            soLuongNhom: ketQua.length,
            duLieu: ketQua
        });
    } catch (error) {
        const loiClient = [
            "Vui lòng chọn ít nhất một điều kiện lọc (movie_id, cinema_id hoặc date)",
            "ID phim không hợp lệ",
            "ID rạp không hợp lệ",
            "Định dạng ngày phải là YYYY-MM-DD"
        ];
        if (loiClient.includes(error.message)) {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

module.exports = {
    getShowtimes
};