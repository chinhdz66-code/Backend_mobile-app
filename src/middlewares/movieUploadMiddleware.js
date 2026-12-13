const fs = require('fs');
const path = require('path');
const multer = require('multer');

const UPLOAD_ROOT_DIR = path.join(__dirname, '../../upload');
const POSTER_UPLOAD_DIR = path.join(UPLOAD_ROOT_DIR, 'movies/posters');
const TRAILER_UPLOAD_DIR = path.join(UPLOAD_ROOT_DIR, 'movies/trailers');

const MAX_POSTER_SIZE = 10 * 1024 * 1024;  // 10MB cho ảnh poster
const MAX_TRAILER_SIZE = 80 * 1024 * 1024; // 80MB cho video trailer

const POSTER_MIME_TO_EXT = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'image/avif': '.avif'
};
const POSTER_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);

const TRAILER_MIME_TO_EXT = {
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'video/quicktime': '.mov',
    'video/ogg': '.ogv',
    'video/x-matroska': '.mkv'
};
const TRAILER_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.ogv', '.ogg', '.mkv']);

const damBaoThuMucUploadPhim = () => {
    fs.mkdirSync(POSTER_UPLOAD_DIR, { recursive: true });
    fs.mkdirSync(TRAILER_UPLOAD_DIR, { recursive: true });
};

const taoTenFile = (prefix, ext, allowedSet, fallbackExt) => {
    const cleanExt = allowedSet.has((ext || '').toLowerCase()) ? ext.toLowerCase() : fallbackExt;
    const normalizedExt = cleanExt === '.jpeg' ? '.jpg' : cleanExt;
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    return `${prefix}-${uniqueSuffix}${normalizedExt}`;
};

const kiemTraFilePoster = (file) => {
    const mimetype = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    return Boolean(
        POSTER_MIME_TO_EXT[mimetype] ||
        (mimetype === 'application/octet-stream' && POSTER_EXTENSIONS.has(ext))
    );
};

const kiemTraFileTrailer = (file) => {
    const mimetype = (file.mimetype || '').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    return Boolean(
        TRAILER_MIME_TO_EXT[mimetype] ||
        (mimetype === 'application/octet-stream' && TRAILER_EXTENSIONS.has(ext))
    );
};

const posterStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        try {
            fs.mkdirSync(POSTER_UPLOAD_DIR, { recursive: true });
            cb(null, POSTER_UPLOAD_DIR);
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => {
        const mimeExt = POSTER_MIME_TO_EXT[(file.mimetype || '').toLowerCase()];
        const origExt = path.extname(file.originalname || '').toLowerCase();
        const ext = POSTER_EXTENSIONS.has(origExt) ? origExt : (mimeExt || '.jpg');
        cb(null, taoTenFile('poster', ext, POSTER_EXTENSIONS, '.jpg'));
    }
});

const trailerStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        try {
            fs.mkdirSync(TRAILER_UPLOAD_DIR, { recursive: true });
            cb(null, TRAILER_UPLOAD_DIR);
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => {
        const mimeExt = TRAILER_MIME_TO_EXT[(file.mimetype || '').toLowerCase()];
        const origExt = path.extname(file.originalname || '').toLowerCase();
        const ext = TRAILER_EXTENSIONS.has(origExt) ? origExt : (mimeExt || '.mp4');
        cb(null, taoTenFile('trailer', ext, TRAILER_EXTENSIONS, '.mp4'));
    }
});

const combinedMediaStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        try {
            damBaoThuMucUploadPhim();
            if (file.fieldname === 'trailer') {
                return cb(null, TRAILER_UPLOAD_DIR);
            }
            return cb(null, POSTER_UPLOAD_DIR);
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => {
        const origExt = path.extname(file.originalname || '').toLowerCase();
        if (file.fieldname === 'trailer') {
            const mimeExt = TRAILER_MIME_TO_EXT[(file.mimetype || '').toLowerCase()];
            const ext = TRAILER_EXTENSIONS.has(origExt) ? origExt : (mimeExt || '.mp4');
            return cb(null, taoTenFile('trailer', ext, TRAILER_EXTENSIONS, '.mp4'));
        }
        const mimeExt = POSTER_MIME_TO_EXT[(file.mimetype || '').toLowerCase()];
        const ext = POSTER_EXTENSIONS.has(origExt) ? origExt : (mimeExt || '.jpg');
        return cb(null, taoTenFile('poster', ext, POSTER_EXTENSIONS, '.jpg'));
    }
});

const multerPoster = multer({
    storage: posterStorage,
    limits: { fileSize: MAX_POSTER_SIZE },
    fileFilter: (req, file, cb) => {
        if (kiemTraFilePoster(file)) {
            return cb(null, true);
        }
        return cb(new Error('Poster chỉ hỗ trợ ảnh JPG, PNG, WEBP, GIF hoặc AVIF'));
    }
});

const multerTrailer = multer({
    storage: trailerStorage,
    limits: { fileSize: MAX_TRAILER_SIZE },
    fileFilter: (req, file, cb) => {
        if (kiemTraFileTrailer(file)) {
            return cb(null, true);
        }
        return cb(new Error('Trailer chỉ hỗ trợ video MP4, WEBM, MOV, OGG hoặc MKV'));
    }
});

const multerMovieMedia = multer({
    storage: combinedMediaStorage,
    limits: { fileSize: MAX_TRAILER_SIZE },
    fileFilter: (req, file, cb) => {
        if (file.fieldname === 'poster') {
            return kiemTraFilePoster(file)
                ? cb(null, true)
                : cb(new Error('Poster chỉ hỗ trợ ảnh JPG, PNG, WEBP, GIF hoặc AVIF'));
        }
        if (file.fieldname === 'trailer') {
            return kiemTraFileTrailer(file)
                ? cb(null, true)
                : cb(new Error('Trailer chỉ hỗ trợ video MP4, WEBM, MOV, OGG hoặc MKV'));
        }
        return cb(new Error(`Trường file "${file.fieldname}" không được hỗ trợ`));
    }
});

const xoaFileAnToan = (filePath) => {
    if (!filePath) return;
    fs.unlink(filePath, () => {});
};

const xuLyLoiMulter = (err, maxLabel, res) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                trangThai: 'Thất bại',
                thongBao: `Dung lượng file vượt quá giới hạn tối đa ${maxLabel}.`
            });
        }
        return res.status(400).json({
            trangThai: 'Thất bại',
            thongBao: `Lỗi tải file: ${err.message}`
        });
    }
    return res.status(400).json({
        trangThai: 'Thất bại',
        thongBao: err.message || 'File tải lên không hợp lệ.'
    });
};

const uploadPoster = (req, res, next) => {
    multerPoster.single('poster')(req, res, (err) => {
        if (err) return xuLyLoiMulter(err, '10MB', res);
        return next();
    });
};

const uploadTrailer = (req, res, next) => {
    multerTrailer.single('trailer')(req, res, (err) => {
        if (err) return xuLyLoiMulter(err, '80MB', res);
        return next();
    });
};

const uploadMovieMedia = (req, res, next) => {
    if (!req.is('multipart/form-data')) {
        return next();
    }
    multerMovieMedia.fields([
        { name: 'poster', maxCount: 1 },
        { name: 'trailer', maxCount: 1 }
    ])(req, res, (err) => {
        if (err) return xuLyLoiMulter(err, '80MB', res);
        const posterFile = req.files && req.files.poster ? req.files.poster[0] : null;
        if (posterFile && posterFile.size > MAX_POSTER_SIZE) {
            xoaFileAnToan(posterFile.path);
            const trailerFile = req.files && req.files.trailer ? req.files.trailer[0] : null;
            if (trailerFile) xoaFileAnToan(trailerFile.path);
            return res.status(400).json({
                trangThai: 'Thất bại',
                thongBao: 'Dung lượng ảnh poster tối đa là 10MB.'
            });
        }
        return next();
    });
};

module.exports = {
    UPLOAD_ROOT_DIR,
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
    xoaFileAnToan,
    uploadPoster,
    uploadTrailer,
    uploadMovieMedia
};
