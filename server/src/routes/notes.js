const router = require('express').Router();
const { InternalNote } = require('../models');
const { requireRole } = require('../middleware/auth');
const { AppError, asyncH } = require('../utils/AppError');
const { str, date } = require('../utils/validate');
router.use(requireRole('developer'));
router.get('/reminders', asyncH(async (req, res) => {
  const f = { kind: 'reminder' }; if (req.query.all !== 'true') f.done = false;
  res.json({ reminders: await InternalNote.find(f).sort({ remindAt: 1 }).populate('ticket', 'ticketId title').lean() });
}));
router.post('/reminders', asyncH(async (req, res) => {
  const body = str(req.body.body, { name: 'Reminder', required: true, max: 5000 });
  const remindAt = date(req.body.remindAt, 'reminder time');
  if (!remindAt) throw new AppError(400, 'Reminder time is required');
  res.status(201).json({ reminder: await InternalNote.create({ author: req.user._id, body, kind: 'reminder', remindAt }) });
}));
router.patch('/:id', asyncH(async (req, res) => {
  const n = await InternalNote.findById(req.params.id);
  if (!n) throw new AppError(404, 'Note not found');
  if (req.body.done !== undefined) n.done = !!req.body.done;
  await n.save();
  res.json({ note: n });
}));
module.exports = router;
