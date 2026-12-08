const mongoose = require('mongoose');
// Client-visible conversation only. Private developer notes live in InternalNote.
const commentSchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, required: true, maxlength: 20000 },
  kind: { type: String, enum: ['comment', 'progress', 'requirement', 'info_request', 'conversation', 'completion'], default: 'comment' },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment' },
  attachments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Attachment' }],
  visibility: { type: String, enum: ['client'], default: 'client' },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });
module.exports = mongoose.model('Comment', commentSchema);
