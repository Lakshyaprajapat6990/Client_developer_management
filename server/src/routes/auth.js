const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { User } = require('../models');
const { sign, requireAuth } = require('../middleware/auth');
const { AppError, asyncH } = require('../utils/AppError');
const { str, oneOf } = require('../utils/validate');
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many login attempts. Try again later.' } });
router.post('/login', loginLimiter, asyncH(async (req, res) => {
  const email = str(req.body.email, { name: 'Email', required: true, max: 200 }).toLowerCase();
  const password = str(req.body.password, { name: 'Password', required: true, max: 200 });
  const portal = oneOf(req.body.portal, ['client', 'developer'], 'portal', true);
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await user.checkPassword(password))) throw new AppError(401, 'Incorrect email or password');
  if (!user.isActive) throw new AppError(403, 'This account is disabled');
  if (user.role !== portal) throw new AppError(403, `This account cannot sign in to the ${portal} portal`);
  res.json({ token: sign(user), user: user.toJSON() });
}));
router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
router.put('/me', requireAuth, asyncH(async (req, res) => {
  const u = req.user;
  const name = str(req.body.name, { name: 'Name', max: 100 }); if (name) u.name = name;
  if (req.body.company !== undefined) u.company = str(req.body.company, { name: 'Company', max: 120 }) || '';
  if (req.body.phone !== undefined) u.phone = str(req.body.phone, { name: 'Phone', max: 40 }) || '';
  if (req.body.preferences?.emailNotifications !== undefined) u.preferences.emailNotifications = !!req.body.preferences.emailNotifications;
  await u.save();
  res.json({ user: u });
}));
router.put('/password', requireAuth, asyncH(async (req, res) => {
  const current = str(req.body.currentPassword, { name: 'Current password', required: true, max: 200 });
  const next = str(req.body.newPassword, { name: 'New password', required: true, min: 8, max: 200 });
  const u = await User.findById(req.user._id).select('+passwordHash');
  if (!(await u.checkPassword(current))) throw new AppError(400, 'Current password is incorrect');
  u.passwordHash = await User.hashPassword(next);
  await u.save();
  res.json({ ok: true });
}));
module.exports = router;
