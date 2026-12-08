const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['client', 'developer'], required: true, index: true },
  company: { type: String, trim: true, maxlength: 120 },
  phone: { type: String, trim: true, maxlength: 40 },
  isActive: { type: Boolean, default: true },
  preferences: {
    emailNotifications: { type: Boolean, default: false },
  },
}, { timestamps: true });
userSchema.methods.checkPassword = function (pw) { return bcrypt.compare(pw, this.passwordHash); };
userSchema.statics.hashPassword = (pw) => bcrypt.hash(pw, 12);
userSchema.set('toJSON', { transform: (_d, r) => { delete r.passwordHash; delete r.__v; return r; } });
module.exports = mongoose.model('User', userSchema);
