const mongoose = require('mongoose');
const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, required: true },
  title: { type: String, required: true },
  message: { type: String, default: '' },
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket' },
  link: String,
  read: { type: Boolean, default: false, index: true },
  dedupeKey: { type: String, unique: true, sparse: true },
  emailedAt: Date, // reserved for future email channel
}, { timestamps: true });
notificationSchema.index({ recipient: 1, createdAt: -1 });
module.exports = mongoose.model('Notification', notificationSchema);
