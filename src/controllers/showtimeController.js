const showtimeService = require('../services/showtimeService');

// Lấy danh sách suất chiếu theo movieId, cinemaId, date và keyword
const getShowtimes = async (req, res) => {
    try {
        const { movie_id, cinema_id, date, keyword } = req.query;
        const ketQua = await showtimeService.layLichChieu({
            movieId: movie_id,
            cinemaId: cinema_id,
            date,
            keyword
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

// Thống kê tỷ lệ lấp đầy ghế theo rạp + từng suất chiếu (chỉ Admin)
const getOccupancy = async (req, res) => {
    try {
        const { mode, date, month, year, cinema_id } = req.query;
        const duLieu = await showtimeService.layTyLeLapDay({
            mode,
            date,
            month,
            year,
            cinemaId: cinema_id
        });

        return res.status(200).json({
            trangThai: "Thành công",
            duLieu
        });
    } catch (error) {
        const loiClient = [
            'Chế độ thời gian không hợp lệ',
            'Ngày không hợp lệ (định dạng YYYY-MM-DD)',
            'Tháng không hợp lệ (định dạng YYYY-MM)',
            'Năm không hợp lệ (định dạng YYYY)',
            'ID rạp không hợp lệ'
        ];
        if (loiClient.includes(error.message)) {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Lấy sơ đồ ghế theo showtimeId
const getSeatsByShowtime = async (req, res) => {
    try {
        const { showtimeId } = req.params;
        const ketQua = await showtimeService.laySoDoGhe(showtimeId);

        res.status(200).json({
            trangThai: "Thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === "ID suất chiếu không hợp lệ") {
            return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message === "Không tìm thấy suất chiếu này") {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};


// Lấy tất cả suất chiếu (Admin)
const getAllShowtimesAdmin = async (req, res) => {
    try {
        const danhSach = await showtimeService.layTatCaSuatChieu();
        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSach.length,
            duLieu: danhSach
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Tạo suất chiếu mới (Admin)
const createShowtime = async (req, res) => {
    try {
        const ketQua = await showtimeService.taoSuatChieu(req.body);
        res.status(201).json({
            trangThai: "Thành công",
            thongBao: "Tạo suất chiếu thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy phim này' || error.message === 'Không tìm thấy phòng này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message.includes('trùng giờ')) {
            return res.status(409).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Cập nhật suất chiếu (Admin)
const updateShowtime = async (req, res) => {
    try {
        const ketQua = await showtimeService.capNhatSuatChieu(req.params.id, req.body);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Cập nhật suất chiếu thành công",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy suất chiếu này' || error.message === 'Không tìm thấy phim này' || error.message === 'Không tìm thấy phòng này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        if (error.message.includes('trùng giờ')) {
            return res.status(409).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

// Xóa suất chiếu (Admin)
const deleteShowtime = async (req, res) => {
    try {
        const ketQua = await showtimeService.xoaSuatChieu(req.params.id);
        res.status(200).json({
            trangThai: "Thành công",
            thongBao: "Đã xóa suất chiếu",
            duLieu: ketQua
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy suất chiếu này') {
            return res.status(404).json({ trangThai: "Thất bại", chiTiet: error.message });
        }
        return res.status(400).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};


// Lấy danh sách phòng kèm tên rạp (dùng cho dropdown ở trang quản trị)
const getRooms = async (req, res) => {
    try {
        const danhSach = await showtimeService.layDanhSachPhong();
        res.status(200).json({
            trangThai: "Thành công",
            soLuong: danhSach.length,
            duLieu: danhSach
        });
    } catch (error) {
        res.status(500).json({ trangThai: "Thất bại", chiTiet: error.message });
    }
};

module.exports = {
    getShowtimes,
    getSeatsByShowtime,
    getOccupancy,
    getRooms,
    getAllShowtimesAdmin,
    createShowtime,
    updateShowtime,
    deleteShowtime
};
