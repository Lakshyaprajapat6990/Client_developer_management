const mongoose = require('mongoose');
const { STATUSES, PRIORITIES } = require('../config/constants');
const ticketSchema = new mongoose.Schema({
  ticketId: { type: String, required: true, unique: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, required: true, maxlength: 20000 },
  requirements: { type: String, default: '', maxlength: 20000 },
  additionalNotes: { type: String, default: '', maxlength: 10000 },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  developer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  priority: { type: String, enum: PRIORITIES, default: 'medium', index: true },
  status: { type: String, enum: STATUSES, default: 'not_started', index: true },
  deadline: { type: Date, index: true },
  holdReason: { type: String, default: '' },
  infoRequested: { type: Boolean, default: false },
  statusChangedAt: { type: Date, default: Date.now },
  startedAt: Date,
  completedAt: Date,
  completionNote: { type: String, default: '' },
  linkedTicket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket' },
  archived: { type: Boolean, default: false, index: true },
  // Soft delete: hidden from the client, kept (and restorable) for the developer.
  deletedAt: { type: Date, default: null, index: true },
  deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  deleteReason: { type: String, default: '' },
  lastActivityAt: { type: Date, default: Date.now, index: true },
  lastClientActivityAt: Date,
  developerSeenAt: { type: Date, default: Date.now },
  clientSeenAt: { type: Date, default: Date.now },
}, { timestamps: true });
ticketSchema.index({ title: 'text', description: 'text', ticketId: 'text' });
ticketSchema.index({ client: 1, status: 1, updatedAt: -1 });
module.exports = mongoose.model('Ticket', ticketSchema);
