// Pluggable file storage. STORAGE_DRIVER=gridfs keeps files inside MongoDB (works on hosts
// without a persistent disk); STORAGE_DRIVER=local writes them to UPLOAD_DIR.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const env = require('../config/env');
const { AppError } = require('../utils/AppError');

const localRoot = path.resolve(__dirname, '..', '..', env.uploadDir);
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'uploads' });
const newKey = (name) => crypto.randomBytes(16).toString('hex') + path.extname(name).toLowerCase();

async function save(file) {
  const key = newKey(file.originalname);
  if (env.storageDriver === 'local') {
    fs.mkdirSync(localRoot, { recursive: true });
    await fs.promises.writeFile(path.join(localRoot, key), file.buffer);
    return `local:${key}`;
  }
  await new Promise((resolve, reject) => {
    const up = bucket().openUploadStream(key, { contentType: file.mimetype });
    up.on('error', reject).on('finish', resolve);
    up.end(file.buffer);
  });
  return `gridfs:${key}`;
}

async function open(storageKey) {
  const [driver, key] = storageKey.includes(':') ? storageKey.split(':') : ['local', storageKey];
  if (driver === 'local') {
    const p = path.join(localRoot, path.basename(key));
    if (!fs.existsSync(p)) throw new AppError(404, 'File is missing from storage');
    return fs.createReadStream(p);
  }
  const found = await bucket().find({ filename: key }).limit(1).toArray();
  if (!found.length) throw new AppError(404, 'File is missing from storage');
  return bucket().openDownloadStream(found[0]._id);
}
module.exports = { save, open };
