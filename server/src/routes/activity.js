const router = require('express').Router();
const { ActivityLog } = require('../models');
const { requireRole } = require('../middleware/auth');
const { asyncH } = require('../utils/AppError');
const { date, objectId } = require('../utils/validate');
router.get('/', requireRole('developer'), asyncH(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, parseInt(req.query.limit, 10) || 30);
  const f = {};
  if (req.query.action) f.action = String(req.query.action);
  if (req.query.actorRole) f.actorRole = String(req.query.actorRole);
  if (req.query.ticket) f.ticket = objectId(req.query.ticket, 'ticket');
  const from = date(req.query.from, 'from'); const to = date(req.query.to, 'to');
  if (from || to) { f.createdAt = {}; if (from) f.createdAt.$gte = from; if (to) { to.setHours(23, 59, 59, 999); f.createdAt.$lte = to; } }
  const [items, total] = await Promise.all([
    ActivityLog.find(f).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('ticket', 'ticketId title').populate('project', 'name').lean(),
    ActivityLog.countDocuments(f),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
}));
module.exports = router;
