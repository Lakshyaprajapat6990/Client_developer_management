const mongoose = require('mongoose');
// Append-only. No update/delete routes exist for this collection.
const activitySchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', index: true },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', index: true },
  client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  actorName: String,
  actorRole: String,
  action: { type: String, required: true, index: true },
  previousValue: mongoose.Schema.Types.Mixed,
  newValue: mongoose.Schema.Types.Mixed,
  description: String,
  internal: { type: Boolean, default: false },
}, { timestamps: { createdAt: true, updatedAt: false } });
activitySchema.index({ createdAt: -1 });
for (const op of ['deleteOne', 'deleteMany', 'findOneAndDelete', 'updateOne', 'updateMany', 'findOneAndUpdate']) {
  activitySchema.pre(op, function () { throw new Error('Activity log is append-only'); });
}
module.exports = mongoose.model('ActivityLog', activitySchema);
