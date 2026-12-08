const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const { Attachment, Ticket } = require('../models');
const { uploadRoot } = require('../middleware/upload');
const { AppError, asyncH } = require('../utils/AppError');
const INLINE = ['image/jpeg', 'image/png', 'application/pdf'];
router.get('/:id', asyncH(async (req, res) => {
  const a = await Attachment.findById(req.params.id).select('+storageKey');
  if (!a) throw new AppError(404, 'File not found');
  if (req.user.role === 'client') {
    if (a.internal) throw new AppError(404, 'File not found');
    const t = a.ticket && (await Ticket.findById(a.ticket).select('client'));
    if (!t || !t.client.equals(req.user._id)) throw new AppError(404, 'File not found');
  }
  const file = path.join(uploadRoot, path.basename(a.storageKey));
  if (!fs.existsSync(file)) throw new AppError(404, 'File is missing from storage');
  const inline = req.query.inline === '1' && INLINE.includes(a.mimeType);
  res.setHeader('Content-Type', a.mimeType || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(a.originalName)}`);
  fs.createReadStream(file).pipe(res);
}));
module.exports = router;
