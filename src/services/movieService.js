const fs = require('fs');
const path = require('path');
const dns = require('dns');
const net = require('net');
const http = require('http');
const https = require('https');
const movieModel = require('../models/movieModel');
const {
    POSTER_UPLOAD_DIR,
    TRAILER_UPLOAD_DIR,
    MAX_POSTER_SIZE,
    MAX_TRAILER_SIZE,
    POSTER_MIME_TO_EXT,
    POSTER_EXTENSIONS,
    TRAILER_MIME_TO_EXT,
    TRAILER_EXTENSIONS,
    damBaoThuMucUploadPhim,
    taoTenFile,
    xoaFileAnToan
} = require('../middlewares/movieUploadMiddleware');

const DEFAULT_PUBLIC_BASE_URL = 'https://api-mobile.chausu.name.vn';
const DOWNLOAD_TIMEOUT_MS = 30000;
const MAX_REDIRECTS = 5;

const layPublicBaseUrl = (req) => {
    if (process.env.APP_URL && process.env.APP_URL.trim() !== '') {
        return process.env.APP_URL.trim().replace(/\/+$/, '');
    }
    const host = (req && typeof req.get === 'function' ? req.get('host') : '') || '';
    if (/^(localhost|127\.0\.0\.1|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?$/i.test(host)) {
        const proto = (req && req.protocol) || 'http';
        return `${proto}://${host}`;
    }
    return DEFAULT_PUBLIC_BASE_URL;
};

const taoUrlMediaCongKhai = (publicBaseUrl, subFolder, filename) => {
    const baseUrl = (publicBaseUrl || DEFAULT_PUBLIC_BASE_URL).replace(/\/+$/, '');
    return `${baseUrl}/upload/movies/${subFolder}/${encodeURIComponent(path.basename(filename))}`;
};

const taoUrlPosterCongKhai = (req, filename) => {
    return taoUrlMediaCongKhai(layPublicBaseUrl(req), 'posters', filename);
};

const taoUrlTrailerCongKhai = (req, filename) => {
    return taoUrlMediaCongKhai(layPublicBaseUrl(req), 'trailers', filename);
};

const laDiaChiNoiBo = (ip) => {
    if (!ip) return true;
    const normalized = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
    if (net.isIPv4(normalized)) {
        const [a, b] = normalized.split('.').map(Number);
        if (a === 0 || a === 10 || a === 127) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a === 100 && b >= 64 && b <= 127) return true;
        return false;
    }
    if (net.isIPv6(normalized)) {
        const lower = normalized.toLowerCase();
        if (lower === '::1' || lower === '::') return true;
        if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
        if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
            return true;
        }
        return false;
    }
    return true;
};

const kiemTraUrlAnToan = async (urlObj) => {
    if (!['http:', 'https:'].includes(urlObj.protocol)) {
        throw new Error('URL chỉ hỗ trợ giao thức http hoặc https');
    }
    const hostname = (urlObj.hostname || '').toLowerCase();
    if (
        !hostname ||
        hostname === 'localhost' ||
        hostname === 'backend' ||
        hostname === 'web-admin' ||
        hostname === 'nginx' ||
        hostname.endsWith('.local') ||
        hostname.endsWith('.internal')
    ) {
        throw new Error('URL không hợp lệ');
    }
    if (net.isIP(hostname)) {
        if (laDiaChiNoiBo(hostname)) {
            throw new Error('Không được phép tải file từ địa chỉ mạng nội bộ');
        }
        return;
    }
    const records = await dns.promises.lookup(hostname, { all: true });
    if (!records || records.length === 0 || records.some((r) => laDiaChiNoiBo(r.address))) {
        throw new Error('Không được phép tải file từ địa chỉ mạng nội bộ');
    }
};

const phatHienExtAnhTuBuffer = (buf) => {
    if (!buf || buf.length < 12) return null;
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return '.gif';
    if (
        buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
        buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
    ) {
        return '.webp';
    }
    if (buf.slice(4, 8).toString('ascii') === 'ftyp' && buf.slice(8, 12).toString('ascii').includes('avif')) {
        return '.avif';
    }
    return null;
};

const taiDuLieuUrl = async (rawUrl, maxBytes, label, redirectCount = 0) => {
    let urlObj;
    try {
        urlObj = new URL(rawUrl);
    } catch {
        throw new Error(`URL ${label} không đúng định dạng (cần bắt đầu bằng http:// hoặc https://)`);
    }
    await kiemTraUrlAnToan(urlObj);

    return new Promise((resolve, reject) => {
        let settled = false;
        const finishResolve = (val) => {
            if (!settled) {
                settled = true;
                resolve(val);
            }
        };
        const finishReject = (err) => {
            if (!settled) {
                settled = true;
                reject(err);
            }
        };

        const client = urlObj.protocol === 'https:' ? https : http;
        const req = client.get(
            urlObj,
            {
                timeout: DOWNLOAD_TIMEOUT_MS,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (compatible; CQSCinemaAdmin/1.0)',
                    Accept: '*/*'
                }
            },
            (res) => {
                const status = res.statusCode || 0;
                if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
                    res.resume();
                    if (redirectCount >= MAX_REDIRECTS) {
                        return finishReject(new Error(`URL ${label} chuyển hướng quá nhiều lần`));
                    }
                    try {
                        const nextUrl = new URL(res.headers.location, urlObj).toString();
                        taiDuLieuUrl(nextUrl, maxBytes, label, redirectCount + 1).then(finishResolve, finishReject);
                    } catch {
                        finishReject(new Error(`URL chuyển hướng của ${label} không hợp lệ`));
                    }
                    return;
                }

                if (status !== 200) {
                    res.resume();
                    return finishReject(new Error(`Không thể tải ${label} từ URL (HTTP ${status})`));
                }

                const contentType = (res.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
                const contentLength = Number(res.headers['content-length'] || 0);
                if (contentLength > maxBytes) {
                    res.resume();
                    return finishReject(new Error(`Dung lượng ${label} từ URL vượt quá giới hạn cho phép`));
                }

                const chunks = [];
                let totalBytes = 0;

                res.on('data', (chunk) => {
                    if (settled) return;
                    totalBytes += chunk.length;
                    if (totalBytes > maxBytes) {
                        req.destroy();
                        return finishReject(new Error(`Dung lượng ${label} từ URL vượt quá giới hạn cho phép`));
                    }
                    chunks.push(chunk);
                });

                res.on('end', () => {
                    finishResolve({
                        buffer: Buffer.concat(chunks),
                        contentType,
                        finalUrl: urlObj
                    });
                });

                res.on('error', (err) => finishReject(err));
            }
        );

        req.on('timeout', () => {
            req.destroy();
            finishReject(new Error(`Quá thời gian tải ${label} từ URL`));
        });

        req.on('error', (err) => {
            finishReject(new Error(`Không thể kết nối tới URL ${label}: ${err.message}`));
        });
    });
};

const laMediaDaLuuTrenServer = (mediaUrl, subFolder, publicBaseUrl) => {
    if (!mediaUrl) return false;
    const relativePattern = new RegExp(`^\\/uploads?\\/movies\\/${subFolder}\\/[^/?#]+$`, 'i');
    if (relativePattern.test(mediaUrl)) {
        return true;
    }
    try {
        const parsed = new URL(mediaUrl);
        const baseParsed = new URL(publicBaseUrl || DEFAULT_PUBLIC_BASE_URL);
        const sameOrigin = parsed.host.toLowerCase() === baseParsed.host.toLowerCase()
            || parsed.hostname.toLowerCase() === 'api-mobile.chausu.name.vn';
        return sameOrigin && relativePattern.test(parsed.pathname);
    } catch {
        return false;
    }
};

const xuLyPosterUrl = async (posterUrl, publicBaseUrl) => {
    if (!posterUrl) {
        return { url: null, downloadedPath: null };
    }
    const resolvedBaseUrl = (publicBaseUrl || DEFAULT_PUBLIC_BASE_URL).replace(/\/+$/, '');

    if (laMediaDaLuuTrenServer(posterUrl, 'posters', resolvedBaseUrl)) {
        if (posterUrl.startsWith('/')) {
            return {
                url: taoUrlMediaCongKhai(resolvedBaseUrl, 'posters', path.basename(posterUrl)),
                downloadedPath: null
            };
        }
        return { url: posterUrl, downloadedPath: null };
    }

    const { buffer, contentType, finalUrl } = await taiDuLieuUrl(posterUrl, MAX_POSTER_SIZE, 'poster');
    const mimeExt = POSTER_MIME_TO_EXT[contentType];
    const magicExt = phatHienExtAnhTuBuffer(buffer);
    const pathExt = path.extname(finalUrl.pathname || '').toLowerCase();

    if (!mimeExt && !magicExt) {
        throw new Error('URL poster không trỏ tới một file ảnh hợp lệ (JPG, PNG, WEBP, GIF, AVIF)');
    }

    const ext = mimeExt || magicExt || (POSTER_EXTENSIONS.has(pathExt) ? pathExt : '.jpg');
    const filename = taoTenFile('poster', ext, POSTER_EXTENSIONS, '.jpg');
    damBaoThuMucUploadPhim();
    const filePath = path.join(POSTER_UPLOAD_DIR, filename);
    await fs.promises.writeFile(filePath, buffer);

    return {
        url: taoUrlMediaCongKhai(resolvedBaseUrl, 'posters', filename),
        downloadedPath: filePath
    };
};

const laLinkVideoTrucTiep = (rawUrl) => {
    try {
        const parsed = new URL(rawUrl);
        const ext = path.extname(parsed.pathname || '').toLowerCase();
        return TRAILER_EXTENSIONS.has(ext);
    } catch {
        return false;
    }
};

const xuLyTrailerUrl = async (trailerUrl, publicBaseUrl) => {
    if (!trailerUrl) {
        return { url: null, downloadedPath: null };
    }
    const resolvedBaseUrl = (publicBaseUrl || DEFAULT_PUBLIC_BASE_URL).replace(/\/+$/, '');

    if (laMediaDaLuuTrenServer(trailerUrl, 'trailers', resolvedBaseUrl)) {
        if (trailerUrl.startsWith('/')) {
            return {
                url: taoUrlMediaCongKhai(resolvedBaseUrl, 'trailers', path.basename(trailerUrl)),
                downloadedPath: null
            };
        }
        return { url: trailerUrl, downloadedPath: null };
    }

    // Nếu là link file video trực tiếp (.mp4, .webm, .mov, .mkv, .ogv) -> tải về /upload/movies/trailers
    if (laLinkVideoTrucTiep(trailerUrl)) {
        const { buffer, contentType, finalUrl } = await taiDuLieuUrl(trailerUrl, MAX_TRAILER_SIZE, 'trailer');
        const mimeExt = TRAILER_MIME_TO_EXT[contentType];
        const pathExt = path.extname(finalUrl.pathname || '').toLowerCase();
        if (!mimeExt && !TRAILER_EXTENSIONS.has(pathExt)) {
            throw new Error('URL trailer không trỏ tới file video hợp lệ (MP4, WEBM, MOV, OGG, MKV)');
        }
        const ext = mimeExt || pathExt;
        const filename = taoTenFile('trailer', ext, TRAILER_EXTENSIONS, '.mp4');
        damBaoThuMucUploadPhim();
        const filePath = path.join(TRAILER_UPLOAD_DIR, filename);
        await fs.promises.writeFile(filePath, buffer);
        return {
            url: taoUrlMediaCongKhai(resolvedBaseUrl, 'trailers', filename),
            downloadedPath: filePath
        };
    }

    // Nếu là link YouTube / Vimeo hoặc trang nhúng trailer -> xác thực http(s) và giữ nguyên URL
    let parsed;
    try {
        parsed = new URL(trailerUrl);
    } catch {
        throw new Error('URL trailer không đúng định dạng (cần bắt đầu bằng http:// hoặc https://)');
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('URL trailer chỉ hỗ trợ giao thức http hoặc https');
    }
    return { url: trailerUrl, downloadedPath: null };
};

const chuanHoaChuoi = (val, maxLen, fieldLabel) => {
    if (val === undefined || val === null) return null;
    const str = String(val).trim();
    if (str === '') return null;
    if (maxLen && str.length > maxLen) {
        throw new Error(`${fieldLabel} tối đa ${maxLen} ký tự`);
    }
    return str;
};

// xử lý lấy danh sách phim đang chiếu
const layPhimDangChieu = async () => {
    const movies = await movieModel.layPhimTheoTrangThai('now_showing', 'DESC');
    return movies;
};

// xử lý lấy danh sách phim sắp chiếu
const layPhimSapChieu = async () => {
    const movies = await movieModel.layPhimTheoTrangThai('coming_soon', 'ASC');
    return movies;
};

// xử lý tìm kiếm phim nhanh theo tên
const timKiemPhimNhanh = async (keyword) => {
    return await movieModel.timKiemTheoTen(keyword);
};

// xử lý lọc phim nâng cao theo nhiều tiêu chí: trạng thái, thể loại, năm phát hành
const locPhim = async (status, genre, year) => {
    return await movieModel.locPhimNangCao(status, genre, year);
};

// xử lý lấy chi tiết phim theo movieId
const layChiTietPhim = async (movieId) => {
    if (isNaN(movieId)) {
        throw new Error("ID phim không hợp lệ");
    }

    const phim = await movieModel.layChiTietPhim(movieId);

    if (!phim) {
        throw new Error("Không tìm thấy bộ phim này");
    }

    return phim;
};

// Chuẩn hóa dữ liệu đầu vào khi tạo/sửa phim theo đúng schema bảng Movies
const chuanHoaDuLieuPhim = (payload) => {
    const {
        title,
        director,
        actors,
        genre,
        language,
        age_rating,
        description,
        duration_minutes,
        release_date,
        poster_url,
        trailer_url,
        status
    } = payload || {};

    const cleanTitle = chuanHoaChuoi(title, 200, 'Tên phim');
    if (!cleanTitle) {
        throw new Error('Vui lòng nhập tên phim');
    }

    const cleanStatus = status && String(status).trim() !== '' ? String(status).trim() : 'coming_soon';
    if (!['now_showing', 'coming_soon'].includes(cleanStatus)) {
        throw new Error('Trạng thái phải là now_showing hoặc coming_soon');
    }

    const parsedDuration = Number(duration_minutes);
    if (
        duration_minutes === undefined ||
        duration_minutes === null ||
        String(duration_minutes).trim() === '' ||
        !Number.isInteger(parsedDuration) ||
        parsedDuration <= 0 ||
        parsedDuration > 999
    ) {
        throw new Error('Thời lượng (duration_minutes) bắt buộc và phải là số nguyên từ 1 đến 999 phút');
    }

    let cleanReleaseDate = null;
    if (release_date !== undefined && release_date !== null && String(release_date).trim() !== '') {
        cleanReleaseDate = String(release_date).trim().slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanReleaseDate)) {
            throw new Error('Ngày phát hành phải đúng định dạng YYYY-MM-DD');
        }
    }

    return {
        title: cleanTitle,
        director: chuanHoaChuoi(director, 255, 'Đạo diễn'),
        actors: chuanHoaChuoi(actors, null, 'Diễn viên'),
        genre: chuanHoaChuoi(genre, 255, 'Thể loại'),
        language: chuanHoaChuoi(language, 100, 'Ngôn ngữ'),
        age_rating: chuanHoaChuoi(age_rating, 10, 'Độ tuổi'),
        description: chuanHoaChuoi(description, null, 'Mô tả'),
        duration_minutes: parsedDuration,
        release_date: cleanReleaseDate,
        poster_url: chuanHoaChuoi(poster_url, 500, 'URL poster'),
        trailer_url: chuanHoaChuoi(trailer_url, 500, 'URL trailer'),
        status: cleanStatus
    };
};

// Lấy tất cả phim (dành cho Admin)
const layTatCaPhim = async () => {
    return await movieModel.layTatCaPhim();
};

// Tạo phim mới
const taoPhim = async (payload, publicBaseUrl) => {
    const data = chuanHoaDuLieuPhim(payload);

    const existing = await movieModel.layTatCaPhim();
    if (existing.some((m) => m.title.toLowerCase() === data.title.toLowerCase())) {
        throw new Error(`Phim "${data.title}" đã tồn tại`);
    }

    let downloadedPosterPath = null;
    let downloadedTrailerPath = null;

    try {
        const posterRes = await xuLyPosterUrl(data.poster_url, publicBaseUrl);
        data.poster_url = posterRes.url;
        downloadedPosterPath = posterRes.downloadedPath;

        const trailerRes = await xuLyTrailerUrl(data.trailer_url, publicBaseUrl);
        data.trailer_url = trailerRes.url;
        downloadedTrailerPath = trailerRes.downloadedPath;

        const newId = await movieModel.taoPhim(data);
        return await movieModel.timPhimTheoId(newId);
    } catch (error) {
        xoaFileAnToan(downloadedPosterPath);
        xoaFileAnToan(downloadedTrailerPath);
        throw error;
    }
};

// Cập nhật phim
const capNhatPhim = async (id, payload, publicBaseUrl) => {
    const movieId = Number(id);
    if (!Number.isInteger(movieId) || movieId <= 0) {
        throw new Error('ID phim không hợp lệ');
    }

    const current = await movieModel.timPhimTheoId(movieId);
    if (!current) {
        throw new Error('Không tìm thấy bộ phim này');
    }

    const data = chuanHoaDuLieuPhim(payload);

    const duplicate = await movieModel.layTatCaPhim();
    if (duplicate.some((m) => m.movie_id !== movieId && m.title.toLowerCase() === data.title.toLowerCase())) {
        throw new Error(`Tên phim "${data.title}" đã được dùng cho phim khác`);
    }

    let downloadedPosterPath = null;
    let downloadedTrailerPath = null;

    try {
        const posterRes = await xuLyPosterUrl(data.poster_url, publicBaseUrl);
        data.poster_url = posterRes.url;
        downloadedPosterPath = posterRes.downloadedPath;

        const trailerRes = await xuLyTrailerUrl(data.trailer_url, publicBaseUrl);
        data.trailer_url = trailerRes.url;
        downloadedTrailerPath = trailerRes.downloadedPath;

        await movieModel.capNhatPhim(movieId, data);
        return await movieModel.timPhimTheoId(movieId);
    } catch (error) {
        xoaFileAnToan(downloadedPosterPath);
        xoaFileAnToan(downloadedTrailerPath);
        throw error;
    }
};

// Xóa phim
const xoaPhim = async (id) => {
    const movieId = Number(id);
    if (!Number.isInteger(movieId) || movieId <= 0) {
        throw new Error('ID phim không hợp lệ');
    }

    const current = await movieModel.timPhimTheoId(movieId);
    if (!current) {
        throw new Error('Không tìm thấy bộ phim này');
    }

    await movieModel.xoaPhim(movieId);
    return { movie_id: movieId };
};

module.exports = {
    layPublicBaseUrl,
    taoUrlPosterCongKhai,
    taoUrlTrailerCongKhai,
    layPhimDangChieu,
    layPhimSapChieu,
    timKiemPhimNhanh,
    locPhim,
    layChiTietPhim,
    layTatCaPhim,
    taoPhim,
    capNhatPhim,
    xoaPhim
};
