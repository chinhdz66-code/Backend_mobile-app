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

module.exports = {
    layDanhSachSuatChieu
};
