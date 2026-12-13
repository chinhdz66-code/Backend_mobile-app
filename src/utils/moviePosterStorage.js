const fs = require('fs');
const path = require('path');
const dns = require('dns');
const net = require('net');
const http = require('http');
const https = require('https');
const multer = require('multer');

const DEFAULT_PUBLIC_BASE_URL = 'https://api-mobile.chausu.name.vn';
const UPLOADS_ROOT_DIR = path.join(__dirname, '../../uploads');
const MOVIE_UPLOAD_DIR = path.join(UPLOADS_ROOT_DIR, 'movies');
const MAX_POSTER_SIZE = 10 * 1024 * 1024; // 10MB
const DOWNLOAD_TIMEOUT_MS = 15000;
const MAX_REDIRECTS = 5;

const ALLOWED_MIME_TO_EXT = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'image/avif': '.avif'
};

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);

const damBaoThuMucMovies = () => {
    fs.mkdirSync(MOVIE_UPLOAD_DIR, { recursive: true });
    return MOVIE_UPLOAD_DIR;
};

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

const taoTenFilePoster = (ext) => {
    const cleanExt = ALLOWED_EXTENSIONS.has((ext || '').toLowerCase()) ? ext.toLowerCase() : '.jpg';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    return `movie-${uniqueSuffix}${cleanExt === '.jpeg' ? '.jpg' : cleanExt}`;
};

const taoUrlPosterCongKhai = (req, filename) => {
    const baseUrl = layPublicBaseUrl(req);
    return `${baseUrl}/uploads/movies/${encodeURIComponent(path.basename(filename))}`;
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        try {
            cb(null, damBaoThuMucMovies());
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => {
        const mimeExt = ALLOWED_MIME_TO_EXT[(file.mimetype || '').toLowerCase()];
        const origExt = path.extname(file.originalname || '').toLowerCase();
        const ext = ALLOWED_EXTENSIONS.has(origExt) ? origExt : (mimeExt || '.jpg');
        cb(null, taoTenFilePoster(ext));
    }
});

const fileFilter = (req, file, cb) => {
    const mimetype = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ALLOWED_MIME_TO_EXT[mimetype] || (mimetype === 'application/octet-stream' && ALLOWED_EXTENSIONS.has(ext))) {
        return cb(null, true);
    }
    return cb(new Error('Chỉ hỗ trợ file ảnh định dạng JPG, PNG, WEBP, GIF hoặc AVIF'));
};

const uploadMoviePoster = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: MAX_POSTER_SIZE
    }
});

const uploadPosterMiddleware = (req, res, next) => {
    uploadMoviePoster.single('poster')(req, res, (err) => {
        if (!err) {
            return next();
        }
        if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({
                    trangThai: 'Thất bại',
                    thongBao: 'Dung lượng ảnh poster tối đa là 10MB.'
                });
            }
            return res.status(400).json({
                trangThai: 'Thất bại',
                thongBao: `Lỗi tải file ảnh: ${err.message}`
            });
        }
        return res.status(400).json({
            trangThai: 'Thất bại',
            thongBao: err.message || 'File ảnh poster không hợp lệ.'
        });
    });
};

const optionalUploadPosterMiddleware = (req, res, next) => {
    if (req.is('multipart/form-data')) {
        return uploadPosterMiddleware(req, res, next);
    }
    return next();
};

const xoaFileTamAnToan = (filePath) => {
    if (!filePath) return;
    fs.unlink(filePath, () => {});
};

const laDiaChiNoiBo = (ip) => {
    if (!ip) return true;
    const normalized = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
    if (net.isIPv4(normalized)) {
        const parts = normalized.split('.').map(Number);
        const [a, b] = parts;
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
        throw new Error('URL poster chỉ hỗ trợ giao thức http hoặc https');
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
        throw new Error('URL poster không hợp lệ');
    }
    if (net.isIP(hostname)) {
        if (laDiaChiNoiBo(hostname)) {
            throw new Error('Không được phép tải ảnh từ địa chỉ mạng nội bộ');
        }
        return;
    }
    const records = await dns.promises.lookup(hostname, { all: true });
    if (!records || records.length === 0 || records.some((r) => laDiaChiNoiBo(r.address))) {
        throw new Error('Không được phép tải ảnh từ địa chỉ mạng nội bộ');
    }
};

const phatHienExtTuBuffer = (buf) => {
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

const taiDuLieuUrl = async (rawUrl, redirectCount = 0) => {
    let urlObj;
    try {
        urlObj = new URL(rawUrl);
    } catch {
        throw new Error('URL poster không đúng định dạng (cần bắt đầu bằng http:// hoặc https://)');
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
                    Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
                }
            },
            (res) => {
                const status = res.statusCode || 0;
                if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
                    res.resume();
                    if (redirectCount >= MAX_REDIRECTS) {
                        return finishReject(new Error('URL poster chuyển hướng quá nhiều lần'));
                    }
                    try {
                        const nextUrl = new URL(res.headers.location, urlObj).toString();
                        taiDuLieuUrl(nextUrl, redirectCount + 1).then(finishResolve, finishReject);
                    } catch {
                        finishReject(new Error('URL chuyển hướng của poster không hợp lệ'));
                    }
                    return;
                }

                if (status !== 200) {
                    res.resume();
                    return finishReject(new Error(`Không thể tải ảnh từ URL poster (HTTP ${status})`));
                }

                const contentType = (res.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
                const contentLength = Number(res.headers['content-length'] || 0);
                if (contentLength > MAX_POSTER_SIZE) {
                    res.resume();
                    return finishReject(new Error('Ảnh từ URL poster vượt quá giới hạn 10MB'));
                }

                const chunks = [];
                let totalBytes = 0;

                res.on('data', (chunk) => {
                    if (settled) return;
                    totalBytes += chunk.length;
                    if (totalBytes > MAX_POSTER_SIZE) {
                        req.destroy();
                        return finishReject(new Error('Ảnh từ URL poster vượt quá giới hạn 10MB'));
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
            finishReject(new Error('Quá thời gian tải ảnh từ URL poster'));
        });

        req.on('error', (err) => {
            finishReject(new Error(`Không thể kết nối tới URL poster: ${err.message}`));
        });
    });
};

const laPosterDaLuuTrenServer = (posterUrl, publicBaseUrl) => {
    if (!posterUrl) return false;
    if (/^\/uploads?\/movies\/[^/?#]+$/i.test(posterUrl)) {
        return true;
    }
    try {
        const parsed = new URL(posterUrl);
        const baseParsed = new URL(publicBaseUrl || DEFAULT_PUBLIC_BASE_URL);
        const sameOrigin = parsed.host.toLowerCase() === baseParsed.host.toLowerCase()
            || parsed.hostname.toLowerCase() === 'api-mobile.chausu.name.vn';
        return sameOrigin && /^\/uploads?\/movies\/[^/?#]+$/i.test(parsed.pathname);
    } catch {
        return false;
    }
};

const chuanHoaHoacTaiPosterVeThuMucMovies = async (posterUrl, publicBaseUrl) => {
    if (!posterUrl || typeof posterUrl !== 'string' || posterUrl.trim() === '') {
        return { posterUrl: null, downloadedFilePath: null };
    }

    const trimmed = posterUrl.trim();
    const resolvedBaseUrl = (publicBaseUrl || DEFAULT_PUBLIC_BASE_URL).replace(/\/+$/, '');

    // Đã là ảnh nằm trong /uploads/movies hoặc /upload/movies của server
    if (laPosterDaLuuTrenServer(trimmed, resolvedBaseUrl)) {
        if (trimmed.startsWith('/')) {
            const filename = path.basename(trimmed);
            return {
                posterUrl: `${resolvedBaseUrl}/uploads/movies/${encodeURIComponent(filename)}`,
                downloadedFilePath: null
            };
        }
        return { posterUrl: trimmed, downloadedFilePath: null };
    }

    // URL ảnh ngoài -> tải về thư mục uploads/movies trên OpenStack
    const { buffer, contentType, finalUrl } = await taiDuLieuUrl(trimmed);
    const mimeExt = ALLOWED_MIME_TO_EXT[contentType];
    const magicExt = phatHienExtTuBuffer(buffer);
    const pathExt = path.extname(finalUrl.pathname || '').toLowerCase();

    if (!mimeExt && !magicExt) {
        throw new Error('URL poster không trỏ tới một file ảnh hợp lệ (JPG, PNG, WEBP, GIF, AVIF)');
    }

    const ext = mimeExt || magicExt || (ALLOWED_EXTENSIONS.has(pathExt) ? pathExt : '.jpg');
    const filename = taoTenFilePoster(ext);
    const targetDir = damBaoThuMucMovies();
    const filePath = path.join(targetDir, filename);

    await fs.promises.writeFile(filePath, buffer);

    return {
        posterUrl: `${resolvedBaseUrl}/uploads/movies/${encodeURIComponent(filename)}`,
        downloadedFilePath: filePath
    };
};

module.exports = {
    UPLOADS_ROOT_DIR,
    MOVIE_UPLOAD_DIR,
    damBaoThuMucMovies,
    layPublicBaseUrl,
    taoUrlPosterCongKhai,
    uploadPosterMiddleware,
    optionalUploadPosterMiddleware,
    xoaFileTamAnToan,
    chuanHoaHoacTaiPosterVeThuMucMovies
};
