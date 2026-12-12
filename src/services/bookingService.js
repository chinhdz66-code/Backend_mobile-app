const { PayOS } = require('@payos/node');
const bookingModel = require('../models/bookingModel');
const promotionService = require('./promotionService');
const emailService = require('./emailService');

// Khởi tạo PayOS Client v2 từ 3 khóa trong file .env
const payOS = new PayOS({
    clientId: process.env.PAYOS_CLIENT_ID,
    apiKey: process.env.PAYOS_API_KEY,
    checksumKey: process.env.PAYOS_CHECKSUM_KEY
});

// Đăng ký URL nhận Webhook với PayOS.
// - Chỉ cần chạy 1 lần: PayOS lưu URL lại phía họ, gọi lại nhiều lần vẫn an toàn (idempotent).
// - PayOS sẽ gửi thử 1 request tới URL này; nếu backend trả về 200 thì URL mới được lưu.
//   Từ đó mỗi khi khách chuyển khoản thành công, PayOS tự gọi vào URL này để báo "đã thanh toán".
// - LƯU Ý: URL phải là địa chỉ PUBLIC của server (domain VPS), KHÔNG dùng localhost/127.0.0.1,
//   vì PayOS chạy trên Internet nên không thể gọi vào máy cá nhân của bạn.
const dangKyWebhookPayOS = async () => {
    // Ưu tiên biến môi trường PAYOS_WEBHOOK_URL, nếu không có thì dùng domain VPS mặc định
    const webhookUrl = process.env.PAYOS_WEBHOOK_URL
        || 'https://api-mobile.chausu.name.vn/api/bookings/webhook';

    // Chặn trường hợp vô tình đăng ký localhost (sẽ làm PayOS không bao giờ gọi được)
    if (/localhost|127\.0\.0\.1/.test(webhookUrl)) {
        console.warn('[PAYOS] Bỏ qua đăng ký webhook vì URL đang là localhost:', webhookUrl);
        return;
    }

    try {
        await payOS.webhooks.confirm(webhookUrl);
        console.log('[PAYOS] Đã đăng ký webhook URL thành công:', webhookUrl);
    } catch (error) {
        // Không throw để lỗi webhook không làm sập server khi khởi động
        console.error('[PAYOS] Đăng ký webhook thất bại:', error.message);
    }
};

// Công thức tính giá ghế (khớp 100% với showtimesService.js)
const tinhGiaGhe = (seatType, memberPrice) => {
    const giaCoBan = Number(memberPrice);
    return seatType === 'sweetbox' ? giaCoBan + 20000 : giaCoBan;
};

// Sinh mã đơn hàng số nguyên duy nhất cho PayOS (tối đa 12 chữ số)
const taoOrderCode = () => {
    return Number(String(Date.now()).slice(-9) + Math.floor(100 + Math.random() * 900));
};

// 1. Tạo đơn đặt vé + Khóa ghế + Gọi PayOS sinh mã VietQR
const taoDonDatVe = async (userId, { showtime_id, seat_ids, snacks = [], promotion_code = null }) => {
    // Kiểm tra đầu vào cơ bản
    if (!showtime_id || isNaN(showtime_id)) {
        throw new Error('ID suất chiếu không hợp lệ');
    }
    if (!Array.isArray(seat_ids) || seat_ids.length === 0) {
        throw new Error('Vui lòng chọn ít nhất 1 ghế');
    }

    // Loại bỏ ID ghế trùng nếu Client lỡ gửi [5, 5]
    const uniqueSeatIds = [...new Set(seat_ids.map(Number))];
    if (uniqueSeatIds.some(isNaN)) {
        throw new Error('Danh sách ghế không hợp lệ');
    }

    // Lấy thông tin suất chiếu từ DB
    const suatChieu = await bookingModel.layThongTinSuatChieu(showtime_id);
    if (!suatChieu) {
        throw new Error('Không tìm thấy suất chiếu này');
    }

    // Kiểm tra suất chiếu đã qua giờ chưa (so theo giờ Việt Nam UTC+7)
    const gioHienTaiVN = new Date(Date.now() + 7 * 60 * 60 * 1000);
    if (new Date(suatChieu.start_time) < gioHienTaiVN) {
        throw new Error('Suất chiếu này đã bắt đầu hoặc đã kết thúc');
    }

    // Lấy thông tin ghế & xác thực ghế có thuộc đúng phòng chiếu không
    const danhSachGheDB = await bookingModel.layDanhSachGheTheoIds(uniqueSeatIds, suatChieu.room_id);
    if (danhSachGheDB.length !== uniqueSeatIds.length) {
        throw new Error('Có ghế không tồn tại hoặc không thuộc phòng của suất chiếu này');
    }

    // Tính tổng tiền ghế từ giá gốc trong DB
    let tongTienGhe = 0;
    const seatItems = danhSachGheDB.map((ghe) => {
        const giaGhe = tinhGiaGhe(ghe.type, suatChieu.member_price);
        tongTienGhe += giaGhe;
        return {
            seat_id: ghe.seat_id,
            seat_name: ghe.seat_name,
            price_at_booking: giaGhe
        };
    });

    // Tính tổng tiền bắp nước (nếu có)
    let tongTienBapNuoc = 0;
    let snackItems = [];
    if (Array.isArray(snacks) && snacks.length > 0) {
        const snackIds = [...new Set(snacks.map((s) => Number(s.snack_id)))];
        if (snackIds.some(isNaN)) {
            throw new Error('Danh sách bắp nước không hợp lệ');
        }

        const danhSachSnackDB = await bookingModel.layDanhSachBapNuocTheoIds(snackIds);
        const mapSnack = new Map(danhSachSnackDB.map((sn) => [sn.snack_id, sn]));

        for (const item of snacks) {
            const snackDB = mapSnack.get(Number(item.snack_id));
            const soLuong = Number(item.quantity);
            if (!snackDB) {
                throw new Error(`Không tìm thấy món bắp nước ID ${item.snack_id}`);
            }
            if (!soLuong || soLuong <= 0) {
                throw new Error('Số lượng bắp nước phải lớn hơn 0');
            }
            const donGia = Number(snackDB.price);
            tongTienBapNuoc += donGia * soLuong;
            snackItems.push({
                snack_id: snackDB.snack_id,
                quantity: soLuong,
                price_at_booking: donGia
            });
        }
    }

    const originalPrice = tongTienGhe + tongTienBapNuoc;
    let promotionId = null;
    let discountAmount = 0;
    let totalPrice = originalPrice;

    // Áp mã khuyến mãi nếu khách có nhập (tái sử dụng promotionService)
    if (promotion_code && promotion_code.trim() !== '') {
        const ketQuaMa = await promotionService.apDungMaKhuyenMai(promotion_code.trim(), originalPrice);
        promotionId = ketQuaMa.promotion_id;
        discountAmount = Number(ketQuaMa.discount_amount);
        totalPrice = Number(ketQuaMa.final_total ?? (originalPrice - discountAmount));
    }

    // PayOS yêu cầu số tiền tối thiểu 2.000đ và phải là số nguyên
    const soTienThanhToan = Math.round(totalPrice);
    if (soTienThanhToan < 2000) {
        throw new Error('Tổng tiền thanh toán qua VietQR tối thiểu phải từ 2.000đ');
    }

    const orderCode = taoOrderCode();

    // Bước A: Chạy Transaction khóa ghế trong MySQL trước
    let bookingId;
    try {
        bookingId = await bookingModel.taoDonDatVeTransaction(
            {
                user_id: userId,
                showtime_id: Number(showtime_id),
                promotion_id: promotionId,
                order_code: orderCode,
                original_price: originalPrice,
                discount_amount: discountAmount,
                total_price: soTienThanhToan
            },
            seatItems,
            snackItems
        );
    } catch (error) {
        // Bắt lỗi trùng khóa UNIQUE (showtime_id, seat_id, is_active = 1)
        if (error.code === 'ER_DUP_ENTRY') {
            throw new Error('Một hoặc nhiều ghế bạn chọn vừa có người khác đặt. Vui lòng chọn ghế khác!');
        }
        throw error;
    }

    // Bước B: Gọi PayOS v2 sinh mã VietQR (chạy ngoài Transaction để không khóa DB)
    try {
        const expiredAt = Math.floor(Date.now() / 1000) + 10 * 60; // Hết hạn sau 10 phút (Unix seconds)
        const baseUrl = process.env.APP_URL || 'https://api-mobile.chausu.name.vn';

        const paymentLinkRes = await payOS.paymentRequests.create({
            orderCode: orderCode,
            amount: soTienThanhToan,
            description: `VE CQS ${orderCode}`.slice(0, 25), // PayOS giới hạn tối đa 25 ký tự
            expiredAt: expiredAt,
            returnUrl: `${baseUrl}/payment-success`,
            cancelUrl: `${baseUrl}/payment-cancel`
        });

        // Bước C: Lưu QR và link thanh toán vào đơn
        await bookingModel.capNhatThongTinThanhToan(
            bookingId,
            paymentLinkRes.qrCode,
            paymentLinkRes.checkoutUrl
        );

        return {
            booking_id: bookingId,
            order_code: orderCode,
            movie_title: suatChieu.movie_title,
            cinema_name: suatChieu.cinema_name,
            room_name: suatChieu.room_name,
            start_time: suatChieu.start_time,
            seats: seatItems.map((s) => s.seat_name),
            original_price: originalPrice,
            discount_amount: discountAmount,
            total_price: soTienThanhToan,
            status: 'pending',
            qr_code: paymentLinkRes.qrCode,
            checkout_url: paymentLinkRes.checkoutUrl,
            expires_in_minutes: 10
        };
    } catch (payosError) {
        // Nếu gọi PayOS thất bại -> lập tức hủy đơn & nhả ghế vừa khóa
        await bookingModel.huyDonVaNhaGhe(bookingId, 'cancelled');
        console.error('Lỗi tạo link PayOS:', payosError);
        throw new Error('Không thể khởi tạo mã thanh toán VietQR. Vui lòng thử lại!');
    }
};

// 2. Xử lý Webhook PayOS gọi về khi khách chuyển khoản thành công
const xuLyWebhookPayOS = async (webhookBody) => {
    // Xác thực chữ ký HMAC-SHA256 chống giả mạo Webhook (SDK v2 là async)
    const verifiedData = await payOS.webhooks.verify(webhookBody);

    // Bỏ qua gói tin test của PayOS khi mình bấm Lưu Webhook URL trên dashboard
    if (verifiedData.orderCode === 123 || verifiedData.description === 'Ma giao dich thu nghiem') {
        return { message: 'Webhook test từ PayOS hợp lệ' };
    }

    // Chỉ xử lý khi mã trạng thái thành công ('00')
    if (webhookBody.code !== '00' && verifiedData.code !== '00') {
        return { message: 'Giao dịch chưa thành công, bỏ qua' };
    }

    const orderCode = verifiedData.orderCode;
    const donHang = await bookingModel.timDonTheoOrderCode(orderCode);

    if (!donHang) {
        console.warn(`[Webhook] Không tìm thấy đơn hàng với order_code: ${orderCode}`);
        return { message: 'Không tìm thấy đơn hàng' };
    }

    // Đối soát số tiền thực nhận phải >= tổng tiền hóa đơn
    if (Number(verifiedData.amount) < Number(donHang.total_price)) {
        console.warn(`[Webhook] Đơn #${orderCode} chuyển thiếu tiền: nhận ${verifiedData.amount}, cần ${donHang.total_price}`);
        return { message: 'Số tiền chuyển khoản không khớp' };
    }

    // Cập nhật pending -> paid (trả về false nếu đã paid trước đó hoặc đã expired)
    const daCapNhat = await bookingModel.xacNhanThanhToanTheoOrderCode(orderCode);

    if (!daCapNhat) {
        if (donHang.status === 'expired' || donHang.status === 'cancelled') {
            console.error(`[CẢNH BÁO ĐỐI SOÁT] Khách chuyển tiền cho đơn đã ${donHang.status}: #${orderCode}`);
        }
        return { message: 'Đơn hàng đã được xử lý trước đó hoặc đã hết hạn' };
    }

    // Gửi email vé điện tử chạy ngầm (không await để trả 200 OK thật nhanh cho PayOS)
    emailService.guiMailVeDienTu(donHang).catch((err) => {
        console.error('Lỗi gửi mail vé ngầm:', err);
    });

    return { message: 'Xác nhận thanh toán thành công', order_code: orderCode };
};

// 3. Khách chủ động bấm hủy đơn đang pending
const huyDonDatVe = async (userId, bookingId) => {
    if (isNaN(bookingId)) {
        throw new Error('ID đơn đặt vé không hợp lệ');
    }

    const chiTiet = await bookingModel.layChiTietVe(bookingId);
    if (!chiTiet) {
        throw new Error('Không tìm thấy đơn đặt vé này');
    }
    if (chiTiet.user_id !== userId) {
        throw new Error('Bạn không có quyền hủy đơn đặt vé của người khác');
    }
    if (chiTiet.status !== 'pending') {
        throw new Error('Chỉ có thể hủy đơn đang chờ thanh toán');
    }

    const daHuy = await bookingModel.huyDonVaNhaGhe(bookingId, 'cancelled');
    if (!daHuy) {
        throw new Error('Không thể hủy đơn lúc này');
    }

    // Hủy luôn link thanh toán bên PayOS v2
    if (chiTiet.order_code) {
        try {
            await payOS.paymentRequests.cancel(chiTiet.order_code, 'Khách hàng hủy đơn đặt vé');
        } catch (err) {
            console.warn(`Không thể hủy link PayOS #${chiTiet.order_code}:`, err.message);
        }
    }

    return { booking_id: Number(bookingId), status: 'cancelled' };
};

// 4. Lấy danh sách "Vé của tôi" (My Tickets)
const layVeCuaToi = async (userId) => {
    const danhSach = await bookingModel.layDanhSachVeCuaUser(userId);
    return danhSach.map((ve) => ({
        ...ve,
        original_price: Number(ve.original_price),
        discount_amount: Number(ve.discount_amount),
        total_price: Number(ve.total_price)
    }));
};

// 5. Lấy chi tiết 1 vé (dùng cho cả xem chi tiết vé & Android polling kiểm tra status)
const layChiTietVe = async (userId, bookingId, userRole = 'user') => {
    if (isNaN(bookingId)) {
        throw new Error('ID vé không hợp lệ');
    }

    const chiTiet = await bookingModel.layChiTietVe(bookingId);
    if (!chiTiet) {
        throw new Error('Không tìm thấy vé này');
    }

    // Chặn người khác đoán ID xem trộm vé (chỉ chủ vé hoặc admin mới được xem)
    if (chiTiet.user_id !== userId && userRole !== 'admin') {
        throw new Error('Bạn không có quyền xem vé này');
    }

    return {
        ...chiTiet,
        original_price: Number(chiTiet.original_price),
        discount_amount: Number(chiTiet.discount_amount),
        total_price: Number(chiTiet.total_price),
        seats: chiTiet.seats.map((s) => ({
            ...s,
            price_at_booking: Number(s.price_at_booking)
        })),
        snacks: chiTiet.snacks.map((sn) => ({
            ...sn,
            price_at_booking: Number(sn.price_at_booking)
        }))
    };
};

// 6. Hàm quét nhả ghế quá hạn (gọi định kỳ từ server.js)
const quetNhaGheQuaHan = async () => {
    return await bookingModel.nhaGheDonQuaHan();
};

// 8. Lấy tất cả đơn đặt vé cho web admin (filter trạng thái + phân trang)
const layTatCaDonDatVe = async ({ status, page, limit }) => {
    return await bookingModel.layTatCaDonDatVe({ status, page, limit });
};

// 7. Thống kê doanh thu theo từng phim cho trang quản trị
const layDoanhThuTheoPhim = async ({ mode, date, month, year, monthNum, day }) => {
    const selectedMode = mode || 'day';
    const allowedModes = ['day', 'month', 'year', 'day_month', 'full'];
    if (!allowedModes.includes(selectedMode)) {
        throw new Error('Chế độ thời gian không hợp lệ');
    }

    const query = { mode: selectedMode };
    let label = '';

    if (selectedMode === 'day' || selectedMode === 'full') {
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
    } else if (selectedMode === 'year') {
        if (!year || !/^\d{4}$/.test(String(year))) {
            throw new Error('Năm không hợp lệ (định dạng YYYY)');
        }
        query.year = Number(year);
        label = `Năm ${year}`;
    } else if (selectedMode === 'day_month') {
        const m = Number(monthNum);
        const d = Number(day);
        if (!Number.isInteger(m) || m < 1 || m > 12) {
            throw new Error('Tháng phải nằm trong khoảng 1 - 12');
        }
        if (!Number.isInteger(d) || d < 1 || d > 31) {
            throw new Error('Ngày phải nằm trong khoảng 1 - 31');
        }
        query.monthNum = m;
        query.day = d;
        label = `Ngày ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')} (mọi năm)`;
    }

    const rows = await bookingModel.thongKeDoanhThuTheoPhim(query);
    const normalizedRows = rows.map((row) => ({
        movie_id: row.movie_id,
        movie_title: row.movie_title,
        poster_url: row.poster_url,
        booking_count: Number(row.booking_count),
        seat_count: Number(row.seat_count),
        revenue: Number(row.revenue)
    }));
    const total = normalizedRows.reduce((sum, row) => sum + row.revenue, 0);

    return {
        mode: selectedMode,
        label,
        total,
        rows: normalizedRows
    };
};

// Admin: hủy đơn đặt vé (không phân biệt chủ)
const huyDonDatVeAdmin = async (bookingId) => {
    if (isNaN(bookingId)) {
        throw new Error('ID đơn đặt vé không hợp lệ');
    }

    const chiTiet = await bookingModel.layChiTietVe(bookingId);
    if (!chiTiet) {
        throw new Error('Không tìm thấy đơn đặt vé này');
    }
    if (chiTiet.status !== 'pending') {
        throw new Error('Chỉ có thể hủy đơn đang chờ thanh toán');
    }

    const daHuy = await bookingModel.huyDonVaNhaGhe(bookingId, 'cancelled');
    if (!daHuy) {
        throw new Error('Không thể hủy đơn lúc này');
    }

    // Hủy luôn link thanh toán bên PayOS v2
    if (chiTiet.order_code) {
        try {
            await payOS.paymentRequests.cancel(chiTiet.order_code, 'Quản trị viên hủy đơn đặt vé');
        } catch (err) {
            console.warn(`Không thể hủy link PayOS #${chiTiet.order_code}:`, err.message);
        }
    }

    return { booking_id: Number(bookingId), status: 'cancelled' };
};

module.exports = {
    dangKyWebhookPayOS,
    taoDonDatVe,
    xuLyWebhookPayOS,
    huyDonDatVe,
    huyDonDatVeAdmin,
    layVeCuaToi,
    layChiTietVe,
    quetNhaGheQuaHan,
    layTatCaDonDatVe,
    layDoanhThuTheoPhim
};