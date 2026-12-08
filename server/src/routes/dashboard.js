const router = require('express').Router();
const { Ticket, Comment, ActivityLog, ChangeRequest, Project, InternalNote } = require('../models');
const Setting = require('../models/Setting');
const { requireRole } = require('../middleware/auth');
const { asyncH } = require('../utils/AppError');
const { statusCounts } = require('../services/stats');
const env = require('../config/env');
const { maybeRunReminders } = require('../jobs/reminders');
const sel = 'ticketId title status priority deadline lastActivityAt createdAt updatedAt project infoRequested holdReason';
router.get('/client', requireRole('client'), asyncH(async (req, res) => {
  const me = req.user._id;
  const myTickets = await Ticket.find({ client: me, deletedAt: null }).select('_id').lean();
  const ids = myTickets.map((t) => t._id);
  const [counts, recent, messages, pending, projects] = await Promise.all([
    statusCounts({ client: me }),
    Ticket.find({ client: me, archived: { $ne: true } }).sort({ lastActivityAt: -1 }).limit(6).select(sel).populate('project', 'name').lean(),
    Comment.find({ ticket: { $in: ids }, sender: { $ne: me } }).sort({ createdAt: -1 }).limit(6).populate('sender', 'name').populate('ticket', 'ticketId title').lean(),
    Ticket.find({ client: me, infoRequested: true, archived: { $ne: true } }).select(sel).lean(),
    Project.find({ client: me }).lean(),
  ]);
  const projCounts = await Ticket.aggregate([{ $match: { client: me, deletedAt: null } }, { $group: { _id: { p: '$project', s: '$status' }, n: { $sum: 1 } } }]);
  res.json({
    counts, recent, pending,
    messages: messages.map((m) => ({ ...m, unread: !m.readBy.some((r) => r.equals(me)) })),
    projects: projects.map((p) => {
      const s = { not_started: 0, in_progress: 0, on_hold: 0, completed: 0 };
      projCounts.filter((x) => x._id.p.equals(p._id)).forEach((x) => { s[x._id.s] = x.n; });
      return { ...p, stats: s };
    }),
  });
}));
router.get('/developer', requireRole('developer'), asyncH(async (_req, res) => {
  if (env.serverless) await maybeRunReminders().catch((e) => console.error('[reminders]', e));
  const cfg = await Setting.getReminders();
  const now = new Date();
  const open = { status: { $ne: 'completed' }, archived: { $ne: true } };
  const [counts, overdueCount, recent, priority, clientActivity, stale, upcoming, unreadTickets, reminders, pendingCR] = await Promise.all([
    statusCounts({}),
    Ticket.countDocuments({ ...open, deadline: { $lt: now } }),
    Ticket.find({ archived: { $ne: true } }).sort({ createdAt: -1 }).limit(6).select(sel).populate('project', 'name').lean(),
    Ticket.find({ ...open, priority: { $in: ['urgent', 'high'] } }).sort({ priority: -1, deadline: 1 }).limit(8).select(sel).populate('project', 'name').lean(),
    ActivityLog.find({ actorRole: 'client', internal: false }).sort({ createdAt: -1 }).limit(8).populate('ticket', 'ticketId title').lean(),
    Ticket.find({ ...open, lastActivityAt: { $lt: new Date(now - cfg.staleHours * 3600000) } }).sort({ lastActivityAt: 1 }).limit(8).select(sel).lean(),
    Ticket.find({ ...open, deadline: { $gte: now, $lte: new Date(+now + 7 * 86400000) } }).sort({ deadline: 1 }).limit(8).select(sel).lean(),
    Ticket.find({ ...open, $expr: { $gt: ['$lastClientActivityAt', '$developerSeenAt'] } }).select(sel).lean(),
    InternalNote.find({ kind: 'reminder', done: false }).sort({ remindAt: 1 }).limit(8).populate('ticket', 'ticketId title').lean(),
    ChangeRequest.countDocuments({ status: 'pending' }),
  ]);
  priority.sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'urgent' ? -1 : 1));
  res.json({ counts: { ...counts, overdue: overdueCount, newClientUpdates: unreadTickets.length, pendingChangeRequests: pendingCR }, recent, priority, clientActivity, stale, upcoming, unreadTickets, reminders, staleHours: cfg.staleHours });
}));
module.exports = router;
