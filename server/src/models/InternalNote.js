const mongoose = require('mongoose');
// Developer-only. Never returned by any client-accessible route.
const noteSchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', index: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  body: { type: String, required: true, maxlength: 20000 },
  kind: { type: String, enum: ['note', 'reminder', 'conversation'], default: 'note' },
  attachments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Attachment' }],
  remindAt: Date,
  reminded: { type: Boolean, default: false },
  done: { type: Boolean, default: false },
}, { timestamps: true });
module.exports = mongoose.model('InternalNote', noteSchema);
