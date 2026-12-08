const nodemailer = require('nodemailer');

//xử lý gửi mail OTP
const guiMailOTP = async (emailNhan, maOTP, loai = 'DANG_KY') => {
    try {
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            console.log(`[DEV MODE] Mã OTP gửi tới ${emailNhan} là: ${maOTP}`);
            return;
        }

        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        // Tự động thay đổi nội dung dựa vào tham số 'loai'
        let tieuDe = '';
        let noiDungHtml = '';
        
        // quên mật khẩu
        if (loai === 'QUEN_MAT_KHAU') {
            tieuDe = 'Mã OTP Khôi Phục Mật Khẩu - CQS Cinema';
            noiDungHtml = `<h1>Mã OTP khôi phục mật khẩu của bạn là: ${maOTP}</h1><p>Vui lòng không chia sẻ mã này. Mã hết hạn trong 3 phút.</p>`;
        } else {
            // đăng ký tài khoản
            tieuDe = 'Mã OTP Xác Nhận Đăng Ký Tài Khoản - CQS Cinema';
            noiDungHtml = `<h1>Mã OTP đăng ký tài khoản của bạn là: ${maOTP}</h1><p>Mã hết hạn trong 3 phút.</p>`;
        }

        const mailOptions = {
            from: '"CQS Cinema" <' + process.env.EMAIL_USER + '>',
            to: emailNhan,
            subject: tieuDe,
            html: noiDungHtml
        };

        await transporter.sendMail(mailOptions);
        console.log("Đã gửi email OTP thành công tới:", emailNhan);
    } catch (error) {
        console.error("LỖI GỬI MAIL (Đã in mã OTP ở console):", error);
        console.log(`[DEV MODE OTP] Mã OTP dự phòng cho ${emailNhan} là: ${maOTP}`);
    }
};

// Xử lý gửi mail Vé Điện Tử sau khi PayOS xác nhận thanh toán thành công
const guiMailVeDienTu = async (ve) => {
    try {
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            console.log(`[DEV MODE] Gửi vé điện tử #${ve.order_code} tới ${ve.email} (Ghế: ${ve.seat_names})`);
            return;
        }

        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        const tongTienFormat = Number(ve.total_price).toLocaleString('vi-VN') + 'đ';
        const gioChieu = new Date(ve.start_time).toLocaleString('vi-VN');

        const noiDungHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #ddd; padding: 20px; border-radius: 8px;">
                <h2 style="color: #e50914; text-align: center;">VÉ ĐIỆN TỬ - CQS CINEMA</h2>
                <p>Xin chào <b>${ve.full_name}</b>, cảm ơn bạn đã đặt vé thành công!</p>
                <hr/>
                <p><b>Mã đặt vé:</b> #${ve.order_code}</p>
                <p><b>Phim:</b> ${ve.movie_title}</p>
                <p><b>Rạp:</b> ${ve.cinema_name} (${ve.cinema_address})</p>
                <p><b>Phòng chiếu:</b> ${ve.room_name}</p>
                <p><b>Suất chiếu:</b> ${gioChieu}</p>
                <p><b>Ghế ngồi:</b> <span style="color: #e50914; font-weight: bold;">${ve.seat_names}</span></p>
                <p><b>Tổng thanh toán:</b> ${tongTienFormat}</p>
                <hr/>
                <p style="font-size: 13px; color: #555;">Vui lòng đưa mã đặt vé <b>#${ve.order_code}</b> cho nhân viên tại quầy để nhận vé vào rạp.</p>
            </div>
        `;

        await transporter.sendMail({
            from: '"CQS Cinema" <' + process.env.EMAIL_USER + '>',
            to: ve.email,
            subject: `[CQS Cinema] Vé xem phim ${ve.movie_title} - Mã #${ve.order_code}`,
            html: noiDungHtml
        });

        console.log(`Đã gửi email vé điện tử #${ve.order_code} thành công tới:`, ve.email);
    } catch (error) {
        console.error(`LỖI GỬI MAIL VÉ #${ve.order_code}:`, error);
    }
};


module.exports = { 
    guiMailOTP,
    guiMailVeDienTu
};