const showtimeModel = require('../models/showtimeModel');

// Hàm lấy danh sách suất chiếu theo movieId, cinemaId, date và keyword
const layLichChieu = async ({ movieId, cinemaId, date, keyword }) => {
    // Bắt buộc truyền ít nhất 1 bộ lọc để tránh tải cùng lúc cả 2.000 suất chiếu
    if (!movieId && !cinemaId && !date && !keyword) {
        throw new Error("Vui lòng chọn ít nhất một điều kiện lọc (movie_id, cinema_id hoặc date)");
    }

    if (movieId && isNaN(movieId)) {
        throw new Error("ID phim không hợp lệ");
    }

    if (cinemaId && isNaN(cinemaId)) {
        throw new Error("ID rạp không hợp lệ");
    }

    const regexNgay = /^\d{4}-\d{2}-\d{2}$/;
    if (date && !regexNgay.test(date)) {
        throw new Error("Định dạng ngày phải là YYYY-MM-DD");
    }

    const rows = await showtimeModel.layDanhSachSuatChieu({ movieId, cinemaId, date, keyword });

    // Nếu khách chọn theo RẠP (có cinemaId nhưng không truyền movieId) -> gom nhóm theo PHIM
    if (cinemaId && !movieId) {
        const mapPhim = new Map();
        for (const row of rows) {
            if (!mapPhim.has(row.movie_id)) {
                mapPhim.set(row.movie_id, {
                    movie_id: row.movie_id,
                    movie_title: row.movie_title,
                    duration_minutes: row.duration_minutes,
                    genre: row.genre,
                    poster_url: row.poster_url,
                    age_rating: row.age_rating,
                    showtimes: []
                });
            }

            mapPhim.get(row.movie_id).showtimes.push({
                showtime_id: row.showtime_id,
                room_id: row.room_id,
                room_name: row.room_name,
                start_time: row.start_time,
                end_time: row.end_time,
                base_price: Number(row.base_price),
                member_price: Number(row.member_price),
                capacity: row.capacity,
                available_seats: row.capacity - Number(row.booked_seats)
            });
        }
        return Array.from(mapPhim.values());
    }

    // Các trường hợp còn lại (chọn theo Phim, chọn cả Phim+Rạp, hoặc chỉ chọn Ngày) -> gom nhóm theo RẠP
    const mapRap = new Map();
    for (const row of rows) {
        if (!mapRap.has(row.cinema_id)) {
            mapRap.set(row.cinema_id, {
                cinema_id: row.cinema_id,
                cinema_name: row.cinema_name,
                cinema_address: row.cinema_address,
                showtimes: []
            });
        }

        mapRap.get(row.cinema_id).showtimes.push({
            showtime_id: row.showtime_id,
            movie_id: row.movie_id,
            movie_title: row.movie_title,
            room_id: row.room_id,
            room_name: row.room_name,
            start_time: row.start_time,
            end_time: row.end_time,
            base_price: Number(row.base_price),
            member_price: Number(row.member_price),
            capacity: row.capacity,
            available_seats: row.capacity - Number(row.booked_seats)
        });
    }

    return Array.from(mapRap.values());
};

// Hàm thống kê tỷ lệ lấp đầy ghế theo rạp + từng suất chiếu
const layTyLeLapDay = async ({ mode, date, month, year, cinemaId }) => {
    const selectedMode = mode || 'day';
    const allowedModes = ['day', 'month', 'year'];
    if (!allowedModes.includes(selectedMode)) {
        throw new Error('Chế độ thời gian không hợp lệ');
    }

    const query = { mode: selectedMode };
    let label = '';

    if (selectedMode === 'day') {
        if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            throw new Error('Ngày không hợp lệ (định dạng YYYY-MM-DD)');
        }
        query.date = date;
        const [y, m, d] = date.split('-');
        label = `${d}/${m}/${y}`;
    } else if (selectedMode === 'month') {
        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
            throw new Error('Tháng không hợp lệ (định dạng YYYY-MM)');
        }
        query.month = month;
        const [y, m] = month.split('-');
        label = `Tháng ${m}/${y}`;
    } else {
        if (!year || !/^\d{4}$/.test(String(year))) {
            throw new Error('Năm không hợp lệ (định dạng YYYY)');
        }
        query.year = Number(year);
        label = `Năm ${year}`;
    }

    if (cinemaId !== undefined && cinemaId !== null && cinemaId !== '') {
        if (isNaN(cinemaId)) {
            throw new Error('ID rạp không hợp lệ');
        }
        query.cinemaId = Number(cinemaId);
    }

    const { cinemas, showtimes, timeSlots } = await showtimeModel.thongKeTyLeLapDay(query);

    const tinhTyLe = (bookedSeats, totalSeats) => {
        if (!totalSeats || totalSeats <= 0) return 0;
        return Math.round((bookedSeats / totalSeats) * 1000) / 10;
    };

    const normalizedCinemas = cinemas.map((row) => {
        const showtimeCount = Number(row.showtime_count);
        const totalSeats = Number(row.total_seats);
        const bookedSeats = Number(row.booked_seats);
        return {
            cinema_id: row.cinema_id,
            cinema_name: row.cinema_name,
            showtime_count: showtimeCount,
            total_seats: totalSeats,
            booked_seats: bookedSeats,
            occupancy: tinhTyLe(bookedSeats, totalSeats)
        };
    }).sort((a, b) => b.occupancy - a.occupancy || b.booked_seats - a.booked_seats);

    const normalizedShowtimes = showtimes.map((row) => {
        const capacity = Number(row.capacity);
        const bookedSeats = Number(row.booked_seats);
        return {
            showtime_id: row.showtime_id,
            movie_id: row.movie_id,
            movie_title: row.movie_title,
            poster_url: row.poster_url,
            start_time: row.start_time,
            end_time: row.end_time,
            room_id: row.room_id,
            room_name: row.room_name,
            capacity,
            booked_seats: bookedSeats,
            available_seats: Math.max(capacity - bookedSeats, 0),
            cinema_id: row.cinema_id,
            cinema_name: row.cinema_name,
            occupancy: tinhTyLe(bookedSeats, capacity)
        };
    });

    const slotOrder = ['09:00', '12:00', '15:00', '18:00', '21:00'];
    const slotMap = new Map(timeSlots.map((row) => [row.slot, row]));
    const normalizedTimeSlots = slotOrder.map((slot) => {
        const row = slotMap.get(slot);
        const showtimeCount = row ? Number(row.showtime_count) : 0;
        const totalSeats = row ? Number(row.total_seats) : 0;
        const bookedSeats = row ? Number(row.booked_seats) : 0;
        return {
            slot,
            showtime_count: showtimeCount,
            total_seats: totalSeats,
            booked_seats: bookedSeats,
            occupancy: tinhTyLe(bookedSeats, totalSeats)
        };
    });

    const tongSuat = normalizedCinemas.reduce((sum, row) => sum + row.showtime_count, 0);
    const tongGhe = normalizedCinemas.reduce((sum, row) => sum + row.total_seats, 0);
    const gheDaBan = normalizedCinemas.reduce((sum, row) => sum + row.booked_seats, 0);

    return {
        mode: selectedMode,
        label,
        summary: {
            showtime_count: tongSuat,
            total_seats: tongGhe,
            booked_seats: gheDaBan,
            occupancy: tinhTyLe(gheDaBan, tongGhe)
        },
        cinemas: normalizedCinemas,
        time_slots: normalizedTimeSlots,
        showtimes: normalizedShowtimes
    };
};

// Hàm lấy sơ đồ ghế của một suất chiếu (kèm giá từng ghế theo member_price + phụ thu sweetbox 20k)
const laySoDoGhe = async (showtimeId) => {
    if (isNaN(showtimeId)) {
        throw new Error("ID suất chiếu không hợp lệ");
    }

    const suatChieuRaw = await showtimeModel.layThongTinSuatChieu(showtimeId);
    if (!suatChieuRaw) {
        throw new Error("Không tìm thấy suất chiếu này");
    }

    const suatChieu = {
        ...suatChieuRaw,
        base_price: Number(suatChieuRaw.base_price),
        member_price: Number(suatChieuRaw.member_price)
    };

    const danhSachGheRaw = await showtimeModel.laySoDoGheTheoSuatChieu(showtimeId);
    const danhSachGhe = danhSachGheRaw.map((ghe) => {
        const giaGhe = ghe.type === 'sweetbox'
            ? suatChieu.member_price + 20000
            : suatChieu.member_price;

        return {
            seat_id: ghe.seat_id,
            seat_name: ghe.seat_name,
            type: ghe.type,
            price: giaGhe,
            is_booked: Boolean(ghe.is_booked)
        };
    });

    const availableSeats = danhSachGhe.filter((ghe) => !ghe.is_booked).length;

    return {
        showtime: suatChieu,
        total_seats: danhSachGhe.length,
        available_seats: availableSeats,
        seats: danhSachGhe
    };
};

// ---------- CRUD dành cho Admin: suất chiếu ----------

const pool = require('../database');

const kiemPhimTonTai = async (movieId) => {
    const [rows] = await pool.query('SELECT 1 AS ok FROM Movies WHERE movie_id = ?', [movieId]);
    return rows.length > 0;
};

const kiemPhongTonTai = async (roomId) => {
    const [rows] = await pool.query('SELECT 1 AS ok FROM Rooms WHERE room_id = ?', [roomId]);
    return rows.length > 0;
};

const chuanHoaDuLieuSuatChieu = (payload) => {
    const { movie_id, room_id, start_time, end_time, base_price, member_price } = payload || {};

    if (!movie_id || isNaN(movie_id)) {
        throw new Error('ID phim không hợp lệ');
    }
    if (!room_id || isNaN(room_id)) {
        throw new Error('ID phòng không hợp lệ');
    }
    if (!start_time || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(start_time)) {
        throw new Error('Thời gian bắt đầu phải đúng định dạng YYYY-MM-DD HH:mm');
    }
    if (!end_time || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(end_time)) {
        throw new Error('Thời gian kết thúc phải đúng định dạng YYYY-MM-DD HH:mm');
    }
    if (start_time >= end_time) {
        throw new Error('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
    }
    if (base_price === undefined || base_price === null || isNaN(Number(base_price)) || Number(base_price) < 0) {
        throw new Error('Giá gốc phải lớn hơn hoặc bằng 0');
    }
    if (member_price === undefined || member_price === null || isNaN(Number(member_price)) || Number(member_price) < 0) {
        throw new Error('Giá thành viên phải lớn hơn hoặc bằng 0');
    }
    return {
        movie_id: Number(movie_id),
        room_id: Number(room_id),
        start_time,
        end_time,
        base_price: Number(base_price),
        member_price: Number(member_price)
    };
};

const layTatCaSuatChieu = async () => {
    return await showtimeModel.layTatCaSuatChieu();
};

const taoSuatChieu = async (payload) => {
    const data = chuanHoaDuLieuSuatChieu(payload);

    if (!(await kiemPhimTonTai(data.movie_id))) {
        throw new Error('Không tìm thấy phim này');
    }
    if (!(await kiemPhongTonTai(data.room_id))) {
        throw new Error('Không tìm thấy phòng này');
    }

    if (await showtimeModel.kiemTraQueDo({ room_id: data.room_id, start_time: data.start_time, end_time: data.end_time })) {
        throw new Error('Suất chiếu trùng giờ trong cùng một phòng');
    }

    const newId = await showtimeModel.taoSuatChieu(data);
    return await showtimeModel.timSuatChieuTheoId(newId);
};

const capNhatSuatChieu = async (id, payload) => {
    const showtimeId = Number(id);
    if (!Number.isInteger(showtimeId) || showtimeId <= 0) {
        throw new Error('ID suất chiếu không hợp lệ');
    }

    const current = await showtimeModel.timSuatChieuTheoId(showtimeId);
    if (!current) {
        throw new Error('Không tìm thấy suất chiếu này');
    }

    const data = chuanHoaDuLieuSuatChieu(payload);

    if (!(await kiemPhimTonTai(data.movie_id))) {
        throw new Error('Không tìm thấy phim này');
    }
    if (!(await kiemPhongTonTai(data.room_id))) {
        throw new Error('Không tìm thấy phòng này');
    }

    if (await showtimeModel.kiemTraQueDo({ room_id: data.room_id, start_time: data.start_time, end_time: data.end_time, excludeShowtimeId: showtimeId })) {
        throw new Error('Suất chiếu trùng giờ trong cùng một phòng');
    }

    await showtimeModel.capNhatSuatChieu(showtimeId, data);
    return await showtimeModel.timSuatChieuTheoId(showtimeId);
};

const xoaSuatChieu = async (id) => {
    const showtimeId = Number(id);
    if (!Number.isInteger(showtimeId) || showtimeId <= 0) {
        throw new Error('ID suất chiếu không hợp lệ');
    }

    const current = await showtimeModel.timSuatChieuTheoId(showtimeId);
    if (!current) {
        throw new Error('Không tìm thấy suất chiếu này');
    }

    await showtimeModel.xoaSuatChieu(showtimeId);
    return { showtime_id: showtimeId };
};

// Lấy danh sách phòng kèm tên rạp (dùng cho dropdown ở trang quản trị)
const layDanhSachPhong = async () => {
    return await showtimeModel.layDanhSachPhong();
};

module.exports = {
    layLichChieu,
    laySoDoGhe,
    layTyLeLapDay,
    layTatCaSuatChieu,
    taoSuatChieu,
    capNhatSuatChieu,
    xoaSuatChieu,
    layDanhSachPhong
};