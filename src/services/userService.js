const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');
const jwt = require('jsonwebtoken');
const emailService = require('./emailService');

// Xử lý đăng ký user mới
async function dangKyUser(fullName, email, matKhauGoc, phone, gender, dob, otpCode, otpExpires) {
    // Độ mặn (salt): 10 là mức chuẩn
    const saltRounds = 10;

    // Tiến hành băm mật khẩu
    const matKhauDaHash = await bcrypt.hash(matKhauGoc, saltRounds);

    // Giao mật khẩu đã mã hóa cùng mã OTP cho Thủ kho đem cất
    const newUserId = await userModel.taoUserCoOTP(
        fullName, email, matKhauDaHash, phone, gender, dob, otpCode, otpExpires
    );

    return newUserId;
}


//xử lý đăng nhập user
const dangNhapUser = async (email, matKhauNhapVao) => {
    // 1. Nhờ Thủ kho tìm user
    const user = await userModel.timUserBangEmail(email);
    if (!user) {
        throw new Error("Email hoặc mật khẩu không chính xác");
    }

    // Kiểm tra tài khoản đã kích hoạt chưa (OTP)
    if (user.is_active === 0) {
        throw new Error("Tài khoản chưa được kích hoạt");
    }

    // 2. Kiểm tra mật khẩu
    const isMatch = await bcrypt.compare(matKhauNhapVao, user.password);
    if (!isMatch) {
        throw new Error("Email hoặc mật khẩu không chính xác");
    }

    // 3. In thẻ Token
    const payload = { 
        user_id: user.user_id, 
        role: user.role 
    };
    
    const token = jwt.sign(payload, process.env.JWT_SECRET, { 
        expiresIn: process.env.JWT_EXPIRES_IN 
    });

    // Xóa mật khẩu trước khi trả về
    delete user.password; 
    
    return { token, user };
};

// Xử lý quên mật khẩu
// Hàm 1: Gửi mã OTP về email
const guiOtpQuenMatKhau = async (email) => {
    const user = await userModel.timUserBangEmail(email);
    if (!user) {
        throw new Error("Email không tồn tại trong hệ thống");
    }
    // Kiểm tra tài khoản đã kích hoạt chưa
    if (user.is_active === 0) {
        throw new Error("Tài khoản chưa được kích hoạt");
    }

    // Tạo OTP mới (6 số) và lưu hạn 3 phút
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 3 * 60 * 1000); 

    await userModel.capNhatOTP(email, otpCode, otpExpires);
    await emailService.guiMailOTP(email, otpCode, 'QUEN_MAT_KHAU');
    
    return true;
};

// Hàm 2: Xác thực OTP và đặt lại mật khẩu
const datLaiMatKhau = async (email, otpCode, matKhauMoi) => {
    const user = await userModel.timUserBangEmail(email);
    if (!user) throw new Error("Email không tồn tại trong hệ thống");

    // 1. Kiểm tra mã nhập vào có đúng không
    if (user.otp_code !== otpCode) {
        throw new Error("Mã OTP không chính xác");
    }

    // 2. Kiểm tra thời gian xem có bị hết hạn không
    const currentTime = new Date();
    if (currentTime > user.otp_expires) {
        throw new Error("Mã OTP đã hết hạn");
    }

    // Mã hóa mật khẩu mới
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(matKhauMoi, salt);

    // Gọi hàm quenMatKhau trong Model để lưu mật khẩu
    await userModel.quenMatKhau(email, hashedPassword);
    
    return true;
};

// Hàm 3: Đổi mật khẩu (khi đã đăng nhập trong Profile - dùng JWT, không cần OTP)
const doiMatKhau = async (userId, oldPassword, newPassword) => {
    // 1. Kiểm tra sự tồn tại của User
    const user = await userModel.timUserBangId(userId);
    if (!user) {
        throw new Error("Người dùng không tồn tại");
    }

    // 2. Đối chiếu mật khẩu hiện tại
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
        throw new Error("Mật khẩu hiện tại không chính xác");
    }

    // 3. Đảm bảo mật khẩu mới khác mật khẩu cũ
    const isSame = await bcrypt.compare(newPassword, user.password);
    if (isSame) {
        throw new Error("Mật khẩu mới không được trùng với mật khẩu cũ");
    }

    // 4. Băm mật khẩu mới
    const saltRounds = 10;
    const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

    // 5. Lưu vào Database
    return await userModel.capNhatMatKhau(userId, newPasswordHash);
};

// Kiểm tra user tồn tại theo id
const timUserTheoId = async (userId) => {
    if (!userId || isNaN(userId)) {
        throw new Error('ID người dùng không hợp lệ');
    }
    const user = await userModel.timUserBangId(userId);
    if (!user) {
        throw new Error('Người dùng không tồn tại');
    }
    return user;
};

// Admin: cập nhật trạng thái tài khoản (ban/unban)
const capNhatTrangThaiUser = async (userId, isActive) => {
    await timUserTheoId(userId);
    return await userModel.capNhatTrangThaiUser(userId, isActive);
};

// Admin: cập nhật thông tin user
const capNhatThongTinUser = async (userId, fullName, phone, gender, dob) => {
    if (!fullName || typeof fullName !== 'string' || fullName.trim() === '') {
        throw new Error('Vui lòng nhập họ và tên!');
    }
    await timUserTheoId(userId);
    await userModel.capNhatThongTinUser(userId, fullName.trim(), phone, gender, dob);
    const user = await timUserTheoId(userId);
    return user;
};

// Admin: xóa user
const xoaUser = async (userId) => {
    await timUserTheoId(userId);
    const daXoa = await userModel.xoaUser(userId);
    if (!daXoa) {
        throw new Error('Không thể xóa người dùng lúc này');
    }
};

// [MỚI] Admin: tạo tài khoản mới (validate dữ liệu, kiểm tra trùng email, băm mật khẩu và kích hoạt ngay)
const taoUserBoiAdmin = async ({ full_name, email, password, phone, gender, dob, role }) => {
    if (!full_name || typeof full_name !== 'string' || full_name.trim() === '') {
        throw new Error('Vui lòng nhập họ và tên!');
    }
    if (!email || typeof email !== 'string' || email.trim() === '') {
        throw new Error('Vui lòng nhập email!');
    }
    if (!password || typeof password !== 'string' || password.trim() === '') {
        throw new Error('Vui lòng nhập mật khẩu!');
    }

    // Chuẩn hóa vai trò: mặc định 'user', chỉ chấp nhận 'user' hoặc 'admin'
    const normalizedRole = role ? String(role).trim().toLowerCase() : 'user';
    if (!['user', 'admin'].includes(normalizedRole)) {
        throw new Error('Vai trò không hợp lệ (chỉ chấp nhận user hoặc admin)');
    }

    const normalizedEmail = email.trim();

    // Kiểm tra email đã tồn tại chưa để trả thông báo rõ ràng
    const existingUser = await userModel.timUserBangEmail(normalizedEmail);
    if (existingUser) {
        throw new Error('Email đã tồn tại trong hệ thống');
    }

    // Băm mật khẩu trước khi lưu vào Database
    const saltRounds = 10;
    const matKhauDaHash = await bcrypt.hash(password, saltRounds);

    const newUserId = await userModel.taoUserBoiAdmin(
        full_name.trim(),
        normalizedEmail,
        matKhauDaHash,
        phone ? String(phone).trim() : null,
        gender ? String(gender).trim() : null,
        dob || null,
        normalizedRole
    );

    // Lấy lại thông tin user vừa tạo và xóa password trước khi trả về
    const createdUser = await userModel.timUserBangId(newUserId);
    if (createdUser) {
        delete createdUser.password;
    }
    return createdUser;
};

module.exports = { 
    dangKyUser, 
    dangNhapUser,
    guiOtpQuenMatKhau,
    datLaiMatKhau,
    doiMatKhau,
    capNhatTrangThaiUser,
    capNhatThongTinUser,
    xoaUser,
    taoUserBoiAdmin
};