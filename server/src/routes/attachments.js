const router = require('express').Router();
const { Attachment, Ticket } = require('../models');
const storage = require('../services/storage');
const { AppError, asyncH } = require('../utils/AppError');
const INLINE = ['image/jpeg', 'image/png', 'application/pdf'];
router.get('/:id', asyncH(async (req, res) => {
  const a = await Attachment.findById(req.params.id).select('+storageKey');
  if (!a) throw new AppError(404, 'File not found');
  if (req.user.role === 'client') {
    if (a.internal) throw new AppError(404, 'File not found');
    const t = a.ticket && (await Ticket.findById(a.ticket).select('client deletedAt'));
    if (!t || t.deletedAt || !t.client.equals(req.user._id)) throw new AppError(404, 'File not found');
  }
  const stream = await storage.open(a.storageKey);
  const inline = req.query.inline === '1' && INLINE.includes(a.mimeType);
  res.setHeader('Content-Type', a.mimeType || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(a.originalName)}`);
  stream.on('error', () => res.destroy()).pipe(res);
}));
module.exports = router;
