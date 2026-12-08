const path = require('path');
const { Attachment } = require('../models');
async function saveFiles(files = [], { ticket, user, context = 'ticket', internal = false }) {
  if (!files.length) return [];
  return Attachment.insertMany(files.map((f) => ({
    ticket: ticket?._id, uploadedBy: user._id, originalName: path.basename(f.originalname).slice(0, 200), storageKey: f.filename,
    mimeType: f.mimetype, size: f.size, context, internal,
  })));
}
module.exports = { saveFiles };
