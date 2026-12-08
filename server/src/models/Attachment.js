const mongoose = require('mongoose');
const attachmentSchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', index: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  originalName: { type: String, required: true },
  storageKey: { type: String, required: true, select: false },
  mimeType: String,
  size: Number,
  context: { type: String, enum: ['ticket', 'comment', 'completion', 'change_request', 'internal'], default: 'ticket' },
  internal: { type: Boolean, default: false, index: true },
}, { timestamps: true });
module.exports = mongoose.model('Attachment', attachmentSchema);
