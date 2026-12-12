const pool = require('../database');

// Hàm lấy danh sách suất chiếu theo movieId, cinemaId, date và keyword
const layDanhSachSuatChieu = async ({ movieId, cinemaId, date, keyword }) => {
    let query = `
        SELECT 
            sh.showtime_id,
            sh.movie_id,
            m.title AS movie_title,
            m.duration_minutes,
            m.genre,
            m.poster_url,
            m.age_rating,
            sh.room_id,
            r.name AS room_name,
            r.capacity,
            c.cinema_id,
            c.name AS cinema_name,
            c.address AS cinema_address,
            sh.start_time,
            sh.end_time,
            sh.base_price,
            sh.member_price,
            (
                SELECT COUNT(*)
                FROM Booking_Seats bs
                JOIN Bookings b ON bs.booking_id = b.booking_id
                WHERE b.showtime_id = sh.showtime_id
                  AND b.status IN ('pending', 'paid')
            ) AS booked_seats
        FROM Showtimes sh
        JOIN Movies m ON sh.movie_id = m.movie_id
        JOIN Rooms r ON sh.room_id = r.room_id
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        WHERE 1 = 1
          AND sh.start_time > DATE_ADD(NOW(), INTERVAL 7 HOUR)
    `;
    const params = [];

    if (movieId) {
        query += ' AND sh.movie_id = ?';
        params.push(movieId);
    }
    if (cinemaId) {
        query += ' AND c.cinema_id = ?';
        params.push(cinemaId);
    }
    if (date) {
        query += ' AND DATE(sh.start_time) = ?';
        params.push(date);
    }
    if (keyword) {
        query += ' AND (m.title LIKE ? OR c.name LIKE ? OR c.address LIKE ?)';
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }

    query += ' ORDER BY c.cinema_id ASC, sh.start_time ASC';

    const [rows] = await pool.query(query, params);
    return rows;
};

// Hàm lấy thông tin chi tiết của một suất chiếu
const layThongTinSuatChieu = async (showtimeId) => {
    const query = `
        SELECT 
            sh.showtime_id,
            sh.movie_id,
            m.title AS movie_title,
            sh.room_id,
            r.name AS room_name,
            r.capacity,
            c.cinema_id,
            c.name AS cinema_name,
            sh.start_time,
            sh.end_time,
            sh.base_price,
            sh.member_price
        FROM Showtimes sh
        JOIN Movies m ON sh.movie_id = m.movie_id
        JOIN Rooms r ON sh.room_id = r.room_id
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        WHERE sh.showtime_id = ?
    `;
    const [rows] = await pool.query(query, [showtimeId]);
    return rows[0];
};

// Hàm thống kê tỷ lệ lấp đầy ghế theo rạp và từng suất chiếu
const thongKeTyLeLapDay = async ({ mode, date, month, year, cinemaId }) => {
    const bookedSeatsJoin = `
        LEFT JOIN (
            SELECT b.showtime_id, COUNT(*) AS booked_seats
            FROM Booking_Seats bs
            JOIN Bookings b ON bs.booking_id = b.booking_id
            WHERE b.status IN ('pending', 'paid')
            GROUP BY b.showtime_id
        ) bs ON bs.showtime_id = sh.showtime_id
    `;

    let condition = '';
    const params = [];

    if (mode === 'day') {
        condition = ' AND DATE(sh.start_time) = ?';
        params.push(date);
    } else if (mode === 'month') {
        condition = " AND DATE_FORMAT(sh.start_time, '%Y-%m') = ?";
        params.push(month);
    } else if (mode === 'year') {
        condition = ' AND YEAR(sh.start_time) = ?';
        params.push(Number(year));
    }

    if (cinemaId) {
        condition += ' AND c.cinema_id = ?';
        params.push(Number(cinemaId));
    }

    const queryCinemas = `
        SELECT
            c.cinema_id,
            c.name AS cinema_name,
            COUNT(*) AS showtime_count,
            SUM(r.capacity) AS total_seats,
            SUM(COALESCE(bs.booked_seats, 0)) AS booked_seats
        FROM Showtimes sh
        JOIN Movies m ON sh.movie_id = m.movie_id
        JOIN Rooms r ON sh.room_id = r.room_id
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        ${bookedSeatsJoin}
        WHERE 1 = 1
        ${condition}
        GROUP BY c.cinema_id, c.name
    `;

    const queryShowtimes = `
        SELECT
            sh.showtime_id,
            sh.movie_id,
            m.title AS movie_title,
            m.poster_url,
            sh.start_time,
            sh.end_time,
            r.room_id,
            r.name AS room_name,
            r.capacity,
            c.cinema_id,
            c.name AS cinema_name,
            COALESCE(bs.booked_seats, 0) AS booked_seats
        FROM Showtimes sh
        JOIN Movies m ON sh.movie_id = m.movie_id
        JOIN Rooms r ON sh.room_id = r.room_id
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        ${bookedSeatsJoin}
        WHERE 1 = 1
        ${condition}
        ORDER BY (COALESCE(bs.booked_seats, 0) / NULLIF(r.capacity, 0)) DESC, sh.start_time ASC
        LIMIT 500
    `;

    const queryTimeSlots = `
        SELECT
            t.slot,
            COUNT(*) AS showtime_count,
            SUM(t.capacity) AS total_seats,
            SUM(t.booked_seats) AS booked_seats
        FROM (
            SELECT
                CASE
                    WHEN HOUR(sh.start_time) BETWEEN 6 AND 10 THEN '09:00'
                    WHEN HOUR(sh.start_time) BETWEEN 11 AND 13 THEN '12:00'
                    WHEN HOUR(sh.start_time) BETWEEN 14 AND 16 THEN '15:00'
                    WHEN HOUR(sh.start_time) BETWEEN 17 AND 19 THEN '18:00'
                    WHEN HOUR(sh.start_time) BETWEEN 20 AND 23 THEN '21:00'
                    WHEN HOUR(sh.start_time) BETWEEN 0 AND 5 THEN '21:00'
                END AS slot,
                r.capacity,
                COALESCE(bs.booked_seats, 0) AS booked_seats
            FROM Showtimes sh
            JOIN Rooms r ON sh.room_id = r.room_id
            JOIN Cinemas c ON r.cinema_id = c.cinema_id
            ${bookedSeatsJoin}
            WHERE 1 = 1
            ${condition}
        ) t
        WHERE t.slot IS NOT NULL
        GROUP BY t.slot
    `;

    const [[cinemas], [showtimes], [timeSlots]] = await Promise.all([
        pool.query(queryCinemas, params),
        pool.query(queryShowtimes, params),
        pool.query(queryTimeSlots, params)
    ]);

    return { cinemas, showtimes, timeSlots };
};

// Hàm lấy sơ đồ ghế theo suất chiếu
const laySoDoGheTheoSuatChieu = async (showtimeId) => {
    const query = `
        SELECT 
            st.seat_id,
            st.seat_name,
            st.type,
            CASE 
                WHEN EXISTS (
                    SELECT 1
                    FROM Booking_Seats bs
                    JOIN Bookings b ON bs.booking_id = b.booking_id
                    WHERE b.showtime_id = sh.showtime_id
                      AND bs.seat_id = st.seat_id
                      AND b.status IN ('pending', 'paid')
                ) THEN 1
                ELSE 0
            END AS is_booked
        FROM Showtimes sh
        JOIN Seats st ON sh.room_id = st.room_id
        WHERE sh.showtime_id = ?
        ORDER BY st.seat_id ASC
    `;
    const [rows] = await pool.query(query, [showtimeId]);
    return rows;
};

// Hàm lấy tất cả suất chiếu (dành cho Admin)
const layTatCaSuatChieu = async () => {
    const query = `
        SELECT 
            sh.showtime_id,
            sh.movie_id,
            m.title AS movie_title,
            sh.room_id,
            r.name AS room_name,
            sh.start_time,
            sh.end_time,
            sh.base_price,
            sh.member_price
        FROM Showtimes sh
        JOIN Movies m ON sh.movie_id = m.movie_id
        JOIN Rooms r ON sh.room_id = r.room_id
        ORDER BY sh.start_time ASC
    `;
    const [rows] = await pool.query(query);
    return rows;
};

// Tìm suất chiếu theo ID
const timSuatChieuTheoId = async (showtimeId) => {
    const query = `
        SELECT 
            sh.showtime_id,
            sh.movie_id,
            m.title AS movie_title,
            sh.room_id,
            r.name AS room_name,
            sh.start_time,
            sh.end_time,
            sh.base_price,
            sh.member_price
        FROM Showtimes sh
        JOIN Movies m ON sh.movie_id = m.movie_id
        JOIN Rooms r ON sh.room_id = r.room_id
        WHERE sh.showtime_id = ?
    `;
    const [rows] = await pool.query(query, [showtimeId]);
    return rows[0];
};

// Tạo suất chiếu mới
const taoSuatChieu = async (data) => {
    const query = `
        INSERT INTO Showtimes (movie_id, room_id, start_time, end_time, base_price, member_price)
        VALUES (?, ?, ?, ?, ?, ?)
    `;
    const [result] = await pool.query(query, [
        data.movie_id,
        data.room_id,
        data.start_time,
        data.end_time,
        data.base_price,
        data.member_price
    ]);
    return result.insertId;
};

// Cập nhật suất chiếu
const capNhatSuatChieu = async (showtimeId, data) => {
    const query = `
        UPDATE Showtimes
        SET movie_id = ?, room_id = ?, start_time = ?, end_time = ?, base_price = ?, member_price = ?
        WHERE showtime_id = ?
    `;
    const [result] = await pool.query(query, [
        data.movie_id,
        data.room_id,
        data.start_time,
        data.end_time,
        data.base_price,
        data.member_price,
        showtimeId
    ]);
    return result.affectedRows > 0;
};

// Xóa suất chiếu
const xoaSuatChieu = async (showtimeId) => {
    const [result] = await pool.query(
        `DELETE FROM Showtimes WHERE showtime_id = ?`,
        [showtimeId]
    );
    return result.affectedRows > 0;
};

// Hàm kiểm tra suất chiếu trùng giờ trong cùng một phòng
const kiemTraQueDo = async ({ room_id, start_time, end_time, excludeShowtimeId }) => {
    const query = `
        SELECT COUNT(*) AS total
        FROM Showtimes
        WHERE room_id = ?
          AND showtime_id != ?
          AND start_time < ?
          AND end_time > ?
    `;
    const [rows] = await pool.query(query, [room_id, excludeShowtimeId || 0, end_time, start_time]);
    return rows[0].total > 0;
};

// Hàm lấy danh sách phòng kèm tên rạp (dùng cho dropdown ở trang quản trị)
const layDanhSachPhong = async () => {
    const query = `
        SELECT
            r.room_id,
            r.name AS room_name,
            r.capacity,
            c.cinema_id,
            c.name AS cinema_name
        FROM Rooms r
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        ORDER BY c.cinema_id ASC, r.room_id ASC
    `;
    const [rows] = await pool.query(query);
    return rows;
};

module.exports = {
    layDanhSachSuatChieu,
    layThongTinSuatChieu,
    laySoDoGheTheoSuatChieu,
    thongKeTyLeLapDay,
    layTatCaSuatChieu,
    timSuatChieuTheoId,
    taoSuatChieu,
    capNhatSuatChieu,
    xoaSuatChieu,
    kiemTraQueDo,
    layDanhSachPhong
};
