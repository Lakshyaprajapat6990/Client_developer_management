const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const env = require('../config/env');
const { AppError } = require('../utils/AppError');
const ALLOWED = {
  '.jpg': ['image/jpeg'], '.jpeg': ['image/jpeg'], '.png': ['image/png'], '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.zip': ['application/zip', 'application/x-zip-compressed', 'multipart/x-zip'],
};
const uploadRoot = path.resolve(__dirname, '..', '..', env.uploadDir);
fs.mkdirSync(uploadRoot, { recursive: true });
const storage = multer.diskStorage({
  destination: uploadRoot,
  filename: (_req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + path.extname(file.originalname).toLowerCase()),
});
// Magic-byte check so a renamed executable cannot pass as an image/pdf/zip.
const SIGS = { '.jpg': ['ffd8ff'], '.jpeg': ['ffd8ff'], '.png': ['89504e47'], '.pdf': ['25504446'], '.zip': ['504b0304', '504b0506'], '.docx': ['504b0304'], '.xlsx': ['504b0304'], '.doc': ['d0cf11e0'], '.xls': ['d0cf11e0'] };
function verifySignatures(files) {
  for (const f of files) {
    const ext = path.extname(f.originalname).toLowerCase();
    const buf = Buffer.alloc(4);
    const fd = fs.openSync(f.path, 'r'); fs.readSync(fd, buf, 0, 4, 0); fs.closeSync(fd);
    const hex = buf.toString('hex');
    if (!SIGS[ext].some((s) => hex.startsWith(s))) {
      files.forEach((x) => fs.rmSync(x.path, { force: true }));
      throw new AppError(400, `${f.originalname} does not look like a valid ${ext} file`);
    }
  }
}
const upload = multer({
  storage,
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED[ext] || !ALLOWED[ext].includes(file.mimetype)) return cb(new AppError(400, `File type not allowed: ${file.originalname}`));
    cb(null, true);
  },
});
const filesMw = [upload.array('files', 10), (req, _res, next) => { try { verifySignatures(req.files || []); next(); } catch (e) { next(e); } }];
module.exports = { filesMw, uploadRoot };
