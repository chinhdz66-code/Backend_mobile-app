require('dotenv').config();
const express = require('express');
const app = express();
const path = require('path'); // Bổ sung thư viện path để xử lý đường dẫn thư mục

// Thiết lập Json cho sever đọc 
app.use(express.json());

// Trả lỗi về nếu JSON sai cú pháp
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        console.warn('Cảnh báo: Client gửi lên JSON sai cú pháp!');
        return res.status(400).json({ 
            trangThai: "Thất bại", 
            thongBao: "Dữ liệu JSON gửi lên bị sai cú pháp." 
        });
    }
    next();
});

// Kiểm tra kết nối tới Database
const pool = require('./database');
const { UPLOAD_ROOT_DIR, damBaoThuMucUploadPhim } = require('./middlewares/movieUploadMiddleware');

// Đảm bảo thư mục lưu poster và trailer phim luôn tồn tại
damBaoThuMucUploadPhim();

// Mở quyền truy cập công khai thư mục uploads (avatars) và upload (movies/posters, movies/trailers)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/upload', express.static(UPLOAD_ROOT_DIR));
app.use('/uploads/movies', express.static(path.join(UPLOAD_ROOT_DIR, 'movies')));

// Dự phòng docker/ không có thì dùng port 8080
const PORT = process.env.PORT || 8080;

// API test
app.get('/', (req, res) => {
    res.send('Backend API Đặt Vé Phim!');
});

// --- KHU VỰC NẠP ROUTES & SERVICES ---
const userRoutes = require('./routes/userRoutes');
const movieRoutes = require('./routes/movieRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const cinemaRoutes = require('./routes/cinemaRoutes');
const showtimeRoutes = require('./routes/showtimeRoutes');
const snackRoutes = require('./routes/snackRoutes');
const promotionRoutes = require('./routes/promotionRoutes');

// Nạp bản đồ phân luồng của khu vực Bookings & Service quét nhả ghế
const bookingRoutes = require('./routes/bookingRoutes');
const bookingService = require('./services/bookingService');

// --- KHU VỰC ĐỊNH TUYẾN TỔNG ---
app.use('/api/users', userRoutes);
app.use('/api/movies', movieRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/cinemas', cinemaRoutes);
app.use('/api/showtimes', showtimeRoutes);
app.use('/api/snacks', snackRoutes);
app.use('/api/promotions', promotionRoutes);

// Định tuyến tổng: Mọi luồng đi vào /api/bookings đều phải chạy qua bookingRoutes
app.use('/api/bookings', bookingRoutes);

// Cho sever chạy và bắt đầu lắng nghe các request từ client
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server đang chạy tại http://0.0.0.0:${PORT}`);

    // Đăng ký webhook PayOS SAU KHI server đã lắng nghe request.
    // Phải đặt trong callback này vì PayOS sẽ gọi thử vào URL ngay lập tức;
    // nếu server chưa sẵn sàng thì bước kiểm tra URL sẽ thất bại.
    // Hàm này tự bỏ qua khi chạy localhost, nên chạy local không ảnh hưởng gì.
    bookingService.dangKyWebhookPayOS();

    // Bật bộ quét ngầm tự động nhả ghế cho các đơn pending quá 10 phút (chạy mỗi 60 giây)
    setInterval(async () => {
        try {
            const soDonHetHan = await bookingService.quetNhaGheQuaHan();
            if (soDonHetHan > 0) {
                console.log(`[AUTO-RELEASE] Đã tự động hủy và nhả ghế cho ${soDonHetHan} đơn quá hạn 10 phút.`);
            }
        } catch (error) {
            console.error('[AUTO-RELEASE] Lỗi khi quét đơn quá hạn:', error.message);
        }
    }, 60 * 1000);
});