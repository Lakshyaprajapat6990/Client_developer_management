const mongoose = require('mongoose');
const crSchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  description: { type: String, required: true, maxlength: 20000 },
  attachments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Attachment' }],
  status: { type: String, enum: ['pending', 'accepted', 'declined', 'done'], default: 'pending' },
  response: { type: String, default: '' },
  respondedAt: Date,
}, { timestamps: true });
module.exports = mongoose.model('ChangeRequest', crSchema);
