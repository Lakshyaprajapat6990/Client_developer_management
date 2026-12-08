const path = require('path');
const { Attachment } = require('../models');
const storage = require('./storage');
async function saveFiles(files = [], { ticket, user, context = 'ticket', internal = false }) {
  if (!files.length) return [];
  const docs = [];
  for (const f of files) {
    docs.push({
      ticket: ticket?._id, uploadedBy: user._id, originalName: path.basename(f.originalname).slice(0, 200), storageKey: await storage.save(f),
      mimeType: f.mimetype, size: f.size, context, internal,
    });
  }
  return Attachment.insertMany(docs);
}
module.exports = { saveFiles };
