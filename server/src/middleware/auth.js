const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const { AppError, asyncH } = require('../utils/AppError');
const sign = (user) => jwt.sign({ sub: user._id.toString() }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
async function userFromToken(token) {
  const payload = jwt.verify(token, env.jwtSecret);
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new AppError(401, 'Account not found or disabled');
  return user;
}
// Role is always read from the DB user, never from the request.
const requireAuth = asyncH(async (req, _res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) throw new AppError(401, 'Authentication required');
  try { req.user = await userFromToken(token); } catch (e) { throw e instanceof AppError ? e : new AppError(401, 'Invalid or expired session'); }
  next();
});
const requireRole = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) return next(new AppError(403, 'You do not have permission for this action'));
  next();
};
module.exports = { sign, requireAuth, requireRole, userFromToken };
