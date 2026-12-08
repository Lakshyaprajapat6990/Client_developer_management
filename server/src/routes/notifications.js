const router = require('express').Router();
const { Notification } = require('../models');
const { asyncH } = require('../utils/AppError');
router.get('/', asyncH(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, parseInt(req.query.limit, 10) || 20);
  const filter = { recipient: req.user._id };
  if (req.query.unread === 'true') filter.read = false;
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: req.user._id, read: false }),
  ]);
  res.json({ items, total, unread, page, pages: Math.max(1, Math.ceil(total / limit)) });
}));
router.post('/read-all', asyncH(async (req, res) => { await Notification.updateMany({ recipient: req.user._id, read: false }, { $set: { read: true } }); res.json({ ok: true }); }));
router.post('/:id/read', asyncH(async (req, res) => { await Notification.updateOne({ _id: req.params.id, recipient: req.user._id }, { $set: { read: true } }); res.json({ ok: true }); }));
module.exports = router;
