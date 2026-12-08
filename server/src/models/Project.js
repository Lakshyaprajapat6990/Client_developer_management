const mongoose = require('mongoose');
const projectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 5000, default: '' },
  client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['active', 'paused', 'completed', 'archived'], default: 'active' },
}, { timestamps: true });
projectSchema.index({ client: 1, name: 1 }, { unique: true });
module.exports = mongoose.model('Project', projectSchema);
