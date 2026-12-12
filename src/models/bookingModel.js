const pool = require('../database');

// Hàm lấy thông tin suất chiếu (kèm phòng, rạp, phim)
const layThongTinSuatChieu = async (showtimeId) => {
    const query = `
        SELECT 
            st.showtime_id, st.room_id, st.start_time, st.end_time,
            st.base_price, st.member_price,
            m.title AS movie_title, m.poster_url,
            r.name AS room_name,
            c.name AS cinema_name, c.address AS cinema_address
        FROM Showtimes st
        JOIN Movies m ON st.movie_id = m.movie_id
        JOIN Rooms r ON st.room_id = r.room_id
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        WHERE st.showtime_id = ?
    `;
    const [rows] = await pool.query(query, [showtimeId]);
    return rows[0];
};

// Hàm lấy danh sách ghế khách chọn (bắt buộc thuộc đúng room_id của suất chiếu)
const layDanhSachGheTheoIds = async (seatIds, roomId) => {
    const query = `
        SELECT seat_id, seat_name, type
        FROM Seats
        WHERE seat_id IN (?) AND room_id = ?
    `;
    const [rows] = await pool.query(query, [seatIds, roomId]);
    return rows;
};

// Hàm lấy giá gốc các món bắp nước khách chọn
const layDanhSachBapNuocTheoIds = async (snackIds) => {
    if (!snackIds || snackIds.length === 0) return [];
    const query = `
        SELECT snack_id, name, price
        FROM Snacks
        WHERE snack_id IN (?)
    `;
    const [rows] = await pool.query(query, [snackIds]);
    return rows;
};

// Hàm tạo đơn + khóa ghế + lưu bắp nước trong cùng 1 Transaction (chống đặt trùng ghế)
const taoDonDatVeTransaction = async (bookingData, seatItems, snackItems) => {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        // 1. Lưu hóa đơn trạng thái pending, giữ ghế 10 phút theo giờ VN (UTC+7)
        const queryBooking = `
            INSERT INTO Bookings (
                user_id, showtime_id, promotion_id, order_code,
                original_price, discount_amount, total_price,
                status, payment_method, expires_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 'VIETQR', DATE_ADD(DATE_ADD(NOW(), INTERVAL 7 HOUR), INTERVAL 10 MINUTE))
        `;
        const [bookingResult] = await conn.query(queryBooking, [
            bookingData.user_id,
            bookingData.showtime_id,
            bookingData.promotion_id,
            bookingData.order_code,
            bookingData.original_price,
            bookingData.discount_amount,
            bookingData.total_price
        ]);

        const bookingId = bookingResult.insertId;

        // 2. Chèn ghế vào Booking_Seats (is_active = 1 -> trùng ghế MySQL lập tức báo lỗi ER_DUP_ENTRY)
        const querySeats = `
            INSERT INTO Booking_Seats (booking_id, showtime_id, seat_id, price_at_booking, is_active)
            VALUES ?
        `;
        const seatValues = seatItems.map((s) => [
            bookingId,
            bookingData.showtime_id,
            s.seat_id,
            s.price_at_booking,
            1
        ]);
        await conn.query(querySeats, [seatValues]);

        // 3. Chèn bắp nước nếu khách có mua kèm
        if (snackItems && snackItems.length > 0) {
            const querySnacks = `
                INSERT INTO Booking_Snacks (booking_id, snack_id, quantity, price_at_booking)
                VALUES ?
            `;
            const snackValues = snackItems.map((sn) => [
                bookingId,
                sn.snack_id,
                sn.quantity,
                sn.price_at_booking
            ]);
            await conn.query(querySnacks, [snackValues]);
        }

        await conn.commit();
        return bookingId;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

// Hàm cập nhật mã QR và link thanh toán sau khi gọi PayOS thành công
const capNhatThongTinThanhToan = async (bookingId, qrCode, checkoutUrl) => {
    const query = `
        UPDATE Bookings
        SET qr_code = ?, checkout_url = ?
        WHERE booking_id = ?
    `;
    await pool.query(query, [qrCode, checkoutUrl, bookingId]);
};

// Hàm hủy đơn và nhả ghế (khi PayOS lỗi hoặc khách tự hủy đơn pending)
const huyDonVaNhaGhe = async (bookingId, newStatus = 'cancelled') => {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [result] = await conn.query(
            `UPDATE Bookings SET status = ? WHERE booking_id = ? AND status = 'pending'`,
            [newStatus, bookingId]
        );

        if (result.affectedRows > 0) {
            await conn.query(
                `UPDATE Booking_Seats SET is_active = NULL WHERE booking_id = ?`,
                [bookingId]
            );
        }

        await conn.commit();
        return result.affectedRows > 0;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

// Hàm quét tự động các đơn pending quá 10 phút theo giờ VN (UTC+7) để đổi sang expired và nhả ghế
const nhaGheDonQuaHan = async () => {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [expiredRows] = await conn.query(
            `SELECT booking_id FROM Bookings
             WHERE status = 'pending' AND expires_at < DATE_ADD(NOW(), INTERVAL 7 HOUR)`
        );

        if (expiredRows.length === 0) {
            await conn.commit();
            return 0;
        }

        const expiredIds = expiredRows.map((row) => row.booking_id);

        await conn.query(
            `UPDATE Bookings SET status = 'expired' WHERE booking_id IN (?)`,
            [expiredIds]
        );
        await conn.query(
            `UPDATE Booking_Seats SET is_active = NULL WHERE booking_id IN (?)`,
            [expiredIds]
        );

        await conn.commit();
        return expiredIds.length;
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
};

// Hàm tìm đơn theo order_code (phục vụ đối soát Webhook PayOS và lấy email gửi vé)
const timDonTheoOrderCode = async (orderCode) => {
    const query = `
        SELECT 
            b.*,
            u.full_name, u.email,
            st.start_time,
            m.title AS movie_title,
            r.name AS room_name,
            c.name AS cinema_name, c.address AS cinema_address,
            GROUP_CONCAT(s.seat_name ORDER BY s.seat_name SEPARATOR ', ') AS seat_names
        FROM Bookings b
        JOIN Users u ON b.user_id = u.user_id
        JOIN Showtimes st ON b.showtime_id = st.showtime_id
        JOIN Movies m ON st.movie_id = m.movie_id
        JOIN Rooms r ON st.room_id = r.room_id
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        LEFT JOIN Booking_Seats bs ON b.booking_id = bs.booking_id
        LEFT JOIN Seats s ON bs.seat_id = s.seat_id
        WHERE b.order_code = ?
        GROUP BY b.booking_id
    `;
    const [rows] = await pool.query(query, [orderCode]);
    return rows[0];
};

// Hàm xác nhận thanh toán thành công từ Webhook (chống xử lý trùng, lưu paid_at theo giờ VN)
const xacNhanThanhToanTheoOrderCode = async (orderCode) => {
    const query = `
        UPDATE Bookings
        -- Lưu thời điểm thanh toán thực tế theo giờ VN (UTC+7) khi đơn chuyển sang paid (chỉ gán nếu chưa có)
        SET status = 'paid',
            paid_at = COALESCE(paid_at, DATE_ADD(NOW(), INTERVAL 7 HOUR))
        WHERE order_code = ? AND status = 'pending'
    `;
    const [result] = await pool.query(query, [orderCode]);
    return result.affectedRows > 0;
};

// Hàm lấy danh sách "Vé của tôi" (My Tickets) theo userId
const layDanhSachVeCuaUser = async (userId) => {
    const query = `
        SELECT 
            b.booking_id, b.order_code, b.original_price, b.discount_amount, b.total_price,
            b.status, b.payment_method, b.qr_code, b.checkout_url,
            b.expires_at,
            DATE_FORMAT(b.paid_at, '%Y-%m-%d %H:%i:%s') AS paid_at,
            DATE_FORMAT(DATE_ADD(b.created_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS created_at,
            st.showtime_id, st.start_time, st.end_time,
            m.movie_id, m.title AS movie_title, m.poster_url, m.age_rating, m.duration_minutes,
            r.name AS room_name,
            c.cinema_id, c.name AS cinema_name, c.address AS cinema_address,
            GROUP_CONCAT(s.seat_name ORDER BY s.seat_name SEPARATOR ', ') AS seat_names
        FROM Bookings b
        JOIN Showtimes st ON b.showtime_id = st.showtime_id
        JOIN Movies m ON st.movie_id = m.movie_id
        JOIN Rooms r ON st.room_id = r.room_id
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        LEFT JOIN Booking_Seats bs ON b.booking_id = bs.booking_id
        LEFT JOIN Seats s ON bs.seat_id = s.seat_id
        WHERE b.user_id = ?
        GROUP BY b.booking_id
        ORDER BY b.created_at DESC
    `;
    const [rows] = await pool.query(query, [userId]);
    return rows;
};

// Hàm lấy TOÀN BỘ đơn đặt vé (dành cho web admin, có filter trạng thái + phân trang)
const layTatCaDonDatVe = async ({ status, page = 1, limit = 20 }) => {
    const giaHan = Math.min(Math.max(Number(page) || 1, 1), 10000);
    const gioiHan = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const offset = (giaHan - 1) * gioiHan;

    const whereParts = [];
    const params = [];
    if (status && ['pending', 'paid', 'cancelled', 'expired'].includes(status)) {
        whereParts.push('b.status = ?');
        params.push(status);
    }
    const whereClause = whereParts.length > 0 ? 'WHERE ' + whereParts.join(' AND ') : '';

    const queryCount = `SELECT COUNT(*) AS total FROM Bookings b ${whereClause}`;
    const [countRows] = await pool.query(queryCount, params);
    const total = Number(countRows[0].total);

    const query = `
        SELECT 
            b.booking_id, b.user_id, b.order_code, b.original_price, b.discount_amount,
            b.total_price, b.status, b.payment_method, b.qr_code, b.checkout_url,
            b.expires_at,
            DATE_FORMAT(b.paid_at, '%Y-%m-%d %H:%i:%s') AS paid_at,
            DATE_FORMAT(DATE_ADD(b.created_at, INTERVAL 7 HOUR), '%Y-%m-%d %H:%i:%s') AS created_at,
            u.full_name, u.email, u.phone,
            st.start_time,
            m.movie_id, m.title AS movie_title, m.poster_url,
            r.name AS room_name,
            c.cinema_id, c.name AS cinema_name,
            GROUP_CONCAT(s.seat_name ORDER BY s.seat_name SEPARATOR ', ') AS seat_names,
            (SELECT SUM(bsn.quantity) FROM Booking_Snacks bsn WHERE bsn.booking_id = b.booking_id) AS snack_count
        FROM Bookings b
        JOIN Users u ON b.user_id = u.user_id
        JOIN Showtimes st ON b.showtime_id = st.showtime_id
        JOIN Movies m ON st.movie_id = m.movie_id
        JOIN Rooms r ON st.room_id = r.room_id
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        LEFT JOIN Booking_Seats bs ON b.booking_id = bs.booking_id
        LEFT JOIN Seats s ON bs.seat_id = s.seat_id
        ${whereClause}
        GROUP BY b.booking_id
        ORDER BY b.created_at DESC
        LIMIT ? OFFSET ?
    `;
    const [rows] = await pool.query(query, [...params, gioiHan, offset]);

    return {
        total,
        page: giaHan,
        limit: gioiHan,
        total_pages: Math.max(Math.ceil(total / gioiHan), 1),
        bookings: rows.map((don) => ({
            ...don,
            original_price: Number(don.original_price),
            discount_amount: Number(don.discount_amount),
            total_price: Number(don.total_price),
            snack_count: Number(don.snack_count) || 0
        }))
    };
};

// Hàm thống kê doanh thu theo từng phim (chỉ tính đơn đã thanh toán)
const thongKeDoanhThuTheoPhim = async ({ mode, date, month, year, monthNum, day }) => {
    // paid_at được lưu theo giờ VN (UTC+7); created_at là timestamp của DB nên quy đổi tương ứng
    const paidTime = 'COALESCE(b.paid_at, DATE_ADD(b.created_at, INTERVAL 7 HOUR))';

    let condition = '';
    const params = [];

    if (mode === 'day' || mode === 'full') {
        condition = `AND DATE(${paidTime}) = ?`;
        params.push(date);
    } else if (mode === 'month') {
        condition = `AND DATE_FORMAT(${paidTime}, '%Y-%m') = ?`;
        params.push(month);
    } else if (mode === 'year') {
        condition = `AND YEAR(${paidTime}) = ?`;
        params.push(Number(year));
    } else if (mode === 'day_month') {
        condition = `AND MONTH(${paidTime}) = ? AND DAY(${paidTime}) = ?`;
        params.push(Number(monthNum), Number(day));
    }

    const query = `
        SELECT
            m.movie_id,
            m.title AS movie_title,
            m.poster_url,
            COUNT(DISTINCT b.booking_id) AS booking_count,
            COUNT(bs.seat_id) AS seat_count,
            SUM(bs.price_at_booking) AS revenue
        FROM Bookings b
        JOIN Showtimes st ON b.showtime_id = st.showtime_id
        JOIN Movies m ON st.movie_id = m.movie_id
        JOIN Booking_Seats bs ON bs.booking_id = b.booking_id
        WHERE b.status = 'paid'
        ${condition}
        GROUP BY m.movie_id, m.title, m.poster_url
        ORDER BY revenue DESC, m.title ASC
    `;

    const [rows] = await pool.query(query, params);
    return rows;
};

// Hàm lấy chi tiết 1 vé (kèm mảng ghế và mảng bắp nước)
const layChiTietVe = async (bookingId) => {
    const queryBooking = `
        SELECT 
            b.*,
            -- Đảm bảo trả về paid_at định dạng YYYY-MM-DD HH:mm:ss thống nhất với danh sách đơn cho web-admin
            DATE_FORMAT(b.paid_at, '%Y-%m-%d %H:%i:%s') AS paid_at,
            st.start_time, st.end_time,
            m.movie_id, m.title AS movie_title, m.poster_url, m.age_rating, m.duration_minutes,
            r.name AS room_name,
            c.cinema_id, c.name AS cinema_name, c.address AS cinema_address
        FROM Bookings b
        JOIN Showtimes st ON b.showtime_id = st.showtime_id
        JOIN Movies m ON st.movie_id = m.movie_id
        JOIN Rooms r ON st.room_id = r.room_id
        JOIN Cinemas c ON r.cinema_id = c.cinema_id
        WHERE b.booking_id = ?
    `;
    const [bookingRows] = await pool.query(queryBooking, [bookingId]);
    if (bookingRows.length === 0) return null;

    const querySeats = `
        SELECT bs.seat_id, s.seat_name, s.type, bs.price_at_booking
        FROM Booking_Seats bs
        JOIN Seats s ON bs.seat_id = s.seat_id
        WHERE bs.booking_id = ?
        ORDER BY s.seat_name ASC
    `;
    const [seats] = await pool.query(querySeats, [bookingId]);

    const querySnacks = `
        SELECT bsn.snack_id, sn.name, sn.image_url, bsn.quantity, bsn.price_at_booking
        FROM Booking_Snacks bsn
        JOIN Snacks sn ON bsn.snack_id = sn.snack_id
        WHERE bsn.booking_id = ?
    `;
    const [snacks] = await pool.query(querySnacks, [bookingId]);

    return {
        ...bookingRows[0],
        seats,
        snacks
    };
};

module.exports = {
    layThongTinSuatChieu,
    layDanhSachGheTheoIds,
    layDanhSachBapNuocTheoIds,
    taoDonDatVeTransaction,
    capNhatThongTinThanhToan,
    huyDonVaNhaGhe,
    nhaGheDonQuaHan,
    timDonTheoOrderCode,
    xacNhanThanhToanTheoOrderCode,
    layDanhSachVeCuaUser,
    layTatCaDonDatVe,
    layChiTietVe,
    thongKeDoanhThuTheoPhim
};